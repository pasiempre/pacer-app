export type Assessment = 'OA' | 'PA'
export type Tier = 1 | 2 | 3 | 4
export type Phase = 'not_started' | 'studying' | 'test_prep' | 'ready' | 'submitted' | 'passed'

export interface Section {
  id: string
  title: string
  done: boolean
  doneAt?: string
}

export interface Flashcard {
  id: string
  front: string
  back: string
  /** Leitner box 1–5; higher boxes come back less often. */
  box: number
  due: string
}

export interface SavedLink {
  id: string
  title: string
  url: string
}

export interface StudySession {
  id: string
  code: string | null
  /** Local date the session counts toward. */
  date: string
  minutes: number
  source: 'timer' | 'manual'
  /** When the session started (ISO datetime); older sessions don't have it. */
  startedAt?: string
  kind?: 'focus' | 'review'
}

export interface ProjectionSnapshot {
  date: string
  finish: string
  track: string
}

export interface YouTubeVideo {
  id: string
  title: string
  thumb: string
}

export interface Course {
  code: string
  name: string
  cus: number
  assessment: Assessment
  tier: Tier
  budgetHours: number
  wguUrl: string
  phase: Phase
  sections: Section[]
  rubric: Section[]
  flashcards: Flashcard[]
  links: SavedLink[]
  summary: string
  startedAt?: string
  submittedAt?: string
  passedAt?: string
  examAt?: string
  preScore?: number
  attempts: number
  mentorAsked?: boolean
  notes: string
  tips: string
  gemUrl: string
  notebookUrl: string
}

export interface Settings {
  programStart: string
  weeklyHours: number
  studyDaysPerWeek: number
  cusBefore: number
  totalCus: number
  restDays: string[]
  focusMinutes: number
  breakMinutes: number
  launchAtLogin: boolean
  showInDock: boolean
  ambientVolume: number
  ambientSound: AmbientSound
  chronotype: Chronotype
  icloudBackup: boolean
  /** Hour (0–23) for the evening check-in notification; null turns it off. */
  checkInHour: number | null
}

export type Chronotype = 'lark' | 'bear' | 'owl'

export type AmbientSound = 'off' | 'forest' | 'rain' | 'drone'

export interface YouTubeSettings {
  playlistUrl: string
  apiKey: string
  videos: YouTubeVideo[]
  /** videoId -> course code */
  tags: Record<string, string>
  fetchedAt?: string
}

export interface AppData {
  version: 1
  courses: Course[]
  settings: Settings
  sessions: StudySession[]
  youtube: YouTubeSettings
  dismissed: Record<string, string>
  /** One projected-graduation snapshot per day, for weekly insights. */
  history: ProjectionSnapshot[]
  /** Date -> muscle groups trained that day. */
  workouts: Record<string, MuscleGroup[]>
}

export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Core',
  'Cardio'
] as const
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number]

export const WORKING_PHASES: Phase[] = ['studying', 'test_prep', 'ready']

export const PHASE_LABELS: Record<Phase, string> = {
  not_started: 'Not started',
  studying: 'Studying',
  test_prep: 'Test prep',
  ready: 'Ready',
  submitted: 'Submitted',
  passed: 'Passed'
}

export const TIER_LABELS: Record<Tier, string> = {
  1: 'Quick Sprint',
  2: 'Standard',
  3: 'Heavy Technical',
  4: 'Final Boss'
}

export const TIER_HOURS: Record<Tier, number> = { 1: 12, 2: 25, 3: 50, 4: 60 }
