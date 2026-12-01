import { differenceInCalendarDays, format } from 'date-fns'
import { motion } from 'motion/react'
import { ArrowUpRight, Pause, Play, Plus } from 'lucide-react'
import { DaySwitch } from '../components/DaySwitch'
import { MovementCard } from '../components/Movement'
import { useStore } from '../store'
import {
  fmtClock,
  useAlerts,
  useEnergyPhase,
  useHours,
  useProjection,
  useTimerRemaining,
  useToday
} from '../hooks'
import { EnergyGuide } from '../components/EnergyGuide'
import { activeCourse, nextCourse, Projection } from '../lib/pace'
import { currentTermEnd, daysUntil, fmtLong, fmtShort, fromISO, toISODate } from '../lib/dates'
import { Course } from '../lib/types'
import { fmtHours } from '../lib/hours'
import { dailyLine } from '../lib/quotes'
import { Gauge } from '../components/Gauge'
import { Owl } from '../components/Owl'
import { AlertsStrip } from '../components/AlertsStrip'
import { PhaseActions, PhaseStepper } from '../components/PhaseControls'
import { AssessmentPill, Button, Card, Label, Ring, TierPill } from '../components/ui'
import { cx } from '../lib/cx'

function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'Still up'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const fade = (i: number): object => ({
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay: 0.06 * i, ease: [0.2, 0.8, 0.2, 1] }
})

