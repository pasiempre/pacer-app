import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  MonitorPlay,
  Pause,
  Play,
  Square,
  SkipForward
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { fmtClock, useEnergyPhase, useHours, useTimerRemaining } from '../hooks'

import { BREATH_EXERCISES, FOCUS_MODES, FocusKind } from '../lib/energy'
import { SOUNDSCAPES, soundscape } from '../lib/soundscapes'
import { embedUrl, playlistId } from '../lib/youtube'
import { fmtHours, liveHours, liveLabel } from '../lib/hours'
import { cx } from '../lib/cx'
import { Ring, Segmented } from './ui'
import { SoundMenu } from './SoundMenu'
import { FocusCanvas } from './FocusCanvas'
import { BreathGuide } from './BreathGuide'
import { activeCourse } from '../lib/pace'

function TimerControls({ size = 'sm' }: { size?: 'sm' | 'md' }): React.JSX.Element {
  const { timer, toggleTimer, stopTimer, startTimer } = useStore()
  const running = timer.status === 'running'
  const big = size === 'md'
  return (
    <div className="no-drag flex items-center gap-2">
      <button
        onClick={() => stopTimer()}
        disabled={timer.status === 'idle'}
        title="Stop and log"
        className={cx(
          'grid cursor-pointer place-items-center rounded-full border border-white/15 text-sage-100/85 transition hover:bg-white/10 disabled:opacity-30',
          big ? 'h-10 w-10' : 'h-8 w-8'
        )}
      >
        <Square size={big ? 15 : 12} />
      </button>
      <button
        onClick={toggleTimer}
        title="Start or pause"
        className={cx(
          'grid cursor-pointer place-items-center rounded-full bg-white text-black transition hover:scale-[1.03] active:scale-95',
          big ? 'h-14 w-14' : 'h-11 w-11'
        )}
      >
        {running ? (
          <Pause size={big ? 22 : 17} />
        ) : (
          <Play size={big ? 22 : 17} className="ml-0.5" />
        )}
      </button>
      <button
        onClick={() => {
          if (timer.mode === 'focus') {
            stopTimer()
            startTimer('break')
          } else startTimer('focus')
        }}
        title={timer.mode === 'focus' ? 'Take a break' : 'Skip break'}
        className={cx(
          'grid cursor-pointer place-items-center rounded-full border border-white/15 text-sage-100/85 transition hover:bg-white/10',
          big ? 'h-10 w-10' : 'h-8 w-8'
        )}
      >
        <SkipForward size={big ? 15 : 12} />
      </button>
    </div>
  )
}

/** A small horizontal soundscape stepper for the tiny window, where a dropdown can't fit. */
function SoundStepper(): React.JSX.Element {
  const {
    data: { settings },
    timer,
    focusKind
  } = useStore()
  const onBreak = timer.status === 'idle' ? focusKind === 'recharge' : timer.mode === 'break'
  const ambientSound = onBreak
    ? (settings.breakSound ?? settings.ambientSound)
    : settings.ambientSound
  const updateSettings = useStore((s) => s.updateSettings)
  const i = Math.max(
    0,
    SOUNDSCAPES.findIndex((s) => s.id === ambientSound)
  )
  const cur = soundscape(ambientSound)
  const step = (dir: 1 | -1): void => {
    const nextIdx = (i + dir + SOUNDSCAPES.length) % SOUNDSCAPES.length
    updateSettings({ [onBreak ? 'breakSound' : 'ambientSound']: SOUNDSCAPES[nextIdx].id })
  }
  return (
    <div className="no-drag flex items-center gap-1 rounded-full border border-white/10 bg-black/60 px-1 py-0.5">
      <button
        onClick={() => step(-1)}
        className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-mist hover:bg-white/10 hover:text-sage-100"
      >
        <ChevronLeft size={13} />
      </button>
      <span className="flex min-w-[64px] items-center justify-center gap-1.5 text-[11px] text-sage-200">
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: `rgb(${cur.accent})` }} />
        {cur.label}
      </span>
      <button
        onClick={() => step(1)}
        className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-mist hover:bg-white/10 hover:text-sage-100"
      >
        <ChevronRight size={13} />
      </button>
    </div>
  )
}

