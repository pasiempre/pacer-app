import { create } from 'zustand'
import { AppData, Course, Phase, Section, Settings, TIER_HOURS, Tier } from './lib/types'
import { seedData } from './lib/seed'
import { todayISO } from './lib/dates'

export type View = 'dashboard' | 'courses' | 'calendar' | 'settings'

interface State {
  loaded: boolean
  data: AppData
  view: View
  openCode: string | null
  load: () => Promise<void>
  setView: (v: View) => void
  openCourse: (code: string | null) => void
  updateCourse: (code: string, patch: Partial<Course>) => void
  setPhase: (code: string, phase: Phase) => void
  startCourse: (code: string) => void
  passCourse: (code: string) => void
  failAttempt: (code: string) => void
  setTier: (code: string, tier: Tier) => void
  addSections: (code: string, titles: string[]) => void
  toggleSection: (code: string, id: string) => void
  removeSection: (code: string, id: string) => void
  moveCourse: (code: string, dir: -1 | 1) => void
  updateSettings: (patch: Partial<Settings>) => void
  toggleRestDay: (iso: string) => void
  dismiss: (key: string) => void
  markMentorAsked: (code: string) => void
}

const uid = (): string => Math.random().toString(36).slice(2, 10)

export const useStore = create<State>((set, get) => {
  const mapCourse = (code: string, fn: (c: Course) => Course): void =>
    set((s) => ({
      data: { ...s.data, courses: s.data.courses.map((c) => (c.code === code ? fn(c) : c)) }
    }))

  return {
    loaded: false,
    data: seedData(),
    view: 'dashboard',
    openCode: null,

    load: async () => {
      const saved = (await window.api.loadData()) as AppData | null
      if (saved && saved.version === 1) {
        const defaults = seedData()
        set({
          data: { ...defaults, ...saved, settings: { ...defaults.settings, ...saved.settings } },
          loaded: true
        })
      } else {
        set({ loaded: true })
      }
    },

    setView: (view) => set({ view, openCode: null }),
    openCourse: (openCode) => set({ openCode }),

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

    addSections: (code, titles) =>
      mapCourse(code, (c) => ({
        ...c,
        sections: [
          ...c.sections,
          ...titles.map((title) => ({ id: uid(), title, done: false }) as Section)
        ]
      })),

    toggleSection: (code, id) =>
      mapCourse(code, (c) => ({
        ...c,
        sections: c.sections.map((s) =>
          s.id === id ? { ...s, done: !s.done, doneAt: !s.done ? todayISO() : undefined } : s
        )
      })),

    removeSection: (code, id) =>
      mapCourse(code, (c) => ({ ...c, sections: c.sections.filter((s) => s.id !== id) })),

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

    toggleRestDay: (iso) =>
      set((s) => {
        const days = new Set(s.data.settings.restDays)
        if (days.has(iso)) days.delete(iso)
        else days.add(iso)
        return { data: { ...s.data, settings: { ...s.data.settings, restDays: [...days].sort() } } }
      }),

    dismiss: (key) =>
      set((s) => ({ data: { ...s.data, dismissed: { ...s.data.dismissed, [key]: todayISO() } } })),

    markMentorAsked: (code) => {
      get().updateCourse(code, { mentorAsked: true })
    }
  }
})

let saveTimer: ReturnType<typeof setTimeout> | undefined
useStore.subscribe((state, prev) => {
  if (!state.loaded || state.data === prev.data) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => window.api.saveData(state.data), 300)
})
