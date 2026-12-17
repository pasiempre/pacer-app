import { trained } from './tracking'
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { AppData, ProjectionSnapshot } from './types'
import { fromISO, toISODate } from './dates'

export interface DayBar {
  iso: string
  label: string
  hours: number
  rest: boolean
  future: boolean
}

export interface WeekInsights {
  start: Date
  days: DayBar[]
  totalHours: number
  target: number
  dailyTarget: number
  studyDays: number
  focusBlocks: number
  reviewHours: number
  /** Minutes studied in each hour of the day, from sessions that recorded a start time. */
  byHour: number[]
  bestHour: number | null
  byCourse: { code: string; hours: number }[]
  sectionsDone: number
  passed: string[]
  prevWeekHours: number
  /** Positive means the projected graduation moved earlier during the week. */
  graduationShiftDays: number | null
  graduationNow: string | null
  breathSessions: number
  breathMinutes: number
  workoutDays: number
  workoutMinutes: number
  workoutGroups: string[]
  nutritionDays: number
  avgCalories: number
  cheatCount: number
}

function snapshotOnOrBefore(history: ProjectionSnapshot[], iso: string): ProjectionSnapshot | null {
  let found: ProjectionSnapshot | null = null
  for (const h of history) if (h.date <= iso) found = h
  return found
}

export function weekInsights(data: AppData, start: Date, now: Date): WeekInsights {
  const { settings, sessions, courses, history } = data
  const startIsoW = toISODate(start)
  const endIsoW = toISODate(addDays(start, 6))
  const inRange = (iso: string): boolean => iso >= startIsoW && iso <= endIsoW
  const breath = (data.breathing ?? []).filter((b) => inRange(b.date))

  const weekIsos = Array.from({ length: 7 }, (_, i) => toISODate(addDays(start, i)))
  const workoutDays = weekIsos.filter((iso) => trained(data, iso)).length
  const workoutMinutes = weekIsos.reduce((n, iso) => n + (data.workoutMeta?.[iso]?.minutes ?? 0), 0)
  const workoutGroups = [...new Set(weekIsos.flatMap((iso) => data.workouts[iso] ?? []))]
  const nutDays = weekIsos.filter((iso) => (data.nutrition?.[iso]?.length ?? 0) > 0)
  const nutCals = nutDays.map((iso) =>
    (data.nutrition[iso] ?? []).reduce((n, e) => n + e.calories, 0)
  )
  const avgCalories = nutCals.length ? nutCals.reduce((a, b) => a + b, 0) / nutCals.length : 0
  const cheatCount = weekIsos.reduce(
    (n, iso) => n + (data.nutrition?.[iso] ?? []).filter((e) => e.cheat).length,
    0
  )
  const end = addDays(start, 6)
  const startIso = toISODate(start)
  const endIso = toISODate(end)
  const prevStartIso = toISODate(addDays(start, -7))
  const todayIso = toISODate(now)
  const rest = new Set(settings.restDays)
  const inWeek = sessions.filter((s) => s.date >= startIso && s.date <= endIso)

  const days: DayBar[] = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i)
    const iso = toISODate(d)
    return {
      iso,
      label: format(d, 'EEE'),
      hours: inWeek.filter((s) => s.date === iso).reduce((a, s) => a + s.minutes / 60, 0),
      rest: rest.has(iso),
      future: iso > todayIso
    }
  })

  const byHour = Array<number>(24).fill(0)
  for (const s of inWeek) {
    if (!s.startedAt) continue
    let t = new Date(s.startedAt)
    let left = s.minutes
    while (left > 0) {
      const room = 60 - t.getMinutes()
      const take = Math.min(room, left)
      byHour[t.getHours()] += take
      left -= take
      t = new Date(t.getTime() + take * 60_000)
    }
  }
  const maxHour = Math.max(...byHour)
  const bestHour = maxHour > 0 ? byHour.indexOf(maxHour) : null

  const courseHours = new Map<string, number>()
  for (const s of inWeek)
    if (s.code) courseHours.set(s.code, (courseHours.get(s.code) ?? 0) + s.minutes / 60)

  const sectionsDone = courses.reduce(
    (n, c) =>
      n + c.sections.filter((x) => x.doneAt && x.doneAt >= startIso && x.doneAt <= endIso).length,
    0
  )

  const first =
    snapshotOnOrBefore(history, toISODate(addDays(start, -1))) ??
    history.find((h) => h.date >= startIso) ??
    null
  const last = snapshotOnOrBefore(history, endIso < todayIso ? endIso : todayIso)
  const shift =
    first && last && first !== last
      ? differenceInCalendarDays(fromISO(first.finish), fromISO(last.finish))
      : null

  return {
    start,
    days,
    totalHours: days.reduce((a, d) => a + d.hours, 0),
    target: settings.weeklyHours,
    dailyTarget: settings.weeklyHours / settings.studyDaysPerWeek,
    studyDays: days.filter((d) => d.hours > 0).length,
    focusBlocks: new Set(inWeek.filter((s) => s.source === 'timer').map((s) => s.blockId ?? s.id))
      .size,
    reviewHours: inWeek.filter((s) => s.kind === 'review').reduce((a, s) => a + s.minutes / 60, 0),
    byHour,
    bestHour,
    byCourse: [...courseHours]
      .map(([code, hours]) => ({ code, hours }))
      .sort((a, b) => b.hours - a.hours),
    sectionsDone,
    passed: courses
      .filter((c) => c.passedAt && c.passedAt >= startIso && c.passedAt <= endIso)
      .map((c) => c.code),
    prevWeekHours: sessions
      .filter((s) => s.date >= prevStartIso && s.date < startIso)
      .reduce((a, s) => a + s.minutes / 60, 0),
    graduationShiftDays: shift,
    graduationNow: last?.finish ?? null,
    breathSessions: breath.length,
    breathMinutes: breath.reduce((a, b) => a + b.minutes, 0),
    workoutDays,
    workoutMinutes,
    workoutGroups,
    nutritionDays: nutDays.length,
    avgCalories,
    cheatCount
  }
}

/** Consecutive days up to today with at least one breathing session (today doesn't break it). */
export function breathingStreak(data: AppData, now: Date): number {
  const days = new Set((data.breathing ?? []).map((b) => b.date))
  const todayIso = toISODate(now)
  let streak = 0
  for (let d = now; ; d = addDays(d, -1)) {
    const iso = toISODate(d)
    if (days.has(iso)) streak++
    else if (iso !== todayIso) break
    if (streak > 400) break
  }
  return streak
}

export const fmtHourOfDay = (h: number): string =>
  h === 0 ? '12 AM' : h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`
