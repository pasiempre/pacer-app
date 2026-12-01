export type Assessment = 'OA' | 'PA'
export type Tier = 1 | 2 | 3 | 4
export type Phase = 'not_started' | 'studying' | 'test_prep' | 'ready' | 'submitted' | 'passed'

export interface Section {
  id: string
  title: string
  done: boolean
  doneAt?: string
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
}

export interface AppData {
  version: 1
  courses: Course[]
  settings: Settings
  dismissed: Record<string, string>
}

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
