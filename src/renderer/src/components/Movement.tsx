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
  const workouts = useStore((s) => s.data.workouts)
  const todayIso = toISODate(now)
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const thisWeek = week.filter((d) => workouts[toISODate(d)]?.length).length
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
            {workouts[todayIso]?.length ? 'Trained today. Nice.' : 'Did you train today?'}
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
                    workouts[iso]?.length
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
