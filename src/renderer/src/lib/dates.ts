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
