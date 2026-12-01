import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpenText,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Plus,
  Trash2,
  X
} from 'lucide-react'
import { useStore } from '../store'
import { useProjection } from '../hooks'
import { Course, Tier, TIER_HOURS, TIER_LABELS } from '../lib/types'
import { sparkle } from '../lib/celebrate'
import { fmtLong } from '../lib/dates'
import { geminiPrompt } from '../lib/gemini'
import { AssessmentPill, Button, Label, Ring, TierPill } from './ui'
import { cx } from '../lib/cx'
import { PhaseActions, PhaseStepper } from './PhaseControls'

function Sections({ course }: { course: Course }): React.JSX.Element {
  const { addSections, toggleSection, removeSection } = useStore()
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(course.sections.length === 0)
  const done = course.sections.filter((s) => s.done).length

  const add = (): void => {
    const titles = draft
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
    if (titles.length) addSections(course.code, titles)
    setDraft('')
    setAdding(false)
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <Label>Sections</Label>
        {course.sections.length > 0 && (
          <span className="text-xs text-mist">
            {done}/{course.sections.length} complete
          </span>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        {course.sections.map((s) => (
          <div
            key={s.id}
            className="group flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]"
          >
            <button
              onClick={(e) => {
                if (!s.done) sparkle(e.clientX, e.clientY)
                toggleSection(course.code, s.id)
              }}
              className={cx(
                'grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-md border transition-all duration-300',
                s.done
                  ? 'border-moss-400 bg-moss-400 text-forest-950'
                  : 'border-white/20 hover:border-moss-400/60'
              )}
            >
              {s.done && <Check size={13} strokeWidth={3} />}
            </button>
            <span
              className={cx(
                'flex-1 text-sm transition-colors',
                s.done ? 'text-fog line-through decoration-fog/40' : 'text-sage-100'
              )}
            >
              {s.title}
            </span>
            <button
              onClick={() => removeSection(course.code, s.id)}
              className="cursor-pointer text-fog opacity-0 transition-opacity group-hover:opacity-100 hover:text-clay"
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
      {adding ? (
        <div className="mt-2 flex flex-col gap-2">
          <textarea
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              'Paste section names, one per line\ne.g.\nModule 1: Foundations\nModule 2: ...'
            }
            rows={4}
            className="field resize-none text-sm"
          />
          <div className="flex gap-2">
            <Button variant="primary" onClick={add} className="py-1.5 text-xs">
              Add sections
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)} className="py-1.5 text-xs">
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" onClick={() => setAdding(true)} className="mt-1 py-1.5 text-xs">
          <Plus size={13} /> Add sections
        </Button>
      )}
    </div>
  )
}

function StudyLinks({ course }: { course: Course }): React.JSX.Element {
  const { updateCourse } = useStore()
  const [copied, setCopied] = useState<string | null>(null)
  const flash = (k: string): void => {
    setCopied(k)
    setTimeout(() => setCopied(null), 1800)
  }

  const askGemini = async (): Promise<void> => {
    await window.api.copyText(geminiPrompt(course))
    flash('gemini')
    window.api.openExternal(course.gemUrl || 'https://gemini.google.com/app')
  }

  const openNotebook = async (): Promise<void> => {
    if (course.notes.trim()) {
      await window.api.copyText(`${course.code}: ${course.name}\n\n${course.notes.trim()}`)
      flash('notebook')
    }
    window.api.openExternal(course.notebookUrl || 'https://notebooklm.google.com/')
  }

  return (
    <div className="flex flex-col gap-3">
      <Label>Study with AI</Label>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={askGemini} className="justify-start">
          <MessageCircle size={15} className="text-moss-300" />
          {copied === 'gemini' ? 'Prompt copied, paste it in' : 'Ask Gemini'}
        </Button>
        <Button onClick={openNotebook} className="justify-start">
          <BookOpenText size={15} className="text-moss-300" />
          {copied === 'notebook' ? 'Notes copied' : 'Open NotebookLM'}
        </Button>
      </div>
      <input
        value={course.gemUrl}
        onChange={(e) => updateCourse(course.code, { gemUrl: e.target.value.trim() })}
        placeholder="Link to this course's Gem (optional)"
        className="field text-xs"
      />
      <input
        value={course.notebookUrl}
        onChange={(e) => updateCourse(course.code, { notebookUrl: e.target.value.trim() })}
        placeholder="Link to this course's NotebookLM notebook (optional)"
        className="field text-xs"
      />
    </div>
  )
}

function DateField({
  label,
  value,
  onChange
}: {
  label: string
  value?: string
  onChange: (v?: string) => void
}): React.JSX.Element {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] text-fog">{label}</span>
      <input
        type="date"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="field py-1.5 text-xs [color-scheme:dark]"
      />
    </label>
  )
}

