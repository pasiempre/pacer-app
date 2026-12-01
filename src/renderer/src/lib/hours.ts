import { addDays, startOfWeek } from 'date-fns'
import { AppData } from './types'
import { toISODate } from './dates'

export interface HoursSummary {
  todayHours: number
  todayTarget: number
  isRestDay: boolean
  weekHours: number
  weekTarget: number
  /** Target hours for the study days of this week before today. */
  weekExpectedSoFar: number
  streak: number
  byCourse: Record<string, number>
}

export function summarizeHours(data: AppData, now: Date): HoursSummary {
  const { settings, sessions } = data
  const rest = new Set(settings.restDays)
  const dailyTarget = settings.weeklyHours / settings.studyDaysPerWeek
  const todayIso = toISODate(now)

  const byDate = new Map<string, number>()
  const byCourse: Record<string, number> = {}
  for (const s of sessions) {
    byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.minutes / 60)
    if (s.code) byCourse[s.code] = (byCourse[s.code] ?? 0) + s.minutes / 60
  }

  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  let weekHours = 0
  let weekExpectedSoFar = 0
  for (let d = weekStart; d <= now; d = addDays(d, 1)) {
    const iso = toISODate(d)
    weekHours += byDate.get(iso) ?? 0
    if (iso !== todayIso && iso >= settings.programStart && !rest.has(iso))
      weekExpectedSoFar += dailyTarget
  }
  // Unmarked days still leave room for one rest day: the week never expects more than its goal.
  weekExpectedSoFar = Math.min(weekExpectedSoFar, settings.weeklyHours)
  const todayHours = byDate.get(todayIso) ?? 0
  const weekLeft = Math.max(0, settings.weeklyHours - (weekHours - todayHours))

  // A day counts toward the streak if you hit half your target or marked it as rest.
  // Today only extends the streak once it qualifies, it never breaks it.
  let streak = 0
  for (let d = now; ; d = addDays(d, -1)) {
    const iso = toISODate(d)
    if (iso < settings.programStart) break
    const ok = rest.has(iso) || (byDate.get(iso) ?? 0) >= dailyTarget / 2
    if (ok) streak++
    else if (iso !== todayIso) break
    if (streak > 400) break
  }

  const isRestDay = rest.has(todayIso)
  return {
    todayHours,
    todayTarget: isRestDay ? 0 : Math.min(dailyTarget, weekLeft),
    isRestDay,
    weekHours,
    weekTarget: settings.weeklyHours,
    weekExpectedSoFar,
    streak,
    byCourse
  }
}

export const fmtHours = (h: number): string => (h < 10 ? h.toFixed(1) : Math.round(h).toString())
