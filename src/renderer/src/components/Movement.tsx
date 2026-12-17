import { useState } from 'react'
import { numberText } from '../lib/activity'
import { ActivityChart } from './ActivityChart'
import { exerciseHistory, activityDays } from '../lib/activity'
import { trained } from '../lib/tracking'
import { WorkoutDetails } from './DailyLog'
import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns'
import { Dumbbell } from 'lucide-react'
import { useStore } from '../store'
import { fromISO, toISODate } from '../lib/dates'
import { MUSCLE_GROUPS, MuscleGroup } from '../lib/types'
import { cx } from '../lib/cx'
import { Card, Label } from './ui'

/** Tap the muscle groups trained on a given day. */
export function WorkoutPicker({ iso }: { iso: string }): React.JSX.Element {
  const groups = useStore((s) => s.data.workouts[iso]) ?? []
  const toggleWorkout = useStore((s) => s.toggleWorkout)
  return (
    <div className="flex flex-wrap gap-1.5">
      {MUSCLE_GROUPS.map((g) => (
        <button
          key={g}
          onClick={() => toggleWorkout(iso, g)}
          aria-pressed={groups.includes(g)}
          className={cx(
            'cursor-pointer rounded-full px-3 py-1 text-xs transition-colors',
            groups.includes(g)
              ? 'bg-white font-semibold text-black'
              : 'border border-white/10 text-mist hover:text-sage-100'
          )}
        >
          {g}
        </button>
      ))}
    </div>
  )
}

function lastTrained(workouts: Record<string, MuscleGroup[]>): Map<MuscleGroup, string> {
  const last = new Map<MuscleGroup, string>()
  for (const [iso, groups] of Object.entries(workouts))
    for (const g of groups) if (!last.has(g) || last.get(g)! < iso) last.set(g, iso)
  return last
}

export function MovementCard({ now }: { now: Date }): React.JSX.Element {
  const data = useStore((s) => s.data)
  const workouts = data.workouts
  const todayIso = toISODate(now)
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const thisWeek = week.filter((d) => trained(data, toISODate(d))).length
  const last = lastTrained(workouts)
  const stale = MUSCLE_GROUPS.filter((g) => g !== 'Cardio' && g !== 'Core')
    .map((g) => ({
      g,
      days: last.has(g) ? differenceInCalendarDays(now, fromISO(last.get(g)!)) : null
    }))
    .filter((x) => x.days !== null && x.days >= 7)

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <Label>Movement</Label>
          <div className="text-sm text-sage-200">
            {trained(data, todayIso) ? 'Trained today. Nice.' : 'Did you train today?'}
          </div>
        </div>
        <div className="flex items-center gap-1.5" title={`${thisWeek} workouts this week`}>
          {week.map((d) => {
            const iso = toISODate(d)
            return (
              <div key={iso} className="flex flex-col items-center gap-1">
                <span
                  className={cx(
                    'h-2 w-2 rounded-full',
                    trained(data, iso)
                      ? 'bg-white'
                      : iso === todayIso
                        ? 'border border-white/40'
                        : 'bg-white/10'
                  )}
                />
                <span className="text-[9px] text-fog">{format(d, 'EEEEE')}</span>
              </div>
            )
          })}
        </div>
      </div>
      <div className="mt-4">
        <WorkoutPicker iso={todayIso} />
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-fog">
        <Dumbbell size={12} />
        {thisWeek} {thisWeek === 1 ? 'workout' : 'workouts'} this week
        {stale.length > 0 && (
          <span className="text-mist">
            {' '}
            · {stale.map((x) => `${x.g} ${x.days}d ago`).join(', ')}
          </span>
        )}
      </div>
    </Card>
  )
}

