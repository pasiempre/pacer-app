import { muted } from './lib/tracking'
import { create } from 'zustand'
import { addDays } from 'date-fns'
import {
  AppData,
  Assessment,
  Book,
  BreathPattern,
  Course,
  Flashcard,
  Meal,
  MuscleGroup,
  NutritionEntry,
  Phase,
  Section,
  Settings,
  ProjectionSnapshot,
  StudySession,
  TIER_HOURS,
  Tier,
  WorkoutMeta,
  YouTubeSettings
} from './lib/types'
import { migrate, seedData } from './lib/seed'
import { fromISO, toISODate, todayISO } from './lib/dates'
import { activeCourse } from './lib/pace'
import { FocusKind, wimHofRounds } from './lib/energy'

export type View = 'journal' | 'dashboard' | 'courses' | 'calendar' | 'insights' | 'settings'
export type ChecklistKind = 'sections' | 'rubric'
/** Window shell: the full app, a small always-on-top timer, or a mid-size companion. */
export type WindowMode = 'normal' | 'mini' | 'compact'

export type TimerMode = 'focus' | 'break'
export interface TimerState {
  blockId?: string
  durationMs: number
  kind: FocusKind
  mode: TimerMode
  status: 'idle' | 'running' | 'paused'
  /** Epoch ms when the current block ends (running only). */
  endsAt: number | null
  /** Ms left when paused or idle. */
  remainingMs: number
  /** Ms of focus already logged for the current block, so stopping early logs only the rest. */
  loggedMs: number
  code: string | null
}

const BOX_INTERVAL_DAYS = [0, 1, 2, 4, 8, 16]

interface State {
  studioOpen?: boolean
  soundFolder?: NonNullable<Awaited<ReturnType<typeof window.api.soundFolder>>>
  folderError?: string
  soundError?: string
  loadError?: string
  saveError?: boolean
  resetPlan: () => void
  loaded: boolean
  data: AppData
  checkInId?: string
  calendarDate?: string
  openDay: (date: string) => void
  view: View
  openCode: string | null
  playlistOpen?: boolean
  focusOpen: boolean
  focusKind: FocusKind
  windowMode: WindowMode
  timer: TimerState
  load: (recover?: boolean) => Promise<void>
  setView: (v: View) => void
  setWindowMode: (mode: WindowMode) => void
  openCourse: (code: string | null) => void
  setFocusOpen: (open: boolean, kind?: FocusKind) => void
  setFocusKind: (kind: FocusKind) => void
  /** Changes the focus mode without ever starting the clock, stopping a block that no longer fits. */
  switchFocusKind: (kind: FocusKind) => void
  recordProjection: (snap: ProjectionSnapshot) => void
  updateCourse: (code: string, patch: Partial<Course>) => void
  setPhase: (code: string, phase: Phase) => void
  startCourse: (code: string) => void
  passCourse: (code: string) => void
  failAttempt: (code: string) => void
  setTier: (code: string, tier: Tier) => void
  addCourse: (c: {
    code: string
    name: string
    cus: number
    assessment: Assessment
    tier: Tier
  }) => void
  removeCourse: (code: string) => void
  setSectionCount: (code: string, n: number) => void
  addItems: (code: string, kind: ChecklistKind, titles: string[]) => void
  toggleItem: (code: string, kind: ChecklistKind, id: string) => void
  removeItem: (code: string, kind: ChecklistKind, id: string) => void
  addCards: (code: string, cards: { front: string; back: string }[]) => void
  gradeCard: (code: string, id: string, remembered: boolean) => void
  removeCard: (code: string, id: string) => void
  addLink: (code: string, title: string, url: string) => void
  removeLink: (code: string, id: string) => void
  moveCourse: (code: string, dir: -1 | 1) => void
  updateSettings: (patch: Partial<Settings>) => void
  updateYouTube: (patch: Partial<YouTubeSettings>) => void
  toggleRestDay: (iso: string) => void
  setRestDay: (iso: string, rest: boolean) => void
  toggleWorkout: (iso: string, group: MuscleGroup) => void
  setWorkoutMeta: (iso: string, patch: WorkoutMeta) => void
  addMeal: (meal: Omit<Meal, 'id'>) => void
  removeMeal: (id: string) => void
  logNutrition: (iso: string, entry: Omit<NutritionEntry, 'id'>) => void
  removeNutrition: (iso: string, id: string) => void
  addBook: (title: string, author?: string) => void
  updateBook: (id: string, patch: Partial<Book>) => void
  removeBook: (id: string) => void
  addTakeaway: (code: string, text: string) => void
  removeTakeaway: (code: string, id: string) => void
  dismiss: (key: string) => void
  markMentorAsked: (code: string) => void
  logMinutes: (
    code: string | null,
    minutes: number,
    source: StudySession['source'],
    date?: string,
    kind?: StudySession['kind']
  ) => void
  removeSession: (id: string) => void
  logBreathing: (pattern: BreathPattern, minutes: number, rounds?: number) => void
  startTimer: (mode?: TimerMode, minutes?: number) => void
  pauseTimer: () => void
  resumeTimer: () => void
  toggleTimer: () => void
  stopTimer: () => void
  tickTimer: () => void
}

