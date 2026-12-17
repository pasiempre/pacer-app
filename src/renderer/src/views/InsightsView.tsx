import { Patterns } from '../components/Patterns'
import { Review } from '../components/Review'
import { useMemo, useState } from 'react'
import { addDays, format, startOfWeek } from 'date-fns'
import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore } from '../store'
import { useToday } from '../hooks'
import { fmtHours } from '../lib/hours'
import { fmtLong, fromISO } from '../lib/dates'
import { breathingStreak, fmtHourOfDay, weekInsights } from '../lib/insights'
import { energyAt } from '../lib/energy'
import { Card, Label } from '../components/ui'
import { cx } from '../lib/cx'
import { fadeUp } from '../lib/motion'

function Big({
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
      <div className="mt-1 font-display text-[40px] leading-none font-bold tracking-[-0.04em] text-sage-100">
        {value}
      </div>
      {sub && <div className="mt-1.5 text-xs text-fog">{sub}</div>}
    </div>
  )
}

function headline(total: number, target: number, prev: number): string {
  if (total === 0) return 'A quiet week.'
  if (total >= target) return 'In the zone.'
  if (prev > 0 && total > prev * 1.1) return 'Building momentum.'
  if (total >= target * 0.75) return 'Steady.'
  return 'Finding your rhythm.'
}

