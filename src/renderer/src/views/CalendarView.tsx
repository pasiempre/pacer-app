import { DailyLog } from '../components/DailyLog'
import { trained as didTrain } from '../lib/tracking'
import { useMemo, useState } from 'react'
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek
} from 'date-fns'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronLeft, ChevronRight, Dumbbell, Moon, Plus, Utensils, Wind } from 'lucide-react'
import { format } from 'date-fns'
import { DaySwitch } from '../components/DaySwitch'
import { WorkoutPicker } from '../components/Movement'
import { fmtHours } from '../lib/hours'
import { useStore } from '../store'
import { useProjection, useToday } from '../hooks'
import { activeCourse, PlanItem } from '../lib/pace'
import { TERM_ENDS, fmtMonthYear, fmtShort, fromISO, toISODate } from '../lib/dates'
import { Button, Card, Label } from '../components/ui'
import { cx } from '../lib/cx'

const KIND_STYLE: Record<PlanItem['kind'], string> = {
  done: 'bg-moss-500/25 text-moss-300',
  active: 'bg-moss-400/30 text-sage-100 ring-1 ring-moss-400/40',
  grading: 'bg-sage-200/15 text-sage-200',
  planned: 'bg-white/[0.06] text-mist'
}

export function CalendarView(): React.JSX.Element {
  const { data, openCourse, logMinutes } = useStore()
  const p = useProjection()
  const now = useToday()
  const initial = useStore((s) => s.calendarDate) ?? toISODate(now)
  const [month, setMonth] = useState(() => startOfMonth(fromISO(initial)))
  const [selected, setSelected] = useState(initial)
  const [mode, setMode] = useState<'Month' | 'Week' | 'Day'>(
    useStore.getState().calendarDate ? 'Day' : 'Month'
  )
  const focus = fromISO(selected)
  const choose = (iso: string): void => {
    setSelected(iso)
    setMonth(startOfMonth(fromISO(iso)))
    setMode('Day')
  }
  const moveMonth = (n: number): void => {
    const next =
      mode === 'Month' ? addMonths(focus, n) : addDays(focus, n * (mode === 'Week' ? 7 : 1))
    setMonth(startOfMonth(next))
    setSelected(toISODate(next))
  }
  const monday = startOfWeek(focus, { weekStartsOn: 1 })
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const minutes = useMemo(() => {
    const totals: Record<string, number> = {}
    for (const s of data.sessions) totals[s.date] = (totals[s.date] ?? 0) + s.minutes
    return totals
  }, [data.sessions])
  const monthMinutes = Object.entries(minutes).reduce(
    (n, [d, m]) => (d.startsWith(format(month, 'yyyy-MM')) ? n + m : n),
    0
  )
  const monthPlan = Object.entries(data.settings.plans ?? {}).reduce(
    (n, [d, m]) => (d.startsWith(format(month, 'yyyy-MM')) ? n + m : n),
    0
  )
  const daySessions = data.sessions.filter((s) => s.date === selected)
  const selectedHours = daySessions.reduce((n, s) => n + s.minutes / 60, 0)
  // Time added here is written to the day that's selected, not today.
  const addTime = (minutes: number): void =>
    logMinutes(activeCourse(data.courses)?.code ?? null, minutes, 'manual', selected)
  const rest = new Set(data.settings.restDays)
  const termEnds = new Set(TERM_ENDS.map(toISODate))

  const days = useMemo(
    () =>
      eachDayOfInterval({
        start: startOfWeek(startOfMonth(month)),
        end: endOfWeek(endOfMonth(month))
      }),
    [month]
  )

  const coursesOn = (d: Date): PlanItem[] => {
    const t = d.getTime()
    const dayEnd = t + 86_400_000
    return Object.values(p.items).filter((it) => {
      if (it.kind === 'done') return it.start.getTime() <= t && it.end.getTime() >= t
      return it.start.getTime() < dayEnd && it.end.getTime() > t
    })
  }

  const exams = new Map<string, string>()
  for (const c of data.courses)
    if (c.examAt && c.phase !== 'passed') exams.set(toISODate(parseISO(c.examAt)), c.code)

  const timeline = data.courses.filter((c) => c.phase !== 'passed')

  return (
    <div className="mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)_300px] gap-6 px-10 pt-12 pb-16">
      <div>
        <div className="pills mb-4 w-fit">
          {(['Month', 'Week', 'Day'] as const).map((k) => (
            <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>
              {k}
            </button>
          ))}
        </div>
        <header className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
              {mode === 'Month'
                ? fmtMonthYear(month)
                : mode === 'Day'
                  ? format(focus, 'EEE, MMM d')
                  : fmtShort(monday) + ' – ' + fmtShort(week[6])}
            </h1>
            <div className="mt-1 text-sm text-fog">
              {mode !== 'Month'
                ? fmtHours(
                    mode === 'Day'
                      ? selectedHours
                      : week.reduce((n, d) => n + (minutes[toISODate(d)] ?? 0), 0) / 60
                  )
                : fmtHours(monthMinutes / 60)}{' '}
              h studied
              {mode === 'Month' && monthPlan
                ? ' · ' + fmtHours(monthPlan / 60) + ' h planned'
                : ''}{' '}
              · Select a day to edit.
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" aria-label={'Previous ' + mode} onClick={() => moveMonth(-1)}>
              <ChevronLeft size={16} />
            </Button>
            <Button
              onClick={() => {
                setMonth(startOfMonth(now))
                choose(toISODate(now))
              }}
            >
              Today
            </Button>
            <Button variant="ghost" aria-label={'Next ' + mode} onClick={() => moveMonth(1)}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </header>

        {mode !== 'Month' ? (
          <div className="grid gap-3">
            {(mode === 'Week' ? week : [focus]).map((day) => {
              const iso = toISODate(day),
                actual = minutes[iso] ?? 0,
                plan = data.settings.plans?.[iso] ?? 0
              const entries = data.nutrition[iso] ?? []
              return (
                <Card key={iso} className="p-4">
                  <button className="w-full text-left" onClick={() => choose(iso)}>
                    <div className="flex justify-between">
                      <strong>
                        {format(day, 'EEEE, MMM d')} {rest.has(iso) ? ' · Rest' : ''}
                      </strong>
                      <span className="text-owl">
                        {actual}m {plan ? ' / ' + plan + 'm' : ''} {mode === 'Week' ? '↗' : ''}
                      </span>
                    </div>
                    <div className="my-3 h-1.5 rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-owl"
                        style={{
                          width:
                            Math.min(
                              100,
                              (actual /
                                (plan ||
                                  (data.settings.weeklyHours * 60) /
                                    data.settings.studyDaysPerWeek)) *
                                100
                            ) + '%'
                        }}
                      />
                    </div>
                    <p className="text-xs text-mist">
                      {[
                        exams.get(iso),
                        data.workouts[iso]?.join(', '),
                        data.workoutMeta[iso]?.minutes
                          ? data.workoutMeta[iso].minutes + 'm training'
                          : '',
                        entries.length ? entries.reduce((n, e) => n + e.calories, 0) + ' kcal' : '',
                        data.breathing.some((x) => x.date === iso) ? 'Breathing' : ''
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'No other activities'}
                    </p>
                  </button>
                  {mode === 'Day' && (
                    <>
                      <div className="log">
                        {coursesOn(day).map((it) => (
                          <button key={it.code} onClick={() => openCourse(it.code)}>
                            {it.code} · {it.kind} ↗
                          </button>
                        ))}
                      </div>
                      <h3 className="mt-5 text-sm">Study blocks</h3>
                      {daySessions.length === 0 && (
                        <p className="mt-2 text-xs text-mist">Use the day controls to log time.</p>
                      )}
                      {daySessions.map((x) => (
                        <div key={x.id} className="mt-2 rounded-lg bg-white/5 p-3 text-sm">
                          {x.code ?? 'General'} · {x.kind ?? 'focus'} · {x.minutes}m · {x.source}
                          <p className="text-mist">{x.reflection}</p>
                        </div>
                      ))}
                      <DailyLog key={iso} iso={iso} />
                    </>
                  )}
                </Card>
              )
            })}
          </div>
        ) : (
          <Card className="overflow-hidden p-3">
            <div className="grid grid-cols-7 pb-2 text-center text-[11px] tracking-[0.14em] text-fog">
              {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={month.toISOString()}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="grid grid-cols-7 gap-1.5"
              >
                {days.map((d) => {
                  const iso = toISODate(d)
                  const items = coursesOn(d)
                  const isToday = iso === toISODate(now)
                  const isRest = rest.has(iso)
                  const trained = didTrain(data, iso) ? (data.workouts[iso] ?? ['Training']) : null
                  const breathed = data.breathing.some((b) => b.date === iso)
                  const ate = (data.nutrition[iso]?.length ?? 0) > 0
                  return (
                    <div
                      key={iso}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault()
                          choose(iso)
                        }
                      }}
                      onClick={() => choose(iso)}
                      className={cx(
                        'group relative flex min-h-[92px] cursor-pointer flex-col gap-1 rounded-xl p-1.5 transition-colors',
                        isSameMonth(d, month)
                          ? 'bg-white/[0.025] hover:bg-white/[0.05]'
                          : 'opacity-35',
                        isToday && 'ring-1 ring-white/40',
                        selected === iso && 'ring-1 ring-white',
                        isRest && 'bg-forest-950/60'
                      )}
                    >
                      <div className="flex items-center justify-between px-0.5">
                        <span className={cx('text-xs', isToday ? 'text-moss-300' : 'text-fog')}>
                          {d.getDate()}
                        </span>
                        <span className="flex items-center gap-1">
                          {trained && (
                            <span title={trained.join(', ')}>
                              <Dumbbell size={11} className="text-sage-200" />
                            </span>
                          )}
                          {breathed && (
                            <span title="Breathing session">
                              <Wind size={11} className="text-moss-300" />
                            </span>
                          )}
                          {ate && (
                            <span title="Food logged">
                              <Utensils size={11} className="text-honey" />
                            </span>
                          )}
                          {isRest && <Moon size={11} className="text-mist" />}
                        </span>
                      </div>
                      {minutes[iso] || data.settings.plans?.[iso] ? (
                        <span className="text-[11px] text-moss-300">
                          {minutes[iso] ?? 0}m
                          {data.settings.plans?.[iso] ? ' / ' + data.settings.plans[iso] + 'm' : ''}
                        </span>
                      ) : null}
                      {iso === data.settings.targetFinish && (
                        <span className="text-xs text-owl">Finish goal</span>
                      )}
                      {data.books.some((b) => b.readingLog?.[iso]) && (
                        <span className="text-[10px] text-moss-300">
                          Reading · {data.books.reduce((n, b) => n + (b.readingLog?.[iso] ?? 0), 0)}
                          p
                        </span>
                      )}
                      {termEnds.has(iso) && (
                        <div className="rounded-md bg-honey/15 px-1.5 py-0.5 text-[10px] text-honey">
                          Term ends
                        </div>
                      )}
                      {exams.has(iso) && (
                        <div className="rounded-md bg-honey/20 px-1.5 py-0.5 text-[10px] text-honey">
                          ◆ {exams.get(iso)} exam
                        </div>
                      )}
                      {!isRest &&
                        items.slice(0, 3).map((it) => (
                          <span
                            key={it.code}
                            className={cx(
                              'cursor-pointer truncate rounded-md px-1.5 py-0.5 text-left text-[10px]',
                              KIND_STYLE[it.kind]
                            )}
                          >
                            {it.code}
                            {it.kind === 'grading' && ' · grading'}
                          </span>
                        ))}
                    </div>
                  )
                })}
              </motion.div>
            </AnimatePresence>
          </Card>
        )}
      </div>

      <div className="flex flex-col gap-4 pt-[76px]">
        <Card className="p-5">
          <Label>{format(fromISO(selected), 'EEEE, MMM d')}</Label>
          {data.settings.journal
            ?.filter((x) => x.date === selected)
            .map((n) => (
              <p key={n.id} className="mb-2 rounded-lg bg-owl/10 p-2 text-xs break-words">
                {n.code && n.code + ' · '}
                {n.text}
              </p>
            ))}
          {data.books.map((b) =>
            b.readingLog?.[selected] ? (
              <div key={b.id} className="mb-2 text-xs text-moss-300">
                {b.title} · {b.readingLog[selected]} pages
              </div>
            ) : null
          )}
          {data.courses.flatMap((c) =>
            (c.takeaways ?? [])
              .filter((t) => t.date === selected)
              .map((t) => (
                <button
                  key={c.code + t.id}
                  className="mb-2 block w-full rounded-lg bg-moss-400/10 p-2 text-left text-xs break-words"
                  onClick={() => openCourse(c.code)}
                >
                  {c.code} ↗ · {t.text}
                </button>
              ))
          )}
          {data.settings.reviews?.[selected] && (
            <p className="mb-2 text-xs text-sage-200">
              Weekly review · {data.settings.reviews[selected]}
            </p>
          )}
          {data.measurements?.[selected] && (
            <div className="log">
              {Object.entries(data.measurements[selected]).map(([key, v]) =>
                v !== undefined ? (
                  <p key={key}>
                    {
                      (
                        {
                          sleepMinutes: 'Sleep (min)',
                          screenMinutes: 'Phone (min)',
                          fastMinutes: 'Fast (min)',
                          kg: 'Weight (kg)',
                          fatKg: 'Fat mass (kg)',
                          muscleKg: 'Muscle mass (kg)',
                          waterKg: 'Water (kg)',
                          boneKg: 'Bone mass (kg)',
                          activeKcal: 'Active kcal',
                          exerciseMinutes: 'Exercise minutes',
                          standHours: 'Stand hours'
                        } as Record<string, string>
                      )[key]
                    }{' '}
                    · {v}
                  </p>
                ) : null
              )}
              {(['Withings', 'Apple Health'] as const).map((source) => {
                const scale = source === 'Withings'
                if (data.measurements?.[selected][scale ? 'kg' : 'activeKcal'] === undefined)
                  return null
                return (
                  <button
                    key={source}
                    onClick={() => {
                      if (
                        !window.confirm('Remove ' + source + ' measurements for ' + selected + '?')
                      )
                        return
                      useStore.setState((s) => {
                        const measurements = { ...s.data.measurements }
                        const keep = Object.entries(measurements[selected]).filter(
                          ([k]) =>
                            !(
                              scale
                                ? ['kg', 'fatKg', 'muscleKg', 'waterKg', 'boneKg']
                                : ['activeKcal', 'exerciseMinutes', 'standHours']
                            ).includes(k)
                        )
                        if (keep.length) measurements[selected] = Object.fromEntries(keep)
                        else delete measurements[selected]
                        return { data: { ...s.data, measurements } }
                      })
                    }}
                  >
                    Remove {source} {scale ? 'scale' : 'activity'}
                  </button>
                )
              })}
            </div>
          )}
          <DaySwitch iso={selected} size="sm" />
          <div className="mt-3 flex items-center justify-between text-xs text-fog">
            <span>
              {selectedHours > 0 ? `${fmtHours(selectedHours)} h studied` : 'No study time logged'}
            </span>
            <span className="flex gap-1.5">
              <button
                onClick={() => addTime(30)}
                className="flex cursor-pointer items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-mist transition-colors hover:bg-white/10 hover:text-sage-100"
                title="Add 30 minutes to this day"
              >
                <Plus size={11} /> 30m
              </button>
              <button
                onClick={() => addTime(60)}
                className="flex cursor-pointer items-center gap-1 rounded-md bg-white/[0.06] px-2 py-1 text-mist transition-colors hover:bg-white/10 hover:text-sage-100"
                title="Add 1 hour to this day"
              >
                <Plus size={11} /> 1h
              </button>
            </span>
          </div>
          <div className="mt-4 mb-2 text-xs text-mist">Workout</div>
          <WorkoutPicker iso={selected} />
          {mode !== 'Day' && <DailyLog key={selected} iso={selected} />}
        </Card>
        <Card className="max-h-[calc(100vh-420px)] overflow-y-auto p-5">
          <Label>Projected timeline</Label>
          <div className="relative mt-2 pl-4">
            <div className="absolute top-1 bottom-1 left-[5px] w-px bg-white/[0.08]" />
            {timeline.map((c, i) => {
              const it = p.items[c.code]
              const prev = i > 0 ? p.items[timeline[i - 1].code] : undefined
              const crossed = TERM_ENDS.find((t) => it.start > t && (!prev || prev.start <= t))
              return (
                <div key={c.code}>
                  {crossed && (
                    <div className="my-3 -ml-4 flex items-center gap-2 text-[10px] tracking-[0.14em] text-honey">
                      <div className="h-px flex-1 bg-honey/25" />
                      TERM ENDS {fmtShort(crossed).toUpperCase()}
                      <div className="h-px flex-1 bg-honey/25" />
                    </div>
                  )}
                  <button
                    onClick={() => openCourse(c.code)}
                    className="relative flex w-full cursor-pointer items-baseline gap-2 py-1.5 text-left"
                  >
                    <span
                      className={cx(
                        'absolute top-[11px] -left-[14px] h-2 w-2 rounded-full',
                        it.kind === 'active'
                          ? 'bg-moss-400 animate-breathe'
                          : it.kind === 'grading'
                            ? 'bg-sage-200'
                            : 'bg-white/20'
                      )}
                    />
                    <span className="w-12 shrink-0 text-xs text-moss-300">{c.code}</span>
                    <span className="flex-1 truncate text-xs text-mist">{c.name}</span>
                    <span className="shrink-0 text-[11px] text-fog">{fmtShort(it.end)}</span>
                  </button>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </div>
  )
}
