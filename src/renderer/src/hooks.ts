import { useEffect, useMemo, useState } from 'react'
import { useStore } from './store'
import { project, Projection } from './lib/pace'
import { computeAlerts, PacerAlert } from './lib/alerts'
import { fromISO, todayISO } from './lib/dates'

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

export function useAlerts(): PacerAlert[] {
  const data = useStore((s) => s.data)
  const p = useProjection()
  return useMemo(() => computeAlerts(data, p), [data, p])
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
