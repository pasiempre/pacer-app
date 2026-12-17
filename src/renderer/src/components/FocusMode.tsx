import { BlockCheckIn } from './BlockCheckIn'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Check,
  Minimize2,
  Pause,
  Pencil,
  Play,
  SkipForward,
  Square,
  X,
  MonitorPlay
} from 'lucide-react'
import { useStore } from '../store'
import {
  fmtClock,
  useDailyQuote,
  useEnergyPhase,
  useHours,
  useTimerRemaining,
  useToday
} from '../hooks'
import { activeCourse } from '../lib/pace'

import { embedUrl, playlistId } from '../lib/youtube'
import { fmtHours, liveHours, liveLabel } from '../lib/hours'
import { toISODate, todayISO } from '../lib/dates'
import { sparkle } from '../lib/celebrate'
import { BREATH_EXERCISES, FOCUS_MODES, FocusKind } from '../lib/energy'
import { BreathPattern, Course } from '../lib/types'
import { cx } from '../lib/cx'
import { FocusCanvas } from './FocusCanvas'
import { BreathGuide } from './BreathGuide'
import { SoundMenu } from './SoundMenu'
import { Ring, Segmented } from './ui'

const WARMUP_MS = 3 * 60_000
const COOLDOWN_MS = 3 * 60_000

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

function RechargePanel({
  pattern,
  onPick,
  running,
  idle
}: {
  pattern: BreathPattern
  onPick: (p: BreathPattern) => void
  running: boolean
  idle: boolean
}): React.JSX.Element {
  const current = BREATH_EXERCISES.find((e) => e.id === pattern) ?? BREATH_EXERCISES[0]
  return (
    <div className="flex flex-col items-center gap-4">
      <Segmented
        id="breath-pattern"
        size="sm"
        value={pattern}
        onChange={onPick}
        options={BREATH_EXERCISES.map((e) => ({ id: e.id, label: e.label }))}
      />
      <BreathGuide pattern={pattern} running={running} idle={idle} />
      <div className="max-w-xs text-center text-[11px] leading-relaxed text-sage-200/45">
        {current.blurb}
      </div>
    </div>
  )
}

