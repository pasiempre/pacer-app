/**
 * Loose parsers that pull structured values out of OCR text (nutrition labels, workout logs,
 * activity screens). They're forgiving by design: anything they miss the user can still type in.
 */

const num = (s: string): number => Number(s.replace(/[, ]/g, ''))

/** First number that follows any of the given keywords. */
function near(text: string, keywords: string[]): number | undefined {
  for (const k of keywords) {
    const re = new RegExp(`${k}[^0-9]{0,12}([0-9][0-9.,]*)\\s*(?:g|kcal|cal)?`, 'i')
    const m = text.match(re)
    if (m && Number.isFinite(num(m[1]))) return num(m[1])
  }
  return undefined
}

export interface ParsedNutrition {
  name?: string
  calories?: number
  protein?: number
  carbs?: number
  fat?: number
}

export function parseNutrition(text: string): ParsedNutrition {
  const before = text.match(/([0-9][0-9,]*(?:[.]\d+)?)\s*k?cal(?:ories)?\b/i)
  const calories = before ? num(before[1]) : near(text, ['calories', 'energy', 'kcal'])
  const protein = near(text, ['protein'])
  const carbs = near(text, ['carbohydrate', 'carbs', 'total carb'])
  const fat = near(text, ['total fat', 'fat'])
  // A plausible product name: the first wordy line that isn't a nutrition term.
  const name = text
    .split('\n')
    .map((l) => l.trim())
    .find(
      (l) =>
        l.length >= 3 &&
        /[a-z]/i.test(l) &&
        !/(nutrition|facts|serving|calorie|protein|carb|fat|sodium|sugar|%|amount)/i.test(l)
    )
  return { name, calories, protein, carbs, fat }
}

export interface ParsedWorkout {
  minutes?: number
  calories?: number
}

export function parseWorkout(text: string): ParsedWorkout {
  const clock = text.match(
    /(?:duration|workout time|elapsed time)\s*:?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/i
  )
  const units = text.match(/(?:(\d+)\s*(?:hours?|hrs?|h)\s*)?(\d+)\s*(?:minutes?|mins?|m)\b/i)
  const duration = units
    ? Number(units[1] ?? 0) * 60 + Number(units[2])
    : clock
      ? clock[3]
        ? Number(clock[1]) * 60 + Number(clock[2])
        : Number(clock[1])
      : near(text, ['duration', 'workout time'])
  const minutes = duration && duration <= 1440 ? duration : undefined
  const calories = near(text, ['active calories']) ?? parseNutrition(text).calories
  return { minutes, calories }
}

/** Split OCR'd course material into individual section titles, one per non-empty line. */
export function parseSections(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.replace(/^[\s\-•*\d.)]+/, '').trim())
    .filter((l) => l.length >= 3 && /[a-z]/i.test(l))
    .slice(0, 40)
}
