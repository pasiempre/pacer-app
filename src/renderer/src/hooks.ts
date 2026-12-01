import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from './store'
import { activeCourse, project, Projection } from './lib/pace'
import { computeAlerts, PacerAlert } from './lib/alerts'
import { fmtLong, fromISO, toISODate, todayISO } from './lib/dates'
import { EnergyPhase, FocusKind, hourOf, isRising, phaseAt } from './lib/energy'
import { TrayPanelData } from './lib/trayPanel'
import { format } from 'date-fns'
import { fmtHours, HoursSummary, summarizeHours } from './lib/hours'

/** Re-renders when the calendar day changes so projections roll forward on their own. */
export function useToday(): Date {
  const [iso, setIso] = useState(todayISO())
  useEffect(() => {
    const id = setInterval(() => setIso(todayISO()), 60_000)
    return () => clearInterval(id)
  }, [])
  return useMemo(() => fromISO(iso), [iso])
}

export function useProjection(): Projection {
  const data = useStore((s) => s.data)
  const now = useToday()
  return useMemo(() => project(data, now), [data, now])
}

export function useHours(): HoursSummary {
  const data = useStore((s) => s.data)
  const now = useToday()
  return useMemo(() => summarizeHours(data, now), [data, now])
}

export function useAlerts(): PacerAlert[] {
  const data = useStore((s) => s.data)
  const p = useProjection()
  const h = useHours()
  return useMemo(() => computeAlerts(data, p, h), [data, p, h])
}

/** Milliseconds left on the timer, updated a few times a second while it runs. */
export function useTimerRemaining(): number {
  const timer = useStore((s) => s.timer)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (timer.status !== 'running') return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [timer.status])
  return timer.status === 'running' && timer.endsAt
    ? Math.max(0, timer.endsAt - now)
    : timer.remainingMs
}

export const fmtClock = (ms: number): string => {
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

const NOTIFIED_KEY = 'pacer:notified'

/** Sends a macOS notification the first time each alert appears on a given day. */
export function useAlertNotifications(alerts: PacerAlert[]): void {
  useEffect(() => {
    const day = todayISO()
    const seen: Record<string, string> = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '{}')
    let changed = false
    for (const a of alerts) {
      if (seen[a.key] === day || (!a.daily && seen[a.key])) continue
      window.api.notify(a.title, a.body)
      seen[a.key] = day
      changed = true
    }
    if (changed) localStorage.setItem(NOTIFIED_KEY, JSON.stringify(seen))
  }, [alerts])
}

/**
 * Draws the menu bar ring as a template image: macOS tints it to match a light or dark menu bar,
 * so only alpha matters. The faint track is today's target, the solid arc is progress.
 */
