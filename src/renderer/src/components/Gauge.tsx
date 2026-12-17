import { AnimatePresence, motion } from 'motion/react'
import { gaugePosition, Projection, TRACKS } from '../lib/pace'
import { fmtLong } from '../lib/dates'

const W = 340
const CX = W / 2
const CY = 178
const R = 140
const STROKE = 3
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
  const angle = Math.PI * (1 - p)
  const x = CX + R * Math.cos(angle),
    y = CY - R * Math.sin(angle)
  const zones = [...TRACKS].reverse()
  const color = projection.track.color

  return (
    <div className="relative mx-auto" style={{ width: W }}>
      <svg width={W} height={CY + 18} className="overflow-visible">
        {zones.map((z, i) => {
          const from = i * 0.25 + (i === 0 ? 0 : GAP / 2)
          const to = (i + 1) * 0.25 - (i === 3 ? 0 : GAP / 2)
          const isCurrent = z.id === projection.track.id
          return (
            <path
              key={z.id}
              d={arcPath(from, to)}
              stroke={isCurrent ? z.color : '#ffffff'}
              strokeOpacity={isCurrent ? 1 : 0.14}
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

        <line
          x1={CX}
          y1={CY}
          x2={x}
          y2={y}
          stroke={color}
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <circle cx={x} cy={y} r={13} fill={color} fillOpacity={0.16} />
        <circle cx={x} cy={y} r={5} fill="white" />
        <circle cx={CX} cy={CY} r={3} fill="#ffffff" fillOpacity={0.4} />
      </svg>

      <div className="pointer-events-none absolute inset-x-0 text-center" style={{ top: CY - 78 }}>
        <div className="text-[11px] uppercase tracking-[0.2em] text-fog">Projected graduation</div>
        <AnimatePresence mode="popLayout">
          <motion.div
            key={projection.finish.toDateString()}
            initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(4px)', position: 'absolute' }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
            className="mt-1 inset-x-0 font-display text-[34px] font-bold tracking-[-0.03em] leading-tight text-sage-100"
          >
            {fmtLong(projection.finish)}
          </motion.div>
        </AnimatePresence>
        <div className="mt-1 text-sm" style={{ color }}>
          {projection.track.label}
        </div>
      </div>
    </div>
  )
}
