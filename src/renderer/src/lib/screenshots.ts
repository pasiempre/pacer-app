import { subDays, isValid } from 'date-fns'
import { fromISO, toISODate } from './dates'
import { detectDuration, durationLabels } from './durations'
import { parseNutrition, parseWorkout } from './parse'
export const categories = {
  Food: 'Food',
  Workout: 'Workout',
  ...durationLabels,
  activeKcal: 'Active energy',
  kg: 'Weight'
}
export type Category = keyof typeof categories
export function screenshotDate(text: string, now: Date): string {
  const iso = text.match(/\b20\d\d-\d\d-\d\d\b/)?.[0]
  if (iso && isValid(fromISO(iso)) && iso <= toISODate(now)) return iso
  return toISODate(/\byesterday\b/i.test(text) ? subDays(now, 1) : now)
}
export function suggestedType(text: string, workout: boolean): Category {
  const duration = detectDuration(text)
  if (duration) return duration
  if (/\b(?:protein|carbs?|cronometer|nutrition facts)\b/i.test(text)) return 'Food'
  if (/\b(?:workout|hevy|training|exercise duration)\b/i.test(text)) return 'Workout'
  if (/\b(?:move|active energy|active calories)\b/i.test(text)) return 'activeKcal'
  if (/\b(?:withings|body weight|weight)\b/i.test(text) && /(?:kg|lbs?)\b/i.test(text)) return 'kg'
  if (parseWorkout(text).minutes) return 'Workout'
  return parseNutrition(text).calories !== undefined ? 'Food' : workout ? 'Workout' : 'Food'
}
export function scalarValue(text: string, key: 'kg' | 'activeKcal'): number | undefined {
  if (key === 'kg') {
    const m = text.match(/(\d{1,3}(?:[.,]\d+)?)\s*(kg|lbs?)\b/i)
    if (!m) return
    return (
      Math.round(
        Number(m[1].replace(',', '.')) * (m[2].toLowerCase() === 'kg' ? 1 : 0.45359237) * 100
      ) / 100
    )
  }
  const m = text.match(/(?:move|active energy|active calories)\s*:?\s*([\d,]+)/i)
  return m ? Number(m[1].replaceAll(',', '')) : parseWorkout(text).calories
}
