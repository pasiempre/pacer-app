import { motion } from 'motion/react'
import { differenceInCalendarDays } from 'date-fns'
import { currentTermEnd, currentTermStart, daysUntil, fmtShort } from '../lib/dates'
import { termNumber } from '../lib/dates'

/**
 * A slim bar under the date line showing how far the current WGU term has progressed, filling a
 * little more each day. A few motes drift along the elapsed stretch so it feels alive.
 */
export function TermProgress({ now }: { now: Date }): React.JSX.Element {
  const start = currentTermStart(now)
  const end = currentTermEnd(now)
  const total = Math.max(1, differenceInCalendarDays(end, start))
  const elapsed = Math.min(total, Math.max(0, differenceInCalendarDays(now, start)))
  const pct = elapsed / total
  const daysLeft = Math.max(0, daysUntil(end))
  const motes = 5

  return (
    <div className="mt-3 max-w-xl">
      <div className="mb-1.5 flex items-baseline justify-between text-[11px]">
        <span className="tracking-[0.1em] text-fog uppercase">Term {termNumber(now)}</span>
        <span className="text-mist">
          {Math.round(pct * 100)}% of term elapsed · {daysLeft} day{daysLeft === 1 ? '' : 's'} to{' '}
          {fmtShort(end)}
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-moss-500/70 to-moss-300/80"
          initial={{ width: 0 }}
          animate={{ width: `${pct * 100}%` }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
        />
        {/* Drifting motes inside the elapsed stretch. */}
        {Array.from({ length: motes }).map((_, i) => (
          <motion.span
            key={i}
            className="absolute top-1/2 h-1 w-1 rounded-full bg-white/70"
            initial={{ left: '0%', y: '-50%', opacity: 0 }}
            animate={{
              left: [`${(pct * 100 * i) / motes}%`, `${pct * 100}%`],
              opacity: [0, 0.8, 0]
            }}
            transition={{
              duration: 4 + i,
              delay: i * 0.8,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
          />
        ))}
        {/* Today marker at the leading edge. */}
        <motion.span
          className="absolute top-1/2 h-3 w-[3px] -translate-y-1/2 rounded-full bg-sage-100 shadow-[0_0_8px_2px_rgba(255,255,255,0.35)]"
          initial={{ left: 0 }}
          animate={{ left: `calc(${pct * 100}% - 1.5px)` }}
          transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
        />
      </div>
    </div>
  )
}
