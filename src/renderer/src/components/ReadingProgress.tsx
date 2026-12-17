import { useState } from 'react'
import { addDays, differenceInCalendarDays, format } from 'date-fns'
import type { Book } from '../lib/types'
import { fromISO, toISODate } from '../lib/dates'
import { useToday } from '../hooks'
import { useStore } from '../store'

export function ReadingProgress({ book: b }: { book: Book }): React.JSX.Element {
  const now = useToday()
  const update = useStore((s) => s.updateBook)
  const [amount, setAmount] = useState('10')
  const today = toISODate(now)
  const [selected, pick] = useState('')
  const date = selected || today
  const logged = b.readingLog?.[date] ?? 0
  const [note, write] = useState('')
  const [saved, confirmSaved] = useState(false)
  const days = Array.from({ length: 7 }, (_, i) => toISODate(addDays(now, i - 6)))
  const counts = days.map((d) => b.readingLog?.[d] ?? 0)
  const peak = Math.max(1, ...counts)
  const remaining = b.pages ? Math.max(0, b.pages - (b.page ?? 0)) : undefined
  const weekly = counts.reduce((a, n) => a + n, 0)
  const forecast =
    remaining && weekly ? addDays(now, Math.ceil((remaining * 7) / weekly)) : undefined
  const left = b.finishBy ? differenceInCalendarDays(fromISO(b.finishBy), now) + 1 : 0
  const change = (n: number): void => {
    const next = (b.page ?? 0) + n
    if (!Number.isInteger(n) || next < 0 || (b.pages && next > b.pages)) return
    update(b.id, {
      page: next,
      status: b.status === 'queued' ? 'reading' : b.status,
      readingLog: { ...b.readingLog, [date]: logged + n }
    })
  }
  return (
    <div className="mt-2 text-xs text-mist">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          {weekly} pages in 7 days
          {forecast && isFinite(forecast.getTime())
            ? ' · Finish around ' + format(forecast, 'MMM d, yyyy') + ' at this pace'
            : ''}
          {remaining !== undefined ? ' · ' + remaining + ' left' : ''}
        </span>
        <div className="flex h-5 items-end gap-1">
          {counts.map((n, i) => (
            <span
              key={days[i]}
              title={format(fromISO(days[i]), 'EEE d') + ' · ' + n + ' pages'}
              className={'w-2 rounded ' + (n ? 'bg-moss-400' : 'bg-white/15')}
              style={{ height: Math.max(10, (n / peak) * 100) + '%' }}
            />
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          type="date"
          className="field"
          aria-label={'Reading date for ' + b.title}
          value={date}
          max={today}
          onChange={(e) => {
            if (e.target.validity.valid) pick(e.target.value)
          }}
        />
        <input
          aria-label={'Pages read in ' + b.title}
          className="field w-16"
          type="number"
          min={1}
          max={remaining}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <button
          className="rounded-lg bg-moss-300/10 px-2 py-1.5 text-moss-300 disabled:opacity-40"
          disabled={
            !Number.isSafeInteger(+amount) ||
            +amount < 1 ||
            (remaining !== undefined && +amount > remaining)
          }
          onClick={() => change(+amount)}
        >
          Log pages
        </button>
        {logged > 0 && (
          <button
            disabled={logged > (b.page ?? 0)}
            onClick={() => {
              if (
                window.confirm(
                  'Subtract all ' + logged + ' pages logged on ' + date + ' from this book?'
                )
              )
                change(-logged)
            }}
          >
            Undo {date === today ? 'today' : date}
          </button>
        )}
      </div>
      <details className="my-2">
        <summary>Reading note · {saved ? 'Saved to Journal' : 'Add to Journal'}</summary>
        <div className="mt-2 flex gap-2">
          <input
            className="field min-w-0 flex-1"
            value={note}
            onChange={(e) => {
              write(e.target.value)
              confirmSaved(false)
            }}
            placeholder="A takeaway or where to resume…"
          />
          <button
            disabled={!note.trim()}
            onClick={() => {
              const { updateSettings, data } = useStore.getState()
              updateSettings({
                journal: [
                  {
                    id: crypto.randomUUID(),
                    date,
                    text:
                      b.title +
                      (date === today && b.page ? ' · p. ' + b.page : '') +
                      ' — ' +
                      note.trim()
                  },
                  ...(data.settings.journal ?? [])
                ]
              })
              write('')
              confirmSaved(true)
            }}
          >
            Save to Journal
          </button>
        </div>
      </details>
      {b.pages && (
        <label className="mt-2 flex flex-wrap items-center gap-2">
          Finish by{' '}
          <input
            className="field"
            type="date"
            value={b.finishBy ?? ''}
            onChange={(e) => update(b.id, { finishBy: e.target.value || undefined })}
          />
          {b.finishBy && (
            <span>
              {!remaining
                ? 'Reached last page'
                : left > 0
                  ? Math.ceil(remaining / left) + ' pages/day'
                  : 'Target passed'}
            </span>
          )}
        </label>
      )}
    </div>
  )
}
