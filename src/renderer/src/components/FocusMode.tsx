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
import {
  fmtClock,
  useEnergyPhase,
  useHours,
  useProjection,
  useTimerRemaining,
  useToday
} from '../hooks'
import { activeCourse } from '../lib/pace'
import { ambient } from '../lib/ambient'
import { dailyLine } from '../lib/quotes'
import { embedUrl, playlistId } from '../lib/youtube'
import { fmtHours } from '../lib/hours'
import { toISODate, todayISO } from '../lib/dates'
import { sparkle } from '../lib/celebrate'
import { BreathStep, boxBreath, FocusKind } from '../lib/energy'
import { AmbientSound, Course } from '../lib/types'
import { cx } from '../lib/cx'
import { FocusCanvas } from './FocusCanvas'
import { Ring } from './ui'

const SOUNDS: { id: AmbientSound; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'forest', label: 'Forest' },
  { id: 'rain', label: 'Rain' },
  { id: 'drone', label: 'Drift' }
]

const MODES: { id: FocusKind; label: string; blurb: string }[] = [
  { id: 'focus', label: 'Focus', blurb: 'New material' },
  { id: 'review', label: 'Review', blurb: 'Flashcards' },
  { id: 'recharge', label: 'Recharge', blurb: 'Breathe' }
]

const WARMUP_MS = 3 * 60_000
const COOLDOWN_MS = 3 * 60_000

const BREATH_WORDS: Record<BreathStep, string> = {
  in: 'Breathe in',
  'hold-in': 'Hold',
  out: 'Breathe out',
  'hold-out': 'Hold'
}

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
      <div className="w-[384px] rounded-2xl border border-white/10 bg-black/70 p-5 text-sm text-mist">
        Add your unlisted study playlist in Settings to play it here.
        <button
          onClick={() => {
            setFocusOpen(false)
            setView('settings')
          }}
          className="mt-3 block cursor-pointer text-sage-100 hover:underline"
        >
          Open Settings →
        </button>
      </div>
    )
  }

  return (
    <div className="w-[384px] overflow-hidden rounded-2xl border border-white/10 bg-black">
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
          className="w-full border-t border-white/[0.08] bg-transparent px-3 py-2 text-xs text-mist outline-none [color-scheme:dark]"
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

function BreathGuide(): React.JSX.Element {
  const [step, setStep] = useState<BreathStep>(() => boxBreath(performance.now() / 1000).step)
  useEffect(() => {
    const id = setInterval(() => setStep(boxBreath(performance.now() / 1000).step), 200)
    return () => clearInterval(id)
  }, [])
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={step}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.6 }}
        className="text-lg font-semibold tracking-tight text-sage-100/90"
      >
        {BREATH_WORDS[step]}
      </motion.div>
    </AnimatePresence>
  )
}

function FlashReview({ course }: { course: Course }): React.JSX.Element {
  const gradeCard = useStore((s) => s.gradeCard)
  const [flipped, setFlipped] = useState(false)
  const due = course.flashcards.filter((f) => f.due <= todayISO())
  const card = due[0]

  if (!card)
    return (
      <div className="max-w-md text-center text-sm text-sage-200/60">
        {course.flashcards.length
          ? 'No cards due. Skim your notes or the rubric instead.'
          : 'No flashcards yet. Generate some from the AI tab in the course.'}
      </div>
    )

  return (
    <div className="flex w-[480px] flex-col items-center">
      <button
        onClick={() => setFlipped(!flipped)}
        className="w-full cursor-pointer rounded-2xl border border-white/10 bg-black/60 px-6 py-5 text-center"
      >
        <div className="text-[11px] tracking-[0.2em] text-fog uppercase">
          {flipped ? 'Answer' : `${due.length} due`}
        </div>
        <div className="mt-2 text-[15px] leading-relaxed text-sage-100">
          {flipped ? card.back : card.front}
        </div>
        {!flipped && <div className="mt-3 text-xs text-fog">Click to reveal</div>}
      </button>
      {flipped && (
        <div className="mt-3 flex gap-2">
          <button
            onClick={() => {
              gradeCard(course.code, card.id, false)
              setFlipped(false)
            }}
            className="cursor-pointer rounded-full border border-white/15 px-4 py-1.5 text-xs text-sage-200 hover:bg-white/10"
          >
            Again
          </button>
          <button
            onClick={(e) => {
              sparkle(e.clientX, e.clientY)
              gradeCard(course.code, card.id, true)
              setFlipped(false)
            }}
            className="cursor-pointer rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black hover:bg-white/85"
          >
            Got it
          </button>
        </div>
      )}
    </div>
  )
}

