import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useStore } from '../store'
import { useProjection } from '../hooks'
import { Course, WORKING_PHASES } from '../lib/types'
import { fmtShort } from '../lib/dates'
import { AssessmentPill, Card, PhasePill, Ring, TierPill } from '../components/ui'
import { cx } from '../lib/cx'

type Filter = 'all' | 'OA' | 'PA' | 'open' | 'passed'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Remaining' },
  { id: 'passed', label: 'Passed' },
  { id: 'OA', label: 'Exams' },
  { id: 'PA', label: 'Projects' }
]

const matches = (c: Course, f: Filter): boolean =>
  f === 'all' ||
  (f === 'passed' ? c.phase === 'passed' : f === 'open' ? c.phase !== 'passed' : c.assessment === f)

export function Courses(): React.JSX.Element {
  const { data, openCourse, moveCourse } = useStore()
  const p = useProjection()
  const [filter, setFilter] = useState<Filter>('all')
  const list = data.courses.filter((c) => matches(c, filter))
  const remaining = data.courses.filter((c) => c.phase !== 'passed')

  return (
    <div className="mx-auto max-w-[1100px] px-10 pt-12 pb-16">
      <header className="mb-8 flex items-end justify-between">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
            Courses
          </h1>
          <div className="mt-1 text-sm text-fog">
            {remaining.length} remaining · {remaining.reduce((s, c) => s + c.cus, 0)} CUs · in
            order, one after another
          </div>
        </div>
        <div className="flex gap-1 rounded-2xl bg-white/[0.04] p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cx(
                'cursor-pointer rounded-xl px-3 py-1.5 text-xs transition-colors',
                filter === f.id ? 'bg-white/[0.09] text-sage-100' : 'text-fog hover:text-sage-200'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </header>

      <Card className="divide-y divide-white/[0.04] overflow-hidden">
        {list.map((c, i) => {
          const it = p.items[c.code]
          const idx = data.courses.indexOf(c)
          const active = WORKING_PHASES.includes(c.phase)
          const sectionsDone = c.sections.filter((s) => s.done).length
          return (
            <motion.div
              key={c.code}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: Math.min(i, 12) * 0.02 }}
              onClick={() => openCourse(c.code)}
              className={cx(
                'group flex cursor-pointer items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03]',
                active && 'bg-moss-400/[0.05]',
                c.phase === 'passed' && 'opacity-60'
              )}
            >
              <span className="w-6 text-right text-xs text-fog">{idx + 1}</span>
              <Ring
                value={
                  c.phase === 'passed'
                    ? 1
                    : c.sections.length
                      ? sectionsDone / c.sections.length
                      : 0
                }
                size={34}
                stroke={3}
              >
                {c.cus}
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-sage-100">
                  <span className="mr-1.5 text-moss-300">{c.code}</span>
                  {c.name}
                </div>
                <div className="mt-1 flex gap-1.5">
                  <TierPill tier={c.tier} />
                  <AssessmentPill a={c.assessment} />
                </div>
              </div>
              <div className="w-36 text-right text-xs text-fog">
                {it.kind === 'done'
                  ? `Passed ${fmtShort(it.end)}`
                  : `${fmtShort(it.start)} – ${fmtShort(it.end)}`}
              </div>
              <div className="w-24 text-right">
                <PhasePill phase={c.phase} />
              </div>
              <div className="flex w-6 flex-col opacity-0 transition-opacity group-hover:opacity-100">
                {c.phase === 'not_started' && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        moveCourse(c.code, -1)
                      }}
                      className="cursor-pointer text-fog hover:text-sage-100"
                      title="Move earlier"
                    >
                      <ChevronUp size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        moveCourse(c.code, 1)
                      }}
                      className="cursor-pointer text-fog hover:text-sage-100"
                      title="Move later"
                    >
                      <ChevronDown size={14} />
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          )
        })}
      </Card>
    </div>
  )
}
