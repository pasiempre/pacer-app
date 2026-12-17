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
  blockId?: string
  energy?: number
  reflection?: string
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
  /** How many calendar days this class should take. Overrides the budget-hours estimate when set. */
  durationDays?: number
  /** Cohort / course-of-study call link and when it meets. */
  cohortUrl?: string
  cohortMeeting?: string
  /** True for a class the user added themselves, so migrations never try to reseed it. */
  custom?: boolean
  /** Short daily takeaways written in Focus. */
  takeaways?: Takeaway[]
}

export interface Settings {
  replacements?: Partial<Record<AmbientSound, AmbientSound>>
  weeklyPages?: number
  fastStarted?: number
  fastGoalHours?: number
  inbox?: boolean
  processed?: string[]
  layer?: AmbientSound
  layerLevel?: number
  breakSound?: AmbientSound
  evolving?: boolean
  pulse?: boolean
  minimal?: boolean
  openPlaylist?: boolean
  scenes?: {
    name: string
    playlist: string
    options: Pick<
      Settings,
      | 'ambientSound'
      | 'ambientVolume'
      | 'layer'
      | 'layerLevel'
      | 'breakSound'
      | 'breathPattern'
      | 'evolving'
      | 'pulse'
      | 'minimal'
      | 'openPlaylist'
    >
  }[]
  recall?: Record<string, { prompt: string; due: string }>
  journal?: { id: string; date: string; text: string; code?: string }[]
  targetFinish?: string
  plans?: Record<string, number>
  reviews?: Record<string, string>
  workoutGoal?: number
  breathGoal?: number
  hideCards?: string[]
  routines?: { name: string; sets: ExerciseSet[]; groups: MuscleGroup[] }[]
  trayView?: 'auto' | 'today' | 'week' | 'remaining' | 'course' | 'icon'
  quietStart?: number
  quietEnd?: number
  muteAlerts?: boolean
  muteTimers?: boolean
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
  breathPattern: BreathPattern
  chronotype: Chronotype
  icloudBackup: boolean
  /** Hour (0–23) for the evening check-in notification; null turns it off. */
  checkInHour: number | null
  /** Which section of Today opens by default. */
  homeView: HomeView
  macroTargets: MacroTargets
}

export type Chronotype = 'lark' | 'bear' | 'owl'

export type AmbientSound =
  | `local:${string}`
  | 'birds'
  | 'coffee-shop'
  | 'fireplace'
  | 'summer-night'
  | 'stream'
  | 'wind'
  | 'off'
  | 'forest'
  | 'rain'
  | 'drone'
  | 'ocean'
  | 'cafe'
  | 'fire'
  | 'night'

export type BreathPattern = 'box' | '478' | 'wimhof'

export interface BreathSession {
  id: string
  date: string
  pattern: BreathPattern
  minutes: number
  /** Rounds completed, for Wim Hof. */
  rounds?: number
}

export type HomeView = 'reading' | 'all' | 'education' | 'workouts' | 'nutrition'

export interface MacroTargets {
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface Meal {
  id: string
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
}

export interface NutritionEntry {
  source?: 'scan' | 'manual' | 'repeat' | 'Cronometer'
  id: string
  name: string
  calories: number
  protein: number
  carbs: number
  fat: number
  /** A cheat meal or snack outside the plan. */
  cheat?: boolean
}

export interface ExerciseSet {
  id: string
  name: string
  reps: number
  weight: number
  unit: 'lb' | 'kg'
}
export interface WorkoutMeta {
  sets?: ExerciseSet[]
  source?: 'scan' | 'manual'
  calories?: number
  minutes?: number
  note?: string
}

export interface Book {
  readingLog?: Record<string, number>
  finishBy?: string
  id: string
  title: string
  author?: string
  status: 'queued' | 'reading' | 'done'
  pages?: number
  page?: number
}

export interface Takeaway {
  id: string
  date: string
  text: string
}

export interface YouTubeSettings {
  playlistUrl: string
  apiKey: string
  videos: YouTubeVideo[]
  /** videoId -> course code */
  tags: Record<string, string>
  fetchedAt?: string
}

export interface AppData {
  measurements?: Record<string, import('./imports').Measurement>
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
  /** Date -> minutes and a note for that day's training. */
  workoutMeta: Record<string, WorkoutMeta>
  /** Breathing / Recharge sessions, kept off the study total. */
  breathing: BreathSession[]
  /** Saved meals you repeat. */
  meals: Meal[]
  /** Date -> what you ate that day. */
  nutrition: Record<string, NutritionEntry[]>
  /** Optional reading list. */
  books: Book[]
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
