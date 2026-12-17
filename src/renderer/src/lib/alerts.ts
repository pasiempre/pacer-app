import { addDays, differenceInHours, format as fmtDate, parseISO, startOfWeek } from 'date-fns'
import { AppData } from './types'
import { activeCourse, nextCourse, Projection } from './pace'
import { currentTermEnd, daysUntil, fmtLong, fromISO, toISODate, todayISO } from './dates'
import { fmtHours, HoursSummary } from './hours'

export type AlertTone = 'calm' | 'nudge' | 'urgent'

export type AlertAction =
  | { kind: 'start-next'; code: string }
  | { kind: 'open-course'; code: string }
  | { kind: 'open-url'; url: string; label: string }
  | { kind: 'start-focus' }
  | { kind: 'open-insights' }
  | { kind: 'mark-rest'; iso: string; label: string }

/** The most recent day this week, before today, that has no logged time and isn't already a rest day. */
function recentOffDay(data: AppData): string | undefined {
  const restSet = new Set(data.settings.restDays)
  const byDate = new Map<string, number>()
  for (const s of data.sessions) byDate.set(s.date, (byDate.get(s.date) ?? 0) + s.minutes)
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 })
  for (let d = addDays(new Date(), -1); d >= weekStart; d = addDays(d, -1)) {
    const iso = toISODate(d)
    if (iso < data.settings.programStart) break
    if (!restSet.has(iso) && (byDate.get(iso) ?? 0) === 0) return iso
  }
  return undefined
}

export interface PacerAlert {
  key: string
  tone: AlertTone
  title: string
  body: string
  actions: AlertAction[]
  /** Dismissals of daily alerts only last for the day. */
  daily: boolean
}