function Strength({ end }: { end: string }): React.JSX.Element {
  const data = useStore((s) => s.data)
  const history = exerciseHistory(data, end)
  const [name, setName] = useState('')
  const [metric, pick] = useState<'best' | 'reps' | 'volume'>('best')
  const current = history.has(name)
    ? name
    : Array.from(history.keys()).sort((a, b) =>
        history.get(b)!.at(-1)!.iso.localeCompare(history.get(a)!.at(-1)!.iso)
      )[0]
  const rows = history.get(current) ?? []
  const recent = rows.slice(-8)
  const best = Math.max(0, ...rows.map((r) => r[metric]))
  const last = recent.at(-1),
    previous = recent.at(-2)
  const unit = metric === 'reps' ? 'reps' : current?.slice(-2)
  return (
    <Card className="p-5">
      <Label>Exercise progress</Label>
      {!last ? (
        <p className="text-sm text-mist">
          Add a set in Workout details to track your best weight, total reps and lifting volume over
          time.
        </p>
      ) : (
        <>
          <select
            className="field mb-3 w-full text-sm"
            aria-label="Exercise history"
            value={current}
            onChange={(e) => setName(e.target.value)}
          >
            {Array.from(history.keys()).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <div className="pills w-fit">
            {(['best', 'reps', 'volume'] as const).map((k) => (
              <button key={k} aria-pressed={metric === k} onClick={() => pick(k)}>
                {k === 'best' ? 'Top weight' : k === 'reps' ? 'Reps' : 'Volume'}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-end justify-between">
            <b className="text-xl">
              {numberText(last[metric])} {unit}
            </b>
            <span className="text-xs text-moss-300">
              Best · {numberText(best)} {unit}
            </span>
          </div>
          <p className="mt-1 text-xs text-mist">
            {previous
              ? (last[metric] > previous[metric] ? '+' : '') +
                numberText(last[metric] - previous[metric]) +
                ' ' +
                unit +
                ' vs previous session'
              : 'First session logged'}
            {metric === 'volume' ? ' · weight × reps' : ''}
          </p>
          <div className="mt-4 flex h-28 gap-1">
            {recent.map((r) => (
              <div
                key={r.iso}
                title={r.iso + ' · ' + numberText(r[metric]) + ' ' + unit}
                className="flex min-w-0 flex-1 flex-col justify-end gap-1 text-center text-[10px] text-sage-200"
              >
                <span>{numberText(r[metric])}</span>
                <div
                  className="mx-auto w-full max-w-12 rounded-t-md bg-gradient-to-b from-moss-400 to-moss-400/20"
                  style={{ height: Math.max(2, (72 * r[metric]) / Math.max(1, best)) }}
                />
                {format(fromISO(r.iso), 'M/d')}
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}

export function WorkoutsPanel({ now }: { now: Date }): React.JSX.Element {
  const { data, setWorkoutMeta, toggleWorkout } = useStore()
  const today = toISODate(now)
  const [date, setDate] = useState<string>()
  const iso = date ?? today
  const days = activityDays(data, fromISO(iso), 28)
  const week = days.slice(-7)
  const previous = Object.keys(data.workoutMeta)
    .filter((d) => d < iso && data.workoutMeta[d].sets?.length)
    .sort()
    .at(-1)
  const w = data.workoutMeta[iso]
  const goal = data.settings.workoutGoal
  const history = Object.keys({ ...data.workouts, ...data.workoutMeta })
    .filter((d) => d <= iso && trained(data, d))
    .sort()
    .reverse()
    .slice(0, 10)
  return (
    <>
      <ActivityChart now={now} selected={iso} select={setDate} />
      <div className="tracker-grid">
        <div className="grid min-w-0 gap-4">
          <Card className="p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Label>{iso === today ? 'Today' : format(fromISO(iso), 'EEEE, MMM d')}</Label>
              <span className="text-xs text-mist">
                {week.filter((d) => d.training).length} training days in 7
                {goal ? ' · weekly goal ' + goal : ''}
              </span>
            </div>
            <WorkoutPicker iso={iso} />
            {previous && !w?.sets?.length && (
              <button
                className="mt-3 rounded-xl bg-moss-300/10 px-3 py-2 text-xs text-moss-300"
                onClick={() => {
                  const rows = data.workoutMeta[previous].sets!
                  setWorkoutMeta(iso, {
                    sets: rows.map((x) => ({ ...x, id: crypto.randomUUID() }))
                  })
                  for (const g of data.workouts[previous] ?? [])
                    if (!data.workouts[iso]?.includes(g)) toggleWorkout(iso, g)
                }}
              >
                Repeat {format(fromISO(previous), 'MMM d')} ·{' '}
                {data.workoutMeta[previous].sets!.length}{' '}
                {data.workoutMeta[previous].sets!.length === 1 ? 'set' : 'sets'}
                {data.workouts[previous]?.length ? ' + groups' : ''}
              </button>
            )}
            <WorkoutDetails key={iso} iso={iso} />
          </Card>
          <Strength end={iso} />
          <Card className="p-5">
            <Label>Training journal</Label>
            {!history.length && (
              <p className="text-sm text-mist">Your sessions will appear here.</p>
            )}
            {history.map((d) => (
              <details key={d} className="border-t border-white/10 py-2 text-sm">
                <summary>
                  {format(fromISO(d), 'MMM d')} · {data.workouts[d]?.join(', ') || 'Training'}{' '}
                  {data.workoutMeta[d]?.minutes ? ' · ' + data.workoutMeta[d].minutes + 'm' : ''}
                </summary>
                <div className="mt-2 text-xs text-mist">
                  {data.workoutMeta[d]?.sets?.map((x) => (
                    <p key={x.id}>
                      {x.name} · {x.reps} × {x.weight} {x.unit}
                    </p>
                  ))}
                  {data.workoutMeta[d]?.note || 'No note'}
                </div>
              </details>
            ))}
          </Card>
        </div>
        <Card className="p-5">
          <Label>Training balance</Label>
          <p className="mb-4 text-xs text-mist">
            28 days through {format(fromISO(iso), 'MMM d')} · one square per day
          </p>
          {MUSCLE_GROUPS.map((g) => {
            const dates = Object.keys(data.workouts)
              .filter((d) => d <= iso && data.workouts[d].includes(g))
              .sort()
            const count = dates.filter((d) => d >= days[0].iso).length
            return (
              <div key={g} className="mb-4">
                <div className="mb-1.5 flex justify-between text-xs">
                  <span>
                    {g} · {count}
                  </span>
                  <span className="text-mist">
                    {dates.length
                      ? 'Last ' + format(fromISO(dates.at(-1)!), 'MMM d')
                      : 'No check-in'}
                  </span>
                </div>
                <div className="flex gap-0.5">
                  {days.map((d, i) => (
                    <span
                      key={d.iso}
                      title={d.iso}
                      className={cx(
                        'h-3 flex-1 rounded-[2px]',
                        i && i % 7 === 0 ? 'ml-1' : '',
                        data.workouts[d.iso]?.includes(g) ? 'bg-moss-400' : 'bg-white/10'
                      )}
                    />
                  ))}
                </div>
              </div>
            )
          })}
          <p className="text-xs text-mist">
            Based on group check-ins. Sets without a group still count toward exercise progress.
          </p>
        </Card>
      </div>
    </>
  )
}
