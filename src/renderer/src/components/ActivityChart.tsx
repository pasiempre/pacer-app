import { useState } from 'react'
import { format, addDays } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { numberText, activityDays, aggregate, ActivityDay, Metric } from '../lib/activity'
import { useStore } from '../store'
import { toISODate } from '../lib/dates'
import type { HomeView } from '../lib/types'
import { Card } from './ui'

const names: Record<Metric, string> = {
  minutes: 'Minutes',
  sets: 'Sets',
  reps: 'Reps',
  active: 'Active kcal',
  calories: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  breath: 'Breathing',
  study: 'Study',
  groups: 'Groups',
  training: 'Training'
}
const units: Record<Metric, string> = {
  minutes: ' min',
  active: ' kcal',
  sets: ' sets',
  reps: ' reps',
  calories: ' kcal',
  protein: ' g',
  carbs: ' g',
  fat: ' g',
  study: ' min',
  breath: ' min',
  groups: ' groups',
  training: ' day'
}
export function ActivityChart({
  now,
  food = false,
  selected,
  select
}: {
  now: Date
  food?: boolean
  selected: string
  select: (iso: string) => void
}): React.JSX.Element {
  const data = useStore((s) => s.data)
  const [range, setRange] = useState(7)
  const [offset, setOffset] = useState(0)
  const [choice, pick] = useState<Metric>()
  const [hover, setHover] = useState<string>()
  const metrics: Metric[] = food
    ? ['calories', 'protein', 'carbs', 'fat']
    : ['minutes', 'sets', 'reps', 'active', 'groups']
  const all = activityDays(data, addDays(now, -range * offset), range * 2)
  const days = all.slice(range, range * 2),
    prior = all.slice(0, range)
  const metric: Metric =
    choice ??
    (food ? 'calories' : (metrics.find((k) => days.some((d) => d[k] !== null)) ?? 'minutes'))
  const target =
    metric === 'calories' || metric === 'protein' || metric === 'carbs' || metric === 'fat'
      ? data.settings.macroTargets[metric]
      : 0
  const max = Math.max(1, target, ...days.map((d) => d[metric] ?? 0))
  const count = days.filter((d) => d[metric] !== null).length
  const trainedDays = days.filter((d) => d.training).length
  const current = aggregate(days, metric, food),
    previous = aggregate(prior, metric, food)
  const diff = current !== null && previous !== null ? current - previous : null
  const point = days.find((d) => d.iso === (hover ?? selected))
  const jump = (n: number): void => {
    setOffset(n)
    setHover(undefined)
    select(toISODate(addDays(now, -range * n)))
  }
  const caption = (d: ActivityDay): string =>
    format(d.date, 'EEE, MMM d') +
    ' · ' +
    (d[metric] === null
      ? d.training && !food
        ? 'Trained · no ' + names[metric].toLowerCase()
        : 'No entry'
      : numberText(d[metric]) + units[metric])
  return (
    <Card className={'activity mb-5 p-5 ' + (food ? 'food' : 'training')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button aria-label="Previous period" onClick={() => jump(offset + 1)}>
            <ChevronLeft size={17} />
          </button>
          <strong className="text-sm">
            {format(days[0].date, 'MMM d')} – {format(days.at(-1)!.date, 'MMM d')}
          </strong>
          <button aria-label="Next period" disabled={!offset} onClick={() => jump(offset - 1)}>
            <ChevronRight size={17} />
          </button>
          {selected !== toISODate(now) && (
            <button className="text-xs underline" onClick={() => jump(0)}>
              Today
            </button>
          )}
        </div>
        <div className="pills">
          {[7, 14, 28].map((n) => (
            <button
              key={n}
              aria-pressed={range === n}
              onClick={() => {
                jump(0)
                setRange(n)
              }}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className={'mt-4 grid gap-2 ' + (food ? 'grid-cols-4' : 'grid-cols-5')}>
        {metrics.map((k) => (
          <button key={k} className="stat" aria-pressed={metric === k} onClick={() => pick(k)}>
            <span>
              {names[k]}
              {food ? ' / day' : k === 'groups' ? ' · sum' : ''}
            </span>
            <b>
              {numberText(aggregate(days, k, food))}
              {food && k !== 'calories' ? ' g' : ''}
            </b>
          </button>
        ))}
      </div>
      <div className="my-3 flex flex-wrap justify-between gap-1 text-xs text-sage-200">
        <span>
          {food
            ? count + ' of ' + range + ' days logged · averages exclude blanks'
            : trainedDays + ' training days · ' + count + ' with ' + names[metric].toLowerCase()}
          {target > 0 ? ' · target ' + target + units[metric] : ''}
        </span>
        {diff !== null && (
          <span>
            {diff > 0 ? '+' : ''}
            {numberText(diff)}
            {units[metric]} vs previous {range} days
          </span>
        )}
      </div>
      <div className="relative flex h-28 gap-1" onMouseLeave={() => setHover(undefined)}>
        {target > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-white/50"
            style={{ bottom: (target / max) * 100 + '%' }}
          />
        )}
        {days.map((d) => (
          <button
            key={d.iso}
            aria-label={caption(d)}
            aria-pressed={d.iso === selected}
            className="daybar"
            onClick={() => select(d.iso)}
            onFocus={() => setHover(d.iso)}
            onBlur={() => setHover(undefined)}
            onMouseEnter={() => setHover(d.iso)}
          >
            <span
              style={{
                height: ((d[metric] ?? 0) / max) * 100 + '%',
                minHeight: d[metric] !== null ? '3px' : '0'
              }}
            />
            {d.training && !food && d[metric] === null ? (
              <i className="absolute bottom-2 h-2 w-2 rounded-full border border-moss-300" />
            ) : null}
            {range === 7 && d[metric] !== null && (
              <b className="absolute top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-xs font-medium">
                {numberText(d[metric])}
              </b>
            )}
            <small>{range === 7 ? format(d.date, 'EEE') : format(d.date, 'd')}</small>
          </button>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap justify-between gap-1 text-xs">
        <span>{point ? caption(point) : 'Choose a day'}</span>
        <span className="text-mist">Select a bar to open its log</span>
      </div>
    </Card>
  )
}

export function WeekStrip({
  now,
  onPick
}: {
  now: Date
  onPick: (v: HomeView) => void
}): React.JSX.Element {
  const data = useStore((s) => s.data)
  const days = activityDays(data, now, 7)
  const items: [Metric, HomeView, string][] = [
    ['study', 'education', '#96bdf5'],
    ['training', 'workouts', '#91ddb2'],
    ['calories', 'nutrition', '#eac27e']
  ]
  return (
    <div className="mb-6 grid grid-cols-3 gap-3">
      {items.map(([k, tab, color]) => {
        const max = Math.max(1, ...days.map((d) => d[k] ?? 0))
        const n = aggregate(days, k, k === 'calories')
        return (
          <button
            key={k}
            onClick={() => onPick(tab)}
            className="glass flex items-end justify-between gap-2 rounded-2xl p-4 text-left hover:border-white/30"
          >
            <div>
              <div className="text-xs text-sage-200">
                {k === 'calories' ? 'Nutrition' : names[k]} ↗
              </div>
              <div className="mt-1 text-lg font-semibold">
                {k === 'study'
                  ? numberText((n ?? 0) / 60) + ' h'
                  : k === 'training'
                    ? (n ?? 0) + ' / 7 days'
                    : numberText(n) + ' kcal'}
              </div>
              <div className="text-[11px] text-mist">
                {k === 'calories'
                  ? 'Avg · ' + days.filter((d) => d.calories !== null).length + ' of 7 days logged'
                  : 'Last 7 days'}
              </div>
            </div>
            <div className="flex h-12 items-end gap-1">
              {days.map((d) => (
                <span
                  key={d.iso}
                  title={format(d.date, 'EEE') + ' · ' + numberText(d[k]) + units[k]}
                  style={{
                    background: d[k] === null ? '#393939' : color,
                    height: Math.max(6, ((d[k] ?? 0) / max) * 100) + '%'
                  }}
                  className="w-1.5 rounded-full"
                />
              ))}
            </div>
          </button>
        )
      })}
    </div>
  )
}
