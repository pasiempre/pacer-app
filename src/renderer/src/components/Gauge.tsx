import { motion } from 'motion/react'
import { gaugePosition, Projection, TRACKS } from '../lib/pace'
import { fmtLong } from '../lib/dates'

const W = 340
const CX = W / 2
const CY = 178
const R = 140
const STROKE = 14
const GAP = 0.018

function arcPath(from: number, to: number, r = R): string {
  const pt = (p: number): [number, number] => {
    const a = Math.PI * (1 - p)
    return [CX + r * Math.cos(a), CY - r * Math.sin(a)]
  }
  const [x1, y1] = pt(from)
  const [x2, y2] = pt(to)
  return `M ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2}`
}

export function Gauge({ projection }: { projection: Projection }): React.JSX.Element {
  const p = gaugePosition(projection.finish)
  const zones = [...TRACKS].reverse()
  const color = projection.track.color

  return (
    <div className="relative mx-auto" style={{ width: W }}>
      <svg width={W} height={CY + 18} className="overflow-visible">
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {zones.map((z, i) => {
          const from = i * 0.25 + (i === 0 ? 0 : GAP / 2)
          const to = (i + 1) * 0.25 - (i === 3 ? 0 : GAP / 2)
          const isCurrent = z.id === projection.track.id
          return (
            <path
              key={z.id}
              d={arcPath(from, to)}
              stroke={z.color}
              strokeOpacity={isCurrent ? 0.9 : 0.16}
              strokeWidth={STROKE}
              strokeLinecap="round"
              fill="none"
              style={{ transition: 'stroke-opacity 1s ease' }}
            />
          )
        })}

        {zones.map((z, i) => {
          const a = Math.PI * (1 - (i * 0.25 + 0.125))
          const r = R + 28
          return (
            <text
              key={z.id + 'l'}
              x={CX + r * Math.cos(a)}
              y={CY - r * Math.sin(a)}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-fog text-[10px] tracking-wider"
            >
              {z.short}
            </text>
          )
        })}

        <motion.g
          initial={{ rotate: -90 }}
          animate={{ rotate: -90 + p * 180 }}
          transition={{ type: 'spring', stiffness: 30, damping: 12 }}
          style={{ transformOrigin: `${CX}px ${CY}px`, transformBox: 'view-box' }}
        >
          <circle
            cx={CX}
            cy={CY - R}
            r={13}
            fill={color}
            fillOpacity={0.18}
            className="animate-breathe"
            style={{ transformOrigin: `${CX}px ${CY - R}px`, transformBox: 'view-box' }}
          />
          <circle
            cx={CX}
            cy={CY - R}
            r={6}
            fill="#e6f2ea"
            stroke={color}
            strokeWidth={3}
            filter="url(#glow)"
          />
        </motion.g>
      </svg>

      <div className="pointer-events-none absolute inset-x-0 text-center" style={{ top: CY - 78 }}>
        <div className="text-[11px] uppercase tracking-[0.2em] text-fog">Projected graduation</div>
        <motion.div
          key={projection.finish.toDateString()}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="mt-1 font-display text-[34px] font-light leading-tight text-sage-100"
        >
          {fmtLong(projection.finish)}
        </motion.div>
        <div className="mt-1 text-sm" style={{ color }}>
          {projection.track.label}
        </div>
      </div>
    </div>
  )
}