export function MiniWindow(): React.JSX.Element {
  const { timer, setWindowMode, focusKind, data } = useStore()
  const remaining = useTimerRemaining()
  const idle = timer.status === 'idle'
  const label =
    timer.mode === 'break' || focusKind === 'recharge'
      ? 'Recharge'
      : focusKind === 'review'
        ? 'Review'
        : 'Focus'
  const shown = idle
    ? (focusKind === 'recharge' ? data.settings.breakMinutes : data.settings.focusMinutes) * 60_000
    : remaining

  return (
    <div className="drag flex h-screen w-screen flex-col justify-between bg-black px-3 pt-6 pb-3 text-sage-100 select-none">
      <div className="flex items-center justify-between">
        <span className="text-[10px] tracking-[0.18em] text-fog uppercase">{label}</span>
        <div className="no-drag flex gap-1">
          <button
            onClick={() => setWindowMode('compact')}
            title="Companion size"
            className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-fog hover:bg-white/10 hover:text-sage-100"
          >
            <span className="text-[13px] leading-none">▭</span>
          </button>
          <button
            onClick={() => setWindowMode('normal')}
            title="Back to full window"
            className="grid h-6 w-6 cursor-pointer place-items-center rounded-full text-fog hover:bg-white/10 hover:text-sage-100"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="font-display text-4xl leading-none font-semibold tracking-[-0.04em] tabular-nums">
          {fmtClock(shown)}
        </span>
        <TimerControls />
      </div>

      <div className="flex justify-center">
        <SoundStepper />
      </div>
    </div>
  )
}

