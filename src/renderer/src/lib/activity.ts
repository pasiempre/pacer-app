import { addDays } from 'date-fns'
import { toISODate } from './dates'
import { trained } from './tracking'
import type { AppData, MacroTargets } from './types'

export type Metric =
  | keyof MacroTargets
  | 'minutes'
  | 'sets'
  | 'reps'
  | 'active'
  | 'study'
  | 'breath'
  | 'groups'
  | 'training'
export type ActivityDay = Record<Metric, number | null> & { iso: string; date: Date }

export function activityDays(data: AppData, end: Date, length: number): ActivityDay[] {
  const totals = (rows: { date: string; minutes: number }[]): Map<string, number> => {
    const m = new Map<string, number>()
    for (const x of rows) m.set(x.date, (m.get(x.date) ?? 0) + x.minutes)
    return m
  }
  const study = totals(data.sessions),
    breath = totals(data.breathing)
  return Array.from({ length }, (_, i) => {
    const date = addDays(end, i - length + 1),
      iso = toISODate(date)
    const food = data.nutrition[iso],
      w = data.workoutMeta[iso]
    const macro = (key: keyof MacroTargets): number | null =>
      food?.length ? food.reduce((sum, x) => sum + x[key], 0) : null
    return {
      iso,
      date,
      study: study.get(iso) ?? null,
      breath: breath.get(iso) ?? null,
      groups: data.workouts[iso]?.length || null,
      training: trained(data, iso) ? 1 : null,
      minutes: w?.minutes || null,
      active: w?.calories ?? null,
      sets: w?.sets?.length || null,
      reps: w?.sets?.length ? w.sets.reduce((n, x) => n + x.reps, 0) : null,
      calories: macro('calories'),
      protein: macro('protein'),
      carbs: macro('carbs'),
      fat: macro('fat')
    }
  })
}

export function aggregate(days: ActivityDay[], metric: Metric, average: boolean): number | null {
  const values = days.map((d) => d[metric]).filter((x) => x !== null)
  return values.length ? values.reduce((a, b) => a + b, 0) / (average ? values.length : 1) : null
}

export function exerciseHistory(
  data: AppData,
  end: string
): Map<string, { iso: string; best: number; reps: number; volume: number }[]> {
  const history: ReturnType<typeof exerciseHistory> = new Map()
  const names = new Map<string, string>()
  for (const iso of Object.keys(data.workoutMeta).sort()) {
    if (iso > end) continue
    for (const set of data.workoutMeta[iso].sets ?? []) {
      const title = set.name.trim() + ' · ' + set.unit
      const key = names.get(title.toLowerCase()) ?? title
      names.set(title.toLowerCase(), key)
      const rows = history.get(key) ?? []
      if (rows.at(-1)?.iso !== iso) rows.push({ iso, best: 0, reps: 0, volume: 0 })
      const row = rows.at(-1)!
      row.best = Math.max(row.best, set.weight)
      row.reps += set.reps
      row.volume += set.weight * set.reps
      history.set(key, rows)
    }
  }
  return history
}

export const numberText = (v: number | null): string =>
  v === null ? '—' : v.toLocaleString(undefined, { maximumFractionDigits: 1 })
