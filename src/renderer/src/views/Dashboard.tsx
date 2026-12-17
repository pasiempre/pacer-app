import { DailyRhythm } from '../components/DailyRhythm'
import { ReadingPanel } from '../components/ReadingPanel'
import { StudyWeek } from '../components/StudyWeek'
import { WeekStrip } from '../components/ActivityChart'
import { useState } from 'react'
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import { motion } from 'motion/react'
import { ArrowUpRight, Pause, Play, Plus } from 'lucide-react'
import { DaySwitch } from '../components/DaySwitch'
import { ImportBar } from '../components/ImportBar'
import { Inbox } from '../components/Inbox'
import { MovementCard, WorkoutsPanel } from '../components/Movement'
import { NutritionCard, NutritionPanel } from '../components/Nutrition'
import { BooksCard } from '../components/Books'
import { useStore } from '../store'
import {
  fmtClock,
  useAlerts,
  useDailyQuote,
  useHours,
  useProjection,
  useTimerRemaining,
  useToday
} from '../hooks'
import { EnergyGuide } from '../components/EnergyGuide'
import { activeCourse, nextCourse, Projection, sectionProgress } from '../lib/pace'
import {
  currentTermEnd,
  daysUntil,
  fmtLong,
  fmtShort,
  fromISO,
  termNumber,
  termWeek,
  toISODate
} from '../lib/dates'
import { Course, HomeView } from '../lib/types'
import { liveHours, fmtHours } from '../lib/hours'
import { fadeUp } from '../lib/motion'
import { Gauge } from '../components/Gauge'
import { Owl } from '../components/Owl'
import { TermProgress } from '../components/TermProgress'
import { AlertsStrip } from '../components/AlertsStrip'
import { PhaseActions, PhaseStepper } from '../components/PhaseControls'
import { AssessmentPill, Button, Card, Label, Ring, Segmented, TierPill } from '../components/ui'
import { cx } from '../lib/cx'

const HOME_VIEWS: { id: HomeView; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'education', label: 'Study' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'nutrition', label: 'Nutrition' },
  { id: 'reading', label: 'Reading' }
]

/** A plain-language note on how the projected date shifted over the last week. */
function whyMoved(
  history: { date: string; finish: string }[],
  finish: Date,
  now: Date
): string | null {
  if (history.length < 2) return null
  const weekAgo = toISODate(addDays(now, -7))
  const prior = [...history].reverse().find((h) => h.date <= weekAgo) ?? history[0]
  const diff = differenceInCalendarDays(finish, fromISO(prior.finish))
  const days = Math.abs(diff)
  if (days === 0) return 'Held steady this week — keep finishing on time.'
  if (diff < 0) return `Pulled in ${days} day${days === 1 ? '' : 's'} this week.`
  return `Slipped ${days} day${days === 1 ? '' : 's'} this week — a finished class pulls it back.`
}

