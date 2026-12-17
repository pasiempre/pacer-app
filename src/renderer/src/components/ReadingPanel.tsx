import { useState } from 'react'
import { addDays, format, startOfWeek } from 'date-fns'
import { useStore } from '../store'
import { toISODate } from '../lib/dates'
import { BooksCard } from './Books'
import { Card, Label } from './ui'

export function ReadingPanel({ now }: { now: Date }): React.JSX.Element {
  const books = useStore((s) => s.data.books)
  const goal = useStore((s) => s.data.settings.weeklyPages)
  const monday = startOfWeek(now, { weekStartsOn: 1 })
  const week = books.reduce(
    (n, b) =>
      n +
      Object.entries(b.readingLog ?? {}).reduce(
        (sum, [date, pages]) =>
          sum + (date >= toISODate(monday) && date <= toISODate(now) ? pages : 0),
        0
      ),
    0
  )
  const openDay = useStore((s) => s.openDay)
  const [bookId, choose] = useState('')
  const [length, range] = useState(14)
  const book = books.find((b) => b.id === bookId)
  const selected = book ? [book] : books
  const days = Array.from({ length }, (_, i) => {
    const date = addDays(now, i + 1 - length)
    const iso = toISODate(date)
    const pages = selected.reduce((total, b) => total + (b.readingLog?.[iso] ?? 0), 0)
    return { date, iso, pages }
  })
  const total = days.reduce((sum, d) => sum + d.pages, 0)
  const peak = Math.max(1, ...days.map((d) => d.pages))
  const logged = days.filter((d) => d.pages > 0)
  const [hover, inspect] = useState<string>()
  const point = days.find((d) => d.iso === hover) ?? logged.at(-1)
  return (
    <>
      <Card className="activity mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Reading chart book"
            className="field max-w-xs text-sm"
            value={book?.id ?? ''}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All books</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <div className="pills">
            {[7, 14, 28].map((n) => (
              <button key={n} aria-pressed={n === length} onClick={() => range(n)}>
                {n} days
              </button>
            ))}
          </div>
        </div>
        <div className="my-5 grid grid-cols-3 gap-3 text-sm text-sage-200">
          <div>
            <Label>Pages logged</Label>
            <strong className="text-2xl text-moss-300">{total}</strong>
          </div>
          <div>
            <Label>Reading days</Label>
            <strong className="text-2xl">
              {logged.length} / {length}
            </strong>
          </div>
          <div>
            <Label>Pages per reading day</Label>
            <strong className="text-2xl">
              {logged.length ? (total / logged.length).toFixed(1) : '—'}
            </strong>
          </div>
        </div>
        <div className="relative flex h-28 gap-1" onMouseLeave={() => inspect(undefined)}>
          {days.map((d) => (
            <button
              className="daybar"
              key={d.iso}
              aria-label={d.iso + ' · ' + d.pages + ' pages'}
              aria-pressed={point === d}
              onClick={() => openDay(d.iso)}
              onFocus={() => inspect(d.iso)}
              onBlur={() => inspect(undefined)}
              onMouseEnter={() => inspect(d.iso)}
            >
              <span style={{ height: (d.pages / peak) * 100 + '%' }} />
              {d.pages > 0 && length <= 14 && (
                <b className="absolute top-1 rounded bg-black/60 px-1 text-xs">{d.pages}</b>
              )}
              <small>{format(d.date, length === 7 ? 'EEE' : 'd')}</small>
            </button>
          ))}
        </div>
        <div className="mt-9 text-xs text-sage-200">
          {point
            ? format(point.date, 'MMM d') +
              ' · ' +
              point.pages +
              ' pages · Select a date to open Calendar'
            : 'Use Log pages below to start tracking. Existing page positions are kept separate.'}
        </div>
      </Card>
      <Card className="mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <strong>All books · {week} pages since Monday</strong>
          <label>
            Weekly page goal{' '}
            <input
              className="field w-20"
              type="number"
              min={1}
              max={100000}
              defaultValue={goal}
              placeholder="Off"
              onBlur={(e) => {
                if (e.target.validity.valid)
                  useStore.getState().updateSettings({ weeklyPages: +e.target.value || undefined })
                else e.target.value = String(goal ?? '')
              }}
            />
          </label>
        </div>
        {goal && (
          <>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-moss-300"
                style={{ width: Math.min(100, (week / goal) * 100) + '%' }}
              />
            </div>
            <span className="text-xs text-mist">
              {week >= goal
                ? 'Weekly goal reached'
                : goal -
                  week +
                  ' pages remaining · ' +
                  Math.ceil((goal - week) / (7 - ((now.getDay() + 6) % 7))) +
                  ' per day through Sunday'}
            </span>
          </>
        )}
      </Card>
      <BooksCard />
    </>
  )
}
