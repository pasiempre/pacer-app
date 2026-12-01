import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  Music2,
  Pause,
  Play,
  SkipForward,
  Square,
  Volume2,
  X,
  MonitorPlay
} from 'lucide-react'
import { useStore } from '../store'
import { fmtClock, useHours, useProjection, useTimerRemaining, useToday } from '../hooks'
import { activeCourse } from '../lib/pace'
import { ambient } from '../lib/ambient'
import { dailyLine } from '../lib/quotes'
import { embedUrl, playlistId } from '../lib/youtube'
import { fmtHours } from '../lib/hours'
import { toISODate } from '../lib/dates'
import { sparkle } from '../lib/celebrate'
import { AmbientSound } from '../lib/types'
import { cx } from '../lib/cx'
import { FocusCanvas } from './FocusCanvas'
import { paletteFor } from '../lib/palettes'
import { Ring } from './ui'

const SOUNDS: { id: AmbientSound; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'forest', label: 'Forest' },
  { id: 'rain', label: 'Rain' },
  { id: 'drone', label: 'Drift' }
]

function YouTubeCard(): React.JSX.Element {
  const { data, setView, setFocusOpen } = useStore()
  const yt = data.youtube
  const list = playlistId(yt.playlistUrl)
  const active = activeCourse(data.courses)
  const ordered = useMemo(() => {
    const tagged = yt.videos.filter((v) => active && yt.tags[v.id] === active.code)
    const rest = yt.videos.filter((v) => !tagged.includes(v))
    return { tagged, rest }
  }, [yt.videos, yt.tags, active])
  const [videoId, setVideoId] = useState<string | undefined>(ordered.tagged[0]?.id)

  if (!list) {
    return (
      <div className="glass w-[384px] rounded-2xl p-5 text-sm text-mist">
        Add your unlisted study playlist in Settings to play it here.
        <button
          onClick={() => {
            setFocusOpen(false)
            setView('settings')
          }}
          className="mt-3 block cursor-pointer text-moss-300 hover:text-sage-100"
        >
          Open Settings →
        </button>
      </div>
    )
  }

  return (
    <div className="glass w-[384px] overflow-hidden rounded-2xl">
      <iframe
        key={videoId ?? 'list'}
        src={embedUrl(list, videoId)}
        className="aspect-video w-full"
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title="Study playlist"
      />
      {yt.videos.length > 0 && (
        <select
          value={videoId ?? ''}
          onChange={(e) => setVideoId(e.target.value || undefined)}
          className="w-full border-t border-white/[0.06] bg-transparent px-3 py-2 text-xs text-mist outline-none [color-scheme:dark]"
        >
          <option value="">Whole playlist</option>
          {ordered.tagged.length > 0 && (
            <optgroup label={`Tagged ${active?.code}`}>
              {ordered.tagged.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.title}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Playlist">
            {ordered.rest.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </optgroup>
        </select>
      )}
    </div>
  )
}

export function FocusMode(): React.JSX.Element {
  const {
    focusOpen,
    setFocusOpen,
    timer,
    toggleTimer,
    stopTimer,
    startTimer,
    data,
    updateSettings,
    toggleItem
  } = useStore()
  const remaining = useTimerRemaining()
  const hours = useHours()
  const p = useProjection()
  const now = useToday()
  const [showVideo, setShowVideo] = useState(false)
  const { ambientSound, ambientVolume } = data.settings

  const course = data.courses.find((c) => c.code === timer.code) ?? activeCourse(data.courses)
  const nextSection = course?.sections.find((s) => !s.done)
  const running = timer.status === 'running'
  const quote = dailyLine(now, {
    earnedCus: data.settings.cusBefore + p.earnedCus,
    totalCus: data.settings.totalCus,
    coursesLeft: data.courses.filter((c) => c.phase !== 'passed').length,
    streak: hours.streak
  })
  const blocksToday = data.sessions.filter(
    (s) => s.date === toISODate(now) && s.source === 'timer'
  ).length

  useEffect(() => {
    if (focusOpen && ambientSound !== 'off') ambient.play(ambientSound, ambientVolume)
    else ambient.stop()
  }, [focusOpen, ambientSound, ambientVolume])

  useEffect(() => {
    if (!focusOpen) return
    const onKey = (e: KeyboardEvent): void => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'Escape') setFocusOpen(false)
      if (e.code === 'Space') {
        e.preventDefault()
        toggleTimer()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusOpen, setFocusOpen, toggleTimer])

  const total =
    (timer.mode === 'focus' ? data.settings.focusMinutes : data.settings.breakMinutes) * 60_000
  const blockProgress = 1 - remaining / total
  const pal = paletteFor(new Date().getHours())

  return (
    <AnimatePresence>
      {focusOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="fixed inset-0 z-50 overflow-hidden bg-forest-950"
        >
          <FocusCanvas active={running} />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgba(0,0,0,0.45))]" />

          <div className="drag absolute inset-x-0 top-0 flex h-14 items-center justify-end px-5">
            <button
              onClick={() => setFocusOpen(false)}
              className="no-drag flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-xs text-sage-200/70 transition-colors hover:bg-white/10 hover:text-sage-100"
            >
              <X size={14} /> Leave focus <span className="text-sage-200/40">esc</span>
            </button>
          </div>

          <div className="relative flex h-full flex-col items-center justify-center">
            <div className="text-xs tracking-[0.3em] text-sage-200/70 uppercase">
              {timer.mode === 'focus' ? 'Focus' : 'Break'} · {pal.name}
            </div>
            {course && (
              <div className="mt-2 text-sm text-sage-100/80">
                <span className="text-moss-300">{course.code}</span> {course.name}
              </div>
            )}

            <motion.div
              className="mt-6 font-display text-[148px] leading-none font-extralight text-sage-100 tabular-nums"
              animate={{ opacity: running ? 1 : 0.6 }}
              transition={{ duration: 1.2 }}
            >
              {fmtClock(remaining)}
            </motion.div>

            <div className="mt-5 h-[3px] w-72 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-sage-100/70 transition-[width] duration-1000 ease-linear"
                style={{ width: `${Math.max(0, Math.min(1, blockProgress)) * 100}%` }}
              />
            </div>

            {timer.mode === 'focus' && course && (
              <div className="mt-8 h-10">
                {nextSection ? (
                  <button
                    onClick={(e) => {
                      sparkle(e.clientX, e.clientY)
                      toggleItem(course.code, 'sections', nextSection.id)
                    }}
                    className="group flex cursor-pointer items-center gap-3 rounded-full bg-white/[0.06] px-4 py-2 text-sm text-sage-100/90 backdrop-blur transition-colors hover:bg-white/10"
                  >
                    <span className="grid h-5 w-5 place-items-center rounded-md border border-sage-100/40 group-hover:border-moss-300">
                      <Check size={12} className="opacity-0 group-hover:opacity-70" />
                    </span>
                    {nextSection.title}
                  </button>
                ) : (
                  <div className="text-sm text-sage-200/50">
                    {course.sections.length
                      ? 'All sections done. Time for test prep.'
                      : 'Add sections to see them here.'}
                  </div>
                )}
              </div>
            )}

            <div className="mt-8 flex items-center gap-5">
              <button
                onClick={() => stopTimer()}
                disabled={timer.status === 'idle'}
                title="Stop and log time"
                className="grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-white/[0.06] text-sage-100/80 backdrop-blur transition hover:bg-white/10 disabled:opacity-30"
              >
                <Square size={16} />
              </button>
              <button
                onClick={toggleTimer}
                title="Start or pause (space)"
                className="grid h-20 w-20 cursor-pointer place-items-center rounded-full bg-sage-100/90 text-forest-950 shadow-[0_0_60px_-10px_rgba(230,242,234,0.6)] transition hover:scale-[1.03] active:scale-95"
              >
                {running ? <Pause size={28} /> : <Play size={28} className="ml-1" />}
              </button>
              <button
                onClick={() => {
                  if (timer.mode === 'focus') {
                    stopTimer()
                    startTimer('break')
                  } else startTimer('focus')
                }}
                title={timer.mode === 'focus' ? 'Log and take a break' : 'Skip break'}
                className="grid h-12 w-12 cursor-pointer place-items-center rounded-full bg-white/[0.06] text-sage-100/80 backdrop-blur transition hover:bg-white/10"
              >
                <SkipForward size={16} />
              </button>
            </div>

            <div className="mt-6 flex gap-1.5">
              {Array.from({ length: Math.max(4, blocksToday) }).map((_, i) => (
                <div
                  key={i}
                  className={cx(
                    'h-1.5 w-1.5 rounded-full',
                    i < blocksToday ? 'bg-sage-100/80' : 'bg-white/15'
                  )}
                />
              ))}
            </div>
          </div>

          <div className="absolute bottom-6 left-6">
            <AnimatePresence>
              {showVideo && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                >
                  <YouTubeCard />
                </motion.div>
              )}
            </AnimatePresence>
            <button
              onClick={() => setShowVideo(!showVideo)}
              className="mt-3 flex cursor-pointer items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-sage-200/80 backdrop-blur hover:bg-white/10"
            >
              <MonitorPlay size={14} /> {showVideo ? 'Hide playlist' : 'Study playlist'}
            </button>
          </div>

          <div className="pointer-events-none absolute inset-x-0 top-20 mx-auto max-w-lg px-6 text-center">
            <div className="font-display text-[15px] font-light text-sage-100/70 italic">
              “{quote.text}”
            </div>
            <div className="mt-1 text-[11px] tracking-wider text-sage-200/40">{quote.author}</div>
          </div>

          <div className="absolute right-6 bottom-6 flex flex-col items-end gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3 backdrop-blur">
              <Ring
                value={hours.todayTarget ? hours.todayHours / hours.todayTarget : 0}
                size={40}
                stroke={3.5}
              >
                <span className="text-[9px]">
                  {Math.round(hours.todayTarget ? (hours.todayHours / hours.todayTarget) * 100 : 0)}
                  %
                </span>
              </Ring>
              <div className="text-xs text-sage-200/80">
                <div className="text-sage-100">
                  {fmtHours(hours.todayHours)} / {fmtHours(hours.todayTarget)} h today
                </div>
                <div className="text-sage-200/50">
                  {fmtHours(hours.weekHours)} / {hours.weekTarget} h this week
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-white/[0.05] px-3 py-2 backdrop-blur">
              <Music2 size={14} className="text-sage-200/60" />
              {SOUNDS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => updateSettings({ ambientSound: s.id })}
                  className={cx(
                    'cursor-pointer rounded-full px-2.5 py-1 text-[11px] transition-colors',
                    ambientSound === s.id
                      ? 'bg-sage-100/85 text-forest-950'
                      : 'text-sage-200/70 hover:text-sage-100'
                  )}
                >
                  {s.label}
                </button>
              ))}
              <Volume2 size={14} className="ml-1 text-sage-200/60" />
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={ambientVolume}
                onChange={(e) => updateSettings({ ambientVolume: Number(e.target.value) })}
                className="w-20 accent-[var(--color-sage-100)]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
