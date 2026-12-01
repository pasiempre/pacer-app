import { create } from 'zustand'
import { addDays } from 'date-fns'
import {
  AppData,
  Course,
  Flashcard,
  MuscleGroup,
  Phase,
  Section,
  Settings,
  ProjectionSnapshot,
  StudySession,
  TIER_HOURS,
  Tier,
  YouTubeSettings
} from './lib/types'
import { migrate, seedData } from './lib/seed'
import { fromISO, toISODate, todayISO } from './lib/dates'
import { activeCourse } from './lib/pace'
import { FocusKind } from './lib/energy'

export type View = 'dashboard' | 'courses' | 'calendar' | 'insights' | 'settings'
export type ChecklistKind = 'sections' | 'rubric'

export type TimerMode = 'focus' | 'break'
export interface TimerState {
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
  loaded: boolean
  data: AppData
  view: View
  openCode: string | null
  focusOpen: boolean
  focusKind: FocusKind
  timer: TimerState
  load: () => Promise<void>
  setView: (v: View) => void
  openCourse: (code: string | null) => void
  setFocusOpen: (open: boolean, kind?: FocusKind) => void
  setFocusKind: (kind: FocusKind) => void
  recordProjection: (snap: ProjectionSnapshot) => void
  updateCourse: (code: string, patch: Partial<Course>) => void
  setPhase: (code: string, phase: Phase) => void
  startCourse: (code: string) => void
  passCourse: (code: string) => void
  failAttempt: (code: string) => void
  setTier: (code: string, tier: Tier) => void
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
  startTimer: (mode?: TimerMode) => void
  pauseTimer: () => void
  resumeTimer: () => void
  toggleTimer: () => void
  stopTimer: () => void
  tickTimer: () => void
}

const uid = (): string => Math.random().toString(36).slice(2, 10)

const TIMER_KEY = 'pacer:timer'
const idleTimer = (minutes: number): TimerState => ({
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
        get().focusKind === 'review' ? 'review' : 'focus'
      )
      set((s) => ({ timer: { ...s.timer, loggedMs: s.timer.loggedMs + minutes * 60_000 } }))
    }
  }

  return {
    loaded: false,
    data: seedData(),
    view: 'dashboard',
    openCode: null,
    focusOpen: false,
    focusKind: 'focus',
    timer: idleTimer(50),

    load: async () => {
      const saved = (await window.api.loadData()) as AppData | null
      const data = saved && saved.version === 1 ? migrate(saved) : seedData()
      set({ data, loaded: true, timer: restoreTimer() ?? idleTimer(data.settings.focusMinutes) })
    },

    setView: (view) => set({ view, openCode: null }),
    openCourse: (openCode) => set({ openCode }),
    setFocusOpen: (focusOpen, kind) =>
      set((s) => ({ focusOpen, openCode: null, focusKind: kind ?? s.focusKind })),

    setFocusKind: (focusKind) => set({ focusKind }),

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

    startCourse: (code) =>
      mapCourse(code, (c) => ({ ...c, phase: 'studying', startedAt: c.startedAt ?? todayISO() })),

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
      set((s) => ({ data: { ...s.data, settings: { ...s.data.settings, ...patch } } })),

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
              date: date ?? todayISO(),
              minutes,
              source,
              kind,
              startedAt: date ? undefined : new Date(Date.now() - minutes * 60_000).toISOString()
            }
          ]
        }
      })),

    removeSession: (id) =>
      set((s) => ({ data: { ...s.data, sessions: s.data.sessions.filter((x) => x.id !== id) } })),

    startTimer: (mode = 'focus') => {
      const ms = blockMs(mode)
      const code = activeCourse(get().data.courses)?.code ?? null
      set({
        timer: {
          mode,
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
      flushFocus(blockMs(t.mode) - remainingMs)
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
      if (t.status !== 'idle') flushFocus(blockMs(t.mode) - remaining)
      set({ timer: idleTimer(get().data.settings.focusMinutes) })
    },

    tickTimer: () => {
      const t = get().timer
      if (t.status !== 'running' || !t.endsAt || Date.now() < t.endsAt) return
      if (t.mode === 'focus') {
        flushFocus(blockMs('focus'))
        window.api.notify(
          'Focus block done',
          `Nice work. Take a ${get().data.settings.breakMinutes}-minute break.`
        )
        get().startTimer('break')
      } else {
        window.api.notify('Break is over', 'Ready for the next focus block?')
        set((s) => ({
          timer: { ...idleTimer(s.data.settings.focusMinutes), code: t.code },
          focusKind: s.focusKind === 'recharge' ? 'focus' : s.focusKind
        }))
      }
    }
  }
})

let saveTimer: ReturnType<typeof setTimeout> | undefined
useStore.subscribe((state, prev) => {
  if (state.timer !== prev.timer) localStorage.setItem(TIMER_KEY, JSON.stringify(state.timer))
  if (!state.loaded || state.data === prev.data) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => window.api.saveData(state.data), 300)
})