function ActiveCard({ course, p }: { course: Course; p: Projection }): React.JSX.Element {
  const { openCourse } = useStore()
  const item = p.items[course.code]
  const doneSections = course.sections.filter((s) => s.done).length
  const budget = Math.max(1, Math.ceil(item.budgetDays))
  const used = Math.min(1.25, (item.elapsedDays + 1) / budget)
  const overBudget = item.elapsedDays + 1 > budget

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Label>In progress</Label>
          <div className="text-xs tracking-widest text-moss-300">{course.code}</div>
          <h3 className="mt-0.5 font-display text-2xl font-bold tracking-[-0.03em] text-sage-100">
            {course.name}
          </h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <TierPill tier={course.tier} />
            <AssessmentPill a={course.assessment} />
          </div>
        </div>
        <Ring
          value={course.sections.length ? doneSections / course.sections.length : 0}
          size={60}
          stroke={5}
        >
          {course.sections.length ? `${doneSections}/${course.sections.length}` : '—'}
        </Ring>
      </div>

      <div className="mt-6">
        <div className="mb-1.5 flex justify-between text-xs">
          <span className={overBudget ? 'text-clay' : 'text-mist'}>
            Day {item.elapsedDays + 1} of ~{budget}
          </span>
          <span className="text-fog">done ~{fmtShort(item.end)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className={cx(
              'h-full rounded-full',
              overBudget ? 'bg-clay/80' : used > 0.8 ? 'bg-honey/80' : 'bg-sage-100/90'
            )}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(1, used) * 100}%` }}
            transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </div>
      </div>

      <div className="mt-6">
        <PhaseStepper course={course} />
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <PhaseActions course={course} compact />
        <Button variant="ghost" onClick={() => openCourse(course.code)}>
          Details <ArrowUpRight size={14} />
        </Button>
      </div>
    </Card>
  )
}

function Stat({
  label,
  value,
  sub
}: {
  label: string
  value: string
  sub?: string
}): React.JSX.Element {
  return (
    <div>
      <div className="text-[11px] tracking-[0.14em] text-fog uppercase">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] text-sage-100">
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[11px] text-fog">{sub}</div>}
    </div>
  )
}

const TERM_STARTS = ['2026-12-01', '2027-06-01', '2027-12-01', '2028-06-01', '2028-12-01'].map(
  fromISO
)
const FIRST_TERM_NUMBER = 3

function termIndex(now: Date): number {
  let i = 0
  TERM_STARTS.forEach((t, j) => {
    if (now >= t) i = j
  })
  return i
}
const termNumber = (now: Date): number => FIRST_TERM_NUMBER + termIndex(now)
const termWeek = (now: Date): number =>
  Math.floor(differenceInCalendarDays(now, TERM_STARTS[termIndex(now)]) / 7) + 1

function TodayCard(): React.JSX.Element {
  const h = useHours()
  const timer = useStore((s) => s.timer)
  const { setFocusOpen, toggleTimer, logMinutes, data } = useStore()
  const remaining = useTimerRemaining()
  const active = activeCourse(data.courses)
  const weekDone = !h.isRestDay && h.todayTarget === 0
  const pct = h.todayTarget ? h.todayHours / h.todayTarget : weekDone ? 1 : 0
  const weekPct = h.weekHours / h.weekTarget
  const expectedPct = (h.weekExpectedSoFar + h.todayTarget) / h.weekTarget

  return (
    <Card className="p-6">
      <div className="flex items-center gap-5">
        <Ring value={pct} size={84} stroke={6}>
          <div className="text-center leading-tight">
            <div className="font-display text-xl text-sage-100">{fmtHours(h.todayHours)}</div>
            <div className="text-[10px] text-fog">of {fmtHours(h.todayTarget)}h</div>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <Label>Today</Label>
          <div className="text-sm text-sage-200">
            {h.isRestDay
              ? 'Rest day. Recharge.'
              : weekDone
                ? 'Week goal reached. Anything more is a bonus.'
                : pct >= 1
                  ? 'Target hit. Anything more is a bonus.'
                  : `${fmtHours(Math.max(0, h.todayTarget - h.todayHours))} hours to go`}
          </div>
          <div className="mt-1 text-xs text-fog">
            {h.streak > 0 ? `${h.streak}-day streak` : 'Start a streak today'}
            {active ? ` · logging to ${active.code}` : ''}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {timer.status === 'idle' ? (
              <Button
                variant="primary"
                className="py-1.5 text-xs"
                onClick={() => setFocusOpen(true)}
              >
                <Play size={13} /> Start focus
              </Button>
            ) : (
              <Button variant="primary" className="py-1.5 text-xs" onClick={toggleTimer}>
                {timer.status === 'running' ? <Pause size={13} /> : <Play size={13} />}
                {timer.mode === 'break' ? 'Break' : 'Focus'} {fmtClock(remaining)}
              </Button>
            )}
            <Button
              variant="ghost"
              className="py-1.5 text-xs"
              onClick={() => logMinutes(active?.code ?? null, 30, 'manual')}
              title="Log 30 minutes studied away from the timer"
            >
              <Plus size={13} /> 30m
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-5">
        <div className="mb-1.5 flex justify-between text-[11px]">
          <span className="text-fog">This week</span>
          <span className="text-mist">
            {fmtHours(h.weekHours)} / {h.weekTarget} h
          </span>
        </div>
        <div className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <motion.div
            className="h-full rounded-full bg-sage-100/90"
            initial={false}
            animate={{ width: `${Math.min(1, weekPct) * 100}%` }}
          />
          <div
            className="absolute top-0 h-full w-0.5 bg-sage-100/50"
            style={{ left: `${Math.min(1, expectedPct) * 100}%` }}
            title="Where you should be by tonight"
          />
        </div>
      </div>
    </Card>
  )
}

export function Dashboard(): React.JSX.Element {
  const { data, openCourse, setFocusOpen } = useStore()
  const p = useProjection()
  const h = useHours()
  const alerts = useAlerts()
  const now = useToday()
  const quote = dailyLine(now, {
    earnedCus: data.settings.cusBefore + p.earnedCus,
    totalCus: data.settings.totalCus,
    coursesLeft: data.courses.filter((c) => c.phase !== 'passed').length,
    streak: h.streak
  })
  const todayIso = toISODate(now)
  const active = activeCourse(data.courses)
  const next = nextCourse(data.courses)
  const grading = data.courses.filter((c) => c.phase === 'submitted')
  const upcoming = data.courses.filter((c) => c.phase === 'not_started').slice(0, 5)
  const termEnd = currentTermEnd(now)
  const { phase } = useEnergyPhase()
  const autoLabel = { focus: 'Focus', review: 'Review', recharge: 'Recharge' }[phase.mode]

  return (
    <div className="mx-auto max-w-[1180px] px-10 pt-12 pb-16">
      <motion.header {...fade(0)} className="mb-8 flex items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-fog">
            <Owl size={15} className="text-owl" />
            {format(new Date(), 'EEEE, MMMM d')} · Term {termNumber(now)}, week {termWeek(now)}
          </div>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
            {greeting(new Date())}.
          </h1>
          <div className="mt-2 max-w-xl text-sm text-mist italic">
            “{quote.text}” <span className="not-italic text-fog">· {quote.author}</span>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <DaySwitch iso={todayIso} />
          <Button
            variant="primary"
            onClick={() => setFocusOpen(true, phase.mode)}
            title={`Suggested for the ${phase.name.toLowerCase()}`}
          >
            <Play size={14} /> {autoLabel}
          </Button>
        </div>
      </motion.header>

      <div className="grid grid-cols-[1.35fr_1fr] gap-6">
        <div className="flex flex-col gap-6">
          <motion.div {...fade(1)}>
            <Card className="relative overflow-hidden px-6 pt-8 pb-6">
              <Gauge projection={p} />
              <div className="mt-4 text-center text-sm text-mist">
                {p.nextTrack ? (
                  <>
                    About{' '}
                    <span className="text-sage-100">
                      {Math.ceil(p.nextTrack.hoursPerWeek)} hrs/week
                    </span>{' '}
                    would put you on the{' '}
                    <span style={{ color: p.nextTrack.track.color }}>
                      {p.nextTrack.track.label}
                    </span>
                    .
                  </>
                ) : p.track.id === 'one' ? (
                  <>You&apos;re on the fastest track. Keep breathing, keep going.</>
                ) : (
                  <>Steady pace. Every course finished pulls this date closer.</>
                )}
              </div>
            </Card>
          </motion.div>

          <motion.div {...fade(2)}>
            {active ? (
              <ActiveCard course={active} p={p} />
            ) : (
              <Card className="p-6">
                <Label>In progress</Label>
                <div className="font-display text-xl font-bold tracking-[-0.03em] text-sage-200">
                  {grading.length
                    ? `Waiting on ${grading.map((g) => g.code).join(', ')} to be graded`
                    : 'Nothing in progress'}
                </div>
                {next && (
                  <div className="mt-4 flex items-center gap-3">
                    <PhaseActions course={next} compact />
                    <span className="text-sm text-fog">{next.name}</span>
                  </div>
                )}
              </Card>
            )}
          </motion.div>
        </div>

        <div className="flex flex-col gap-6">
          <motion.div {...fade(1)}>
            <EnergyGuide />
          </motion.div>

          <motion.div {...fade(2)}>
            <TodayCard />
          </motion.div>

          <motion.div {...fade(2)}>
            <MovementCard now={now} />
          </motion.div>

          {alerts.length > 0 && (
            <motion.div {...fade(1)}>
              <AlertsStrip alerts={alerts} />
            </motion.div>
          )}

          <motion.div {...fade(2)}>
            <Card className="grid grid-cols-2 gap-6 p-6">
              <Stat
                label="CUs left"
                value={`${p.remainingCus}`}
                sub={`${data.settings.cusBefore + p.earnedCus} earned of ${data.settings.totalCus}`}
              />
              <Stat
                label="Velocity"
                value={`${p.velocity.toFixed(2)}`}
                sub={
                  p.requiredVelocity
                    ? `CU/wk · ${p.requiredVelocity.toFixed(2)} needed for ${p.track.short}`
                    : 'CU/wk since Dec 1'
                }
              />
              <Stat
                label="Work left"
                value={`${Math.round(p.remainingHours)}h`}
                sub={`≈ ${(p.remainingHours / data.settings.weeklyHours).toFixed(1)} weeks at ${data.settings.weeklyHours}h`}
              />
              <Stat label="Term ends" value={`${daysUntil(termEnd)}d`} sub={fmtLong(termEnd)} />
            </Card>
          </motion.div>

          {grading.length > 0 && active && (
            <motion.div {...fade(3)}>
              <Card className="p-5">
                <Label>Being graded</Label>
                {grading.map((g) => (
                  <button
                    key={g.code}
                    onClick={() => openCourse(g.code)}
                    className="flex w-full cursor-pointer items-center justify-between py-1 text-left text-sm"
                  >
                    <span className="text-sage-200">
                      {g.code} <span className="text-fog">· {g.name}</span>
                    </span>
                    <span className="text-xs text-fog">since {g.submittedAt}</span>
                  </button>
                ))}
              </Card>
            </motion.div>
          )}

          <motion.div {...fade(3)}>
            <Card className="p-5">
              <Label>Up next</Label>
              <div className="flex flex-col">
                {upcoming.map((c, i) => {
                  const it = p.items[c.code]
                  return (
                    <button
                      key={c.code}
                      onClick={() => openCourse(c.code)}
                      className="group flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <span className="w-4 text-xs text-fog">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm text-sage-200">
                          <span className="text-moss-300">{c.code}</span> {c.name}
                        </div>
                      </div>
                      <span className="shrink-0 text-xs text-fog">{fmtShort(it.start)}</span>
                    </button>
                  )
                })}
              </div>
            </Card>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
