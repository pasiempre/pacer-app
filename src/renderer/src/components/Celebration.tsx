import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { useProjection } from '../hooks'
import { fmtLong } from '../lib/dates'
import { PASSED_EVENT } from '../lib/celebrate'
import { Owl } from './Owl'

/** The "Go Owls" moment after a course is passed. */
export function Celebration(): React.JSX.Element {
  const [code, setCode] = useState<string | null>(null)
  const data = useStore((s) => s.data)
  const p = useProjection()
  const course = data.courses.find((c) => c.code === code)

  useEffect(() => {
    const onPass = (e: Event): void => setCode((e as CustomEvent<string>).detail)
    window.addEventListener(PASSED_EVENT, onPass)
    return () => window.removeEventListener(PASSED_EVENT, onPass)
  }, [])

  useEffect(() => {
    if (!code) return
    const id = setTimeout(() => setCode(null), 5200)
    return () => clearTimeout(id)
  }, [code])

  const earned = data.settings.cusBefore + p.earnedCus

  return (
    <AnimatePresence>
      {course && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          onClick={() => setCode(null)}
          className="fixed inset-0 z-[60] grid cursor-pointer place-items-center bg-forest-950/60 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.92, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 120, damping: 14 }}
            className="text-center"
          >
            <motion.div
              initial={{ rotate: -8 }}
              animate={{ rotate: [-8, 6, -3, 0] }}
              transition={{ duration: 1.4 }}
              className="mx-auto mb-5 grid h-20 w-20 place-items-center rounded-2xl bg-owl/15 text-owl"
            >
              <Owl size={44} />
            </motion.div>
            <div className="text-xs tracking-[0.3em] text-owl uppercase">Go Night Owls</div>
            <div className="mt-2 font-display text-5xl font-bold tracking-[-0.03em] text-sage-100">
              {course.code} passed
            </div>
            <div className="mt-3 text-mist">
              +{course.cus} CUs · {earned} of {data.settings.totalCus} earned
            </div>
            <div className="mt-1 text-sm text-fog">
              Projected graduation is now {fmtLong(p.finish)}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
