import { activityDays, numberText } from './activity'
import type { AppData } from './types'
import { formatDuration } from './durations'

export const metrics = [
  ['study', 'Study', '#95bdff'],
  ['reading', 'Reading', '#a3d8da'],
  ['sleep', 'Sleep', '#bfaff6'],
  ['screen', 'Phone', '#7cadcf'],
  ['training', 'Training', '#8ad9af'],
  ['activeKcal', 'Active kcal', '#f29983'],
  ['calories', 'Food', '#e5bb7e'],
  ['fast', 'Fasting', '#deb498'],
  ['breath', 'Breathing', '#9fc2a5']
] as const
export type Measure = (typeof metrics)[number][0]
export type PatternDay = Record<Measure, number | null> & { date: Date; iso: string }
export function patternDays(data: AppData, end: Date, count: number): PatternDay[] {
  return activityDays(data, end, count).map((d) => {
    const m = data.measurements?.[d.iso]
    const pages = data.books.reduce((sum, b) => sum + (b.readingLog?.[d.iso] ?? 0), 0)
    return {
      ...d,
      reading: pages || null,
      sleep: m?.sleepMinutes ?? null,
      screen: m?.screenMinutes ?? null,
      fast: m?.fastMinutes ?? null,
      activeKcal: m?.activeKcal ?? null
    }
  })
}
export function displayValue(key: Measure, n: number | null): string {
  if (n === null) return '—'
  if (key === 'training') return n === 1 ? '1 day' : n + ' days'
  if (key === 'reading') return numberText(n) + ' pages'
  if (key === 'calories' || key === 'activeKcal') return numberText(Math.round(n)) + ' kcal'
  return n >= 60 ? formatDuration(Math.round(n)) : Math.round(n) + 'm'
}
const average = (values: number[]): number | null =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null
export function metricSummary(
  days: PatternDay[],
  key: Measure
): { count: number; value: number | null; total: boolean; peak: number } {
  const values = days.map((d) => d[key]).filter((v) => v !== null)
  const total = ['training', 'reading', 'study', 'breath'].includes(key)
  return {
    count: values.length,
    value: !values.length ? null : total ? values.reduce((sum, v) => sum + v, 0) : average(values),
    total,
    peak: Math.max(1, ...values)
  }
}
// Compare only documented study days. For numeric metrics require a paired observation.
// A training entry can be qualitative, so compare logging status separately.
export function studySplit(
  days: PatternDay[],
  key: Exclude<Measure, 'study'>
): {
  groups: { count: number; minutes: number | null }[]
  threshold: number | null
  count: number
  ready: boolean
} {
  const pairs = days.filter((d) => d.study !== null && (key === 'training' || d[key] !== null))
  const values = pairs.map((d) => d[key] ?? 0).sort((a, b) => a - b)
  const mid = Math.floor(values.length / 2)
  const threshold = key === 'training' ? 1 : values.length ? values[mid] : null
  const groups = [false, true].map((high) => {
    const subset = pairs.filter((d) => (d[key] ?? 0) >= (threshold ?? 0) === high)
    return { count: subset.length, minutes: average(subset.map((d) => d.study!)) }
  })
  return { groups, threshold, count: pairs.length, ready: groups.every((g) => g.count >= 3) }
}
