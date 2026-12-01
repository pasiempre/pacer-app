import { useMemo, useState } from 'react'
import {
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
import { ChevronLeft, ChevronRight, Dumbbell, Moon } from 'lucide-react'
import { format } from 'date-fns'
import { DaySwitch } from '../components/DaySwitch'
import { WorkoutPicker } from '../components/Movement'
import { fmtHours } from '../lib/hours'
import { useStore } from '../store'
import { useProjection, useToday } from '../hooks'
import { PlanItem } from '../lib/pace'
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
  const { data, openCourse } = useStore()
  const p = useProjection()
  const now = useToday()
  const [month, setMonth] = useState(startOfMonth(now))
  const [selected, setSelected] = useState(toISODate(now))
  const selectedHours = data.sessions
    .filter((s) => s.date === selected)
    .reduce((n, s) => n + s.minutes / 60, 0)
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
    <div className="mx-auto grid max-w-[1240px] grid-cols-[1fr_300px] gap-6 px-10 pt-12 pb-16">
      <div>
        <header className="mb-6 flex items-end justify-between">
          <div>
            <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
              {fmtMonthYear(month)}
            </h1>
            <div className="mt-1 text-sm text-fog">
              Pick a day to set it as active or rest and log a workout. The plan already assumes
              about one rest day a week.
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft size={16} />
            </Button>
            <Button onClick={() => setMonth(startOfMonth(now))}>Today</Button>
            <Button variant="ghost" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </header>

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
                const trained = data.workouts[iso]
                return (
                  <div
                    key={iso}
                    onClick={() => setSelected(iso)}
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
                        {isRest && <Moon size={11} className="text-mist" />}
                      </span>
                    </div>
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
                        <button
                          key={it.code}
                          onClick={(e) => {
                            e.stopPropagation()
                            openCourse(it.code)
                          }}
                          className={cx(
                            'cursor-pointer truncate rounded-md px-1.5 py-0.5 text-left text-[10px]',
                            KIND_STYLE[it.kind]
                          )}
                        >
                          {it.code}
                          {it.kind === 'grading' && ' · grading'}
                        </button>
                      ))}
                  </div>
                )
              })}
            </motion.div>
          </AnimatePresence>
        </Card>
      </div>

      <div className="flex flex-col gap-4 pt-[76px]">
        <Card className="p-5">
          <Label>{format(fromISO(selected), 'EEEE, MMM d')}</Label>
          <DaySwitch iso={selected} size="sm" />
          <div className="mt-3 text-xs text-fog">
            {selectedHours > 0 ? `${fmtHours(selectedHours)} h studied` : 'No study time logged'}
          </div>
          <div className="mt-4 mb-2 text-xs text-mist">Workout</div>
          <WorkoutPicker iso={selected} />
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
