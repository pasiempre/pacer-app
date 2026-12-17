import { useMemo, useState } from 'react'
import { addWeeks, format } from 'date-fns'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { studyWeek } from '../lib/planning'
import { fromISO, toISODate } from '../lib/dates'
import { activeCourse } from '../lib/pace'
import { useStore } from '../store'
import { Button, Card, Label } from './ui'

const duration = (m: number): string =>
  m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : m + 'm'

export function StudyWeek({ now }: { now: Date }): React.JSX.Element {
  const { data, updateSettings, timer, toggleRestDay, setFocusOpen, startTimer } = useStore()
  const [offset, setOffset] = useState(0)
  const [preview, setPreview] = useState(false)
  const [cap, setCap] = useState(10)
  const [length, setLength] = useState<number>()
  const today = toISODate(now)
  const days = useMemo(
    () => studyWeek(data, addWeeks(now, offset), today, cap * 60),
    [data, now, offset, today, cap]
  )
  const sum = days.reduce((a, d) => a + d.actual, 0)
  const planned = days.reduce((a, d) => a + (preview ? (d.suggested ?? d.planned) : d.planned), 0)
  const unallocated = Math.max(
    0,
    data.settings.weeklyHours * 60 -
      days.reduce(
        (sum, d) =>
          sum + Math.max(d.actual, !d.rest && d.iso >= today ? (d.suggested ?? d.planned) : 0),
        0
      )
  )
  const peak = Math.max(
    1,
    ...days.map((d) => Math.max(d.actual, preview ? (d.suggested ?? d.planned) : d.planned))
  )
  const [editing, edit] = useState(false)
  const resting = data.settings.restDays.includes(today)
  const todayPlan = resting ? 0 : (data.settings.plans?.[today] ?? 0)
  const left = Math.max(0, todayPlan - (days.find((d) => d.iso === today)?.actual ?? 0))
  const minutes = length ?? data.settings.focusMinutes
  const active = activeCourse(data.courses)
  const change = (n: number): void => {
    setOffset(n)
    setPreview(false)
  }
  return (
    <Card className="mb-5 bg-linear-to-br from-[#15202d] to-[#0a0d11] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Label>Study week</Label>
          <div className="flex items-center gap-2 text-sm">
            <button aria-label="Previous study week" onClick={() => change(offset - 1)}>
              <ChevronLeft size={16} />
            </button>
            {format(fromISO(days[0].iso), 'MMM d')} – {format(fromISO(days[6].iso), 'MMM d')}
            <button aria-label="Next study week" onClick={() => change(offset + 1)}>
              <ChevronRight size={16} />
            </button>
            {!!offset && <button onClick={() => change(0)}>This week</button>}
          </div>
        </div>
        <div className="text-right">
          <strong className="text-2xl font-medium">{duration(sum)}</strong> /{' '}
          {data.settings.weeklyHours}h goal
          <div className="text-xs text-sage-200">
            {duration(planned)} {preview ? 'in preview' : 'planned'} ·{' '}
            {duration(Math.max(0, data.settings.weeklyHours * 60 - sum))} left
          </div>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-2">
        {days.map((d) => {
          const plan = preview ? (d.suggested ?? d.planned) : d.planned
          return (
            <div
              key={d.iso}
              aria-current={today === d.iso ? 'date' : undefined}
              className={
                'rounded-xl p-2 text-center text-xs ' +
                (today === d.iso
                  ? 'bg-teal-700/50 ring-1 ring-teal-300 text-teal-50'
                  : 'bg-white/4')
              }
            >
              <span>{today === d.iso ? 'Today' : format(fromISO(d.iso), 'EEE d')}</span>
              <div className="my-2 flex h-16 items-end justify-center gap-1">
                <div
                  className="w-1/4 rounded-t bg-owl"
                  style={{ height: (d.actual / peak) * 100 + '%' }}
                />
                <div
                  className={
                    'w-1/4 rounded-t ' + (preview && d.suggested ? 'bg-honey' : 'bg-white/25')
                  }
                  style={{ height: (plan / peak) * 100 + '%' }}
                />
              </div>
              <span className="block text-owl">{d.actual ? duration(d.actual) : '—'}</span>
              <span className="text-[11px] text-sage-200">
                {plan ? duration(plan) : d.rest ? 'Rest' : 'Open'}
              </span>
              {editing && (
                <div className="mt-2 grid gap-2">
                  <input
                    className="field w-full"
                    type="number"
                    min={0}
                    max={1440}
                    aria-label={d.iso + ' planned minutes'}
                    defaultValue={d.planned}
                    disabled={d.rest}
                    onBlur={(e) => {
                      if (e.target.validity.valid)
                        updateSettings({
                          plans: { ...data.settings.plans, [d.iso]: +e.target.value }
                        })
                      else e.target.value = String(d.planned)
                    }}
                  />
                  <button className="text-owl" onClick={() => toggleRestDay(d.iso)}>
                    {d.rest ? 'Activate' : 'Rest'}
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="text-mist">
          <span className="text-owl">Logged</span> / planned · {editing ? 'Edit in minutes' : ''}{' '}
          {!preview && (
            <button className="text-owl" onClick={() => edit(!editing)}>
              {editing ? 'Done' : 'Edit week'}
            </button>
          )}
        </span>
        {(preview ||
          (days.some((d) => d.iso >= today && !d.rest && !d.planned) &&
            sum < data.settings.weeklyHours * 60)) &&
          (!preview ? (
            <Button
              onClick={() => {
                edit(false)
                setPreview(true)
              }}
            >
              Plan remaining hours
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setPreview(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                disabled={!days.some((d) => d.suggested)}
                onClick={() => {
                  const plans = { ...data.settings.plans }
                  for (const d of days) if (d.suggested) plans[d.iso] = d.suggested
                  updateSettings({ plans })
                  setPreview(false)
                }}
              >
                Save plan
              </Button>
            </div>
          ))}
      </div>
      {preview && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-honey">
          <label>
            Daily limit{' '}
            <select className="field" value={cap} onChange={(e) => setCap(+e.target.value)}>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}h
                </option>
              ))}
            </select>
          </label>
          <span>Gold bars fill open days only. Existing plans and rest days are unchanged.</span>
          {unallocated > 0 && <strong>{duration(unallocated)} unallocated</strong>}
        </div>
      )}
      {!offset && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
          <div className="text-sm">
            {active?.code ?? 'General study'} ·{' '}
            {resting
              ? 'Rest day'
              : todayPlan
                ? left
                  ? duration(left) + ' left today'
                  : 'Daily plan reached'
                : 'Choose a focus block'}
          </div>
          {timer.status === 'idle' ? (
            <div className="flex items-center gap-2">
              <div className="pills">
                {[
                  ...new Set([
                    15,
                    25,
                    data.settings.focusMinutes,
                    ...(left > 0 && Number.isInteger(left) && left < data.settings.focusMinutes
                      ? [left]
                      : [])
                  ])
                ]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <button key={n} aria-pressed={minutes === n} onClick={() => setLength(n)}>
                      {n}m
                    </button>
                  ))}
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  setFocusOpen(true, 'focus')
                  startTimer('focus', minutes)
                  setLength(undefined)
                }}
              >
                <Play size={14} />
                Start {minutes}m
              </Button>
            </div>
          ) : (
            <Button onClick={() => setFocusOpen(true)}>Return to timer</Button>
          )}
        </div>
      )}
    </Card>
  )
}