/** A quick note of what you learned today, saved onto the active course. */
function DailyTakeaway({ course }: { course: Course }): React.JSX.Element {
  const addTakeaway = useStore((s) => s.addTakeaway)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const todays = (course.takeaways ?? []).filter((t) => t.date === todayISO())
  const save = (): void => {
    const v = text.trim()
    if (!v) return
    addTakeaway(course.code, v)
    setText('')
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="w-[320px] rounded-2xl border border-white/10 bg-black/80 p-3 backdrop-blur-md"
          >
            <div className="text-[11px] tracking-[0.14em] text-fog uppercase">
              What did you learn? · {course.code}
            </div>
            {todays.length > 0 && (
              <div className="mt-2 flex flex-col gap-1">
                {todays.map((t) => (
                  <div key={t.id} className="text-[12px] leading-snug text-sage-200/80">
                    · {t.text}
                  </div>
                ))}
              </div>
            )}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save()
              }}
              rows={2}
              placeholder="One thing that clicked today…"
              className="field mt-2 w-full resize-none text-sm"
            />
            <div className="mt-2 flex justify-end">
              <button
                onClick={save}
                className="cursor-pointer rounded-full bg-white px-3 py-1 text-xs font-semibold text-black hover:bg-white/85"
              >
                Save <span className="font-normal text-black/50">⌘↵</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        onClick={() => setOpen(!open)}
        className="flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 text-xs text-sage-200/80 hover:bg-white/10"
      >
        <Pencil size={14} /> {open ? 'Hide note' : "Today's takeaway"}
        {todays.length > 0 && <span className="text-sage-200/40">{todays.length}</span>}
      </button>
    </div>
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
    setWindowMode,
    focusKind,
    switchFocusKind,
    timer,
    toggleTimer,
    stopTimer,
    startTimer,
    data,
    updateSettings,
    toggleItem
  } = useStore()
  const remaining = useTimerRemaining()
  const hours = liveHours(useHours(), timer, remaining)
  const now = useToday()
  const energy = useEnergyPhase()
  const showVideo = useStore((s) => s.playlistOpen ?? !!s.data.settings.openPlaylist)
  const { ambientSound, focusMinutes, breakMinutes, breathPattern } = data.settings

  const onBreak = timer.mode === 'break' && timer.status !== 'idle'
  const kind: FocusKind = onBreak ? 'recharge' : focusKind
  const course = data.courses.find((c) => c.code === timer.code) ?? activeCourse(data.courses)
  const nextSection = course?.sections.find((s) => !s.done)
  const running = timer.status === 'running'
  const quote = useDailyQuote()
  const blocksToday = new Set(
    data.sessions
      .filter((s) => s.date === toISODate(now) && s.source === 'timer')
      .map((s) => s.blockId ?? s.id)
  ).size

  const checkInId = useStore((s) => s.checkInId)
  const checkIn = useMemo(
    () => (checkInId ? data.sessions.find((x) => x.id === checkInId) : undefined),
    [checkInId, data.sessions]
  )
  const target = hours.isRestDay ? 0 : data.settings.plans?.[toISODate(now)]
  const total = timer.durationMs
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

  useEffect(() => {
    if (!focusOpen) return
    const onKey = (e: KeyboardEvent): void => {
      if (useStore.getState().studioOpen) return
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'Escape') setFocusOpen(false)
      if (e.code === 'Space' && tag !== 'BUTTON') {
        e.preventDefault()
        toggleTimer()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusOpen, setFocusOpen, toggleTimer])

  return (
    <AnimatePresence>
      {focusOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9 }}
          className="no-drag fixed inset-0 z-50 overflow-hidden bg-black"
        >
          {!data.settings.minimal && (
            <FocusCanvas
              active={running}
              kind={kind}
              rising={energy.rising}
              pattern={breathPattern}
              idle={timer.status === 'idle'}
              sound={
                kind === 'recharge' ? (data.settings.breakSound ?? ambientSound) : ambientSound
              }
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.6)_0%,transparent_40%)]" />

          {/* z-30 keeps this bar above the full-height centered content layer below, which is
              painted afterwards and otherwise swallows clicks on the switch and Leave. The window
              drags only from the empty gap in the middle so the controls on either side stay live. */}
          <div className="absolute inset-x-0 top-0 z-30 flex h-16 items-center gap-4 pr-5 pl-24">
            <Segmented
              id="focus-mode"
              className="no-drag"
              value={kind}
              onChange={switchFocusKind}
              options={FOCUS_MODES.map((m) => ({
                id: m.id,
                label: m.label,
                title: energy.phase.mode === m.id ? `${m.blurb} · suggested now` : m.blurb,
                dot: energy.phase.mode === m.id
              }))}
            />
            <div className="drag h-full flex-1" />
            <div className="no-drag flex items-center gap-3 rounded-full border border-white/10 bg-black/60 py-1.5 pr-4 pl-1.5">
              <Ring
                value={hours.todayTarget ? hours.todayHours / hours.todayTarget : 0}
                size={34}
                stroke={3}
              >
                {hours.dayProgress >= 1 ? (
                  <Check size={12} className="text-moss-300" />
                ) : (
                  <span className="text-[9px]">
                    {Math.round(
                      hours.todayTarget ? (hours.todayHours / hours.todayTarget) * 100 : 0
                    )}
                    %
                  </span>
                )}
              </Ring>
              <div className="text-[11px] leading-tight">
                <div className="text-sage-100">
                  {hours.dayProgress >= 1
                    ? 'Target hit · bonus'
                    : `${timer.status !== 'idle' && timer.mode === 'focus' ? liveLabel(hours.todayHours) : fmtHours(hours.todayHours)} / ${fmtHours(hours.todayTarget)} h today`}
                </div>
                <div className="text-sage-200/50">
                  {fmtHours(hours.weekHours)} / {hours.weekTarget} h this week
                </div>
              </div>
            </div>
            <div className="drag h-full flex-1" />
            <button
              onClick={() => setWindowMode('mini')}
              title="Shrink to a small floating timer"
              className="no-drag flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3 py-1.5 text-xs text-sage-200/80 transition-colors hover:bg-white/10 hover:text-sage-100"
            >
              <Minimize2 size={14} /> Mini
            </button>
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
              {target && kind !== 'recharge' ? (
                <span className="ml-3 text-owl">
                  {Math.round(hours.todayHours * 60)} / {target}m today
                </span>
              ) : null}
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
                <RechargePanel
                  pattern={breathPattern}
                  onPick={(pp) => updateSettings({ breathPattern: pp })}
                  running={running}
                  idle={timer.status === 'idle'}
                />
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

          {checkIn ? (
            <BlockCheckIn session={checkIn} key={checkIn.id} />
          ) : (
            <div className="pointer-events-none absolute inset-x-0 bottom-8 mx-auto max-w-md px-6 text-center">
              <div className="text-[13px] text-sage-100/55 italic">“{quote.text}”</div>
              <div className="mt-1 text-[11px] text-sage-200/35">{quote.author}</div>
            </div>
          )}

          <div className="no-drag absolute bottom-6 left-6 z-20 flex flex-col items-start gap-3">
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
            {course && kind !== 'recharge' && <DailyTakeaway course={course} />}
            <button
              onClick={() => useStore.setState({ playlistOpen: !showVideo })}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-3.5 py-1.5 text-xs text-sage-200/80 hover:bg-white/10"
            >
              <MonitorPlay size={14} /> {showVideo ? 'Hide playlist' : 'Study playlist'}
            </button>
          </div>

          <div className="no-drag absolute right-6 bottom-6 z-20">
            <SoundMenu />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
