import { PacePreview } from '../components/PacePreview'
import { useHours } from '../hooks'
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react'
import { useStore } from '../store'
import { useProjection } from '../hooks'
import { Assessment, Course, Tier, TIER_LABELS, WORKING_PHASES } from '../lib/types'
import { fmtShort } from '../lib/dates'
import {
  AssessmentPill,
  Button,
  Card,
  PhasePill,
  Ring,
  Segmented,
  TierPill
} from '../components/ui'
import { sectionProgress } from '../lib/pace'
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
  const { data, openCourse, moveCourse, addCourse, removeCourse } = useStore()
  const p = useProjection()
  const [filter, setFilter] = useState<Filter>('all')
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const hours = useHours()
  const list = data.courses.filter(
    (c) =>
      matches(c, filter) &&
      (c.code + ' ' + c.name).toLowerCase().includes(search.trim().toLowerCase())
  )
  const remaining = data.courses.filter((c) => c.phase !== 'passed')

  const remove = (c: Course): void => {
    if (
      window.confirm(
        `Remove ${c.code} from your plan? Its sections, notes, and flashcards are deleted. Logged study time stays.`
      )
    )
      removeCourse(c.code)
  }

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
        <div className="flex items-center gap-3">
          <Button variant="soft" className="py-1.5 text-xs" onClick={() => setAdding((v) => !v)}>
            {adding ? <X size={14} /> : <Plus size={14} />} {adding ? 'Cancel' : 'Add course'}
          </Button>
          <Segmented
            id="course-filter"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={FILTERS}
          />
        </div>
      </header>

      <PacePreview />
      <input
        type="search"
        className="field mb-4 w-full text-sm"
        placeholder="Find a course by name or code"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {!list.length && (
        <p className="mb-3 text-sm text-mist">No matching courses in this filter.</p>
      )}
      <AnimatePresence>
        {adding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <AddCourseForm
              existing={data.courses.map((c) => c.code)}
              onAdd={(c) => {
                addCourse(c)
                setAdding(false)
                openCourse(c.code)
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <Card className="divide-y divide-white/[0.04] overflow-hidden">
        {list.map((c, i) => {
          const it = p.items[c.code]
          const idx = data.courses.indexOf(c)
          const active = WORKING_PHASES.includes(c.phase)
          return (
            <motion.div
              key={c.code}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: Math.min(i, 12) * 0.02 }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  openCourse(c.code)
                }
              }}
              onClick={() => openCourse(c.code)}
              className={cx(
                'group flex cursor-pointer items-center gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03]',
                active && 'bg-moss-400/[0.05]',
                c.phase === 'passed' && 'opacity-60'
              )}
            >
              <span className="w-6 text-right text-xs text-fog">{idx + 1}</span>
              <Ring value={sectionProgress(c)} size={34} stroke={3}>
                {c.cus}
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-sage-100">
                  <span className="mr-1.5 text-moss-300">{c.code}</span>
                  {c.name}
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <TierPill tier={c.tier} />
                  <AssessmentPill a={c.assessment} />
                  <span className="self-center text-[11px] text-mist">
                    {(hours.byCourse[c.code] ?? 0).toFixed(1)} / {c.budgetHours}h
                  </span>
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
              <div className="flex w-6 flex-col items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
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
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    remove(c)
                  }}
                  className="cursor-pointer text-fog hover:text-clay"
                  title={`Remove ${c.code} from your plan`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </motion.div>
          )
        })}
      </Card>
    </div>
  )
}

function AddCourseForm({
  existing,
  onAdd
}: {
  existing: string[]
  onAdd: (c: {
    code: string
    name: string
    cus: number
    assessment: Assessment
    tier: Tier
  }) => void
}): React.JSX.Element {
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [cus, setCus] = useState(3)
  const [assessment, setAssessment] = useState<Assessment>('PA')
  const [tier, setTier] = useState<Tier>(1)
  const trimmed = code.trim().toUpperCase()
  const duplicate = existing.includes(trimmed)
  const valid = trimmed.length > 0 && name.trim().length > 0 && !duplicate

  return (
    <Card className="flex flex-wrap items-end gap-3 p-4">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-fog">Code</span>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="D123"
          className="field w-24 py-1.5 text-xs uppercase"
        />
      </label>
      <label className="flex min-w-[220px] flex-1 flex-col gap-1">
        <span className="text-[11px] text-fog">Name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Course title"
          className="field w-full py-1.5 text-xs"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-fog">CUs</span>
        <input
          type="number"
          min={1}
          max={12}
          value={cus}
          onChange={(e) => setCus(Math.max(1, Number(e.target.value) || 1))}
          className="field w-16 py-1.5 text-xs"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-fog">Type</span>
        <select
          value={assessment}
          onChange={(e) => setAssessment(e.target.value as Assessment)}
          className="field py-1.5 text-xs [color-scheme:dark]"
        >
          <option value="PA">PA · Project</option>
          <option value="OA">OA · Exam</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-fog">Tier</span>
        <select
          value={tier}
          onChange={(e) => setTier(Number(e.target.value) as Tier)}
          className="field py-1.5 text-xs [color-scheme:dark]"
        >
          {([1, 2, 3, 4] as Tier[]).map((t) => (
            <option key={t} value={t}>
              T{t} · {TIER_LABELS[t]}
            </option>
          ))}
        </select>
      </label>
      <Button
        variant="primary"
        className="py-2 text-xs"
        disabled={!valid}
        onClick={() => valid && onAdd({ code: trimmed, name: name.trim(), cus, assessment, tier })}
      >
        Add to plan
      </Button>
      {duplicate && <span className="text-xs text-clay">{trimmed} already exists</span>}
    </Card>
  )
}
