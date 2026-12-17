import { AppData, Assessment, Course, TIER_HOURS, Tier } from './types'
import { SUMMARIES } from './summaries'

type SeedRow = [
  code: string,
  name: string,
  cus: number,
  assessment: Assessment,
  tier: Tier,
  id: string,
  tips?: string
]

const ROWS: SeedRow[] = [
  ['D199', 'Introduction to Physical and Human Geography', 3, 'PA', 2, '36920019'],
  [
    'D335',
    'Introduction to Programming in Python',
    3,
    'OA',
    2,
    '37380022',
    'The zyBooks OA grades output formatting strictly: match spacing, punctuation, and newlines exactly.'
  ],
  ['D276', 'Web Development Foundations', 3, 'PA', 1, '37940018'],
  ['D428', 'Design Thinking for Business', 3, 'PA', 1, '28380012'],
  ['D269', 'Composition: Writing with a Strategy', 3, 'PA', 1, '31000018'],
  ['D268', 'Introduction to Communication: Connecting with Others', 3, 'PA', 1, '29800018'],
  ['D333', 'Ethics in Technology', 3, 'PA', 1, '38680018'],
  ['C683', 'Natural Science Lab', 2, 'PA', 1, '42200019'],
  ['D386', 'Hardware and Operating Systems Essentials', 3, 'OA', 2, '34740018'],
  ['D197', 'Version Control', 1, 'PA', 1, '32820017'],
  [
    'D246',
    'Influential Communication through Visual Design and Storytelling',
    3,
    'PA',
    1,
    '40340019'
  ],
  ['D315', 'Network and Security - Foundations', 3, 'OA', 2, '31080017'],
  [
    'D282',
    'Cloud Foundations',
    3,
    'OA',
    3,
    '38740020',
    'Your flagged hurdle. Start the pre-assessment early to see where the gaps are.'
  ],
  ['D372', 'Introduction to Systems Thinking', 3, 'PA', 1, '26580014'],
  ['D494', 'Data and Information Governance', 2, 'PA', 2, '30400017'],
  ['D492', 'Data Analytics - Applications', 4, 'OA', 2, '40720019'],
  ['D493', 'Scripting and Programming - Applications', 3, 'PA', 2, '42360019'],
  ['C949', 'Data Structures and Algorithms I', 4, 'OA', 3, '40160025'],
  ['C721', 'Change Management', 3, 'PA', 1, '29120012'],
  ['D420', 'Discrete Math: Logic', 1, 'OA', 2, '40240019'],
  ['D421', 'Discrete Math: Functions and Relations', 1, 'OA', 2, '40240020'],
  ['C963', 'American Politics and the US Constitution', 3, 'PA', 2, '38680020'],
  [
    'D324',
    'Business of IT - Project Management',
    4,
    'OA',
    3,
    '42580019',
    'May be a third-party certification exam (CompTIA Project+). Check the course page and request the voucher early.'
  ],
  ['D495', 'Big Data Foundations', 4, 'PA', 2, '38000018'],
  ['D496', 'Introduction to Data Science', 4, 'PA', 3, '34220018'],
  ['D497', 'Data Wrangling', 3, 'PA', 3, '34220019'],
  ['D498', 'Data Analysis with R', 2, 'PA', 3, '34200018'],
  ['D499', 'Machine Learning', 3, 'PA', 4, '34200019'],
  ['D500', 'Data Visualization', 2, 'PA', 2, '30100017'],
  ['D501', 'Machine Learning DevOps', 2, 'PA', 4, '34240018'],
  ['D502', 'Data Analytics Capstone', 4, 'PA', 4, '29920018']
]

export function seedCourses(): Course[] {
  return ROWS.map(([code, name, cus, assessment, tier, id, tips]) => ({
    code,
    name,
    cus,
    assessment,
    tier,
    budgetHours: TIER_HOURS[tier],
    wguUrl: `https://my.wgu.edu/courses/course/${id}`,
    phase: 'not_started',
    sections: [],
    rubric: [],
    flashcards: [],
    links: [],
    summary: SUMMARIES[code] ?? '',
    attempts: 0,
    notes: '',
    tips: tips ?? '',
    gemUrl: '',
    notebookUrl: ''
  }))
}

export function seedData(): AppData {
  return {
    version: 1,
    courses: seedCourses(),
    settings: {
      programStart: '2026-12-01',
      weeklyHours: 40,
      studyDaysPerWeek: 6,
      cusBefore: 34,
      totalCus: 122,
      restDays: [],
      focusMinutes: 50,
      breakMinutes: 10,
      launchAtLogin: true,
      showInDock: true,
      ambientVolume: 0.4,
      ambientSound: 'forest',
      breathPattern: 'box',
      chronotype: 'bear',
      icloudBackup: false,
      checkInHour: 20,
      homeView: 'all',
      macroTargets: { calories: 2200, protein: 170, carbs: 220, fat: 70 }
    },
    sessions: [],
    youtube: { playlistUrl: '', apiKey: '', videos: [], tags: {} },
    dismissed: {},
    history: [],
    workouts: {},
    workoutMeta: {},
    breathing: [],
    meals: [],
    nutrition: {},
    books: []
  }
}

/** Fills in fields added after the data file was first created. */
export function migrate(saved: AppData): AppData {
  const defaults = seedData()
  const seedByCode = new Map(defaults.courses.map((c) => [c.code, c]))
  return {
    ...defaults,
    ...saved,
    settings: { ...defaults.settings, ...saved.settings },
    youtube: { ...defaults.youtube, ...saved.youtube },
    sessions: saved.sessions ?? [],
    history: saved.history ?? [],
    workouts: saved.workouts ?? {},
    workoutMeta: saved.workoutMeta ?? {},
    breathing: saved.breathing ?? [],
    meals: saved.meals ?? [],
    nutrition: saved.nutrition ?? {},
    books: saved.books ?? [],
    courses: saved.courses.map((c) => {
      const seed = seedByCode.get(c.code)
      return {
        ...c,
        rubric: c.rubric ?? [],
        flashcards: c.flashcards ?? [],
        links: c.links ?? [],
        summary: c.summary ?? seed?.summary ?? ''
      }
    })
  }
}
