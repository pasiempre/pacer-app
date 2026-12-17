import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { ArrowUpRight } from 'lucide-react'
import { useStore } from '../store'
import {
  displayValue,
  metricSummary,
  metrics,
  Measure,
  patternDays,
  studySplit
} from '../lib/patterns'
import { Card, Label } from './ui'

export function Patterns({ end }: { end: Date }): React.JSX.Element {
  const { data, openDay } = useStore()
  const [length, range] = useState(28)
  const [picked, pick] = useState('')
  const [metric, select] = useState<Exclude<Measure, 'study'>>('sleep')
  const time = end.getTime()
  const days = useMemo(() => patternDays(data, new Date(time), length * 2), [data, time, length])
  const current = days.slice(length),
    previous = days.slice(0, length)
  const day = current.find((d) => d.iso === picked) ?? current[length - 1]
  const rows = metrics.map(([key, name, color]) => ({
    key,
    name,
    color,
    ...metricSummary(current, key),
    prior: metricSummary(previous, key)
  }))
  const chosen = rows.find((r) => r.key === metric)!
  const split = studySplit(current, metric)
  const [low, high] = split.groups
  const delta =
    chosen.value !== null && chosen.prior.value !== null ? chosen.value - chosen.prior.value : null
  const info = rows
    .filter((r) => day[r.key] !== null)
    .map(({ key, name }) =>
      key === 'training'
        ? (data.workouts[day.iso]?.join(', ') || 'Training') +
          (data.workoutMeta[day.iso]?.minutes
            ? ' · ' + data.workoutMeta[day.iso].minutes + 'm'
            : '')
        : name + ' ' + displayValue(key, day[key])
    )
  const reference = displayValue(metric, split.threshold)
  const peak = Math.max(1, ...split.groups.map((g) => g.minutes ?? 0))
  return (
    <Card className="mb-5 p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Label>Daily patterns</Label>
          <div className="mt-1 text-lg font-medium">
            {format(current[0].date, 'MMM d')} – {format(end, 'MMM d, yyyy')}
          </div>
        </div>
        <div className="pills">
          {[7, 14, 28].map((n) => (
            <button
              key={n}
              aria-pressed={length === n}
              onClick={() => {
                range(n)
              }}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-1">
        <div className="mr-1 grid w-24 shrink-0 gap-1 text-xs">
          {rows.map(({ key, name, color }) =>
            key === 'study' ? (
              <span className="h-5 leading-5" key={key}>
                {name}
              </span>
            ) : (
              <button
                key={key}
                aria-pressed={metric === key}
                onClick={() => select(key)}
                className="flex h-5 cursor-pointer items-center justify-between text-mist hover:text-white"
                style={metric === key ? { color } : undefined}
              >
                {name}
                {metric === key && <span>●</span>}
              </button>
            )
          )}
          <span className="h-4" />
        </div>
        {current.map((d, i) => (
          <button
            key={d.iso}
            aria-label={'Activity ' + d.iso}
            aria-pressed={day.iso === d.iso}
            onClick={() => pick(d.iso)}
            className={
              'grid min-w-0 flex-1 cursor-pointer gap-1 rounded hover:outline hover:outline-white/60 ' +
              (day.iso === d.iso ? 'outline outline-white ' : '') +
              (i && i % 7 === 0 ? 'ml-1' : '')
            }
          >
            {rows.map(({ key, name, color, peak }) => {
              const n = d[key]
              return (
                <span
                  key={key}
                  title={name + ' · ' + (n === null ? 'No entry' : displayValue(key, n))}
                  className="h-5 rounded-sm"
                  style={{
                    background: n === null ? '#222' : color,
                    opacity: n === null ? 1 : 0.25 + (0.75 * n) / peak
                  }}
                />
              )
            })}
            <span className="h-4 text-[10px] text-mist">
              {format(d.date, length === 7 ? 'EEE' : 'd')}
            </span>
          </button>
        ))}
        <div className="ml-2 grid w-20 gap-1 text-right text-xs text-sage-200">
          {rows.map((r) => (
            <span
              className="h-5 leading-5"
              key={r.key}
              title={(r.total ? 'Total' : 'Average') + ' · ' + r.count + ' days logged'}
            >
              {displayValue(r.key, r.value)}
            </span>
          ))}
          <span className="h-4" />
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-mist">
        Choose a row to compare it with study time. Brighter cells mean higher values in that row.
        Gray means no entry. Study, reading, training and breathing show totals. Other rows average
        logged days.
      </p>
      <div className="my-5 flex items-start justify-between gap-3 rounded-xl bg-white/5 p-4 text-sm">
        <div aria-live="polite">
          <b>{format(day.date, 'EEE, MMM d')}</b>
          <p className="mt-1 text-xs leading-relaxed text-sage-200">
            {info.join(' · ') || 'No activity logged'}
          </p>
          {data.sessions
            .filter((s) => s.date === day.iso && s.reflection)
            .map((s) => (
              <p key={s.id} className="mt-2 break-words text-xs text-mist">
                {s.code ?? 'Study'} · {s.reflection}
              </p>
            ))}
        </div>
        <button
          onClick={() => openDay(day.iso)}
          className="flex shrink-0 items-center gap-1 text-xs text-moss-300"
        >
          Open day
          <ArrowUpRight size={14} />
        </button>
      </div>
      <div className="grid grid-cols-[1fr_1.5fr] gap-6 border-t border-white/10 pt-5">
        <div>
          <Label>
            {chosen.name} · {chosen.total ? 'total' : 'daily average'}
          </Label>
          <div className="my-2 text-3xl font-medium tracking-tight" style={{ color: chosen.color }}>
            {displayValue(metric, chosen.value)}
          </div>
          <p className="text-xs leading-relaxed text-mist">
            {chosen.count} of {length} days logged
            <br />
            {delta === null
              ? 'Previous ' + length + ' days · ' + displayValue(metric, chosen.prior.value)
              : (Math.abs(delta) < 0.5
                  ? 'No change'
                  : (delta > 0 ? '↑ ' : '↓ ') + displayValue(metric, Math.abs(delta))) +
                ' vs previous ' +
                length +
                ' days'}{' '}
            ({chosen.prior.count} logged)
          </p>
        </div>
        <div>
          <Label>Average study time · {chosen.name}</Label>
          {split.ready ? (
            <>
              {split.groups.map((g, i) => (
                <div className="mt-3 flex items-center gap-2 text-xs" key={i}>
                  <span className="w-28 text-sage-200">
                    {metric === 'training'
                      ? i
                        ? 'Logged'
                        : 'No entry'
                      : (i ? '≥ ' : '< ') + reference}{' '}
                    · {g.count}d
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                    <div
                      className="h-full rounded-full"
                      style={{ width: (100 * g.minutes!) / peak + '%', background: chosen.color }}
                    />
                  </div>
                  <span className="w-16 text-right">{displayValue('study', g.minutes)}</span>
                </div>
              ))}
              <p className="mt-3 text-xs leading-relaxed text-mist">
                {metric === 'training'
                  ? 'Training logs compared across study days. Missing entries can include unlogged workouts.'
                  : 'Split at the middle logged value on ' +
                    split.count +
                    ' study days. This comparison cannot establish cause.'}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-mist">
              {metric === 'training'
                ? 'Log study time on at least three days with training entries and three without.'
                : 'Study and ' +
                  chosen.name.toLowerCase() +
                  ' overlap on ' +
                  split.count +
                  ' days. Comparing study time requires three days below the middle value and three at or above it.'}
              {split.count > 0 && ' Currently ' + low.count + ' and ' + high.count + '.'}
            </p>
          )}
        </div>
      </div>
    </Card>
  )
}
