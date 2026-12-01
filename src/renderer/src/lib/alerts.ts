import { addDays, differenceInHours, parseISO } from 'date-fns'
import { AppData } from './types'
import { activeCourse, nextCourse, Projection } from './pace'
import { currentTermEnd, daysUntil, fmtLong, toISODate, todayISO } from './dates'
import { fmtHours, HoursSummary } from './hours'

export type AlertTone = 'calm' | 'nudge' | 'urgent'

export type AlertAction =
  | { kind: 'start-next'; code: string }
  | { kind: 'open-course'; code: string }
  | { kind: 'open-url'; url: string; label: string }
  | { kind: 'start-focus' }
  | { kind: 'open-insights' }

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
  if (behind >= hours.todayTarget && behind >= 2) {
    alerts.push({
      key: `hours-behind:${todayISO()}`,
      tone: behind >= hours.weekTarget / 4 ? 'urgent' : 'nudge',
      title: `${fmtHours(behind)} hours behind this week`,
      body: `You've logged ${fmtHours(hours.weekHours)} of the ${fmtHours(hours.weekExpectedSoFar)} hours planned so far this week. A couple of extra focus blocks today closes the gap.`,
      actions: [{ kind: 'start-focus' }],
      daily: true
    })
  }

  for (const c of data.courses) {
    if (c.phase !== 'submitted' || c.mentorAsked) continue
    alerts.push({
      key: `pa-submitted:${c.code}`,
      tone: 'urgent',
      title: `${c.code} submitted. Keep the momentum going.`,
      body: next
        ? `Grading can take 2–3 days. Ask your mentor to unlock ${next.code} (${next.name}) now so you aren't waiting on the queue.`
        : 'Grading can take 2–3 days. Ask your mentor about your next course.',
      actions: [
        { kind: 'open-url', url: 'https://my.wgu.edu/degree-plan', label: 'Open degree plan' },
        ...(next && !active ? [{ kind: 'start-next' as const, code: next.code }] : [])
      ],
      daily: false
    })
  }

  if (active) {
    const item = p.items[active.code]
    const over = item.elapsedDays - item.budgetDays
    if (over > 0) {
      alerts.push({
        key: `overrun:${active.code}`,
        tone: over > item.budgetDays * 0.5 ? 'urgent' : 'nudge',
        title: `${active.code} is past its budget: day ${item.elapsedDays + 1} of ~${Math.ceil(item.budgetDays)}`,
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
