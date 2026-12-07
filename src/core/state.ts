import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { Item, Parameters, Role, Snapshot, State, SupplementBatch, SupplementInput } from './types'

function stableKey(text: string) {
  let hash = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function normalizeBatch(input: SupplementInput): { ok: false; error: string } | { ok: true; name: string; recorder: string; note: string; readings: SupplementBatch['readings'] } {
  const name = input.name.trim()
  const recorder = input.recorder.trim()
  const note = input.note.trim()
  if (!name) return { ok: false, error: '请填写补录批次名称。' }
  if (!recorder) return { ok: false, error: '请填写补录记录仪名称。' }
  if (!input.arrivedAt || Number.isNaN(Date.parse(input.arrivedAt))) return { ok: false, error: '请填写补录到达时间。' }
  if (!input.readings.length) return { ok: false, error: '请至少填写一条补录读数。' }
  const readings: SupplementBatch['readings'] = []
  const minutes = new Set<number>()
  for (const [index, raw] of input.readings.entries()) {
    const minute = typeof raw.minute === 'number' ? raw.minute : Number(raw.minute)
    const temperature = typeof raw.temperature === 'number' ? raw.temperature : Number(raw.temperature)
    const error = validateFields(fields, { minute, temperature })
    if (error) return { ok: false, error: '第 ' + (index + 1) + ' 条补录：' + error }
    if (minutes.has(minute)) return { ok: false, error: '第 ' + (index + 1) + ' 条补录：同一批次内分钟数不能重复。' }
    minutes.add(minute)
    const readingRecorder = (raw.recorder ?? '').trim() || recorder
    readings.push({
      sourceKey: '',
      name: (raw.name ?? '').trim() || name + ' · 第 ' + (index + 1) + ' 条',
      recorder: readingRecorder,
      minute,
      temperature,
      note: (raw.note ?? '').trim(),
    })
  }
  return { ok: true, name, recorder, note, readings }
}

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator', batches: [] }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const existing = source.id ? current.items.find(item => item.id === source.id) : undefined
      if (existing?.origin === 'supplement') return '补录读数保留原值，不能直接改写；请并入新的补录批次作为更正。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID(), origin: 'base' }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (current.items.some(item => item.id === id && item.origin === 'supplement')) return '补录读数保留在记录中，不能删除。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    /**
     * 并入一段补录。批次按「名称 + 记录仪 + 到达时间」识别；同批次再次并入时
     * 不新增任何读数，已保存的补录原值保持不变，避免记录丢失或重复。
     */
    mergeSupplement(input: SupplementInput) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const batch = normalizeBatch(input)
      if (!batch.ok) return batch.error
      const arrivedAt = new Date(input.arrivedAt).toISOString()
      const batchId = 'supp-' + stableKey([batch.name, batch.recorder, arrivedAt].join('\u0000'))
      const previous = current.batches.find(row => row.id === batchId)
      if (previous) return ''
      const additions: Item[] = []
      const stored = batch.readings.map((reading, index) => {
        const sourceKey = batchId + ':' + index
        additions.push({
          id: sourceKey,
          name: reading.name,
          group: '课堂曲线',
          values: { minute: reading.minute, temperature: reading.temperature },
          note: reading.note || '补录批次 ' + batch.name + '。',
          recorder: reading.recorder,
          origin: 'supplement',
          batch: batchId,
          batchName: batch.name,
          arrivedAt,
          sourceKey,
        })
        return { ...reading, sourceKey }
      })
      const record: SupplementBatch = {
        id: batchId,
        name: batch.name,
        recorder: batch.recorder,
        arrivedAt,
        note: batch.note,
        mergedAt: new Date().toISOString(),
        readings: stored,
      }
      return commit({ ...current, items: [...current.items, ...additions], batches: [record, ...current.batches] })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const result = evaluate(items, parameters)
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => (item.origin === 'supplement' ? '[补录] ' : '') + item.name + ' · ' + item.id),
          inputIds: items.map(item => item.id),
          result,
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{
        runId, at: new Date().toISOString(), note: note.trim(),
        basis: run.result.basis ? structuredClone(run.result.basis) : undefined,
      }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
