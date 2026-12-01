import { useMemo } from 'react'
import { useStore } from '../store'
import { useEnergyPhase } from '../hooks'
import { energyAt, FocusKind } from '../lib/energy'
import { cx } from '../lib/cx'
import { Card, Label } from './ui'

const W = 400
const H = 70
const START = 5
const SPAN = 24

const x = (hour: number): number => ((((hour - START) % 24) + 24) % 24) * (W / SPAN)
const y = (e: number): number => H - 6 - e * (H - 14)

const MODES: { id: FocusKind; label: string }[] = [
  { id: 'focus', label: 'Focus' },
  { id: 'review', label: 'Review' },
  { id: 'recharge', label: 'Recharge' }
]

/** Endel-style "your guide": where you are on today's energy curve and what fits it. */
export function EnergyGuide(): React.JSX.Element {
  const chrono = useStore((s) => s.data.settings.chronotype)
  const setFocusOpen = useStore((s) => s.setFocusOpen)
  const { phase, hour, rising } = useEnergyPhase()

  const path = useMemo(() => {
    const pts: string[] = []
    for (let i = 0; i <= 96; i++) {
      const h = START + (i / 96) * SPAN
      pts.push(`${i ? 'L' : 'M'} ${x(h).toFixed(1)} ${y(energyAt(h, chrono)).toFixed(1)}`)
    }
    return pts.join(' ')
  }, [chrono])

  const nowX = x(hour)
  const nowY = y(energyAt(hour, chrono))

  return (
    <Card className="p-6">
      <Label>Your guide</Label>
      <div className="flex items-baseline justify-between gap-3">
        <div className="font-display text-2xl font-bold tracking-[-0.03em] text-sage-100">
          {phase.name}
        </div>
        <div className="text-xs text-fog">energy {rising ? 'rising' : 'easing'}</div>
      </div>
      <div className="mt-1 text-[13px] text-mist italic">{phase.hint}</div>

      <svg viewBox={`0 0 ${W} ${H + 14}`} className="mt-4 w-full overflow-visible">
        <defs>
          <linearGradient id="energy-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${path} L ${W} ${H} L 0 ${H} Z`} fill="url(#energy-fill)" />
        <path d={path} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={1} />
        <line x1={0} x2={W} y1={H} y2={H} stroke="#fff" strokeOpacity={0.1} />
        <line
          x1={nowX}
          x2={nowX}
          y1={0}
          y2={H}
          stroke="#fff"
          strokeOpacity={0.35}
          strokeDasharray="2 3"
        />
        <circle
          cx={nowX}
          cy={nowY}
          r={9}
          fill="var(--color-moss-400)"
          fillOpacity={0.18}
          className="animate-breathe"
          style={{ transformOrigin: `${nowX}px ${nowY}px` }}
        />
        <circle cx={nowX} cy={nowY} r={3.5} fill="#fff" />
        {[6, 12, 18, 0].map((h) => (
          <text key={h} x={x(h)} y={H + 12} textAnchor="middle" className="fill-fog text-[9px]">
            {h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`}
          </text>
        ))}
      </svg>

      <div className="mt-4 flex gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setFocusOpen(true, m.id)}
            className={cx(
              'flex-1 cursor-pointer rounded-full py-2 text-[13px] transition-colors',
              phase.mode === m.id
                ? 'bg-white font-semibold text-black hover:bg-white/85'
                : 'border border-white/10 text-sage-200 hover:bg-white/[0.06]'
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
    </Card>
  )
}