export function computeAlerts(data: AppData, p: Projection, hours: HoursSummary): PacerAlert[] {
  const alerts: PacerAlert[] = []
  const active = activeCourse(data.courses)
  const next = nextCourse(data.courses)

  const behind = hours.weekExpectedSoFar - hours.weekHours
  if (!hours.weekDone && !hours.isRestDay && behind >= hours.todayTarget && behind >= 2) {
    const offDay = recentOffDay(data)
    alerts.push({
      key: `hours-behind:${todayISO()}`,
      tone: behind >= hours.weekTarget / 4 ? 'urgent' : 'nudge',
      title: `${fmtHours(behind)} hours behind this week`,
      body: `You've logged ${fmtHours(hours.weekHours)} of the ${fmtHours(hours.weekExpectedSoFar)} hours planned so far this week. You can add a focus block today${offDay ? ', or mark the day you took off as rest' : ''}.`,
      actions: [
        { kind: 'start-focus' },
        ...(offDay
          ? [
              {
                kind: 'mark-rest' as const,
                iso: offDay,
                label: `${fmtDate(fromISO(offDay), 'EEE')} was a rest day`
              }
            ]
          : [])
      ],
      daily: true
    })
  }

  for (const c of data.courses) {
    if (c.phase !== 'submitted' || c.mentorAsked) continue
    if (active) {
      // A class is in grading while another is already in progress. Keep the focus on the class
      // that's being graded and the chance it comes back, not on unlocking the wrong next course.
      alerts.push({
        key: `pa-submitted:${c.code}`,
        tone: 'calm',
        title: `${c.code} is in grading`,
        body: `Grading usually takes 2–3 days. Keep going on ${active.code}. If ${c.code} comes back for revisions you can pick it up without losing your place.`,
        actions: [{ kind: 'open-course', code: c.code }],
        daily: false
      })
    } else {
      alerts.push({
        key: `pa-submitted:${c.code}`,
        tone: 'nudge',
        title: `${c.code} submitted. Line up what's next.`,
        body: next
          ? `Grading usually takes 2–3 days. Ask your mentor to unlock ${next.code} (${next.name}) so you aren't waiting on the queue.`
          : 'Grading usually takes 2–3 days. Ask your mentor about your next course.',
        actions: [
          { kind: 'open-url', url: 'https://my.wgu.edu/degree-plan', label: 'Open degree plan' },
          ...(next ? [{ kind: 'start-next' as const, code: next.code }] : [])
        ],
        daily: false
      })
    }
  }

  if (active) {
    const item = p.items[active.code]
    const over = item.elapsedDays - item.budgetDays
    if (over > 0) {
      alerts.push({
        key: `overrun:${active.code}`,
        tone: over > item.budgetDays * 0.5 ? 'urgent' : 'nudge',
        title: `${active.code} is ${Math.max(1, Math.round(over))} day${Math.round(over) === 1 ? '' : 's'} over its budget`,
        body:
          active.assessment === 'OA'
            ? 'Take the pre-assessment now. Its coaching report shows exactly which topics are left.'
            : 'Draft the submission against the rubric now, and book a session with a course instructor if a section is blocking you.',
        actions: [{ kind: 'open-course', code: active.code }],
        daily: true
      })
    }
  } else if (next && !data.courses.some((c) => c.phase === 'submitted')) {
    alerts.push({
      key: `idle:${next.code}`,
      tone: 'nudge',
      title: 'No course in progress',
      body: `Every idle day pushes your projected graduation out. Up next: ${next.code}, ${next.name}.`,
      actions: [{ kind: 'start-next', code: next.code }],
      daily: true
    })
  }

  for (const c of data.courses) {
    if (!c.examAt || c.phase !== 'ready') continue
    const hours = differenceInHours(parseISO(c.examAt), new Date())
    if (hours >= 0 && hours <= 24) {
      alerts.push({
        key: `exam-soon:${c.code}:${c.examAt}`,
        tone: 'calm',
        title: `${c.code} ${c.assessment === 'OA' ? 'exam' : 'submission'} in ${hours < 1 ? 'under an hour' : `${hours}h`}`,
        body: 'Breathe. Review your weak spots once, then rest. Have your ID and a clear desk ready for the proctor.',
        actions: [{ kind: 'open-course', code: c.code }],
        daily: false
      })
    }
  }

  const termEnd = currentTermEnd()
  const left = daysUntil(termEnd)
  if (left <= 21 && left >= 0) {
    const crossing = data.courses.find((c) => {
      const item = p.items[c.code]
      return (
        item &&
        (item.kind === 'active' || item.kind === 'planned') &&
        item.start <= termEnd &&
        item.end > termEnd
      )
    })
    if (crossing) {
      alerts.push({
        key: `term-end:${todayISO().slice(0, 7)}:${crossing.code}`,
        tone: 'urgent',
        title: `Term ends ${fmtLong(termEnd)} (${left} days)`,
        body: `${crossing.code} is projected to run past the term end. Courses don't carry over cleanly, so finish it or pick a shorter course with your mentor.`,
        actions: [{ kind: 'open-course', code: crossing.code }],
        daily: true
      })
    }
  }

  const now = new Date()
  if (now.getDay() === 1) {
    const lastMonday = toISODate(addDays(now, -7))
    const lastWeek = data.sessions.filter((s) => s.date >= lastMonday && s.date < todayISO())
    if (lastWeek.length) {
      const total = lastWeek.reduce((n, s) => n + s.minutes / 60, 0)
      alerts.push({
        key: `insights:${todayISO()}`,
        tone: 'calm',
        title: 'Your weekly insights are ready',
        body: `Last week: ${fmtHours(total)} of ${data.settings.weeklyHours} hours. See which days and hours worked best.`,
        actions: [{ kind: 'open-insights' }],
        daily: true
      })
    }
  }

  return alerts.filter((a) => {
    const dismissedOn = data.dismissed[a.key]
    if (!dismissedOn) return true
    return a.daily && dismissedOn !== todayISO()
  })
}