export function CourseDrawer(): React.JSX.Element {
  const { openCode, openCourse, data, updateCourse, setTier } = useStore()
  const course = data.courses.find((c) => c.code === openCode)
  const p = useProjection()
  const item = course ? p.items[course.code] : undefined

  return (
    <AnimatePresence>
      {course && item && (
        <>
          <motion.div
            key="scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => openCourse(null)}
            className="fixed inset-0 z-30 bg-forest-950/50 backdrop-blur-[2px]"
          />
          <motion.aside
            key="drawer"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
            className="fixed top-3 right-3 bottom-3 z-40 flex w-[540px] flex-col overflow-hidden rounded-3xl border border-white/[0.08] bg-forest-900/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-start gap-4 border-b border-white/[0.06] p-6">
              <Ring
                value={
                  course.sections.length
                    ? course.sections.filter((s) => s.done).length / course.sections.length
                    : course.phase === 'passed'
                      ? 1
                      : 0
                }
                size={52}
              >
                {course.cus} CU
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="text-xs tracking-widest text-moss-300">{course.code}</div>
                <h2 className="mt-0.5 font-display text-2xl font-light leading-snug text-sage-100">
                  {course.name}
                </h2>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <TierPill tier={course.tier} />
                  <AssessmentPill a={course.assessment} />
                  {course.attempts > 1 && (
                    <span className="text-[11px] text-fog">{course.attempts} attempts</span>
                  )}
                </div>
              </div>
              <button
                onClick={() => openCourse(null)}
                className="cursor-pointer rounded-lg p-1.5 text-fog hover:bg-white/5 hover:text-sage-100"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-7 overflow-y-auto p-6">
              <div className="space-y-4">
                <PhaseStepper course={course} />
                <PhaseActions course={course} />
                {item.kind === 'active' && (
                  <div className="text-xs text-mist">
                    Day {item.elapsedDays + 1} of ~{Math.ceil(item.budgetDays)} study days ·
                    projected done {fmtLong(item.end)}
                  </div>
                )}
                {item.kind === 'planned' && (
                  <div className="text-xs text-mist">
                    Projected {fmtLong(item.start)} – {fmtLong(item.end)}
                  </div>
                )}
              </div>

              <Sections course={course} />

              <div>
                <Label>Tips</Label>
                <textarea
                  value={course.tips}
                  onChange={(e) => updateCourse(course.code, { tips: e.target.value })}
                  placeholder="Quick tips, resource links, Reddit threads…"
                  rows={3}
                  className="field w-full resize-y text-sm"
                />
              </div>

              <div>
                <Label>Topic dump</Label>
                <textarea
                  value={course.notes}
                  onChange={(e) => updateCourse(course.code, { notes: e.target.value })}
                  placeholder="Everything important: key terms, formulas, rubric points, weak spots from the pre-assessment…"
                  rows={8}
                  className="field w-full resize-y font-mono text-[13px] leading-relaxed"
                />
                <div className="mt-2 flex justify-end">
                  <Button
                    variant="ghost"
                    className="py-1 text-xs"
                    onClick={() => window.api.copyText(course.notes)}
                  >
                    <Copy size={12} /> Copy notes
                  </Button>
                </div>
              </div>

              <StudyLinks course={course} />

              <div>
                <Label>Course setup</Label>
                <div className="grid grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-fog">Tier</span>
                    <select
                      value={course.tier}
                      onChange={(e) => setTier(course.code, Number(e.target.value) as Tier)}
                      className="field py-1.5 text-xs [color-scheme:dark]"
                    >
                      {([1, 2, 3, 4] as Tier[]).map((t) => (
                        <option key={t} value={t}>
                          T{t} · {TIER_LABELS[t]} ({TIER_HOURS[t]}h)
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-fog">Budget (hours)</span>
                    <input
                      type="number"
                      min={1}
                      value={course.budgetHours}
                      onChange={(e) =>
                        updateCourse(course.code, {
                          budgetHours: Math.max(1, Number(e.target.value) || 1)
                        })
                      }
                      className="field py-1.5 text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] text-fog">Assessment</span>
                    <select
                      value={course.assessment}
                      onChange={(e) =>
                        updateCourse(course.code, {
                          assessment: e.target.value as Course['assessment']
                        })
                      }
                      className="field py-1.5 text-xs [color-scheme:dark]"
                    >
                      <option value="OA">OA · Exam</option>
                      <option value="PA">PA · Project</option>
                    </select>
                  </label>
                  <DateField
                    label="Started"
                    value={course.startedAt}
                    onChange={(v) => updateCourse(course.code, { startedAt: v })}
                  />
                  {course.assessment === 'PA' && (
                    <DateField
                      label="Submitted"
                      value={course.submittedAt}
                      onChange={(v) => updateCourse(course.code, { submittedAt: v })}
                    />
                  )}
                  <DateField
                    label="Passed"
                    value={course.passedAt}
                    onChange={(v) => updateCourse(course.code, { passedAt: v })}
                  />
                </div>
                <Button
                  variant="ghost"
                  className="mt-3 py-1.5 text-xs"
                  onClick={() => window.api.openExternal(course.wguUrl)}
                >
                  <ExternalLink size={13} /> Open course on my.wgu.edu
                </Button>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
