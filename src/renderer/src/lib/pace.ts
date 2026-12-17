import { addDays } from 'date-fns'
import { AppData, Course, WORKING_PHASES } from './types'
import { DAY_MS, fromISO, studyDaysBetween, today } from './dates'

export const GRADING_DAYS = 3

export type TrackId = 'one' | 'two' | 'three' | 'behind'

export interface Track {
  id: TrackId
  label: string
  short: string
  deadline: Date | null
  color: string
}

export const TRACKS: Track[] = [
  {
    id: 'one',
    label: '1-Term Sprint',
    short: 'May 2027',
    deadline: fromISO('2027-05-31'),
    color: '#7ee0a8'
  },
  {
    id: 'two',
    label: '2-Term Finish',
    short: 'Nov 2027',
    deadline: fromISO('2027-11-30'),
    color: '#5fb88a'
  },
  {
    id: 'three',
    label: '3-Term Finish',
    short: 'May 2028',
    deadline: fromISO('2028-05-31'),
    color: '#d9b26a'
  },
  { id: 'behind', label: 'Behind Pace', short: 'After May 2028', deadline: null, color: '#d48a7f' }
]

export type PlanKind = 'done' | 'active' | 'grading' | 'planned'

export interface PlanItem {
  code: string
  kind: PlanKind
  start: Date
  end: Date
  budgetDays: number
  /** Study days already spent (active courses only). */
  elapsedDays: number
  remainingDays: number
}

export interface NextTrackHint {
  track: Track
  hoursPerWeek: number
}

export interface Projection {
  items: Record<string, PlanItem>
  finish: Date
  track: Track
  nextTrack: NextTrackHint | null
  multiplier: number
  hoursPerStudyDay: number
  remainingCus: number
  remainingHours: number
  earnedCus: number
  earnedSinceStart: number
  weeksElapsed: number
  velocity: number
  requiredVelocity: number | null
}

/**
 * How many study days a course should take. If the user set an explicit Length (in calendar days),
 * that wins and is converted to study days; otherwise it's estimated from the budget hours.
 */
export const budgetDays = (
  c: Course,
  hoursPerStudyDay: number,
  calendarPerStudyDay = 1
): number => {
  if (c.durationDays && c.durationDays > 0) return c.durationDays / calendarPerStudyDay
  return c.budgetHours / hoursPerStudyDay
}

/**
 * How fast you've actually been relative to budgets on finished courses.
 * Blended toward 1.0 with a month-long prior so a single fast or slow course doesn't swing the projection.
 */
function paceMultiplier(
  courses: Course[],
  hoursPerStudyDay: number,
  rest: Set<string>,
  calendarPerStudyDay: number
): number {
  const PRIOR_DAYS = 30
  let actual = PRIOR_DAYS
  let budget = PRIOR_DAYS
  for (const c of courses) {
    if (c.phase !== 'passed' || !c.startedAt) continue
    const workEnd = c.submittedAt ?? c.passedAt
    if (!workEnd) continue
    actual += Math.max(
      1,
      studyDaysBetween(fromISO(c.startedAt), addDays(fromISO(workEnd), 1), rest)
    )
    budget += budgetDays(c, hoursPerStudyDay, calendarPerStudyDay)
  }
  return Math.min(3, Math.max(0.4, actual / budget))
}

