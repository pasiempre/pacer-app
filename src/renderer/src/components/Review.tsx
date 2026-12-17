import { useState } from 'react'
import { addDays } from 'date-fns'
import { useStore } from '../store'
import { period } from '../lib/tracking'
import { toISODate, fmtShort } from '../lib/dates'
import { Card } from './ui'

export function Review({ start, now }: { start: Date; now: Date }): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const [days, setDays] = useState(7)
  const end = new Date(Math.min(now.getTime(), addDays(start, 6).getTime()))
  const current = period(data, end, days)
  const previous = period(data, addDays(end, -days), days)
  const week = period(data, addDays(start, 6), 7)
  const key = toISODate(start)
  const s = data.settings
  const rows = [
    ['Study min', current.study, previous.study],
    ['Training days', current.workouts, previous.workouts],
    ['Breathing min', current.breath, previous.breath],
    ['Food log days', current.meals, previous.meals],
    ['Avg kcal per logged day', current.calories ?? '—', previous.calories ?? '—'],
    [
      'Energy / 5',
      current.energy + ' · ' + current.ratings + ' rated',
      previous.energy + ' · ' + previous.ratings + ' rated'
    ]
  ]
  return (
    <Card className="log mb-5 p-5">
      <div className="flex flex-wrap justify-between gap-2 text-sm text-sage-100">
        <span>
          This week · {week.study} min studied
          {week.planned ? ' / ' + week.planned + ' planned' : ''}
        </span>
        {!!s.workoutGoal && (
          <span>
            Training · {week.workouts} / {s.workoutGoal} days
          </span>
        )}
        {!!s.breathGoal && (
          <span>
            Breathing · {week.breath} / {s.breathGoal} min
          </span>
        )}
      </div>
      <details>
        <summary>Compare periods and review the week</summary>
        <label>
          Rolling period ending {fmtShort(end)}
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 14, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n} days
              </option>
            ))}
          </select>
        </label>
        <table className="w-full text-left leading-7">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Last {days} days</th>
              <th>Previous {days}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, a, b]) => (
              <tr key={k}>
                <td>{k}</td>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {data.sessions
          .filter((x) => x.reflection && x.date >= key && x.date <= toISODate(end))
          .map((x) => (
            <p key={x.id}>
              {x.date} · {x.reflection}
            </p>
          ))}
        <textarea
          key={key}
          className="mt-3 w-full"
          aria-label="Weekly reflection"
          defaultValue={s.reviews?.[key]}
          placeholder="What helped this week? What would you change?"
          onBlur={(e) => updateSettings({ reviews: { ...s.reviews, [key]: e.target.value } })}
        />
      </details>
    </Card>
  )
}
