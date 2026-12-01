import { getDayOfYear } from 'date-fns'

export interface Quote {
  text: string
  author: string
}

export const QUOTES: Quote[] = [
  {
    text: 'A journey of a thousand miles begins with a single step.',
    author: 'Laozi, Tao Te Ching'
  },
  {
    text: 'The impediment to action advances action. What stands in the way becomes the way.',
    author: 'Marcus Aurelius, Meditations'
  },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'The best way out is always through.', author: 'Robert Frost' },
  { text: 'Do what you can, with what you have, where you are.', author: 'Theodore Roosevelt' },
  { text: 'Plans are worthless, but planning is everything.', author: 'Dwight D. Eisenhower' },
  {
    text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.',
    author: 'Will Durant'
  },
  {
    text: 'The best time to plant a tree was twenty years ago. The second best time is now.',
    author: 'Proverb'
  },
  { text: 'Little by little, one travels far.', author: 'Proverb' },
  { text: 'Slow and steady wins the race.', author: 'Aesop' }
]

export interface ProgressContext {
  earnedCus: number
  totalCus: number
  coursesLeft: number
  streak: number
}

/** A real quote most days, and a line about your own progress every third day. */
export function dailyLine(now: Date, ctx: ProgressContext): Quote {
  const day = getDayOfYear(now)
  if (day % 3 === 0) {
    const pct = Math.round((ctx.earnedCus / ctx.totalCus) * 100)
    const lines = [
      `${pct}% of your degree is done. ${ctx.coursesLeft} courses stand between you and the diploma.`,
      ctx.streak > 1
        ? `${ctx.streak} days in a row. Protect the streak.`
        : 'Today is a good day to start a streak.',
      `${ctx.totalCus - ctx.earnedCus} CUs to go. Every one you pass is permanent.`
    ]
    return { text: lines[Math.floor(day / 3) % lines.length], author: 'WGU Pacer' }
  }
  return QUOTES[day % QUOTES.length]
}
