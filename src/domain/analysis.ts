import type { Item, Parameters, Result } from '../core/types'
import { resolveReadings, readingLabel } from '../core/readings'
import { numberLabel as format } from '../core/workspace'

export function evaluate(items: Item[], parameters: Parameters): Result {
  const [lower, upper, maxSlope, targetHold] = ['lower', 'upper', 'slope', 'hold'].map(key => Number(parameters[key]))
  const basis = resolveReadings(items)
  const ordered = basis.readings.map(reading => ({ item: reading, minute: reading.minute, temperature: reading.temperature }))
  const invalid = lower >= upper ? '温区下界应低于上界。'
    : ordered.length < 2 ? '至少需要两个时刻来计算区间。' : ''
  if (invalid) {
    return {
      headline: '冷却区间资料待复核', summary: invalid, findings: [],
      metrics: [
        { label: '选中读数', value: String(basis.raw), detail: '模拟温度记录' },
        { label: '可辨区间', value: '0', detail: '核对输入后重新运行' },
      ], plot: { title: '模拟读数', unit: '°C', marks: [], variant: 'bars' }, basis,
    }
  }

  const segments = ordered.slice(1).map((end, index) => {
    const start = ordered[index]
    const duration = end.minute - start.minute
    const change = end.temperature - start.temperature
    const slope = -change / duration
    const entry = change === 0 ? 0 : Math.max(0, Math.min((lower - start.temperature) / change, (upper - start.temperature) / change))
    const exit = change === 0 ? Number(start.temperature >= lower && start.temperature <= upper) :
      Math.min(1, Math.max((lower - start.temperature) / change, (upper - start.temperature) / change))
    return { start, end, slope, hold: Math.max(0, exit - entry)*duration,
      enters: start.minute + entry*duration, leaves: start.minute + exit*duration, warn: slope > maxSlope || slope < 0 }
  })
  const total = segments.reduce((sum, segment) => sum + segment.hold, 0)
  const alerts = segments.filter(segment => segment.warn).length
  const corrections = basis.corrections.length
  const hottest = Math.max(...ordered.map(row => row.temperature), upper)
  const maxMinute = ordered[ordered.length - 1].minute
  const minMinute = ordered[0].minute
  const x = (minute: number) => 20 + 360 * (minute - minMinute) / (maxMinute - minMinute)
  const y = (temperature: number) => 180 - 160 * temperature / hottest
  const correctionFindings = basis.corrections.map(correction => ({
    id: 'correction:' + correction.minute,
    title: format(correction.minute) + ' min 采用后到读数',
    value: format(correction.used.temperature) + ' °C',
    tone: 'neutral' as const,
    detail: '采用 ' + readingLabel(correction.used) + '；保留原读数 ' +
      correction.replaced.map(reading => readingLabel(reading)).join('、') + '。',
  }))
  return {
    headline: alerts ? '有区间需复核' : total < targetHold ? '目标温区停留偏短' : '当前冷却阶段符合方案',
    summary: `${format(lower)}–${format(upper)} °C 内共停留 ${format(total)} min。区间清单列有按相邻读数插值的进出时刻。` +
      (corrections ? `同一分钟有后到补录，已采用 ${corrections} 处更正，原始读数仍保留在记录中。` : ''),
    metrics: [
      { label: '温区停留', value: `${format(total)} min`, detail: `目标至少 ${format(targetHold)} min` },
      { label: '最快平均温降', value: `${format(Math.max(0, ...segments.map(segment => segment.slope)))} °C/min`, detail: '在两个相邻采样时刻之间计算' },
      { label: '异常区间', value: String(alerts), detail: '温降过快或出现升温' },
      { label: '采用读数', value: corrections ? `${format(basis.effective)} / ${format(basis.raw)}` : String(basis.effective), detail: corrections ? '同一分钟后到补录作为更正' : '按分钟唯一排列' },
    ],
    findings: [...segments.map(row => ({
      id: `${row.start.item.itemId}/${row.end.item.itemId}`, title: `${format(row.start.minute)}–${format(row.end.minute)} min`,
      value: `${format(row.slope)} °C/min`, tone: row.warn ? 'warn' as const : 'good' as const,
      detail: row.hold > 0 ? `温区内 ${format(row.enters)}–${format(row.leaves)} min，共 ${format(row.hold)} min。` : '此段在温区内的持续时间为 0。',
    })), ...correctionFindings],
    plot: { title: '温度曲线与目标温区', unit: '°C', variant: 'line',
      marks: ordered.map(row => ({ label: format(row.minute) + ' min', value: row.temperature })),
      layout: { width: 400, height: 200, blocks: [{ x: 20, y: y(upper), width: 360, height: y(lower) - y(upper), tone: 'good' }],
        paths: segments.map(row => ({ tone: row.warn ? 'warn' : 'good', points: [[x(row.start.minute), y(row.start.temperature)], [x(row.end.minute), y(row.end.temperature)]] })) } },
    basis,
  }
}