function drawTrayRing(progress: number, running: boolean, paused: boolean): string {
  const size = 36
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const c = size / 2
  const r = 12.5
  ctx.lineCap = 'round'
  ctx.lineWidth = 3.5
  ctx.strokeStyle = 'rgba(0,0,0,0.28)'
  ctx.beginPath()
  ctx.arc(c, c, r, 0, Math.PI * 2)
  ctx.stroke()
  if (progress > 0) {
    ctx.strokeStyle = '#000'
    ctx.beginPath()
    ctx.arc(c, c, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress))
    ctx.stroke()
  }
  ctx.fillStyle = '#000'
  if (paused) {
    ctx.fillRect(c - 4, c - 4.5, 2.6, 9)
    ctx.fillRect(c + 1.4, c - 4.5, 2.6, 9)
  } else if (running) {
    ctx.beginPath()
    ctx.arc(c, c, 4.5, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas.toDataURL('image/png')
}

/** Keeps the menu bar icon, title, panel, and right-click menu in sync with the app. */
export function useTraySync(): void {
  const data = useStore((s) => s.data)
  const timer = useStore((s) => s.timer)
  const p = useProjection()
  const h = useHours()
  const energy = useEnergyPhase()
  const remaining = useTimerRemaining()
  const last = useRef('')

  const clock = fmtClock(remaining)
  const active = activeCourse(data.courses)
  const item = active ? p.items[active.code] : undefined
  const weekDone = !h.isRestDay && h.todayTarget === 0
  const dayProgress =
    h.todayTarget > 0 ? h.todayHours / h.todayTarget : h.todayHours > 0 || weekDone ? 1 : 0
  const blockMs =
    (timer.mode === 'focus' ? data.settings.focusMinutes : data.settings.breakMinutes) * 60_000
  const blockProgress = timer.status === 'idle' ? 0 : 1 - remaining / blockMs
  const todayIso = toISODate(new Date())

  useEffect(() => {
    const timerOn = timer.status !== 'idle'
    const title = timerOn
      ? `${timer.mode === 'break' ? 'Break ' : ''}${clock}`
      : h.isRestDay
        ? 'Rest'
        : weekDone
          ? `${fmtHours(h.todayHours)}h ✓`
          : `${fmtHours(h.todayHours)} / ${fmtHours(h.todayTarget)}h`

    const panel: TrayPanelData = {
      date: format(new Date(), 'EEEE, MMM d'),
      phase: energy.phase.name,
      rising: energy.rising,
      suggested: energy.phase.mode,
      todayHours: h.todayHours,
      todayTarget: h.todayTarget,
      isRest: h.isRestDay,
      weekDone,
      weekHours: h.weekHours,
      weekTarget: h.weekTarget,
      streak: h.streak,
      timer: { status: timer.status, mode: timer.mode, clock, progress: blockProgress },
      course:
        active && item
          ? {
              code: active.code,
              name: active.name,
              day: item.elapsedDays + 1,
              of: Math.max(1, Math.ceil(item.budgetDays))
            }
          : null,
      graduation: fmtLong(p.finish),
      track: p.track.label,
      trackColor: p.track.color,
      workout: data.workouts[todayIso] ?? []
    }

    const payload = {
      title,
      image: drawTrayRing(
        timerOn ? blockProgress : dayProgress,
        timer.status === 'running',
        timer.status === 'paused'
      ),
      lines: [
        h.isRestDay
          ? `Rest day · ${fmtHours(h.todayHours)} h logged`
          : `Today: ${fmtHours(h.todayHours)} of ${fmtHours(h.todayTarget)} h`,
        `This week: ${fmtHours(h.weekHours)} of ${h.weekTarget} h`,
        active && item
          ? `${active.code} · day ${item.elapsedDays + 1} of ~${Math.max(1, Math.ceil(item.budgetDays))}`
          : 'No course in progress',
        `Graduation: ${fmtLong(p.finish)} (${p.track.label})`,
        h.streak > 1 ? `Streak: ${h.streak} days` : ''
      ].filter(Boolean),
      timer: timer.status,
      panel
    }
    const key = JSON.stringify(payload)
    if (key === last.current) return
    last.current = key
    window.api.updateTray(payload)
  }, [
    clock,
    timer.status,
    timer.mode,
    h,
    p,
    dayProgress,
    blockProgress,
    weekDone,
    active,
    item,
    energy.phase,
    energy.rising,
    data.workouts,
    todayIso
  ])
}

/** Handles clicks from the menu bar dropdown and the global shortcut. */
export function useTrayActions(): void {
  useEffect(
    () =>
      window.api.onTrayAction((action) => {
        const s = useStore.getState()
        if (action === 'toggle-timer') s.toggleTimer()
        else if (action === 'stop-timer') s.stopTimer()
        else if (action === 'open-focus') s.setFocusOpen(true)
        else if (action.startsWith('focus:')) s.setFocusOpen(true, action.slice(6) as FocusKind)
      }),
    []
  )
}

/** Advances the timer once a second, even while the window is hidden. */
export function useTimerTicker(): void {
  useEffect(() => {
    const id = setInterval(() => useStore.getState().tickTimer(), 1000)
    return () => clearInterval(id)
  }, [])
}

/** Pushes app-level preferences (login item, Dock icon) to the main process. */
export function useAppPrefs(): void {
  const launchAtLogin = useStore((s) => s.data.settings.launchAtLogin)
  const showInDock = useStore((s) => s.data.settings.showInDock)
  const icloudBackup = useStore((s) => s.data.settings.icloudBackup)
  const loaded = useStore((s) => s.loaded)
  useEffect(() => {
    if (loaded) window.api.setAppPrefs({ launchAtLogin, showInDock, icloudBackup })
  }, [launchAtLogin, showInDock, icloudBackup, loaded])
}

/** Keeps one projected-graduation snapshot per day so weekly insights can show the trend. */
export function useProjectionHistory(): void {
  const p = useProjection()
  const now = useToday()
  const recordProjection = useStore((s) => s.recordProjection)
  const date = toISODate(now)
  const finish = toISODate(p.finish)
  const track = p.track.id
  useEffect(() => {
    const last = useStore.getState().data.history.at(-1)
    if (last && last.date === date && last.finish === finish && last.track === track) return
    recordProjection({ date, finish, track })
  }, [date, finish, track, recordProjection])
}

/** The energy phase for right now, refreshed every minute. */
export function useEnergyPhase(): { phase: EnergyPhase; hour: number; rising: boolean } {
  const chrono = useStore((s) => s.data.settings.chronotype)
  const [hour, setHour] = useState(() => hourOf(new Date()))
  useEffect(() => {
    const id = setInterval(() => setHour(hourOf(new Date())), 60_000)
    return () => clearInterval(id)
  }, [])
  return { phase: phaseAt(hour, chrono), hour, rising: isRising(hour, chrono) }
}

const CHECKIN_KEY = 'pacer:checkin'

/** One evening nudge when today's target isn't met yet, unless a block is already running. */
export function useEveningCheckIn(): void {
  useEffect(() => {
    const check = (): void => {
      const { data, timer } = useStore.getState()
      const hour = data.settings.checkInHour
      const now = new Date()
      if (hour === null || now.getHours() < hour || timer.status === 'running') return
      const day = todayISO()
      if (localStorage.getItem(CHECKIN_KEY) === day) return
      localStorage.setItem(CHECKIN_KEY, day)
      const h = summarizeHours(data, fromISO(day))
      if (h.isRestDay || h.todayTarget === 0) return
      const left = h.todayTarget - h.todayHours
      if (left <= 0.05) return
      const blocks = Math.ceil((left * 60) / data.settings.focusMinutes)
      window.api.notify(
        'Evening check-in',
        `${fmtHours(h.todayHours)} of ${fmtHours(h.todayTarget)} hours today. ${
          blocks === 1 ? 'One more focus block' : `${blocks} focus blocks`
        } would close it out, or call it a day and rest well.`
      )
    }
    check()
    const id = setInterval(check, 60_000)
    return () => clearInterval(id)
  }, [])
}
