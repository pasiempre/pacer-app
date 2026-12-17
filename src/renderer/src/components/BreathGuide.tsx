import { elapsedSeconds } from '../lib/scene'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BreathState, breathAt } from '../lib/energy'
import { BreathPattern } from '../lib/types'

/**
 * The live breathing cue (Breathe in / Hold / out …). Its clock only advances while the timer
 * runs, so play/pause control it and each new break starts fresh instead of following the wall clock.
 */
export function BreathGuide({
  pattern,
  running,
  idle,
  size = 'md'
}: {
  pattern: BreathPattern
  running: boolean
  idle: boolean
  size?: 'sm' | 'md'
}): React.JSX.Element {
  const [st, setSt] = useState<BreathState>(() => breathAt(pattern, 0))
  useEffect(() => {
    const tick = (): void => setSt(breathAt(pattern, elapsedSeconds()))
    tick()
    if (!running) return
    const id = setInterval(tick, 150)
    return () => clearInterval(id)
  }, [running, idle, pattern])

  const label = idle ? 'Press play to begin' : st.label
  return (
    <div className="flex flex-col items-center gap-1.5">
      <AnimatePresence mode="wait">
        <motion.div
          key={label}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className={
            size === 'sm'
              ? 'text-sm font-semibold tracking-tight text-sage-100/90'
              : 'text-lg font-semibold tracking-tight text-sage-100/90'
          }
        >
          {label}
        </motion.div>
      </AnimatePresence>
      {!idle && st.rounds && (
        <div className="text-xs text-sage-200/50">
          Round {st.round} of {st.rounds}
        </div>
      )}
    </div>
  )
}