export function project(data: AppData, now: Date = today()): Projection {
  const { courses, settings } = data
  const rest = new Set(settings.restDays)
  const hoursPerStudyDay = settings.weeklyHours / settings.studyDaysPerWeek
  const calendarPerStudyDay = 7 / settings.studyDaysPerWeek
  const m = paceMultiplier(courses, hoursPerStudyDay, rest, calendarPerStudyDay)

  const items: Record<string, PlanItem> = {}
  let cursor = now.getTime()
  let finish = now.getTime()
  let remainingStudyDays = 0

  // A course started out of order consumes time before the remaining queue.
  const queue = [...courses].sort(
    (a, b) => Number(WORKING_PHASES.includes(b.phase)) - Number(WORKING_PHASES.includes(a.phase))
  )
  for (const c of queue) {
    const bDays = budgetDays(c, hoursPerStudyDay, calendarPerStudyDay)

    if (c.phase === 'passed') {
      const start = c.startedAt
        ? fromISO(c.startedAt)
        : fromISO(c.passedAt ?? settings.programStart)
      const end = c.passedAt ? fromISO(c.passedAt) : start
      items[c.code] = {
        code: c.code,
        kind: 'done',
        start,
        end,
        budgetDays: bDays,
        elapsedDays: 0,
        remainingDays: 0
      }
      finish = Math.max(finish, end.getTime())
      continue
    }

    if (c.phase === 'submitted') {
      const start = c.startedAt ? fromISO(c.startedAt) : now
      const submitted = c.submittedAt ? fromISO(c.submittedAt) : now
      const end = new Date(Math.max(addDays(submitted, GRADING_DAYS).getTime(), now.getTime()))
      items[c.code] = {
        code: c.code,
        kind: 'grading',
        start,
        end,
        budgetDays: bDays,
        elapsedDays: 0,
        remainingDays: 0
      }
      finish = Math.max(finish, end.getTime())
      continue
    }

    if (WORKING_PHASES.includes(c.phase)) {
      const start = c.startedAt ? fromISO(c.startedAt) : now
      const elapsed = studyDaysBetween(start, now, rest)
      const floor = Math.min(1, bDays * 0.25)
      const remaining = Math.max(bDays * m - elapsed, floor)
      const end = cursor + remaining * calendarPerStudyDay * DAY_MS
      items[c.code] = {
        code: c.code,
        kind: 'active',
        start,
        end: new Date(end),
        budgetDays: bDays,
        elapsedDays: elapsed,
        remainingDays: remaining
      }
      remainingStudyDays += remaining
      cursor = end
      const gradingEnd = c.assessment === 'PA' ? end + GRADING_DAYS * DAY_MS : end
      finish = Math.max(finish, gradingEnd)
      continue
    }

    const days = bDays * m
    const start = cursor
    const end = start + days * calendarPerStudyDay * DAY_MS
    items[c.code] = {
      code: c.code,
      kind: 'planned',
      start: new Date(start),
      end: new Date(end),
      budgetDays: bDays,
      elapsedDays: 0,
      remainingDays: days
    }
    remainingStudyDays += days
    cursor = end
    finish = Math.max(finish, c.assessment === 'PA' ? end + GRADING_DAYS * DAY_MS : end)
  }

  const finishDate = new Date(finish)
  const trackIndex = TRACKS.findIndex(
    (t) => t.deadline === null || finishDate <= addDays(t.deadline, 1)
  )
  const track = TRACKS[trackIndex]
  const remainingHours = remainingStudyDays * hoursPerStudyDay

  let nextTrack: NextTrackHint | null = null
  for (let i = trackIndex - 1; i >= 0; i--) {
    const t = TRACKS[i]
    if (!t.deadline) continue
    const weeks = (t.deadline.getTime() - now.getTime() - GRADING_DAYS * DAY_MS) / (7 * DAY_MS)
    if (weeks <= 0) continue
    const hoursPerWeek = remainingHours / weeks
    if (hoursPerWeek <= 84) nextTrack = { track: t, hoursPerWeek }
    break
  }

  const earnedCus = courses.filter((c) => c.phase === 'passed').reduce((s, c) => s + c.cus, 0)
  const programStart = fromISO(settings.programStart)
  const earnedSinceStart = courses
    .filter((c) => c.phase === 'passed' && c.passedAt && fromISO(c.passedAt) >= programStart)
    .reduce((s, c) => s + c.cus, 0)
  const weeksElapsed = Math.max(1, (now.getTime() - programStart.getTime()) / (7 * DAY_MS))
  const remainingCus = courses.filter((c) => c.phase !== 'passed').reduce((s, c) => s + c.cus, 0)
  const requiredVelocity = track.deadline
    ? remainingCus / Math.max(1, (track.deadline.getTime() - now.getTime()) / (7 * DAY_MS))
    : null

  return {
    items,
    finish: finishDate,
    track,
    nextTrack,
    multiplier: m,
    hoursPerStudyDay,
    remainingCus,
    remainingHours,
    earnedCus,
    earnedSinceStart,
    weeksElapsed,
    velocity: earnedSinceStart / weeksElapsed,
    requiredVelocity
  }
}

/** Gauge position in [0, 1]: 0 = far behind, 1 = way ahead. Each track gets a quarter of the arc. */
export function gaugePosition(finish: Date, now: Date = today()): number {
  const t = (d: Date): number => d.getTime()
  const [one, two, three] = TRACKS.map((x) => x.deadline!) as Date[]
  const clamp = (v: number): number => Math.min(1, Math.max(0, v))
  const f = t(finish)
  if (f <= t(one)) return 0.75 + 0.25 * clamp((t(one) - f) / Math.max(1, t(one) - t(now)))
  if (f <= t(two)) return 0.5 + 0.25 * clamp((t(two) - f) / (t(two) - t(one)))
  if (f <= t(three)) return 0.25 + 0.25 * clamp((t(three) - f) / (t(three) - t(two)))
  return 0.25 * clamp(1 - (f - t(three)) / (180 * DAY_MS))
}

export function activeCourse(courses: Course[]): Course | undefined {
  return courses.find((c) => WORKING_PHASES.includes(c.phase))
}

export function nextCourse(courses: Course[]): Course | undefined {
  return courses.find((c) => c.phase === 'not_started')
}

/** Share of a course's sections checked off; a passed course counts as complete. */
export function sectionProgress(c: Course): number {
  if (c.phase === 'passed') return 1
  return c.sections.length ? c.sections.filter((s) => s.done).length / c.sections.length : 0
}