function greeting(d: Date): string {
  const h = d.getHours()
  if (h < 5) return 'Still up'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function ActiveCard({ course, p }: { course: Course; p: Projection }): React.JSX.Element {
  const openCourse = useStore((s) => s.openCourse)
  const logged = useHours().byCourse[course.code] ?? 0
  const item = p.items[course.code]
  const doneSections = course.sections.filter((s) => s.done).length
  const budget = Math.max(1, Math.ceil(item.budgetDays))
  const dayNumber = item.elapsedDays + 1
  const used = Math.min(1.25, dayNumber / budget)
  const overBudget = dayNumber > budget
  const daysOver = dayNumber - budget
  const dayLabel = overBudget
    ? `${daysOver} day${daysOver === 1 ? '' : 's'} over budget`
    : `Day ${dayNumber} of ~${budget}`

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
        <Ring value={sectionProgress(course)} size={60} stroke={5}>
          {course.sections.length ? `${doneSections}/${course.sections.length}` : '—'}
        </Ring>
      </div>

      <div className="mt-6">
        <div className="mb-1.5 flex justify-between text-xs">
          <span className={overBudget ? 'text-clay' : 'text-mist'}>
            {dayLabel} · {fmtHours(logged)} of {course.budgetHours} h
          </span>
          <span className="text-fog">done ~{fmtShort(item.end)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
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

function TodayCard(): React.JSX.Element {
  const timer = useStore((s) => s.timer)
  const { toggleTimer, logMinutes, data } = useStore()
  const remaining = useTimerRemaining()
  const h = liveHours(useHours(), timer, remaining)
  const active = activeCourse(data.courses)
  const weekPct = h.weekHours / h.weekTarget
  const expectedPct = (h.weekExpectedSoFar + h.todayTarget) / h.weekTarget

  return (
    <Card className="p-6">
      <div className="flex items-center gap-5">
        <Ring value={h.dayProgress} size={84} stroke={6}>
          <div className="text-center leading-tight">
            <div className="font-display text-xl font-bold tracking-[-0.03em] text-sage-100">
              {fmtHours(h.todayHours)}
            </div>
            <div className="text-[10px] text-fog">
              {h.isRestDay ? 'rest' : h.weekDone ? 'bonus' : `of ${fmtHours(h.todayTarget)}h`}
            </div>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <Label>Today</Label>
          <div className="text-sm text-sage-200">
            {h.isRestDay
              ? 'Rest day. Recharge.'
              : h.weekDone
                ? 'Week goal reached. Anything more is a bonus.'
                : h.dayProgress >= 1
                  ? 'Target hit. Anything more is a bonus.'
                  : `${fmtHours(Math.max(0, h.todayTarget - h.todayHours))} hours to go`}
          </div>
          <div className="mt-1 text-xs text-fog">
            {h.streak > 0 ? `${h.streak}-day streak` : 'Start a streak today'}
            {active ? ` · logging to ${active.code}` : ''}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {timer.status !== 'idle' && (
              <Button variant="primary" className="py-1.5 text-xs" onClick={toggleTimer}>
                {timer.status === 'running' ? <Pause size={13} /> : <Play size={13} />}
                {timer.mode === 'break' ? 'Break' : 'Focus'} {fmtClock(remaining)}
              </Button>
            )}
            <Button
              variant="soft"
              className="py-1.5 text-xs"
              onClick={() => logMinutes(active?.code ?? null, 30, 'manual')}
              title="Log 30 minutes studied away from the timer"
            >
              <Plus size={13} /> Log 30m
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
        <div className="relative h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
          <motion.div
            className="h-full rounded-full bg-sage-100/90"
            initial={false}
            animate={{ width: `${Math.min(1, weekPct) * 100}%` }}
          />
          <div
            className="absolute top-0 h-full w-0.5 bg-moss-400"
            style={{ left: `${Math.min(1, expectedPct) * 100}%` }}
            title="Where you should be by tonight"
          />
        </div>
      </div>
    </Card>
  )
}

export function Dashboard(): React.JSX.Element {
  const { data, openCourse, updateSettings } = useStore()
  const p = useProjection()
  const alerts = useAlerts()
  const now = useToday()
  const quote = useDailyQuote()
  const todayIso = toISODate(now)
  const active = activeCourse(data.courses)
  const next = nextCourse(data.courses)
  const grading = data.courses.filter((c) => c.phase === 'submitted')
  const upcoming = data.courses.filter((c) => c.phase === 'not_started').slice(0, 5)
  const termEnd = currentTermEnd(now)
  const moved = whyMoved(data.history, p.finish, now)
  const [home, setHome] = useState<HomeView>(data.settings.homeView)
  const pickHome = (v: HomeView): void => {
    setHome(v)
    updateSettings({ homeView: v })
  }
  const showStudy = home === 'all' || home === 'education'

  return (
    <div className="mx-auto max-w-[1180px] px-10 pt-12 pb-16">
      <motion.header {...fadeUp(0)} className="mb-6 flex items-end justify-between gap-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm text-fog">
            <Owl size={15} className="text-owl" />
            {format(now, 'EEEE, MMMM d')} · Term {termNumber(now)}, week {termWeek(now)}
          </div>
          <TermProgress now={now} />
          <h1 className="mt-4 font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
            {greeting(new Date())}.
          </h1>
          <div className="mt-2 max-w-xl text-sm text-mist italic">
            “{quote.text}” <span className="not-italic text-fog">· {quote.author}</span>
          </div>
        </div>
        <DaySwitch iso={todayIso} />
      </motion.header>

      <motion.div {...fadeUp(1)} className="mb-6">
        <Segmented id="home-view" value={home} onChange={pickHome} options={HOME_VIEWS} />
      </motion.div>

      <Inbox home={home} />
      {(home === 'workouts' || home === 'nutrition') && (
        <ImportBar key={home} workout={home === 'workouts'} />
      )}

      {home === 'all' && <WeekStrip now={now} onPick={pickHome} />}
      {home === 'education' && <StudyWeek now={now} />}
      {showStudy && alerts.length > 0 && (
        <motion.div {...fadeUp(1)} className="mb-6">
          <AlertsStrip alerts={alerts} />
        </motion.div>
      )}

      {home === 'workouts' && (
        <motion.div {...fadeUp(2)}>
          <DailyRhythm now={now} />
          <WorkoutsPanel now={now} />
        </motion.div>
      )}

      {home === 'reading' && <ReadingPanel now={now} />}
      {home === 'nutrition' && (
        <motion.div {...fadeUp(2)}>
          <NutritionPanel now={now} />
        </motion.div>
      )}

      {showStudy && (
        <div className="grid grid-cols-[1.35fr_1fr] gap-6">
          <div className="flex flex-col gap-6">
            <motion.div {...fadeUp(1)}>
              <Card className="px-6 pt-8 pb-6">
                <Gauge projection={p} />
                {data.settings.targetFinish && (
                  <button
                    className="mt-2 w-full text-center text-xs text-owl"
                    onClick={() => useStore.getState().setView('courses')}
                  >
                    Target {data.settings.targetFinish} · Compare schedules ↗
                  </button>
                )}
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
                {moved && <div className="mt-1 text-center text-xs text-fog">{moved}</div>}
              </Card>
            </motion.div>

            <motion.div {...fadeUp(2)}>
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

            {grading.length > 0 && active && (
              <motion.div {...fadeUp(3)}>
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
                      <span className="text-xs text-fog">
                        since {g.submittedAt ? fmtShort(fromISO(g.submittedAt)) : '—'}
                      </span>
                    </button>
                  ))}
                </Card>
              </motion.div>
            )}

            <motion.div {...fadeUp(3)}>
              <Card className="p-5">
                <Label>Up next</Label>
                <div className="flex flex-col">
                  {upcoming.map((c, i) => (
                    <button
                      key={c.code}
                      onClick={() => openCourse(c.code)}
                      className="group flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <span className="w-4 text-xs text-fog">{i + 1}</span>
                      <div className="min-w-0 flex-1 truncate text-sm text-sage-200">
                        <span className="text-moss-300">{c.code}</span> {c.name}
                      </div>
                      <span className="shrink-0 text-xs text-fog">
                        {fmtShort(p.items[c.code].start)}
                      </span>
                    </button>
                  ))}
                </div>
              </Card>
            </motion.div>
            {home === 'all' && !data.settings.hideCards?.includes('Books') && (
              <motion.div {...fadeUp(3)}>
                <BooksCard />
              </motion.div>
            )}
          </div>

          <div className="flex flex-col gap-6">
            <motion.div {...fadeUp(1)}>
              <EnergyGuide />
            </motion.div>

            <motion.div {...fadeUp(2)}>
              <TodayCard />
            </motion.div>

            {home === 'all' && (
              <>
                {!data.settings.hideCards?.includes('Training') && (
                  <motion.div {...fadeUp(2)}>
                    <MovementCard now={now} />
                  </motion.div>
                )}
                {!data.settings.hideCards?.includes('Nutrition') && (
                  <motion.div {...fadeUp(2)}>
                    <NutritionCard now={now} />
                  </motion.div>
                )}
              </>
            )}

            <motion.div {...fadeUp(3)}>
              <Card className="grid grid-cols-2 gap-6 p-6">
                <Stat
                  label="CUs left"
                  value={`${p.remainingCus}`}
                  sub={`${data.settings.cusBefore + p.earnedCus} earned of ${data.settings.totalCus}`}
                />
                <Stat
                  label="Velocity"
                  value={`${p.velocity.toFixed(1)}`}
                  sub={
                    p.requiredVelocity
                      ? `CU/wk · ${p.requiredVelocity.toFixed(1)} needed for ${p.track.short}`
                      : 'CU/wk since the term began'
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
          </div>
        </div>
      )}
    </div>
  )
}
