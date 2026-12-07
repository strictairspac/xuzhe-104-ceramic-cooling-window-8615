import type { Item, ReadingBasis, ReadingCorrection, ReadingOrigin, ReadingUse } from './types'

function readingOf(item: Item): ReadingUse | undefined {
  const minute = Number(item.values.minute)
  const temperature = Number(item.values.temperature)
  if (!Number.isFinite(minute) || !Number.isFinite(temperature)) return
  return {
    itemId: item.id,
    minute,
    temperature,
    name: item.name,
    recorder: item.recorder?.trim() || (item.origin === 'supplement' ? '补录记录仪' : '课堂记录仪'),
    origin: (item.origin ?? 'base') as ReadingOrigin,
    batch: item.batch,
    batchName: item.batchName,
    arrivedAt: item.arrivedAt,
    sourceKey: item.sourceKey,
  }
}

function arrivalOf(reading: ReadingUse) {
  const at = Date.parse(reading.arrivedAt ?? '')
  return Number.isFinite(at) ? at : Number.NEGATIVE_INFINITY
}

/**
 * 同一分钟出现多条读数时，后到的补录作为该分钟的更正。
 * 到达时间相同则补录优先，再按来源键稳定排序；基础读数视为最早到达。
 */
function laterReading(first: ReadingUse, second: ReadingUse) {
  const firstAt = arrivalOf(first)
  const secondAt = arrivalOf(second)
  if (firstAt !== secondAt) return firstAt < secondAt ? second : first
  if (first.origin !== second.origin) return first.origin === 'supplement' ? first : second
  const firstKey = [first.recorder, first.sourceKey ?? first.itemId].join('\u0000')
  const secondKey = [second.recorder, second.sourceKey ?? second.itemId].join('\u0000')
  return firstKey < secondKey ? second : first
}

export function resolveReadings(items: Item[]): ReadingBasis {
  const readings = items.map(readingOf).filter((reading): reading is ReadingUse => !!reading)
  const groups = new Map<number, ReadingUse[]>()
  for (const reading of readings) {
    const group = groups.get(reading.minute)
    if (group) group.push(reading)
    else groups.set(reading.minute, [reading])
  }
  const effective: ReadingUse[] = []
  const corrections: ReadingCorrection[] = []
  for (const [minute, group] of groups) {
    const used = group.reduce(laterReading)
    effective.push(used)
    const replaced = group.filter(reading => reading !== used)
    if (replaced.length && replaced.some(reading => reading.temperature !== used.temperature)) {
      corrections.push({ minute, used, replaced })
    }
  }
  effective.sort((first, second) => first.minute - second.minute)
  corrections.sort((first, second) => first.minute - second.minute)
  return { raw: readings.length, effective: effective.length, readings: effective, corrections }
}

export function readingLabel(reading: ReadingUse) {
  const source = reading.origin === 'supplement' ? (reading.batchName ? '补录 · ' + reading.batchName : '补录') : '原始'
  return `${reading.recorder}（${source}，${reading.temperature} °C）`
}

export function basisItemIds(basis?: ReadingBasis) {
  const ids = new Set<string>()
  if (!basis) return ids
  for (const reading of basis.readings) ids.add(reading.itemId)
  for (const correction of basis.corrections) for (const reading of correction.replaced) ids.add(reading.itemId)
  return ids
}
