import type { AppData, Settings } from './types'
import { addDays } from 'date-fns'
import { toISODate } from './dates'

export function muted(s: Settings, timer = false, hour = new Date().getHours()): boolean {
  const a = s.quietStart ?? 0,
    b = s.quietEnd ?? 0
  return (
    !!(timer ? s.muteTimers : s.muteAlerts) ||
    (a < b ? hour >= a && hour < b : a > b && (hour >= a || hour < b))
  )
}
export function trained(data: AppData, iso: string): boolean {
  const w = data.workoutMeta[iso]
  return !!(data.workouts[iso]?.length || w?.minutes || w?.sets?.length)
}
export function period(
  data: AppData,
  end: Date,
  count: number
): {
  study: number
  planned: number
  workouts: number
  breath: number
  meals: number
  calories: number | null
  energy: string
  ratings: number
} {
  const days = Array.from({ length: count }, (_, i) => toISODate(addDays(end, -i)))
  const sessions = data.sessions.filter((s) => days.includes(s.date))
  const rated = sessions.filter((s) => s.energy)
  const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0)
  const food = days.filter((d) => data.nutrition[d]?.length)
  return {
    study: sum(sessions.map((s) => s.minutes)),
    planned: sum(days.map((d) => data.settings.plans?.[d] ?? 0)),
    workouts: days.filter((d) => trained(data, d)).length,
    breath: sum(data.breathing.filter((s) => days.includes(s.date)).map((s) => s.minutes)),
    meals: food.length,
    calories: food.length
      ? Math.round(sum(food.flatMap((d) => data.nutrition[d].map((n) => n.calories))) / food.length)
      : null,
    energy: rated.length ? (sum(rated.map((s) => s.energy!)) / rated.length).toFixed(1) : '—',
    ratings: rated.length
  }
}