export function InsightsView(): React.JSX.Element {
  const data = useStore((s) => s.data)
  const now = useToday()
  const [offset, setOffset] = useState(0)
  const startMs = addDays(startOfWeek(now, { weekStartsOn: 1 }), offset * 7).getTime()
  const w = useMemo(() => weekInsights(data, new Date(startMs), now), [data, startMs, now])
  const bStreak = useMemo(() => breathingStreak(data, now), [data, now])
  const start = w.start

  const maxDay = Math.max(w.dailyTarget * 1.25, ...w.days.map((d) => d.hours))
  const maxHour = Math.max(1, ...w.byHour)
  const maxCourse = Math.max(1, ...w.byCourse.map((c) => c.hours))
  const delta = w.totalHours - w.prevWeekHours
  const deltaText =
    Math.abs(delta) < 0.05
      ? 'same as last week'
      : `${delta > 0 ? '+' : '−'}${fmtHours(Math.abs(delta))} vs last week`

  return (
    <div className="mx-auto max-w-[1080px] px-10 pt-12 pb-16">
      <motion.header {...fadeUp(0)} className="mb-8 flex items-end justify-between gap-6">
        <div>
          <div className="text-sm text-fog">
            Week of {format(start, 'MMMM d')} – {format(addDays(start, 6), 'MMMM d')}
          </div>
          <h1 className="mt-1 font-display text-5xl font-bold tracking-[-0.04em] text-sage-100">
            {headline(w.totalHours, w.target, w.prevWeekHours)}
          </h1>
        </div>
        <div className="flex items-center gap-1 rounded-full border border-white/10 p-1">
          <button
            onClick={() => setOffset(offset - 1)}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-mist hover:bg-white/10 hover:text-sage-100"
            title="Previous week"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            onClick={() => setOffset(0)}
            className={cx(
              'cursor-pointer rounded-full px-3 py-1 text-xs',
              offset === 0 ? 'bg-white font-semibold text-black' : 'text-mist hover:text-sage-100'
            )}
          >
            This week
          </button>
          <button
            onClick={() => setOffset(Math.min(0, offset + 1))}
            disabled={offset === 0}
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-mist hover:bg-white/10 hover:text-sage-100 disabled:opacity-30"
            title="Next week"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </motion.header>
      <Patterns end={offset === 0 ? now : addDays(start, 6)} />
      <Review start={start} now={now} />

      <motion.div {...fadeUp(1)}>
        <Card className="grid grid-cols-4 gap-8 p-7">
          <Big label="Hours" value={fmtHours(w.totalHours)} sub={`of ${w.target} · ${deltaText}`} />
          <Big
            label="Focus blocks"
            value={`${w.focusBlocks}`}
            sub={`${fmtHours(w.reviewHours)} h of review`}
          />
          <Big
            label="Study days"
            value={`${w.studyDays}`}
            sub={`of ${data.settings.studyDaysPerWeek} planned`}
          />
          <Big
            label="Graduation"
            value={
              w.graduationShiftDays === null
                ? '—'
                : w.graduationShiftDays === 0
                  ? '±0d'
                  : `${w.graduationShiftDays > 0 ? '−' : '+'}${Math.abs(w.graduationShiftDays)}d`
            }
            sub={
              w.graduationNow
                ? `${w.graduationShiftDays && w.graduationShiftDays > 0 ? 'sooner · ' : w.graduationShiftDays && w.graduationShiftDays < 0 ? 'later · ' : ''}${fmtLong(fromISO(w.graduationNow))}`
                : 'Tracking starts today'
            }
          />
        </Card>
      </motion.div>

      <div className="mt-6 grid grid-cols-[1.3fr_1fr] gap-6">
        <motion.div {...fadeUp(2)}>
          <Card className="p-7">
            <Label>Daily hours</Label>
            <div className="relative mt-4 flex h-44 items-end gap-4">
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-white/20"
                style={{ bottom: `${(w.dailyTarget / maxDay) * 100}%` }}
              >
                <span className="absolute -top-4 right-0 text-[10px] text-fog">
                  {fmtHours(w.dailyTarget)} h target
                </span>
              </div>
              {w.days.map((d) => (
                <div key={d.iso} className="flex h-full flex-1 flex-col items-center justify-end">
                  <div className="mb-1 text-[10px] text-mist">
                    {d.hours > 0 ? fmtHours(d.hours) : ''}
                  </div>
                  <motion.div
                    className={cx(
                      'w-full max-w-9 rounded-t-md',
                      d.hours >= w.dailyTarget ? 'bg-white' : 'bg-white/45'
                    )}
                    initial={{ height: 0 }}
                    animate={{ height: `${(d.hours / maxDay) * 100}%` }}
                    transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-4 border-t border-white/10 pt-2">
              {w.days.map((d) => (
                <div
                  key={d.iso}
                  className={cx(
                    'flex-1 text-center text-[11px]',
                    d.future ? 'text-white/20' : 'text-fog'
                  )}
                >
                  {d.rest ? 'Rest' : d.label}
                </div>
              ))}
            </div>
          </Card>
        </motion.div>

        <motion.div {...fadeUp(2)}>
          <Card className="h-full p-7">
            <Label>When you study</Label>
            <div className="text-[13px] text-mist italic">
              {w.bestHour === null
                ? 'Use the focus timer and this fills in with your rhythm.'
                : `Most of your focus lands around ${fmtHourOfDay(w.bestHour)}.`}
            </div>
            <div className="relative mt-5 flex h-28 items-end gap-[3px]">
              <svg
                viewBox="0 0 240 100"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <path
                  d={Array.from({ length: 49 }, (_, i) => {
                    const h = i / 2
                    return `${i ? 'L' : 'M'} ${(h / 24) * 240} ${100 - energyAt(h, data.settings.chronotype) * 95}`
                  }).join(' ')}
                  fill="none"
                  stroke="var(--color-moss-400)"
                  strokeOpacity={0.5}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {w.byHour.map((m, h) => (
                <div
                  key={h}
                  className="flex-1 rounded-t-sm bg-white/70"
                  style={{ height: `${(m / maxHour) * 100}%`, minHeight: m > 0 ? 2 : 0 }}
                  title={`${fmtHourOfDay(h)}: ${Math.round(m)} min`}
                />
              ))}
            </div>
            <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-[10px] text-fog">
              <span>12a</span>
              <span>6a</span>
              <span>12p</span>
              <span>6p</span>
              <span>12a</span>
            </div>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-fog">
              <span className="h-px w-4 bg-moss-400" /> typical energy curve
            </div>
          </Card>
        </motion.div>
      </div>

      <div className="mt-6 grid grid-cols-[1.3fr_1fr] gap-6">
        <motion.div {...fadeUp(3)}>
          <Card className="p-7">
            <Label>By course</Label>
            {w.byCourse.length === 0 ? (
              <div className="text-sm text-fog">No time logged this week.</div>
            ) : (
              <div className="mt-2 flex flex-col gap-3">
                {w.byCourse.map((c) => (
                  <div key={c.code} className="flex items-center gap-4">
                    <span className="w-12 text-sm font-semibold text-sage-100">{c.code}</span>
                    <div className="h-px flex-1 bg-white/10">
                      <motion.div
                        className="h-px bg-white"
                        initial={{ width: 0 }}
                        animate={{ width: `${(c.hours / maxCourse) * 100}%` }}
                        transition={{ duration: 1 }}
                      />
                    </div>
                    <span className="w-14 text-right text-sm text-mist">{fmtHours(c.hours)} h</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </motion.div>

        <motion.div {...fadeUp(3)}>
          <Card className="p-7">
            <Label>Milestones</Label>
            <div className="mt-2 flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-mist">Sections checked off</span>
                <span className="text-sage-100">{w.sectionsDone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist">Courses passed</span>
                <span className="text-sage-100">{w.passed.length ? w.passed.join(', ') : '0'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist">Workouts</span>
                <span className="text-sage-100">
                  {w.workoutDays === 0
                    ? '0'
                    : `${w.workoutDays}${w.workoutMinutes ? ` · ${w.workoutMinutes} min` : ''}${
                        w.workoutGroups.length ? ` · ${w.workoutGroups.join(', ')}` : ''
                      }`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist">Nutrition</span>
                <span className="text-sage-100">
                  {w.nutritionDays === 0
                    ? '—'
                    : `${w.nutritionDays} day${w.nutritionDays === 1 ? '' : 's'} · ${Math.round(
                        w.avgCalories
                      )} kcal avg${w.cheatCount ? ` · ${w.cheatCount} cheat` : ''}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist">Breathing</span>
                <span className="text-sage-100">
                  {w.breathSessions === 0
                    ? bStreak > 0
                      ? `${bStreak}-day streak`
                      : '0'
                    : `${w.breathSessions} · ${fmtHours(w.breathMinutes / 60)} h${
                        bStreak > 0 ? ` · ${bStreak}-day streak` : ''
                      }`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-mist">Last week</span>
                <span className="text-sage-100">{fmtHours(w.prevWeekHours)} h</span>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
