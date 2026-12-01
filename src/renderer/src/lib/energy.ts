import { Chronotype } from './types'

export type FocusKind = 'focus' | 'review' | 'recharge'

export interface EnergyPhase {
  id: 'night' | 'rise' | 'peak' | 'dip' | 'second' | 'wind'
  name: string
  hint: string
  mode: FocusKind
}

/** Hours to shift the typical curve: larks peak earlier, owls later. */
const SHIFT: Record<Chronotype, number> = { lark: -1.5, bear: 0, owl: 2.5 }

export const CHRONOTYPE_LABELS: Record<Chronotype, string> = {
  lark: 'Early bird',
  bear: 'Daytime',
  owl: 'Night owl'
}

const bell = (x: number, mu: number, s: number): number => Math.exp(-((x - mu) ** 2) / (2 * s * s))

const wrap = (h: number): number => ((h % 24) + 24) % 24

/**
 * A typical daily alertness curve: a late-morning peak, an early-afternoon dip, and a smaller
 * early-evening peak. It's a general pattern, not a measurement, so it only drives suggestions.
 */
export function energyAt(hour: number, chrono: Chronotype): number {
  const h = wrap(hour - SHIFT[chrono])
  return 0.12 + 0.8 * bell(h, 10.5, 2.3) + 0.6 * bell(h, 17.5, 2.2)
}

export const isRising = (hour: number, chrono: Chronotype): boolean =>
  energyAt(hour + 0.25, chrono) >= energyAt(hour, chrono)

const PHASES: Record<EnergyPhase['id'], EnergyPhase> = {
  night: {
    id: 'night',
    name: 'Night Low',
    hint: 'Rest. Sleep is when today’s material gets locked in.',
    mode: 'recharge'
  },
  rise: {
    id: 'rise',
    name: 'Morning Rise',
    hint: 'Ease in: skim yesterday’s notes, then start something new.',
    mode: 'focus'
  },
  peak: {
    id: 'peak',
    name: 'Morning Peak',
    hint: 'Your sharpest hours. Save them for new concepts and practice exams.',
    mode: 'focus'
  },
  dip: {
    id: 'dip',
    name: 'Afternoon Dip',
    hint: 'Lighter work fits here: flashcards, notes, checking the rubric.',
    mode: 'review'
  },
  second: {
    id: 'second',
    name: 'Evening Peak',
    hint: 'A second wind. Good for project writing and labs.',
    mode: 'focus'
  },
  wind: {
    id: 'wind',
    name: 'Wind Down',
    hint: 'Light review, then plan tomorrow’s first block.',
    mode: 'review'
  }
}

export function phaseAt(hour: number, chrono: Chronotype): EnergyPhase {
  const h = wrap(hour - SHIFT[chrono])
  if (h < 5 || h >= 23) return PHASES.night
  if (h < 8.5) return PHASES.rise
  if (h < 12.5) return PHASES.peak
  if (h < 15.5) return PHASES.dip
  if (h < 19.5) return PHASES.second
  return PHASES.wind
}

export const hourOf = (d: Date): number => d.getHours() + d.getMinutes() / 60

/** Seconds per breath: a slow cycle for focus and review, box breathing (4-4-4-4) for recharge. */
export const BREATH_SECONDS: Record<FocusKind, number> = { focus: 11, review: 13, recharge: 16 }

export type BreathStep = 'in' | 'hold-in' | 'out' | 'hold-out'

const ease = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x)

/** Box breathing: in, hold, out, hold, four seconds each. Value runs 0 (empty) to 1 (full). */
export function boxBreath(seconds: number): { value: number; step: BreathStep } {
  const p = (((seconds % 16) + 16) % 16) / 4
  if (p < 1) return { value: ease(p), step: 'in' }
  if (p < 2) return { value: 1, step: 'hold-in' }
  if (p < 3) return { value: 1 - ease(p - 2), step: 'out' }
  return { value: 0, step: 'hold-out' }
}
