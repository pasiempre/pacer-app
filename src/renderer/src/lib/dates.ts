import { addDays, differenceInCalendarDays, format, parseISO, startOfDay } from 'date-fns'

export const DAY_MS = 86_400_000

export const toISODate = (d: Date): string => format(d, 'yyyy-MM-dd')
export const todayISO = (): string => toISODate(new Date())
export const fromISO = (s: string): Date => startOfDay(parseISO(s))
export const today = (): Date => startOfDay(new Date())

export const fmtShort = (d: Date): string => format(d, 'MMM d')
export const fmtLong = (d: Date): string => format(d, 'MMM d, yyyy')
export const fmtMonthYear = (d: Date): string => format(d, 'MMMM yyyy')

/** Days in [start, end) that aren't marked as rest days. */
export function studyDaysBetween(start: Date, end: Date, restDays: Set<string>): number {
  let count = 0
  for (let d = start; d < end; d = addDays(d, 1)) {
    if (!restDays.has(toISODate(d))) count++
  }
  return count
}

export const daysUntil = (d: Date): number => differenceInCalendarDays(d, today())

export const TERM_ENDS = [
  '2027-05-31',
  '2027-11-30',
  '2028-05-31',
  '2028-11-30',
  '2029-05-31',
  '2029-11-30',
  '2030-05-31'
].map(fromISO)

export function currentTermEnd(now: Date = today()): Date {
  return TERM_ENDS.find((t) => t >= now) ?? TERM_ENDS[TERM_ENDS.length - 1]
}

/** The start date of the term that contains `now`. */
export function currentTermStart(now: Date = today()): Date {
  let start = TERM_STARTS[0]
  for (const t of TERM_STARTS) if (t <= now) start = t
  return start
}

export const TERM_STARTS = [
  '2026-12-01',
  '2027-06-01',
  '2027-12-01',
  '2028-06-01',
  '2028-12-01',
  '2029-06-01',
  '2029-12-01'
].map(fromISO)

/** Term number on the WGU record: Dec 2026 is this student's third term. */
const FIRST_TERM_NUMBER = 3

function termIndex(now: Date): number {
  let i = 0
  TERM_STARTS.forEach((t, j) => {
    if (now >= t) i = j
  })
  return i
}

export const termNumber = (now: Date): number => FIRST_TERM_NUMBER + termIndex(now)
export const termWeek = (now: Date): number =>
  Math.floor(differenceInCalendarDays(now, TERM_STARTS[termIndex(now)]) / 7) + 1