export function FocusMode(): React.JSX.Element {
  const {
    focusOpen,
    setFocusOpen,
    focusKind,
    setFocusKind,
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
  const energy = useEnergyPhase()
  const [showVideo, setShowVideo] = useState(false)
  const { ambientSound, ambientVolume, focusMinutes, breakMinutes } = data.settings

  const onBreak = timer.mode === 'break' && timer.status !== 'idle'
  const kind: FocusKind = onBreak ? 'recharge' : focusKind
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

  const total = (timer.mode === 'focus' ? focusMinutes : breakMinutes) * 60_000
  const shown =
    timer.status === 'idle'
      ? (kind === 'recharge' ? breakMinutes : focusMinutes) * 60_000
      : remaining
  const elapsed = timer.status === 'idle' ? 0 : total - remaining
  const blockProgress = timer.status === 'idle' ? 0 : elapsed / total

  const studyLabel = kind === 'review' ? 'Review' : 'Deep work'
  const stage =
    kind === 'recharge'
      ? 'Recharge'
      : timer.status === 'idle'
        ? studyLabel
        : elapsed < WARMUP_MS
          ? 'Warm-up'
          : remaining < COOLDOWN_MS
            ? 'Cool-down'
            : studyLabel

  // The soundscape eases in across the warm-up instead of starting at full volume.
  const warmStep =
    running && timer.mode === 'focus' && elapsed < WARMUP_MS
      ? Math.floor((elapsed / WARMUP_MS) * 12)
      : 12
  const level = ambientVolume * (0.35 + (0.65 * warmStep) / 12)

  useEffect(() => {
    if (focusOpen && ambientSound !== 'off') ambient.play(ambientSound, level)
    else ambient.stop()
  }, [focusOpen, ambientSound, level])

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

  const chooseMode = (m: FocusKind): void => {
    if (m === 'recharge' && timer.mode === 'focus' && timer.status !== 'idle') {
      stopTimer()
      startTimer('break')
    }
    setFocusKind(m)
    if (m !== 'recharge' && onBreak) {
      stopTimer()
      startTimer('focus')
    }
  }

  return (
    <AnimatePresence>
      {focusOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="fixed inset-0 z-50 overflow-hidden bg-black"
        >
          <FocusCanvas active={running} kind={kind} rising={energy.rising} />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.6)_0%,transparent_40%)]" />

          <div className="drag absolute inset-x-0 top-0 flex h-16 items-center justify-between pr-5 pl-24">
            <div className="no-drag flex gap-1 rounded-full border border-white/10 bg-black/60 p-1">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => chooseMode(m.id)}
                  title={m.blurb}
                  className={cx(
                    'relative cursor-pointer rounded-full px-4 py-1.5 text-[13px] transition-colors',
                    kind === m.id
                      ? 'bg-white font-semibold text-black'
                      : 'text-sage-200/70 hover:text-sage-100'
                  )}
                >
                  {m.label}
                  {energy.phase.mode === m.id && kind !== m.id && (
                    <span
                      className="absolute top-1 right-1.5 h-1.5 w-1.5 rounded-full bg-moss-400"
                      title="Suggested for this time of day"
                    />
                  )}
                </button>
              ))}
            </div>
            <button
              onClick={() => setFocusOpen(false)}
              className="no-drag flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 text-xs text-sage-200/80 transition-colors hover:bg-white/10 hover:text-sage-100"
            >
              <X size={14} /> Leave <span className="text-sage-200/40">esc</span>
            </button>
          </div>

          <div className="relative flex h-full flex-col items-center justify-center">
            <div className="text-[13px] text-sage-200/70">
              {energy.phase.name}
              <span className="text-sage-200/40">
                {' '}
                · energy {energy.rising ? 'rising' : 'easing'}
              </span>
            </div>
            {course && kind !== 'recharge' && (
              <div className="mt-1 text-[13px] text-sage-200/50">
                {course.code} · {course.name}
              </div>
            )}

            <motion.div
              className="mt-5 font-display text-[136px] leading-none font-semibold tracking-[-0.045em] text-sage-100 tabular-nums"
              animate={{ opacity: running ? 1 : 0.55 }}
              transition={{ duration: 1.2 }}
            >
              {fmtClock(shown)}
            </motion.div>

            <div className="mt-4 flex w-72 items-center gap-3">
              <div className="h-px flex-1 bg-white/15">
                <div
                  className="h-px bg-white transition-[width] duration-1000 ease-linear"
                  style={{ width: `${Math.max(0, Math.min(1, blockProgress)) * 100}%` }}
                />
              </div>
              <span className="text-[11px] tracking-[0.2em] text-sage-200/60 uppercase">
                {stage}
              </span>
            </div>

            <div className="mt-8 flex min-h-12 items-start justify-center">
              {kind === 'recharge' ? (
                <BreathGuide />
              ) : kind === 'review' && course ? (
                <FlashReview course={course} />
              ) : course && nextSection ? (
                <button
                  onClick={(e) => {
                    sparkle(e.clientX, e.clientY)
                    toggleItem(course.code, 'sections', nextSection.id)
                  }}
                  className="group flex cursor-pointer items-center gap-3 rounded-full border border-white/10 bg-black/60 px-4 py-2 text-sm text-sage-100/90 transition-colors hover:bg-white/10"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full border border-white/40 group-hover:border-white">
                    <Check size={12} className="opacity-0 group-hover:opacity-80" />
                  </span>
                  {nextSection.title}
                </button>
              ) : (
                course && (
                  <div className="text-sm text-sage-200/50">
                    {course.sections.length
                      ? 'All sections done. Time for test prep.'
                      : 'Add sections to see them here.'}
                  </div>
                )
              )}
            </div>

            <div className="mt-8 flex items-center gap-6">
              <button
                onClick={() => stopTimer()}
                disabled={timer.status === 'idle'}
                title="Stop and log time"
                className="grid h-14 w-14 cursor-pointer place-items-center rounded-full border border-white/15 text-sage-100/85 transition hover:bg-white/10 disabled:opacity-30"
              >
                <Square size={17} />
              </button>
              <button
                onClick={toggleTimer}
                title="Start or pause (space)"
                className="grid h-[88px] w-[88px] cursor-pointer place-items-center rounded-full bg-white text-black transition hover:scale-[1.03] active:scale-95"
              >
                {running ? <Pause size={30} /> : <Play size={30} className="ml-1" />}
              </button>
              <button
                onClick={() => {
                  if (timer.mode === 'focus') {
                    stopTimer()
                    startTimer('break')
                  } else startTimer('focus')
                }}
                title={timer.mode === 'focus' ? 'Log and take a break' : 'Skip break'}
                className="grid h-14 w-14 cursor-pointer place-items-center rounded-full border border-white/15 text-sage-100/85 transition hover:bg-white/10"
              >
                <SkipForward size={17} />
              </button>
            </div>

            <div className="mt-6 flex gap-1.5">
              {Array.from({ length: Math.max(4, blocksToday) }).map((_, i) => (
                <div
                  key={i}
                  className={cx(
                    'h-1.5 w-1.5 rounded-full',
                    i < blocksToday ? 'bg-white' : 'bg-white/15'
                  )}
                />
              ))}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-8 mx-auto max-w-md px-6 text-center">
            <div className="text-[13px] text-sage-100/55 italic">“{quote.text}”</div>
            <div className="mt-1 text-[11px] text-sage-200/35">{quote.author}</div>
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
              className="mt-3 flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 text-xs text-sage-200/80 hover:bg-white/10"
            >
              <MonitorPlay size={14} /> {showVideo ? 'Hide playlist' : 'Study playlist'}
            </button>
          </div>

          <div className="absolute right-6 bottom-6 flex flex-col items-end gap-3">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/60 px-4 py-3">
              <Ring
                value={hours.todayTarget ? hours.todayHours / hours.todayTarget : 0}
                size={40}
                stroke={3}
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
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3 py-1.5">
              <Music2 size={14} className="text-sage-200/60" />
              {SOUNDS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => updateSettings({ ambientSound: s.id })}
                  className={cx(
                    'cursor-pointer rounded-full px-2.5 py-1 text-[11px] transition-colors',
                    ambientSound === s.id
                      ? 'bg-white font-semibold text-black'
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
                className="w-20 accent-white"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
