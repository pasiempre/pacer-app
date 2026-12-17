export const durationLabels = {
  sleepMinutes: 'Sleep',
  screenMinutes: 'Phone screen time',
  fastMinutes: 'Fasting'
}
export type DurationKey = keyof typeof durationLabels
export const durationKeys = Object.keys(durationLabels) as DurationKey[]
export function formatDuration(m: number): string {
  return Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm'
}
export function detectDuration(text: string): DurationKey | undefined {
  if (/screen time|app & website activity|pickups/i.test(text)) return 'screenMinutes'
  if (/time asleep|sleep stages|sleep score|sleep duration/i.test(text)) return 'sleepMinutes'
  if (/fasting|fast duration|fast ended|time fasted/i.test(text)) return 'fastMinutes'
  return undefined
}
export function parseDuration(text: string, kind?: DurationKey): number | undefined {
  // Prefer the named total over time in bed, app subtotals or a fasting target.
  const labels = {
    sleepMinutes: /time asleep|sleep duration/i,
    screenMinutes: /total screen time|total usage/i,
    fastMinutes: /fast duration|time fasted|fasted for|fasting time/i
  }
  const after = kind ? text.split(labels[kind])[1]?.trim() : undefined
  if (after) {
    const clock = after.match(/^:?\s*(\d{1,3}):([0-5]\d)(?::[0-5]\d)?\b/)
    if (clock) return Number(clock[1]) * 60 + Number(clock[2])
    const total = parseDuration(after.slice(0, 30))
    if (total !== undefined) return total
  }

  const match = text.match(
    /\b(?:(\d{1,3})[ \t]*(?:hours?|hrs?|h)(?![a-z])(?:[ \t]*(\d{1,2})[ \t]*(?:minutes?|mins?|m)\b)?|(\d{1,3})[ \t]*(?:minutes?|mins?|m)\b)/i
  )
  if (!match || +(match[2] ?? 0) >= 60) return undefined
  return Number(match[1] ?? 0) * 60 + Number(match[2] ?? match[3] ?? 0)
}
