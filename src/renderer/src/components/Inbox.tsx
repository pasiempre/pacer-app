import { useState, useRef, useEffect, useCallback } from 'react'
import { Images, Smartphone, RefreshCw, ArrowUpRight } from 'lucide-react'
import { useStore } from '../store'
import { todayISO } from '../lib/dates'
import { parseNutrition, parseWorkout } from '../lib/parse'
import { durationKeys, parseDuration, formatDuration } from '../lib/durations'
import {
  categories,
  Category,
  scalarValue,
  screenshotDate,
  suggestedType
} from '../lib/screenshots'
import type { HomeView } from '../lib/types'
import { Card } from './ui'

type Scan = NonNullable<Awaited<ReturnType<typeof window.api.inboxNext>>>
function reviewFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
export function Inbox({ home }: { home: HomeView }): React.JSX.Element {
  const { data, updateSettings, openDay, setView } = useStore()
  const { inbox: enabled, processed: seen } = data.settings
  const [phone, showPhone] = useState(false)
  const [files, queue] = useState<File[]>([])
  const [retry, refresh] = useState(0)
  const [scan, setScan] = useState<Scan>()
  const [warning, warn] = useState('')
  const [status, say] = useState('')
  const [checked, stamp] = useState('')
  const [receipt, saved] = useState<{ date: string; message: string }>()
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const file = files[0]
  const accept = useCallback((list: FileList): void => {
    const accepted = Array.from(list).filter(
      (f) => /^image\/(png|jpe?g|webp)$/i.test(f.type) && f.size > 0 && f.size <= 20000000
    )
    warn(
      accepted.length === list.length
        ? ''
        : 'Only PNG, JPEG or WebP images up to 20 MB can be read.'
    )
    if (accepted.length) queue((current) => [...current, ...accepted])
  }, [])
  useEffect(() => {
    if (scan || file) return
    const paste = (event: ClipboardEvent): void => {
      const { focusOpen, studioOpen, openCode, view } = useStore.getState()
      if (view !== 'dashboard' || focusOpen || studioOpen || openCode || event.defaultPrevented)
        return
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,[contenteditable]')
      )
        return
      const images = event.clipboardData?.files
      if (!images?.length) return
      event.preventDefault()
      accept(images)
    }
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [file, scan, accept])
  useEffect(() => {
    if (scan || (!file && !enabled)) return
    let cancelled = false,
      running = false
    const check = async (): Promise<void> => {
      if (running) return
      running = true
      try {
        if (file) say('Reading ' + file.name + ' on this Mac…')
        const item = file
          ? await (async () => {
              const result = await window.api.scanImage(new Uint8Array(await file.arrayBuffer()))
              return {
                ...result,
                name: file.name,
                preview: await reviewFile(file),
                key: result.hash,
                duplicate: !!seen?.includes(result.hash)
              }
            })()
          : await window.api.inboxNext(seen ?? [])
        if (cancelled) return
        if (!file) stamp(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
        if (!item) return
        if (item.duplicate && !file) {
          updateSettings({ processed: [...(seen ?? []), item.key] })
          return
        }
        if (file) say('')
        setScan(item)
      } catch {
        if (cancelled) return
        say(
          file
            ? 'Could not read ' + file.name + '. Check Tesseract or try another image.'
            : 'Phone folder unavailable. Open Phone setup to reconnect.'
        )
        if (file) queue((current) => current.slice(1))
      } finally {
        running = false
      }
    }
    void check()
    const interval = file ? undefined : setInterval(check, 60000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [file, enabled, seen, scan, retry, updateSettings])
  const finish = (result?: { date: string; message: string }): void => {
    if (!scan) return
    if (!file || result)
      updateSettings({ processed: [...new Set([...(seen ?? []), scan.key, scan.hash])] })
    if (file) queue((current) => current.slice(1))
    saved(result)
    setScan(undefined)
  }
  const expanded =
    home === 'workouts' || home === 'nutrition' || phone || drag || !!scan || !!files.length
  return (
    <div
      className="mb-4"
      onDragOver={(e) => {
        e.preventDefault()
        setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
          setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (!scan && !files.length) accept(e.dataTransfer.files)
      }}
    >
      <Card className={'px-4 py-3 text-xs ' + (drag ? 'ring-1 ring-moss-300' : '')}>
        <div className="flex flex-wrap items-center gap-3">
          <Images className="text-moss-300" size={20} />
          <div className="mr-auto">
            <strong className="text-sm">Screenshots</strong>
            {expanded && (
              <p className="mt-1 text-mist">Drop images or paste with ⌘V · Review before saving</p>
            )}
          </div>
          <input
            hidden
            ref={input}
            aria-label="Choose screenshots"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(e) => {
              if (e.target.files?.length) accept(e.target.files)
              e.target.value = ''
            }}
          />
          <button
            disabled={!!scan || !!files.length}
            onClick={() => input.current?.click()}
            className="rounded-full bg-white px-4 py-2 font-medium text-black disabled:opacity-40"
          >
            Scan screenshot
          </button>
          <button
            className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-2"
            aria-expanded={phone}
            onClick={() => showPhone(!phone)}
          >
            <Smartphone size={14} />
            {enabled ? 'Phone inbox' : 'Phone setup'}
          </button>
          {enabled && (
            <button
              aria-label="Check phone inbox now"
              title="Check now"
              disabled={!!scan || !!files.length}
              onClick={() => {
                say('')
                refresh((n) => n + 1)
              }}
              className="flex items-center gap-2 text-mist"
            >
              <RefreshCw size={14} />
              {checked && 'Checked ' + checked}
            </button>
          )}
        </div>
        {phone && (
          <div className="mt-4 border-t border-white/10 pt-3 text-sage-200">
            <ol className="ml-4 list-decimal space-y-2">
              <li>
                <button
                  className="text-moss-300 underline"
                  onClick={async () => {
                    const ok = await window.api.inboxOpen().catch(() => false)
                    if (ok) updateSettings({ inbox: true })
                    say(
                      ok
                        ? 'Folder opened in Finder.'
                        : 'Check iCloud Drive and Tesseract on this Mac.'
                    )
                  }}
                >
                  {enabled ? 'Open folder in Finder' : 'Enable phone inbox'}
                </button>{' '}
                on this Mac.
              </li>
              <li>
                On iPhone, open the screenshot in Photos → Share → Save to Files → iCloud Drive →
                WGU Pacer → Inbox.
              </li>
              <li>
                Keep Today open. Pacer checks every minute. Compare the image with the draft, choose
                the date and save.
              </li>
            </ol>
            <p className="mt-3 text-mist">
              PNG, JPEG or WebP · 20 MB max. Recognition runs locally. Images stay in iCloud until
              you remove them.
            </p>
          </div>
        )}
        {warning && (
          <p role="alert" className="mt-3 text-honey">
            {warning}
          </p>
        )}
        {status && (
          <p className="mt-3 text-honey" role="status">
            {status}
          </p>
        )}
        {receipt && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-moss-300" role="status">
            Saved · {receipt.message} · {receipt.date}
            {!scan && !files.length && (
              <>
                <button onClick={() => openDay(receipt.date)}>Open day ↗</button>
                <button className="flex items-center" onClick={() => setView('insights')}>
                  Insights
                  <ArrowUpRight size={13} />
                </button>
              </>
            )}
            <button aria-label="Dismiss receipt" onClick={() => saved(undefined)}>
              ×
            </button>
          </div>
        )}
        {scan && (
          <Review
            key={scan.key}
            scan={scan}
            workout={home === 'workouts'}
            finish={finish}
            pending={files.length}
          />
        )}
      </Card>
    </div>
  )
}

function Review({
  scan,
  workout,
  finish,
  pending
}: {
  scan: Scan
  workout: boolean
  finish: (result?: { date: string; message: string }) => void
  pending: number
}): React.JSX.Element {
  const { data, logNutrition, setWorkoutMeta } = useStore()
  const [kind, change] = useState<Category>(() => suggestedType(scan.text, workout))
  const [date, pick] = useState(() => screenshotDate(scan.text, new Date()))
  const [large, zoom] = useState(false)
  const duration = durationKeys.find((k) => k === kind)
  const scalar = kind === 'kg' || kind === 'activeKcal' ? kind : undefined
  const key = duration ?? scalar
  const food = parseNutrition(scan.text)
  const gym = parseWorkout(scan.text)
  const minutes = parseDuration(scan.text, duration)
  const fields = duration
    ? {
        hours: minutes === undefined ? undefined : Math.floor(minutes / 60),
        mins: minutes === undefined ? undefined : minutes % 60
      }
    : scalar
      ? { [scalar]: scalarValue(scan.text, scalar) }
      : kind === 'Workout'
        ? { minutes: gym.minutes, calories: gym.calories }
        : { calories: food.calories, protein: food.protein, carbs: food.carbs, fat: food.fat }
  const old = key ? data.measurements?.[date]?.[key] : undefined
  const count = data.nutrition[date]?.length ?? 0
  const meta = data.workoutMeta[date]
  const exists =
    kind === 'Workout'
      ? meta?.minutes !== undefined || meta?.calories !== undefined
      : old !== undefined
  const destination =
    kind === 'Food'
      ? 'Nutrition · Adds one entry. Use a meal or a daily total, never both for the same food.'
      : kind === 'Workout'
        ? 'Workouts · Daily duration and workout calories. Use Hevy CSV for sets.'
        : kind === 'activeKcal'
          ? 'Insights · Apple daily active energy. Separate from meal and workout calories.'
          : kind === 'kg'
            ? 'Workouts · Weight trend in kg. Pounds are converted automatically.'
            : 'Workouts · Daily rhythms · ' +
              (kind === 'sleepMinutes'
                ? 'Choose the wake date.'
                : kind === 'fastMinutes'
                  ? 'Choose the end date.'
                  : 'Choose your iPhone’s Day report.')
  const unit = kind === 'kg' ? ' kg' : ' kcal'
  return (
    <section className="mt-4 border-t border-white/10 pt-4">
      <div className="mb-2 flex justify-between gap-2 text-sm">
        <strong className="truncate">Review · {scan.name}</strong>
        <span className="shrink-0 text-mist">
          {pending ? pending + ' to review' : 'Phone inbox'}
        </span>
      </div>
      <div
        className={
          'grid gap-5 ' + (scan.preview && !large ? 'grid-cols-[minmax(140px,0.55fr)_1.45fr]' : '')
        }
      >
        {scan.preview && (
          <button
            className="grid justify-items-center gap-1 self-start rounded-xl bg-black/50 p-2 text-mist"
            onClick={() => zoom(!large)}
          >
            <img
              src={scan.preview}
              alt="Original screenshot"
              className={large ? 'max-h-[74vh]' : 'max-h-64'}
            />
            {large ? 'Reduce' : 'Enlarge'}
          </button>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(categories) as Category[]).map((k) => (
              <button
                key={k}
                aria-pressed={kind === k}
                onClick={() => change(k)}
                className={
                  'rounded-full px-3 py-1.5 ' +
                  (kind === k ? 'bg-moss-300 text-black' : 'bg-white/5 text-sage-200')
                }
              >
                {categories[k]}
              </button>
            ))}
          </div>
          <p className="mt-3 leading-relaxed text-sage-200">{destination}</p>
          <form
            className="log"
            key={kind}
            onSubmit={(e) => {
              e.preventDefault()
              const values = new FormData(e.currentTarget)
              const n = (k: string): number => Number(values.get(k))
              if (
                scan.duplicate &&
                !window.confirm('This image was reviewed before. Save it again?')
              )
                return
              if (
                exists &&
                !window.confirm('Replace existing ' + categories[kind] + ' values on ' + date + '?')
              )
                return
              let message: string
              if (key) {
                const value = duration ? n('hours') * 60 + n('mins') : n(key)
                if (duration && key !== 'fastMinutes' && value > 1440) {
                  window.alert('Daily total exceeds 24 hours.')
                  return
                }
                useStore.setState((s) => ({
                  data: {
                    ...s.data,
                    measurements: {
                      ...s.data.measurements,
                      [date]: { ...s.data.measurements?.[date], [key]: value }
                    }
                  }
                }))
                message =
                  categories[kind] + ' · ' + (duration ? formatDuration(value) : value + unit)
              } else if (kind === 'Workout') {
                setWorkoutMeta(date, {
                  minutes: n('minutes'),
                  calories: values.get('calories') === '' ? meta?.calories : n('calories'),
                  source: 'scan'
                })
                message = 'Workouts · ' + formatDuration(n('minutes'))
              } else {
                const name = String(values.get('name')).trim()
                if (!name) return
                if (
                  count &&
                  !window.confirm(
                    'There are already ' + count + ' food entries on this day. Add another?'
                  )
                )
                  return
                logNutrition(date, {
                  name,
                  calories: n('calories'),
                  protein: n('protein'),
                  carbs: n('carbs'),
                  fat: n('fat'),
                  source: 'scan'
                })
                message = 'Nutrition · ' + name + ' · ' + n('calories') + ' kcal'
              }
              finish({ date, message })
            }}
          >
            <div className="flex flex-wrap items-center gap-x-4">
              <label>
                Log date
                <input
                  type="date"
                  required
                  max={todayISO()}
                  value={date}
                  onChange={(e) => pick(e.target.value)}
                />
              </label>
              {kind === 'Food' && (
                <input
                  name="name"
                  placeholder="Entry name"
                  required
                  pattern=".*\S.*"
                  defaultValue={food.name}
                />
              )}
              {Object.entries(fields).map(([k, v]) => (
                <label key={k}>
                  {
                    {
                      activeKcal: 'Active kcal',
                      kg: 'Weight (kg)',
                      calories: 'kcal',
                      protein: 'Protein (g)',
                      fat: 'Fat (g)',
                      carbs: 'Carbs (g)',
                      hours: 'Hours',
                      mins: 'Minutes',
                      minutes: 'Minutes'
                    }[k]
                  }
                  <input
                    type="number"
                    name={k}
                    min={k === 'kg' ? 0.01 : k === 'minutes' ? 1 : 0}
                    max={
                      k === 'hours'
                        ? kind === 'fastMinutes'
                          ? 999
                          : 24
                        : k === 'mins'
                          ? 59
                          : k === 'minutes'
                            ? 1440
                            : 100000
                    }
                    step={duration || k === 'minutes' ? 1 : 'any'}
                    required={!!key || (kind === 'Workout' ? k === 'minutes' : k === 'calories')}
                    defaultValue={v}
                  />
                </label>
              ))}
            </div>
            {scan.duplicate && <p className="text-honey">This image has already been reviewed.</p>}
            {exists && (
              <p className="text-honey">
                Already logged ·{' '}
                {old !== undefined
                  ? duration
                    ? formatDuration(old)
                    : old + unit
                  : [
                      meta?.minutes !== undefined ? meta.minutes + ' min' : '',
                      meta?.calories !== undefined ? meta.calories + ' kcal' : ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
              </p>
            )}
            {kind === 'Food' && count > 0 && (
              <p className="text-honey">
                {count} entries already logged ·{' '}
                {data.nutrition[date].reduce((sum, x) => sum + x.calories, 0)} kcal. Check for
                overlap.
              </p>
            )}
            <p className="my-2">
              Verify the date and totals. {kind === 'Food' && 'Blank macros count as zero.'}
            </p>
            <button className="font-semibold text-moss-300" type="submit">
              {key
                ? 'Save daily total'
                : kind === 'Workout'
                  ? 'Set daily workout totals'
                  : 'Add food entry'}
            </button>
            <button type="button" onClick={() => finish()}>
              Skip image
            </button>
          </form>
          <details className="mt-3 text-mist">
            <summary>
              {scan.text ? 'Recognized text' : 'No readable text · enter values manually or skip'}
            </summary>
            <pre className="max-h-40 overflow-auto whitespace-pre-wrap">{scan.text}</pre>
          </details>
        </div>
      </div>
    </section>
  )
}
