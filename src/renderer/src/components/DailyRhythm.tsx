import { useState, useEffect } from 'react'
import { format, subDays } from 'date-fns'
import { durationKeys, durationLabels, DurationKey, formatDuration } from '../lib/durations'
import { toISODate, fromISO, todayISO } from '../lib/dates'
import { useStore } from '../store'
import { Card, Label, Ring } from './ui'

function save(date: string, key: DurationKey, value?: number, stop = false): void {
  useStore.setState(({ data }) => {
    const measurements = { ...data.measurements }
    const row = { ...measurements[date] }
    if (value === undefined) delete row[key]
    else row[key] = value
    if (Object.values(row).some((v) => v !== undefined)) measurements[date] = row
    else delete measurements[date]
    return {
      data: {
        ...data,
        measurements,
        settings: stop ? { ...data.settings, fastStarted: undefined } : data.settings
      }
    }
  })
}
const colors = ['#bca8fd', '#78c3eb', '#eab880']
export function DailyRhythm({ now }: { now: Date }): React.JSX.Element {
  const {
    data: { settings, measurements },
    updateSettings
  } = useStore()
  const [selected, pick] = useState('')
  const today = toISODate(now),
    date = selected || today
  const [editing, edit] = useState<DurationKey>()
  const [clock, tick] = useState(Date.now)
  const start = settings.fastStarted
  useEffect(() => {
    if (!start) return
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [start])
  const elapsed = start ? Math.max(0, Math.floor((clock - start) / 60000)) : 0
  const days = Array.from({ length: 7 }, (_, i) => toISODate(subDays(fromISO(date), 6 - i)))
  const prior = editing ? measurements?.[date]?.[editing] : undefined
  return (
    <Card className="mb-5 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Label>Daily rhythms</Label>
        <div className="flex items-center gap-2 text-xs">
          {selected && <button onClick={() => pick('')}>Back to today</button>}
          <input
            className="field"
            aria-label="Daily totals date"
            type="date"
            max={today}
            value={date}
            onChange={(e) => {
              if (e.target.validity.valid) pick(e.target.value)
            }}
          />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {durationKeys.map((key, i) => {
          const active = key === 'fastMinutes' && !!start && date === today
          const values = days.map((d) => measurements?.[d]?.[key])
          const logged = values.filter((n): n is number => n !== undefined)
          const peak = Math.max(1, ...logged)
          const value = active ? elapsed : values[6]
          return (
            <button
              key={key}
              aria-expanded={editing === key}
              onClick={() => edit(editing === key ? undefined : key)}
              className="rounded-2xl border border-white/10 p-3 text-left text-xs hover:border-white/30"
              style={{
                background:
                  'linear-gradient(130deg,' +
                  colors[i] +
                  (editing === key ? '35' : '18') +
                  ',transparent)'
              }}
            >
              <span style={{ color: colors[i] }}>
                {durationLabels[key]} {active ? '· Live' : ''}
              </span>
              <div className="my-2 flex flex-wrap items-center justify-between gap-2">
                <strong className="text-xl font-medium tabular-nums">
                  {value === undefined ? '＋ Log' : formatDuration(value)}
                </strong>
                {active && settings.fastGoalHours ? (
                  <Ring value={elapsed / (settings.fastGoalHours * 60)}>
                    {Math.floor((elapsed / (settings.fastGoalHours * 60)) * 100)}%
                  </Ring>
                ) : (
                  <span className="flex h-8 items-end gap-1">
                    {values.map((v, j) => (
                      <span
                        key={j}
                        className="w-2 rounded"
                        title={days[j] + ' · ' + (v === undefined ? 'No entry' : formatDuration(v))}
                        style={{
                          background: v === undefined ? '#ffffff23' : colors[i],
                          height: v ? Math.max(8, (v / peak) * 100) + '%' : '3px'
                        }}
                      />
                    ))}
                  </span>
                )}
              </div>
              <span className="text-mist">
                {logged.length
                  ? '7d avg ' +
                    formatDuration(Math.round(logged.reduce((a, b) => a + b, 0) / logged.length)) +
                    ' · ' +
                    logged.length +
                    ' logged'
                  : key === 'fastMinutes'
                    ? 'Timer or Zero total'
                    : key === 'sleepMinutes'
                      ? 'Wake date · Apple Health'
                      : 'iPhone · Day report'}
              </span>
            </button>
          )
        })}
      </div>
      {editing && (
        <div className="log mt-4 text-xs">
          <form
            className="flex flex-wrap items-center gap-3"
            key={editing + date + prior}
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              const n = Number(f.get('hours')) * 60 + Number(f.get('minutes'))
              if (editing !== 'fastMinutes' && n > 1440) {
                window.alert('Daily total exceeds 24 hours.')
                return
              }
              save(date, editing, n)
              edit(undefined)
            }}
          >
            <strong>
              {durationLabels[editing]} · {date}
            </strong>
            <label>
              Hours
              <input
                type="number"
                name="hours"
                min={0}
                max={editing === 'fastMinutes' ? 999 : 24}
                required
                defaultValue={prior === undefined ? '' : Math.floor(prior / 60)}
              />
            </label>
            <label>
              Minutes
              <input
                type="number"
                name="minutes"
                min={0}
                max={59}
                required
                defaultValue={(prior ?? 0) % 60}
              />
            </label>
            <button>Save total</button>
            {prior !== undefined && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Remove this daily total?')) {
                    save(date, editing)
                    edit(undefined)
                  }
                }}
              >
                Remove
              </button>
            )}
          </form>
          {editing === 'fastMinutes' && (
            <section>
              {start ? (
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Started {format(start, 'MMM d, h:mm a')} · {formatDuration(elapsed)} elapsed{' '}
                    {settings.fastGoalHours ? ' / ' + settings.fastGoalHours + 'h' : ''}
                  </span>
                  <button
                    disabled={!elapsed}
                    onClick={() => {
                      const day = todayISO()
                      if (
                        measurements?.[day]?.fastMinutes !== undefined &&
                        !window.confirm('Replace the fast logged for ' + day + '?')
                      )
                        return
                      save(day, 'fastMinutes', elapsed, true)
                      pick('')
                      edit(undefined)
                    }}
                  >
                    End and log today
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm('Discard the running fast?'))
                        updateSettings({ fastStarted: undefined })
                    }}
                  >
                    Discard timer
                  </button>
                </div>
              ) : (
                <form
                  className="flex flex-wrap items-center gap-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const form = new FormData(e.currentTarget)
                    const stamp = form.get('start')
                      ? new Date(String(form.get('start'))).getTime()
                      : Date.now()
                    if (!Number.isFinite(stamp) || stamp > Date.now()) {
                      window.alert('Choose a start time in the past.')
                      return
                    }
                    tick(Date.now())
                    pick('')
                    updateSettings({
                      fastStarted: stamp,
                      fastGoalHours: Number(form.get('goal')) || undefined
                    })
                  }}
                >
                  <label>
                    Started · blank for now
                    <input type="datetime-local" name="start" />
                  </label>
                  <label>
                    Optional target (h)
                    <input
                      type="number"
                      name="goal"
                      min={0.25}
                      step={0.25}
                      max={999}
                      defaultValue={settings.fastGoalHours}
                    />
                  </label>
                  <button>Start fast</button>
                </form>
              )}
            </section>
          )}
          <p className="mt-3 text-mist">
            {editing === 'screenMinutes'
              ? 'Choose your iPhone in Screen Time → Devices, select Day, then scan the daily report.'
              : editing === 'sleepMinutes'
                ? 'Use the date you woke up. Import Apple Health XML or scan the Time Asleep total.'
                : 'Enter the completed duration from Zero on the end date or run the timer here.'}
          </p>
        </div>
      )}
    </Card>
  )
}
