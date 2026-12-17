import { useState } from 'react'

import { useStore } from '../store'
import {
  conflict,
  mergeDrafts,
  readCsv,
  readHealth,
  Draft,
  Source,
  Measurement
} from '../lib/imports'
import { Card } from './ui'

const help: Record<Source, string> = {
  Hevy: 'Workout CSV · start time, exercise title, weight (kg or lb), reps. Rep-based sets only.',
  Cronometer:
    'Daily Nutrition CSV · date, energy (kcal), protein, carbs and fat (g). One row per day.',
  Withings: 'Unzip your archive and choose weight.csv in kg. Uses the latest measurement per date.',
  'Apple Health':
    'On iPhone open Health → profile → Export All Health Data. Unzip and select export.xml. Reads activity and sleep. Sleep is grouped by wake date.'
}
const labels: Record<keyof Measurement, string> = {
  sleepMinutes: 'Sleep · min',
  screenMinutes: 'Phone · min',
  fastMinutes: 'Fast · min',
  kg: 'Weight · kg',
  fatKg: 'Fat mass · kg',
  muscleKg: 'Muscle · kg',
  waterKg: 'Water · kg',
  boneKg: 'Bone · kg',
  activeKcal: 'Active kcal',
  exerciseMinutes: 'Exercise · min',
  standHours: 'Stand hours'
}
export function ImportBar({ workout }: { workout: boolean }): React.JSX.Element {
  const { data, openDay } = useStore()
  const [open, setOpen] = useState(false)
  const [source, select] = useState<Source>(workout ? 'Hevy' : 'Cronometer')

  const [message, say] = useState('')
  const [rows, setRows] = useState<Draft[]>([])
  const [busy, setBusy] = useState(false)
  const [metric, setMetric] = useState<keyof Measurement>('kg')
  const measures = data.measurements ?? {}
  const available = (Object.keys(labels) as (keyof Measurement)[]).filter((k) =>
    Object.values(measures).some((m) => m[k] !== undefined)
  )
  const key = available.includes(metric) ? metric : available[0]
  const dates = Object.keys(measures)
    .filter((d) => measures[d][key] !== undefined)
    .sort()
    .slice(-30)
  const values = dates.map((d) => measures[d][key]!)
  const min = Math.min(...values),
    max = Math.max(...values)
  const ready = rows.filter((d) => !conflict(data, d))
  async function load(file: File): Promise<void> {
    setBusy(true)
    say('Reading on this Mac…')
    setRows([])
    try {
      if (source !== 'Apple Health' && file.size > 30000000)
        throw Error('Choose a CSV under 30 MB.')
      const result =
        source === 'Apple Health'
          ? { drafts: await readHealth(file), skipped: 0 }
          : readCsv(await file.text(), source)
      setRows(result.drafts.sort((a, b) => b.date.localeCompare(a.date)))
      say(
        result.drafts.length
          ? result.skipped +
              ' unsupported rows skipped. Existing entries for the same metric and date are protected.'
          : 'No matching records. Check the selected source, units and column names.'
      )
    } catch (e) {
      say(e instanceof Error ? e.message : 'Cannot read file')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Card className="log mb-4 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="mr-auto text-sm text-sage-100">App exports & trends</strong>
          <button className="text-moss-300" aria-expanded={open} onClick={() => setOpen(!open)}>
            Import CSV / XML
          </button>
        </div>
        {open && (
          <section>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Data source"
                disabled={busy}
                value={source}
                onChange={(e) => {
                  select(e.target.value as Source)
                  say('')
                  setRows([])
                }}
              >
                {Object.keys(help).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <input
                aria-label="Choose export"
                type="file"
                disabled={busy}
                accept={source === 'Apple Health' ? '.xml' : '.csv'}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void load(f)
                  e.target.value = ''
                }}
              />
            </div>
            <p className="my-2">{help[source]}</p>
            {!!rows.length && (
              <>
                <div className="max-h-40 overflow-auto">
                  {rows.map((d) => (
                    <div
                      key={d.date + (d.metrics?.sleepMinutes ? 'sleep' : '')}
                      className="flex justify-between border-t border-white/10 py-1"
                    >
                      <span>
                        {d.date} ·{' '}
                        {d.food
                          ? d.food.calories + ' kcal · ' + d.food.protein + 'g protein'
                          : d.sets
                            ? d.sets.length + ' sets · ' + d.sets[0].name
                            : Object.entries(d.metrics ?? {})
                                .filter(([, v]) => v !== undefined)
                                .map(
                                  ([k, v]) =>
                                    labels[k as keyof Measurement] +
                                    ' ' +
                                    v +
                                    (data.measurements?.[d.date]?.[k as keyof Measurement] !==
                                    undefined
                                      ? ' (kept existing)'
                                      : '')
                                )
                                .join(' · ')}
                      </span>
                      {conflict(data, d) ? (
                        'Already logged'
                      ) : (
                        <button onClick={() => setRows(rows.filter((r) => r !== d))}>
                          Exclude
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  disabled={!ready.length}
                  onClick={() => {
                    useStore.setState((s) => ({ data: mergeDrafts(s.data, ready) }))
                    say('Imported ' + ready.length + ' records.')
                    setRows([])
                  }}
                >
                  Save {ready.length} records
                </button>
                <button
                  onClick={() => {
                    setRows([])
                    say('')
                  }}
                >
                  Cancel
                </button>
              </>
            )}
          </section>
        )}
        {message && <p role="status">{message}</p>}
        {dates.length > 0 && (
          <section>
            <div className="flex items-center justify-between">
              <select
                aria-label="Body and activity trend"
                value={key}
                onChange={(e) => setMetric(e.target.value as keyof Measurement)}
              >
                {available.map((k) => (
                  <option key={k} value={k}>
                    {labels[k]}
                  </option>
                ))}
              </select>
              <strong>
                {dates.at(-1)} · {values.at(-1)} · last {dates.length} readings
              </strong>
            </div>
            <div className="my-2 flex h-14 items-end gap-1">
              {dates.map((d, i) => (
                <button
                  key={d}
                  title={d + ' · ' + values[i]}
                  onClick={() => openDay(d)}
                  className="flex-1"
                  style={{
                    height: (max === min ? 60 : 15 + (85 * (values[i] - min)) / (max - min)) + '%',
                    background: '#7fa8e6'
                  }}
                />
              ))}
            </div>
            Range {min} – {max} · Select a reading to open Calendar
          </section>
        )}
      </Card>
    </>
  )
}