const uid = (): string => Math.random().toString(36).slice(2, 10)

const TIMER_KEY = 'pacer:timer'
const idleTimer = (minutes: number): TimerState => ({
  durationMs: minutes * 60000,
  kind: 'focus',
  mode: 'focus',
  status: 'idle',
  endsAt: null,
  remainingMs: minutes * 60_000,
  loggedMs: 0,
  code: null
})

function restoreTimer(): TimerState | null {
  try {
    const t = JSON.parse(localStorage.getItem(TIMER_KEY) ?? 'null') as TimerState | null
    return t && typeof t.remainingMs === 'number' ? t : null
  } catch {
    return null
  }
}

export const useStore = create<State>((set, get) => {
  const mapCourse = (code: string, fn: (c: Course) => Course): void =>
    set((s) => ({
      data: { ...s.data, courses: s.data.courses.map((c) => (c.code === code ? fn(c) : c)) }
    }))

  const blockMs = (mode: TimerMode): number =>
    (mode === 'focus' ? get().data.settings.focusMinutes : get().data.settings.breakMinutes) *
    60_000

  /** Logs focus time not yet logged for the current block. */
  const flushFocus = (elapsedMs: number): void => {
    const t = get().timer
    if (t.mode !== 'focus') return
    const minutes = Math.floor((elapsedMs - t.loggedMs) / 60_000)
    if (minutes >= 1) {
      get().logMinutes(
        t.code,
        minutes,
        'timer',
        undefined,
        t.kind === 'review' ? 'review' : 'focus'
      )
      set((s) => ({ timer: { ...s.timer, loggedMs: s.timer.loggedMs + minutes * 60_000 } }))
    }
  }

  /** Records a finished Recharge break as a breathing session (kept off the study total). */
  const logBreak = (elapsedMs: number): void => {
    const minutes = Math.floor(elapsedMs / 60_000)
    if (minutes < 1) return
    const pattern = get().data.settings.breathPattern
    get().logBreathing(
      pattern,
      minutes,
      pattern === 'wimhof' ? wimHofRounds(elapsedMs / 1000) : undefined
    )
  }

  return {
    loaded: false,
    data: seedData(),
    view: 'dashboard',
    openCode: null,
    focusOpen: false,
    focusKind: 'focus',
    windowMode: 'normal',
    timer: idleTimer(50),

    resetPlan: () => {
      const data = seedData()
      set({
        data,
        checkInId: undefined,
        calendarDate: undefined,
        playlistOpen: undefined,
        timer: idleTimer(data.settings.focusMinutes),
        focusKind: 'focus',
        focusOpen: false,
        openCode: null,
        view: 'dashboard'
      })
    },
    load: async (recover = false) => {
      if (get().loaded || loading) return
      loading = true
      try {
        const windowMode = await window.api.windowMode()
        const saved = (await (recover ? window.api.recoverData() : window.api.loadData())) as
          (AppData & { runningBlock?: TimerState }) | null
        if (recover && !saved) return
        if (saved && (saved.version !== 1 || !Array.isArray(saved.courses) || !saved.settings))
          throw Error()
        const { runningBlock, ...records } = saved ?? { ...seedData(), runningBlock: undefined }
        const data = migrate(records)
        if (
          (data.settings.journal !== undefined &&
            (!Array.isArray(data.settings.journal) ||
              data.settings.journal.some(
                (n) =>
                  typeof n?.text !== 'string' ||
                  typeof n.date !== 'string' ||
                  !Number.isFinite(fromISO(n.date).getTime())
              ))) ||
          ![
            data.sessions,
            data.history,
            data.books,
            data.meals,
            data.breathing,
            data.settings.restDays
          ].every(Array.isArray) ||
          ![data.nutrition, data.workouts, data.workoutMeta, data.settings].every(
            (x) => x && typeof x === 'object' && !Array.isArray(x)
          ) ||
          ![
            data.settings.focusMinutes,
            data.settings.breakMinutes,
            data.settings.studyDaysPerWeek,
            data.settings.weeklyHours
          ].every((n) => Number.isFinite(n) && n > 0) ||
          Object.values(data.nutrition).some(
            (rows) =>
              !Array.isArray(rows) || rows.some((row) => !row || !Number.isFinite(row.calories))
          ) ||
          Object.values(data.workouts).some((groups) => !Array.isArray(groups)) ||
          Object.values(data.workoutMeta).some(
            (w) => !w || (w.sets !== undefined && !Array.isArray(w.sets))
          ) ||
          data.breathing.some((b) => !Number.isFinite(b.minutes)) ||
          data.sessions.some((x) => !Number.isFinite(x.minutes) || typeof x.date !== 'string') ||
          data.courses.some((c) => typeof c.code !== 'string' || !Array.isArray(c.sections))
        )
          throw Error()
        const old = recover ? null : (runningBlock ?? (saved ? restoreTimer() : null))
        let timer = idleTimer(data.settings.focusMinutes)
        if (old && old.status !== 'idle') {
          const durationMs =
            old.durationMs ??
            (old.mode === 'focus' ? data.settings.focusMinutes : data.settings.breakMinutes) * 60000
          if (
            !['paused', 'running'].includes(old.status) ||
            !['focus', 'break'].includes(old.mode) ||
            !(durationMs > 0) ||
            !Number.isFinite(durationMs) ||
            (old.kind !== undefined && !['focus', 'review', 'recharge'].includes(old.kind)) ||
            old.loggedMs < 0 ||
            old.loggedMs > durationMs ||
            old.remainingMs < 0 ||
            !Number.isFinite(old.remainingMs) ||
            !Number.isFinite(old.loggedMs) ||
            (old.status === 'running' && !Number.isFinite(old.endsAt))
          )
            throw Error()
          timer = { ...old, blockId: old.blockId ?? uid(), durationMs, kind: old.kind ?? 'focus' }
        }
        set({ windowMode, data, loaded: true, loadError: undefined, timer, focusKind: timer.kind })
      } catch {
        void window.api.setWindowMode('normal')
        set({
          loadError:
            'Pacer could not read this plan. Check the file version or restore a copy from the backups folder beside pacer-data.json, then retry. Saving is paused.'
        })
      } finally {
        loading = false
      }
    },

    openDay: (calendarDate) =>
      set({ view: 'calendar', calendarDate, openCode: null, focusOpen: false }),
    setView: (view) => set({ view, openCode: null, calendarDate: undefined }),
    setWindowMode: (windowMode) => {
      const root = document.documentElement
      root.classList.add('changing-mode')
      void window.api
        .setWindowMode(windowMode)
        .then(() => set({ windowMode }))
        .finally(() => setTimeout(() => root.classList.remove('changing-mode'), 220))
    },
    openCourse: (openCode) => set({ openCode }),
    setFocusOpen: (focusOpen, kind) => {
      if (kind && get().timer.status === 'idle') get().switchFocusKind(kind)
      set({ focusOpen, openCode: null, ...(!focusOpen ? { playlistOpen: undefined } : {}) })
    },

    setFocusKind: (kind) => get().switchFocusKind(kind),

    switchFocusKind: (kind) => {
      const t = get().timer
      const onBreak = t.mode === 'break' && t.status !== 'idle'
      if (kind !== t.kind && t.mode === 'focus' && t.status !== 'idle') get().stopTimer()
      else if (kind !== 'recharge' && onBreak) get().stopTimer()
      set({ focusKind: kind })
    },

    recordProjection: (snap) =>
      set((s) => ({
        data: {
          ...s.data,
          history: [...s.data.history.filter((h) => h.date !== snap.date), snap].slice(-400)
        }
      })),

    updateCourse: (code, patch) => mapCourse(code, (c) => ({ ...c, ...patch })),

    setPhase: (code, phase) =>
      mapCourse(code, (c) => ({
        ...c,
        phase,
        submittedAt: phase === 'submitted' ? todayISO() : c.submittedAt,
        mentorAsked: phase === 'submitted' ? false : c.mentorAsked
      })),

    startCourse: (code) => {
      if (!activeCourse(get().data.courses))
        mapCourse(code, (c) => ({ ...c, phase: 'studying', startedAt: c.startedAt ?? todayISO() }))
    },

    passCourse: (code) =>
      mapCourse(code, (c) => ({
        ...c,
        phase: 'passed',
        passedAt: todayISO(),
        attempts: c.attempts + 1,
        mentorAsked: true
      })),

    failAttempt: (code) =>
      mapCourse(code, (c) => ({
        ...c,
        phase: 'test_prep',
        attempts: c.attempts + 1,
        examAt: undefined
      })),

    setTier: (code, tier) =>
      mapCourse(code, (c) => ({ ...c, tier, budgetHours: TIER_HOURS[tier] })),

    addCourse: ({ code, name, cus, assessment, tier }) =>
      set((s) => {
        const trimmed = code.trim().toUpperCase()
        if (!trimmed || s.data.courses.some((c) => c.code === trimmed)) return s
        const course: Course = {
          code: trimmed,
          name: name.trim() || trimmed,
          cus,
          assessment,
          tier,
          budgetHours: TIER_HOURS[tier],
          wguUrl: '',
          phase: 'not_started',
          sections: [],
          rubric: [],
          flashcards: [],
          links: [],
          summary: '',
          attempts: 0,
          notes: '',
          tips: '',
          gemUrl: '',
          notebookUrl: '',
          custom: true
        }
        return { data: { ...s.data, courses: [...s.data.courses, course] } }
      }),

    removeCourse: (code) =>
      set((s) => ({
        openCode: s.openCode === code ? null : s.openCode,
        data: {
          ...s.data,
          courses: s.data.courses.filter((c) => c.code !== code)
        }
      })),

    setSectionCount: (code, n) =>
      mapCourse(code, (c) => {
        const count = Math.max(0, Math.min(60, Math.floor(n)))
        const next: Section[] = []
        for (let i = 0; i < count; i++)
          next.push(c.sections[i] ?? { id: uid(), title: `Section ${i + 1}`, done: false })
        return { ...c, sections: next }
      }),

    addItems: (code, kind, titles) =>
      mapCourse(code, (c) => ({
        ...c,
        [kind]: [
          ...c[kind],
          ...titles.map((title) => ({ id: uid(), title, done: false }) as Section)
        ]
      })),

    toggleItem: (code, kind, id) =>
      mapCourse(code, (c) => ({
        ...c,
        [kind]: c[kind].map((s) =>
          s.id === id ? { ...s, done: !s.done, doneAt: !s.done ? todayISO() : undefined } : s
        )
      })),

    removeItem: (code, kind, id) =>
      mapCourse(code, (c) => ({ ...c, [kind]: c[kind].filter((s) => s.id !== id) })),

    addCards: (code, cards) =>
      mapCourse(code, (c) => ({
        ...c,
        flashcards: [
          ...c.flashcards,
          ...cards.map(
            (x) =>
              ({ id: uid(), front: x.front, back: x.back, box: 1, due: todayISO() }) as Flashcard
          )
        ]
      })),

    gradeCard: (code, id, remembered) =>
      mapCourse(code, (c) => ({
        ...c,
        flashcards: c.flashcards.map((f) => {
          if (f.id !== id) return f
          const box = remembered ? Math.min(5, f.box + 1) : 1
          return { ...f, box, due: toISODate(addDays(fromISO(todayISO()), BOX_INTERVAL_DAYS[box])) }
        })
      })),

    removeCard: (code, id) =>
      mapCourse(code, (c) => ({ ...c, flashcards: c.flashcards.filter((f) => f.id !== id) })),

    addLink: (code, title, url) =>
      mapCourse(code, (c) => ({
        ...c,
        links: [...c.links, { id: uid(), title: title || url, url }]
      })),

    removeLink: (code, id) =>
      mapCourse(code, (c) => ({ ...c, links: c.links.filter((l) => l.id !== id) })),

    moveCourse: (code, dir) =>
      set((s) => {
        const list = [...s.data.courses]
        const i = list.findIndex((c) => c.code === code)
        const j = i + dir
        if (i < 0 || j < 0 || j >= list.length) return s
        ;[list[i], list[j]] = [list[j], list[i]]
        return { data: { ...s.data, courses: list } }
      }),

    updateSettings: (patch) =>
      set((s) => ({
        ...(patch.focusMinutes && s.timer.status === 'idle'
          ? { timer: idleTimer(patch.focusMinutes) }
          : {}),
        data: { ...s.data, settings: { ...s.data.settings, ...patch } }
      })),

    updateYouTube: (patch) =>
      set((s) => ({ data: { ...s.data, youtube: { ...s.data.youtube, ...patch } } })),

    toggleRestDay: (iso) =>
      set((s) => {
        const days = new Set(s.data.settings.restDays)
        if (days.has(iso)) days.delete(iso)
        else days.add(iso)
        return { data: { ...s.data, settings: { ...s.data.settings, restDays: [...days].sort() } } }
      }),

    setRestDay: (iso, rest) => {
      if (get().data.settings.restDays.includes(iso) !== rest) get().toggleRestDay(iso)
    },

    toggleWorkout: (iso, group) =>
      set((s) => {
        const cur = s.data.workouts[iso] ?? []
        const next = cur.includes(group) ? cur.filter((g) => g !== group) : [...cur, group]
        const workouts = { ...s.data.workouts }
        if (next.length) workouts[iso] = next
        else delete workouts[iso]
        return { data: { ...s.data, workouts } }
      }),

    setWorkoutMeta: (iso, patch) =>
      set((s) => {
        const meta = { ...s.data.workoutMeta }
        const next = { ...meta[iso], ...patch }
        if (next.minutes || next.note || next.sets?.length || next.calories) meta[iso] = next
        else delete meta[iso]
        return { data: { ...s.data, workoutMeta: meta } }
      }),

    addMeal: (meal) =>
      set((s) => ({ data: { ...s.data, meals: [...s.data.meals, { id: uid(), ...meal }] } })),

    removeMeal: (id) =>
      set((s) => ({ data: { ...s.data, meals: s.data.meals.filter((m) => m.id !== id) } })),

    logNutrition: (iso, entry) =>
      set((s) => {
        const nutrition = { ...s.data.nutrition }
        nutrition[iso] = [...(nutrition[iso] ?? []), { id: uid(), ...entry }]
        return { data: { ...s.data, nutrition } }
      }),

    removeNutrition: (iso, id) =>
      set((s) => {
        const nutrition = { ...s.data.nutrition }
        const next = (nutrition[iso] ?? []).filter((e) => e.id !== id)
        if (next.length) nutrition[iso] = next
        else delete nutrition[iso]
        return { data: { ...s.data, nutrition } }
      }),

    addBook: (title, author) =>
      set((s) => ({
        data: {
          ...s.data,
          books: [...s.data.books, { id: uid(), title, author, status: 'queued' }]
        }
      })),

    updateBook: (id, patch) =>
      set((s) => ({
        data: { ...s.data, books: s.data.books.map((b) => (b.id === id ? { ...b, ...patch } : b)) }
      })),

    removeBook: (id) =>
      set((s) => ({ data: { ...s.data, books: s.data.books.filter((b) => b.id !== id) } })),

    addTakeaway: (code, text) =>
      mapCourse(code, (c) => ({
        ...c,
        takeaways: [...(c.takeaways ?? []), { id: uid(), date: todayISO(), text }]
      })),

    removeTakeaway: (code, id) =>
      mapCourse(code, (c) => ({
        ...c,
        takeaways: (c.takeaways ?? []).filter((t) => t.id !== id)
      })),

    dismiss: (key) =>
      set((s) => ({ data: { ...s.data, dismissed: { ...s.data.dismissed, [key]: todayISO() } } })),

    markMentorAsked: (code) => get().updateCourse(code, { mentorAsked: true }),

    logMinutes: (code, minutes, source, date, kind = 'focus') =>
      set((s) => ({
        data: {
          ...s.data,
          sessions: [
            ...s.data.sessions,
            {
              id: uid(),
              code,
              blockId: source === 'timer' ? s.timer.blockId : undefined,
              date:
                date ??
                (source === 'timer' && s.timer.endsAt
                  ? toISODate(new Date(Math.min(Date.now(), s.timer.endsAt - 1)))
                  : todayISO()),
              minutes,
              source,
              kind,
              startedAt: date
                ? undefined
                : new Date(
                    (source === 'timer' && s.timer.endsAt
                      ? Math.min(Date.now(), s.timer.endsAt)
                      : Date.now()) -
                      minutes * 60_000
                  ).toISOString()
            }
          ]
        }
      })),

    removeSession: (id) =>
      set((s) => ({ data: { ...s.data, sessions: s.data.sessions.filter((x) => x.id !== id) } })),

    logBreathing: (pattern, minutes, rounds) =>
      set((s) => ({
        data: {
          ...s.data,
          breathing: [
            ...s.data.breathing,
            { id: uid(), date: todayISO(), pattern, minutes, rounds }
          ]
        }
      })),

    startTimer: (mode = 'focus', minutes) => {
      if (get().timer.status !== 'idle') get().stopTimer()
      if (mode === 'focus' && get().focusKind === 'recharge') set({ focusKind: 'focus' })
      const ms =
        mode === 'focus' && minutes && Number.isInteger(minutes) && minutes > 0 && minutes <= 180
          ? minutes * 60000
          : blockMs(mode)
      const code = activeCourse(get().data.courses)?.code ?? null
      set({
        ...(mode === 'focus' ? { checkInId: undefined } : {}),
        timer: {
          mode,
          blockId: uid(),
          durationMs: ms,
          kind: get().focusKind,
          status: 'running',
          endsAt: Date.now() + ms,
          remainingMs: ms,
          loggedMs: 0,
          code
        }
      })
    },

    pauseTimer: () => {
      const t = get().timer
      if (t.status !== 'running' || !t.endsAt) return
      const remainingMs = Math.max(0, t.endsAt - Date.now())
      flushFocus(t.durationMs - remainingMs)
      set((s) => ({ timer: { ...s.timer, status: 'paused', endsAt: null, remainingMs } }))
    },

    resumeTimer: () =>
      set((s) => ({
        timer: { ...s.timer, status: 'running', endsAt: Date.now() + s.timer.remainingMs }
      })),

    toggleTimer: () => {
      const t = get().timer
      if (t.status === 'running') get().pauseTimer()
      else if (t.status === 'paused') get().resumeTimer()
      else get().startTimer(get().focusKind === 'recharge' ? 'break' : 'focus')
    },

    stopTimer: () => {
      const t = get().timer
      const remaining =
        t.status === 'running' && t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.remainingMs
      if (t.status !== 'idle') {
        const elapsedMs = t.durationMs - remaining
        if (t.mode === 'focus') {
          flushFocus(elapsedMs)
          const last = get().data.sessions.at(-1)
          if (t.blockId && last?.blockId === t.blockId) set({ checkInId: last.id })
        } else if (t.kind === 'recharge') logBreak(elapsedMs)
      }
      set({ timer: idleTimer(get().data.settings.focusMinutes) })
    },

    tickTimer: () => {
      const t = get().timer
      if (t.status !== 'running' || !t.endsAt || Date.now() < t.endsAt) return
      if (t.mode === 'focus') {
        flushFocus(t.durationMs)
        if (!muted(get().data.settings, true))
          window.api.notify(
            'Focus block done',
            `Nice work. Take a ${get().data.settings.breakMinutes}-minute break.`,
            'focus'
          )
        get().startTimer('break')
      } else {
        if (t.kind === 'recharge') logBreak(t.durationMs)
        if (!muted(get().data.settings, true))
          window.api.notify('Break is over', 'Ready for the next focus block?', 'focus')
        set((s) => ({
          timer: idleTimer(s.data.settings.focusMinutes),
          focusKind: s.focusKind === 'recharge' ? 'focus' : s.focusKind
        }))
      }
    }
  }
})

let loading = false
let queued = false
let revision = 0
export function persist(): void {
  if (queued || !useStore.getState().loaded) return
  queued = true
  queueMicrotask(async () => {
    queued = false
    const id = ++revision
    const { data, timer } = useStore.getState()
    try {
      await window.api.saveData({ ...data, runningBlock: timer })
      localStorage.removeItem(TIMER_KEY)
      if (id === revision && useStore.getState().saveError) useStore.setState({ saveError: false })
    } catch {
      if (id === revision) useStore.setState({ saveError: true })
    }
  })
}
useStore.subscribe((state, prev) => {
  if (state.data !== prev.data || state.timer !== prev.timer) persist()
})
