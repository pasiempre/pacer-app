import { addDays, startOfWeek } from 'date-fns'
import { toISODate } from './dates'
import type { AppData } from './types'

export interface PlanDay {
  iso: string
  actual: number
  planned: number
  rest: boolean
  suggested?: number
}
export function studyWeek(data: AppData, anchor: Date, today: string, cap = 1440): PlanDay[] {
  const monday = startOfWeek(anchor, { weekStartsOn: 1 })
  const totals = new Map<string, number>()
  for (const s of data.sessions) totals.set(s.date, (totals.get(s.date) ?? 0) + s.minutes)
  const days: PlanDay[] = Array.from({ length: 7 }, (_, i) => {
    const iso = toISODate(addDays(monday, i))
    return {
      iso,
      actual: totals.get(iso) ?? 0,
      planned: data.settings.plans?.[iso] ?? 0,
      rest: data.settings.restDays.includes(iso)
    }
  })
  // Reserve recorded time and future commitments before distributing the balance.
  const committed = days.reduce(
    (sum, d) => sum + Math.max(d.actual, d.iso >= today && !d.rest ? d.planned : 0),
    0
  )
  const open = days
    .filter((d) => d.iso >= today && !d.rest && !d.planned && d.actual < cap)
    .sort((a, b) => b.actual - a.actual)
  let remaining = Math.max(0, Math.round(data.settings.weeklyHours * 60) - committed)
  for (const [i, d] of open.entries()) {
    const extra = Math.min(cap - d.actual, Math.ceil(remaining / (open.length - i)))
    if (extra > 0) {
      d.suggested = d.actual + extra
      remaining -= extra
    }
  }
  return days
}

export interface JournalItem {
  id: string
  date: string
  kind: 'Takeaway' | 'Reflection' | 'Weekly review' | 'Training' | 'Note' | 'Reading'
  text: string
  code?: string | null
}
export function journal(data: AppData): JournalItem[] {
  const rows: JournalItem[] = []
  for (const c of data.courses)
    for (const t of c.takeaways ?? [])
      rows.push({ ...t, kind: 'Takeaway', code: c.code, id: 'takeaway-' + c.code + t.id })
  for (const x of data.sessions)
    if (x.reflection?.trim())
      rows.push({
        id: 'session-' + x.id,
        kind: 'Reflection',
        text: x.reflection,
        date: x.date,
        code: x.code
      })
  for (const [date, w] of Object.entries(data.workoutMeta))
    if (w.note?.trim()) rows.push({ id: 'training-' + date, date, kind: 'Training', text: w.note })
  for (const [date, text] of Object.entries(data.settings.reviews ?? {}))
    if (text.trim()) rows.push({ id: 'week-' + date, date, kind: 'Weekly review', text })
  for (const b of data.books)
    for (const [date, count] of Object.entries(b.readingLog ?? {}))
      if (count > 0)
        rows.push({
          id: 'book-' + b.id + date,
          date,
          text: b.title + ' · ' + count + ' pages',
          kind: 'Reading'
        })
  for (const note of data.settings.journal ?? []) rows.push({ ...note, kind: 'Note' })
  return rows.sort((a, b) => b.date.localeCompare(a.date))
}