/** A small collapsible playlist player sized for the companion window. */
function CompactPlaylist({
  open,
  onToggle
}: {
  open: boolean
  onToggle: () => void
}): React.JSX.Element {
  const { data, setWindowMode } = useStore()
  const list = playlistId(data.youtube.playlistUrl)

  if (!list)
    return (
      <button
        onClick={() => {
          useStore.getState().setFocusOpen(false)
          useStore.getState().setView('settings')
          setWindowMode('normal')
        }}
        className="no-drag w-full cursor-pointer rounded-xl border border-dashed border-white/10 py-2 text-center text-[11px] text-fog hover:text-sage-100"
      >
        Add a study playlist in Settings
      </button>
    )

  return (
    <div className="no-drag">
      <button
        onClick={onToggle}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/10 py-1.5 text-[11px] text-mist transition-colors hover:bg-white/[0.05] hover:text-sage-100"
      >
        <MonitorPlay size={13} /> {open ? 'Hide playlist' : 'Study playlist'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 overflow-hidden rounded-xl border border-white/10 bg-black">
              <iframe
                src={embedUrl(list)}
                className="block aspect-video w-full"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                title="Study playlist"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function CompactWindow(): React.JSX.Element {
  const { timer, setWindowMode, focusKind, switchFocusKind, data, updateSettings } = useStore()
  const playlistOpen = useStore((s) => s.playlistOpen ?? !!s.data.settings.openPlaylist)
  const energy = useEnergyPhase()
  const remaining = useTimerRemaining()
  const hours = liveHours(useHours(), timer, remaining)
  const idle = timer.status === 'idle'
  const running = timer.status === 'running'
  const onBreak = timer.mode === 'break' && timer.status !== 'idle'
  const kind: FocusKind = onBreak ? 'recharge' : focusKind
  const course = data.courses.find((c) => c.code === timer.code) ?? activeCourse(data.courses)
  const pattern = data.settings.breathPattern
  const shown = idle
    ? (kind === 'recharge' ? data.settings.breakMinutes : data.settings.focusMinutes) * 60_000
    : remaining

  return (
    <div className="drag relative flex h-screen w-screen flex-col overflow-y-auto pt-[110px] bg-black text-sage-100 select-none">
      {/* Drag chrome only — interactive children are no-drag */}
      <div className="drag absolute inset-x-0 top-0 z-20 flex items-center justify-between px-4 pt-8">
        <span className="text-[11px] tracking-[0.18em] text-fog uppercase">WGU Pacer</span>
        <div className="no-drag flex gap-1.5">
          <button
            type="button"
            onClick={() => setWindowMode('mini')}
            className="flex cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[11px] text-mist hover:bg-white/10 hover:text-sage-100"
          >
            Mini
          </button>
          <button
            type="button"
            onClick={() => setWindowMode('normal')}
            title="Back to full window"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-white/10 bg-black/40 text-mist hover:bg-white/10 hover:text-sage-100"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      </div>

      <div className="no-drag absolute inset-x-0 top-[72px] z-30 px-4">
        <Segmented
          id="compact-mode"
          stretch
          value={kind}
          onChange={switchFocusKind}
          options={FOCUS_MODES.map((m) => ({ id: m.id, label: m.label }))}
        />
      </div>

      <div className="relative min-h-[208px] flex-1 overflow-hidden">
        {!data.settings.minimal && (
          <FocusCanvas
            active={running}
            kind={kind}
            rising={energy.rising}
            pattern={pattern}
            idle={idle}
            sound={
              kind === 'recharge'
                ? (data.settings.breakSound ?? data.settings.ambientSound)
                : data.settings.ambientSound
            }
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.55)_0%,transparent_55%)]" />

        {/* Timer cluster — pointer-events-none so it can't steal clicks from mode pills */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-4 transition-transform duration-300">
          <motion.div
            className="font-display text-[56px] leading-none font-semibold tracking-[-0.045em] tabular-nums"
            animate={{ opacity: running ? 1 : 0.6 }}
            transition={{ duration: 1 }}
          >
            {fmtClock(shown)}
          </motion.div>
          <div className="mt-2 h-4 text-[12px] text-sage-200/60">
            {kind === 'recharge' ? (
              <BreathGuide pattern={pattern} running={running} idle={idle} size="sm" />
            ) : course ? (
              `${course.code} · ${course.name}`
            ) : null}
          </div>
          <div className="pointer-events-auto no-drag mt-4">
            <TimerControls size="md" />
          </div>
          {kind === 'recharge' && (
            <div className="pointer-events-auto no-drag mt-4">
              <Segmented
                id="compact-breath"
                size="sm"
                value={pattern}
                onChange={(p) => updateSettings({ breathPattern: p })}
                options={BREATH_EXERCISES.map((e) => ({ id: e.id, label: e.label }))}
              />
            </div>
          )}
        </div>
      </div>
      {/* Bottom cluster */}
      <div className="relative z-20 flex shrink-0 flex-col gap-2 px-4 pb-2">
        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/40 p-2">
          <Ring
            value={hours.todayTarget ? hours.todayHours / hours.todayTarget : 0}
            size={46}
            stroke={4}
          >
            <span className="text-[9px]">
              {Math.round(hours.todayTarget ? (hours.todayHours / hours.todayTarget) * 100 : 0)}%
            </span>
          </Ring>
          <div className="flex-1 text-[11px]">
            <div className="text-sage-100">
              {hours.dayProgress >= 1
                ? 'Target hit · bonus from here'
                : `${timer.status !== 'idle' && timer.mode === 'focus' ? liveLabel(hours.todayHours) : fmtHours(hours.todayHours)} / ${fmtHours(hours.todayTarget)} h today`}
            </div>
            <div className="mt-0.5 text-sage-200/50">
              {fmtHours(hours.weekHours)} / {hours.weekTarget} h week ·{' '}
              {hours.streak > 0 ? `${hours.streak}-day streak` : 'no streak'}
            </div>
          </div>
        </div>

        <CompactPlaylist
          open={playlistOpen}
          onToggle={() => useStore.setState({ playlistOpen: !playlistOpen })}
        />

        <div className="no-drag flex flex-wrap justify-center gap-1">
          <SoundMenu />
        </div>
      </div>
    </div>
  )
}
