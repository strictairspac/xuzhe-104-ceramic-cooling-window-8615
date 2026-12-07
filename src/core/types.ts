export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type ReadingOrigin = 'base' | 'supplement'
export type Item = {
  id: string
  name: string
  group: string
  values: Record<string, InputValue>
  note: string
  recorder?: string
  origin?: ReadingOrigin
  batch?: string
  batchName?: string
  arrivedAt?: string
  sourceKey?: string
}
export type ReadingUse = {
  itemId: string
  minute: number
  temperature: number
  name: string
  recorder: string
  origin: ReadingOrigin
  batch?: string
  batchName?: string
  arrivedAt?: string
  sourceKey?: string
}
export type ReadingCorrection = { minute: number; used: ReadingUse; replaced: ReadingUse[] }
export type ReadingBasis = { raw: number; effective: number; readings: ReadingUse[]; corrections: ReadingCorrection[] }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type SupplementReadingInput = { name?: string; recorder?: string; minute: number | string; temperature: number | string; note?: string }
export type SupplementInput = {
  name: string
  recorder: string
  arrivedAt: string
  note: string
  readings: SupplementReadingInput[]
}
export type SupplementBatch = {
  id: string
  name: string
  recorder: string
  arrivedAt: string
  note: string
  mergedAt?: string
  readings: { sourceKey: string; name: string; recorder: string; minute: number; temperature: number; note: string }[]
}
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; basis?: ReadingBasis }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; inputIds?: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string; basis?: ReadingBasis }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role; batches: SupplementBatch[] }
