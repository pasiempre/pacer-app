import { BreathPattern, Chronotype } from './types'

export type FocusKind = 'focus' | 'review' | 'recharge'

export const FOCUS_MODES: { id: FocusKind; label: string; blurb: string }[] = [
  { id: 'focus', label: 'Focus', blurb: 'New material' },
  { id: 'review', label: 'Review', blurb: 'Flashcards and notes' },
  { id: 'recharge', label: 'Recharge', blurb: 'Breathing break' }
]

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

/** Seconds per breath for the focus/review ring: a slow cycle. */
export const BREATH_SECONDS: Record<FocusKind, number> = { focus: 11, review: 13, recharge: 16 }

export type BreathStep = 'in' | 'hold-in' | 'out' | 'hold-out' | 'recover'

export interface BreathState {
  /** 0 (lungs empty) to 1 (lungs full), drives the rings. */
  value: number
  step: BreathStep
  label: string
  /** 1-based round and total, for Wim Hof. */
  round?: number
  rounds?: number
}

export interface BreathExercise {
  id: BreathPattern
  label: string
  blurb: string
  /** One full cycle in seconds, used to pace the rings. */
  cycle: number
  intense?: boolean
  safety?: string
}

export const BREATH_EXERCISES: BreathExercise[] = [
  { id: 'box', label: 'Box', blurb: 'In, hold, out, hold — four seconds each.', cycle: 16 },
  {
    id: '478',
    label: '4·7·8',
    blurb: 'In for 4, hold for 7, out for 8. Settles the nervous system.',
    cycle: 19
  },
  {
    id: 'wimhof',
    label: 'Wim Hof',
    blurb: '~30 power breaths, hold on empty, one recovery breath. Three rounds.',
    cycle: 101,
    intense: true,
    safety: 'Never in water or while driving. Sit or lie down first.'
  }
]

const ease = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x)

function boxState(sec: number): BreathState {
  const p = (((sec % 16) + 16) % 16) / 4
  if (p < 1) return { value: ease(p), step: 'in', label: 'Breathe in' }
  if (p < 2) return { value: 1, step: 'hold-in', label: 'Hold' }
  if (p < 3) return { value: 1 - ease(p - 2), step: 'out', label: 'Breathe out' }
  return { value: 0, step: 'hold-out', label: 'Hold' }
}

function state478(sec: number): BreathState {
  const T = 19
  const t = ((sec % T) + T) % T
  if (t < 4) return { value: ease(t / 4), step: 'in', label: 'Breathe in · 4' }
  if (t < 11) return { value: 1, step: 'hold-in', label: 'Hold · 7' }
  return { value: 1 - ease((t - 11) / 8), step: 'out', label: 'Breathe out · 8' }
}

const WH_BREATHS = 30
const WH_BREATH = 2.2
const WH_POWER = WH_BREATHS * WH_BREATH
const WH_RETENTION = 20
const WH_RECOVERY = 15
const WH_ROUND = WH_POWER + WH_RETENTION + WH_RECOVERY
const WH_ROUNDS = 3

/** Wim Hof: 30 power breaths, hold on the exhale, then a recovery hold, three rounds. */
function wimHofState(sec: number): BreathState {
  const total = WH_ROUND * WH_ROUNDS
  const past = sec >= total
  const tt = past ? total - 0.001 : ((sec % total) + total) % total
  const round = Math.min(WH_ROUNDS, Math.floor(tt / WH_ROUND) + 1)
  const within = tt % WH_ROUND
  if (past)
    return {
      value: 0.5,
      step: 'hold-in',
      label: 'Rounds complete — rest',
      round,
      rounds: WH_ROUNDS
    }
  if (within < WH_POWER) {
    const bp = (within % WH_BREATH) / WH_BREATH
    const n = Math.floor(within / WH_BREATH) + 1
    const value = bp < 0.5 ? ease(bp * 2) : 1 - ease((bp - 0.5) * 2)
    return {
      value,
      step: bp < 0.5 ? 'in' : 'out',
      label: `Power breath ${n} / ${WH_BREATHS}`,
      round,
      rounds: WH_ROUNDS
    }
  }
  if (within < WH_POWER + WH_RETENTION) {
    const left = Math.ceil(WH_POWER + WH_RETENTION - within)
    return {
      value: 0.06,
      step: 'hold-out',
      label: `Hold, lungs empty · ${left}s`,
      round,
      rounds: WH_ROUNDS
    }
  }
  const left = Math.ceil(WH_ROUND - within)
  return { value: 1, step: 'recover', label: `Recovery hold · ${left}s`, round, rounds: WH_ROUNDS }
}

/** How many Wim Hof rounds are complete after a given number of seconds. */
export const wimHofRounds = (seconds: number): number =>
  Math.min(WH_ROUNDS, Math.floor(seconds / WH_ROUND))

/** The breathing animation state for a pattern at a given time. Value 0 (empty) to 1 (full). */
export function breathAt(pattern: BreathPattern, seconds: number): BreathState {
  if (pattern === '478') return state478(seconds)
  if (pattern === 'wimhof') return wimHofState(seconds)
  return boxState(seconds)
}
