import { useEffect, useState } from 'react'
import { Dumbbell, ExternalLink, Pause, Play, Power, Square } from 'lucide-react'
import { TrayPanelData } from '../lib/trayPanel'
import { FocusKind } from '../lib/energy'
import { fmtHours } from '../lib/hours'
import { cx } from '../lib/cx'
import { Ring } from './ui'

const MODES: { id: FocusKind; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'review', label: 'Review' },
  { id: 'recharge', label: 'Recharge' }
]

const act = (action: string): void => window.api.trayPanelAction(action)

/** The window that drops down from the menu bar icon. Display only: actions go to the main window. */
export function TrayPanel(): React.JSX.Element {
  const [d, setD] = useState<TrayPanelData | null>(null)
  useEffect(() => window.api.onTrayPanel((x) => setD(x as TrayPanelData)), [])

  if (!d) return <div className="h-full bg-black" />

  const pct = d.todayTarget ? d.todayHours / d.todayTarget : d.weekDone ? 1 : 0
  const timerOn = d.timer.status !== 'idle'

  return (
    <div className="flex h-full flex-col bg-black p-5 text-sage-100 select-none">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] text-fog">{d.date}</div>
          <div className="mt-0.5 text-[15px] font-bold tracking-[-0.02em]">{d.phase}</div>
          <div className="text-[11px] text-fog">energy {d.rising ? 'rising' : 'easing'}</div>
        </div>
        <button
          onClick={() => act('open')}
          title="Open WGU Pacer"
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-white/10 text-mist hover:bg-white/10 hover:text-sage-100"
        >
          <ExternalLink size={14} />
        </button>
      </div>

      <div className="mt-5 flex items-center gap-5">
        <Ring value={pct} size={96} stroke={5}>
          <div className="text-center leading-tight">
            <div className="text-[22px] font-bold tracking-[-0.03em] text-sage-100">
              {fmtHours(d.todayHours)}
            </div>
            <div className="text-[10px] text-fog">
              {d.isRest ? 'rest day' : d.weekDone ? 'week done' : `of ${fmtHours(d.todayTarget)} h`}
            </div>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <div className="flex justify-between text-[11px]">
            <span className="text-fog">This week</span>
            <span className="text-mist">
              {fmtHours(d.weekHours)} / {d.weekTarget} h
            </span>
          </div>
          <div className="mt-1.5 h-px bg-white/15">
            <div
              className="h-px bg-white"
              style={{ width: `${Math.min(1, d.weekHours / d.weekTarget) * 100}%` }}
            />
          </div>
          <div className="mt-3 text-[11px] text-fog">
            {d.streak > 0 ? `${d.streak}-day streak` : 'Start a streak today'}
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border border-white/10 p-4">
        {timerOn ? (
          <>
            <div className="flex items-baseline justify-between">
              <span className="text-[11px] tracking-[0.18em] text-fog uppercase">
                {d.timer.mode === 'break' ? 'Recharge' : 'Focus'}
                {d.timer.status === 'paused' ? ' · paused' : ''}
              </span>
              <span className="text-[30px] leading-none font-bold tracking-[-0.04em] tabular-nums">
                {d.timer.clock}
              </span>
            </div>
            <div className="mt-3 h-px bg-white/15">
              <div
                className="h-px bg-white transition-[width] duration-1000 ease-linear"
                style={{ width: `${Math.max(0, Math.min(1, d.timer.progress)) * 100}%` }}
              />
            </div>
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => act('toggle-timer')}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white py-1.5 text-xs font-semibold text-black hover:bg-white/85"
              >
                {d.timer.status === 'running' ? <Pause size={13} /> : <Play size={13} />}
                {d.timer.status === 'running' ? 'Pause' : 'Resume'}
              </button>
              <button
                onClick={() => act('stop-timer')}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs text-sage-200 hover:bg-white/10"
              >
                <Square size={12} /> Stop & log
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-[11px] tracking-[0.18em] text-fog uppercase">Begin</span>
              <button
                onClick={() => act('toggle-timer')}
                title="Start a focus block without opening the app (⌃⌥Space)"
                className="flex cursor-pointer items-center gap-1 text-[11px] text-mist hover:text-sage-100"
              >
                <Play size={11} /> Quick start
              </button>
            </div>
            <div className="mt-3 flex gap-1.5">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => act(`focus:${m.id}`)}
                  className={cx(
                    'flex-1 cursor-pointer rounded-full py-1.5 text-xs transition-colors',
                    d.suggested === m.id
                      ? 'bg-white font-semibold text-black hover:bg-white/85'
                      : 'border border-white/10 text-sage-200 hover:bg-white/10'
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-2.5 text-xs">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-fog">Course</span>
          <span className="truncate text-right text-sage-200">
            {d.course ? (
              <>
                <span className="font-semibold text-sage-100">{d.course.code}</span> · day{' '}
                {d.course.day} of ~{d.course.of}
              </>
            ) : (
              'None in progress'
            )}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-fog">Graduation</span>
          <span className="flex items-center gap-1.5 text-sage-200">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: d.trackColor }} />
            {d.graduation}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-fog">Movement</span>
          <span className="flex items-center gap-1.5 text-sage-200">
            {d.workout.length ? (
              <>
                <Dumbbell size={11} /> {d.workout.join(', ')}
              </>
            ) : (
              'Not logged'
            )}
          </span>
        </div>
      </div>

      <div className="mt-auto flex justify-between border-t border-white/10 pt-3 text-[11px]">
        <button
          onClick={() => act('open')}
          className="cursor-pointer text-mist hover:text-sage-100"
        >
          Open WGU Pacer
        </button>
        <button
          onClick={() => act('quit')}
          className="flex cursor-pointer items-center gap-1 text-fog hover:text-clay"
        >
          <Power size={11} /> Quit
        </button>
      </div>
    </div>
  )
}
