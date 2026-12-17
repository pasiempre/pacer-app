import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookOpenText,
  Check,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X
} from 'lucide-react'
import { ChecklistKind, useStore } from '../store'
import { useHours, useProjection } from '../hooks'
import { Course, Tier, TIER_HOURS, TIER_LABELS } from '../lib/types'
import { sparkle } from '../lib/celebrate'
import { fmtLong, todayISO } from '../lib/dates'
import { fmtHours } from '../lib/hours'
import {
  flashcardPrompt,
  parseCards,
  rubricPrompt,
  summaryPrompt,
  tutorPrompt
} from '../lib/gemini'
import { AssessmentPill, Button, Label, Ring, TierPill } from './ui'
import { cx } from '../lib/cx'
import { PhaseActions, PhaseStepper } from './PhaseControls'
import { sectionProgress } from '../lib/pace'
import { ScanButton } from './ScanButton'
import { parseSections } from '../lib/parse'

type Tab = 'plan' | 'rubric' | 'notes' | 'cards' | 'ai' | 'setup'

function Checklist({
  course,
  kind,
  placeholder
}: {
  course: Course
  kind: ChecklistKind
  placeholder: string
}): React.JSX.Element {
  const { addItems, toggleItem, removeItem } = useStore()
  const items = course[kind]
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(items.length === 0)
  const done = items.filter((s) => s.done).length

  const add = (): void => {
    const titles = draft
      .split('\n')
      .map((t) => t.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
      .filter(Boolean)
    if (titles.length) addItems(course.code, kind, titles)
    setDraft('')
    setAdding(false)
  }

  return (
    <div>
      {items.length > 0 && (
        <div className="mb-2 text-right text-xs text-mist">
          {done}/{items.length} complete
        </div>
      )}
      <div className="flex flex-col gap-1">
        {items.map((s) => (
          <div
            key={s.id}
            className="group flex items-start gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]"
          >
            <button
              onClick={(e) => {
                if (!s.done) sparkle(e.clientX, e.clientY)
                toggleItem(course.code, kind, s.id)
              }}
              className={cx(
                'mt-0.5 grid h-5 w-5 shrink-0 cursor-pointer place-items-center rounded-md border transition-all duration-300',
                s.done
                  ? 'border-moss-400 bg-moss-400 text-forest-950'
                  : 'border-white/20 hover:border-moss-400/60'
              )}
            >
              {s.done && <Check size={13} strokeWidth={3} />}
            </button>
            <span
              className={cx(
                'flex-1 text-sm leading-relaxed transition-colors',
                s.done ? 'text-fog line-through decoration-fog/40' : 'text-sage-100'
              )}
            >
              {s.title}
            </span>
            <button
              onClick={() => removeItem(course.code, kind, s.id)}
              className="mt-1 cursor-pointer text-fog opacity-0 transition-opacity group-hover:opacity-100 hover:text-clay"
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
            placeholder={placeholder}
            rows={5}
            className="field resize-none text-sm"
          />
          <div className="flex items-center gap-2">
            <Button variant="primary" onClick={add} className="py-1.5 text-xs">
              Add
            </Button>
            <Button variant="ghost" onClick={() => setAdding(false)} className="py-1.5 text-xs">
              Cancel
            </Button>
            <ScanButton
              label="Scan from screenshot"
              onText={(t) =>
                setDraft((d) => [d.trim(), parseSections(t).join('\n')].filter(Boolean).join('\n'))
              }
            />
          </div>
        </div>
      ) : (
        <div className="mt-1 flex items-center gap-2">
          <Button variant="ghost" onClick={() => setAdding(true)} className="py-1.5 text-xs">
            <Plus size={13} /> Add {kind === 'rubric' ? 'rubric items' : 'sections'}
          </Button>
          <ScanButton
            label="Scan"
            onText={(t) => {
              const titles = parseSections(t)
              if (titles.length) addItems(course.code, kind, titles)
            }}
          />
        </div>
      )}
    </div>
  )
}

function PlanTab({ course }: { course: Course }): React.JSX.Element {
  const { updateCourse, logMinutes, setSectionCount } = useStore()
  const p = useProjection()
  const h = useHours()
  const item = p.items[course.code]
  const logged = h.byCourse[course.code] ?? 0
  const linked = useStore((s) => s.data.settings.journal)?.filter((x) => x.code === course.code)

  return (
    <div className="space-y-7">
      <div className="space-y-4">
        <PhaseStepper course={course} />
        <PhaseActions course={course} />
        <div className="text-xs text-mist">
          {item.kind === 'active' &&
            `Day ${item.elapsedDays + 1} of ~${Math.ceil(item.budgetDays)} study days · projected done ${fmtLong(item.end)}`}
          {item.kind === 'planned' && `Projected ${fmtLong(item.start)} – ${fmtLong(item.end)}`}
        </div>
      </div>

      <div>
        {!!course.takeaways?.length && (
          <details className="mb-4 text-sm">
            <summary>Focus takeaways · {course.takeaways.length}</summary>
            {[...course.takeaways].reverse().map((t) => (
              <p key={t.id} className="mt-2 whitespace-pre-wrap break-words">
                <span className="text-fog">{t.date} · </span>
                {t.text}
              </p>
            ))}
          </details>
        )}
        {!!linked?.length && (
          <details className="mb-4 text-sm">
            <summary>Journal · {linked.length}</summary>
            {linked.map((x) => (
              <p key={x.id} className="mt-2 whitespace-pre-wrap break-words">
                <span className="text-mist">{x.date} · </span>
                {x.text}
              </p>
            ))}
          </details>
        )}
        <Label>Hours</Label>
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="mb-1.5 flex justify-between text-xs">
              <span className="text-sage-200">{fmtHours(logged)} h logged</span>
              <span className="text-fog">budget {course.budgetHours} h</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={cx(
                  'h-full rounded-full',
                  logged > course.budgetHours ? 'bg-clay/80' : 'bg-sage-100/90'
                )}
                style={{ width: `${Math.min(1, logged / course.budgetHours) * 100}%` }}
              />
            </div>
          </div>
          <div className="flex gap-1">
            {[30, 60].map((m) => (
              <Button
                key={m}
                variant="soft"
                className="px-2.5 py-1 text-xs"
                onClick={() => logMinutes(course.code, m, 'manual')}
              >
                +{m === 60 ? '1h' : '30m'}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <Label>Overview</Label>
        <textarea
          value={course.summary}
          onChange={(e) => updateCourse(course.code, { summary: e.target.value })}
          rows={3}
          className="field w-full resize-y text-sm leading-relaxed text-mist"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <Label>Sections</Label>
          <label className="flex items-center gap-1.5 text-[11px] text-fog">
            How many
            <input
              type="number"
              min={0}
              max={60}
              value={course.sections.length}
              onChange={(e) => setSectionCount(course.code, Number(e.target.value) || 0)}
              className="field w-14 py-1 text-xs"
              title="Set the number of sections. Names and checkmarks you've added are kept."
            />
          </label>
        </div>
        <Checklist
          course={course}
          kind="sections"
          placeholder={
            'Paste section names, one per line\ne.g.\nModule 1: Foundations\nModule 2: …'
          }
        />
      </div>
    </div>
  )
}

function NotesTab({ course }: { course: Course }): React.JSX.Element {
  const { updateCourse, addLink, removeLink } = useStore()
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const q = encodeURIComponent(course.code)
  const searches = [
    { label: 'r/WGU', url: `https://www.reddit.com/r/WGU/search/?q=${q}&restrict_sr=1&sort=top` },
    { label: 'Reddit (all)', url: `https://www.reddit.com/search/?q=WGU+${q}&sort=top` },
    {
      label: 'Google',
      url: `https://www.google.com/search?q=WGU+${q}+${encodeURIComponent(course.name)}+tips`
    },
    { label: 'YouTube', url: `https://www.youtube.com/results?search_query=WGU+${q}` }
  ]

  return (
    <div className="space-y-7">
      <div>
        <Label>Find what other students say</Label>
        <div className="flex flex-wrap gap-2">
          {searches.map((s) => (
            <Button
              key={s.label}
              className="py-1.5 text-xs"
              onClick={() => window.api.openExternal(s.url)}
            >
              <Search size={12} /> {s.label}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <Label>Saved threads and resources</Label>
        <div className="flex flex-col gap-1">
          {course.links.map((l) => (
            <div
              key={l.id}
              className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]"
            >
              <Link2 size={13} className="shrink-0 text-moss-300" />
              <button
                onClick={() => window.api.openExternal(l.url)}
                className="flex-1 cursor-pointer truncate text-left text-sm text-sage-100 hover:text-moss-300"
              >
                {l.title}
              </button>
              <button
                onClick={() => removeLink(course.code, l.id)}
                className="cursor-pointer text-fog opacity-0 group-hover:opacity-100 hover:text-clay"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="field w-36 text-xs"
          />
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
            className="field flex-1 text-xs"
          />
          <Button
            className="py-1.5 text-xs"
            disabled={!/^https?:\/\//.test(url.trim())}
            onClick={() => {
              addLink(course.code, title.trim(), url.trim())
              setUrl('')
              setTitle('')
            }}
          >
            Save
          </Button>
        </div>
      </div>

      <div>
        <Label>Tips</Label>
        <textarea
          value={course.tips}
          onChange={(e) => updateCourse(course.code, { tips: e.target.value })}
          placeholder="What worked for other students, what to skip, where the OA focuses…"
          rows={3}
          className="field w-full resize-y text-sm"
        />
      </div>

      <div>
        <Label>Topic dump and highlights</Label>
        <textarea
          value={course.notes}
          onChange={(e) => updateCourse(course.code, { notes: e.target.value })}
          placeholder="Key terms, formulas, highlights from the course material, weak spots from the pre-assessment…"
          rows={10}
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
    </div>
  )
}

function CardsTab({ course }: { course: Course }): React.JSX.Element {
  const { addCards, gradeCard, removeCard } = useStore()
  const [draft, setDraft] = useState('')
  const [flipped, setFlipped] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const today = todayISO()
  const due = course.flashcards.filter((f) => f.due <= today)
  const card = due[0]
  const parsed = parseCards(draft)

  return (
    <div className="space-y-7">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <Label>Review</Label>
          <span className="text-xs text-fog">
            {due.length} due · {course.flashcards.length} total
          </span>
        </div>
        {card ? (
          <div>
            <button
              onClick={() => setFlipped(!flipped)}
              className="glass grid min-h-[180px] w-full cursor-pointer place-items-center rounded-2xl p-6 text-center"
            >
              <AnimatePresence mode="wait">
                <motion.div
                  key={card.id + String(flipped)}
                  initial={{ opacity: 0, rotateX: -20 }}
                  animate={{ opacity: 1, rotateX: 0 }}
                  exit={{ opacity: 0, rotateX: 20 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="text-[10px] tracking-[0.2em] text-fog uppercase">
                    {flipped ? 'Answer' : 'Prompt'}
                  </div>
                  <div
                    className={cx(
                      'mt-3 leading-relaxed',
                      flipped
                        ? 'text-moss-300'
                        : 'font-display text-xl font-bold tracking-[-0.03em] text-sage-100'
                    )}
                  >
                    {flipped ? card.back : card.front}
                  </div>
                </motion.div>
              </AnimatePresence>
            </button>
            <div className="mt-3 flex justify-center gap-2">
              {flipped ? (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      gradeCard(course.code, card.id, false)
                      setFlipped(false)
                    }}
                  >
                    <RotateCcw size={14} /> Again
                  </Button>
                  <Button
                    variant="primary"
                    onClick={(e) => {
                      sparkle(e.clientX, e.clientY)
                      gradeCard(course.code, card.id, true)
                      setFlipped(false)
                    }}
                  >
                    <Check size={14} /> Got it
                  </Button>
                </>
              ) : (
                <Button onClick={() => setFlipped(true)}>Show answer</Button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-fog">
            {course.flashcards.length
              ? 'Nothing due. Come back tomorrow.'
              : 'No cards yet. Add some below, or have Gemini make them.'}
          </div>
        )}
      </div>

      <div>
        <Label>Add cards</Label>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={
            'One per line:  front :: back\nOLAP :: Online analytical processing; queries for analysis'
          }
          rows={5}
          className="field w-full resize-y font-mono text-[13px]"
        />
        <div className="mt-2 flex items-center gap-2">
          <Button
            variant="primary"
            className="py-1.5 text-xs"
            disabled={!parsed.length}
            onClick={() => {
              addCards(course.code, parsed)
              setDraft('')
            }}
          >
            Add {parsed.length || ''} cards
          </Button>
          <Button
            variant="ghost"
            className="py-1.5 text-xs"
            onClick={async () => {
              await window.api.copyText(flashcardPrompt(course))
              window.api.openExternal(course.gemUrl || 'https://gemini.google.com/app')
            }}
          >
            <MessageCircle size={12} /> Ask Gemini to make cards
          </Button>
        </div>
        <div className="mt-1 text-[11px] text-fog">
          The Gemini prompt is copied to your clipboard. Paste it in, then paste Gemini&apos;s
          answer back here.
        </div>
      </div>

      {course.flashcards.length > 0 && (
        <div>
          <Button variant="ghost" className="py-1 text-xs" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Hide' : 'Show'} all cards
          </Button>
          {showAll && (
            <div className="mt-2 flex flex-col gap-1">
              {course.flashcards.map((f) => (
                <div
                  key={f.id}
                  className="group flex items-start gap-2 rounded-lg px-2 py-1 text-xs hover:bg-white/[0.03]"
                >
                  <span className="w-8 shrink-0 text-fog">B{f.box}</span>
                  <span className="flex-1 text-sage-200">{f.front}</span>
                  <span className="flex-1 text-mist">{f.back}</span>
                  <button
                    onClick={() => removeCard(course.code, f.id)}
                    className="cursor-pointer text-fog opacity-0 group-hover:opacity-100 hover:text-clay"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function AiTab({ course }: { course: Course }): React.JSX.Element {
  const { updateCourse } = useStore()
  const [copied, setCopied] = useState<string | null>(null)

  const run = async (key: string, prompt: string): Promise<void> => {
    await window.api.copyText(prompt)
    setCopied(key)
    setTimeout(() => setCopied(null), 2200)
    window.api.openExternal(course.gemUrl || 'https://gemini.google.com/app')
  }

  const actions = [
    { key: 'tutor', label: 'Quiz me on this course', prompt: tutorPrompt(course) },
    { key: 'guide', label: 'Make me a study guide', prompt: summaryPrompt(course) },
    ...(course.assessment === 'PA'
      ? [
          {
            key: 'rubric',
            label: 'Grade my draft against the rubric',
            prompt: rubricPrompt(course)
          }
        ]
      : []),
    { key: 'cards', label: 'Make flashcards', prompt: flashcardPrompt(course) }
  ]

  return (
    <div className="space-y-7">
      <div>
        <Label>Gemini</Label>
        <div className="text-xs leading-relaxed text-fog">
          Each button copies a prompt with this course&apos;s overview, sections, and your notes,
          then opens Gemini. Paste with ⌘V.
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {actions.map((a) => (
            <Button
              key={a.key}
              onClick={() => run(a.key, a.prompt)}
              className="justify-start text-left"
            >
              <MessageCircle size={15} className="shrink-0 text-moss-300" />
              {copied === a.key ? 'Copied, paste it in' : a.label}
            </Button>
          ))}
        </div>
        <input
          value={course.gemUrl}
          onChange={(e) => updateCourse(course.code, { gemUrl: e.target.value.trim() })}
          placeholder="Link to this course's Gem (optional)"
          className="field mt-3 w-full text-xs"
        />
      </div>

      <div>
        <Label>NotebookLM</Label>
        <Button
          onClick={async () => {
            await window.api.copyText(
              `${course.code}: ${course.name}\n\n${course.summary}\n\n${course.notes}`.trim()
            )
            setCopied('nb')
            window.api.openExternal(course.notebookUrl || 'https://notebooklm.google.com/')
          }}
        >
          <BookOpenText size={15} className="text-moss-300" />
          {copied === 'nb' ? 'Notes copied' : 'Open NotebookLM with my notes'}
        </Button>
        <input
          value={course.notebookUrl}
          onChange={(e) => updateCourse(course.code, { notebookUrl: e.target.value.trim() })}
          placeholder="Link to this course's NotebookLM notebook (optional)"
          className="field mt-3 w-full text-xs"
        />
      </div>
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

function SetupTab({ course }: { course: Course }): React.JSX.Element {
  const { updateCourse, setTier } = useStore()
  return (
    <div className="space-y-5">
      <label className="flex flex-col gap-1">
        <span className="text-[11px] text-fog">Name</span>
        <input
          value={course.name}
          onChange={(e) => updateCourse(course.code, { name: e.target.value })}
          className="field py-1.5 text-xs"
        />
      </label>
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
              updateCourse(course.code, { budgetHours: Math.max(1, Number(e.target.value) || 1) })
            }
            className="field py-1.5 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-fog">Assessment</span>
          <select
            value={course.assessment}
            onChange={(e) =>
              updateCourse(course.code, { assessment: e.target.value as Course['assessment'] })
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
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-fog">Length (days)</span>
          <input
            type="number"
            min={1}
            max={120}
            placeholder="auto"
            value={course.durationDays ?? ''}
            onChange={(e) =>
              updateCourse(course.code, {
                durationDays: e.target.value ? Math.max(1, Number(e.target.value)) : undefined
              })
            }
            className="field py-1.5 text-xs"
            title="How many days this class should take. Leave blank to estimate from the budget hours."
          />
        </label>
      </div>

      <div className="space-y-3 rounded-xl border border-white/[0.06] p-3">
        <div className="text-[11px] tracking-[0.14em] text-fog uppercase">Cohort / course call</div>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-fog">Link</span>
          <input
            value={course.cohortUrl ?? ''}
            onChange={(e) => updateCourse(course.code, { cohortUrl: e.target.value || undefined })}
            placeholder="https://…"
            className="field py-1.5 text-xs"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px] text-fog">Meets</span>
          <input
            value={course.cohortMeeting ?? ''}
            onChange={(e) =>
              updateCourse(course.code, { cohortMeeting: e.target.value || undefined })
            }
            placeholder="e.g. Tue 5pm CT"
            className="field py-1.5 text-xs"
          />
        </label>
        {course.cohortUrl && (
          <Button
            variant="ghost"
            className="py-1.5 text-xs"
            onClick={() => course.cohortUrl && window.api.openExternal(course.cohortUrl)}
          >
            <ExternalLink size={13} /> Join cohort call
          </Button>
        )}
      </div>

      {course.wguUrl && (
        <Button
          variant="ghost"
          className="py-1.5 text-xs"
          onClick={() => window.api.openExternal(course.wguUrl)}
        >
          <ExternalLink size={13} /> Open course on my.wgu.edu
        </Button>
      )}
    </div>
  )
}

export function CourseDrawer(): React.JSX.Element {
  const { openCode, openCourse, data } = useStore()
  const course = data.courses.find((c) => c.code === openCode)
  const p = useProjection()
  const item = course ? p.items[course.code] : undefined
  const [tab, setTab] = useState<Tab>('plan')

  const tabs: { id: Tab; label: string; badge?: string }[] = course
    ? [
        { id: 'plan', label: 'Plan' },
        ...(course.assessment === 'PA'
          ? [
              {
                id: 'rubric' as Tab,
                label: 'Rubric',
                badge: course.rubric.length
                  ? `${course.rubric.filter((r) => r.done).length}/${course.rubric.length}`
                  : undefined
              }
            ]
          : []),
        { id: 'notes', label: 'Notes' },
        {
          id: 'cards',
          label: 'Flashcards',
          badge:
            String(course.flashcards.filter((f) => f.due <= todayISO()).length || '') || undefined
        },
        { id: 'ai', label: 'AI' },
        { id: 'setup', label: 'Setup' }
      ]
    : []
  useEffect(() => {
    if (!course?.code) return
    const previous = document.activeElement as HTMLElement | null
    const panel = document.querySelector<HTMLElement>('#course-panel')
    panel?.focus()
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') openCourse(null)
      if (e.key !== 'Tab' || !panel) return
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:enabled,input:enabled,textarea:enabled,select:enabled,a[href],summary'
        )
      ).filter((el) => el.offsetParent)
      const first = items[0],
        last = items.at(-1)
      if (
        (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) ||
        (!e.shiftKey && document.activeElement === last)
      ) {
        e.preventDefault()
        ;(e.shiftKey ? last : first)?.focus()
      }
    }
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('keydown', key)
      previous?.focus()
    }
  }, [course?.code, openCourse])
  const activeTab = tabs.some((t) => t.id === tab) ? tab : 'plan'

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
            role="dialog"
            aria-modal="true"
            aria-label={course.name}
            id="course-panel"
            tabIndex={-1}
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 24 }}
            className="fixed top-3 right-3 bottom-3 z-40 flex w-[580px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-forest-900/95 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-start gap-4 px-6 pt-6 pb-4">
              <Ring value={sectionProgress(course)} size={52}>
                {course.cus} CU
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="text-xs tracking-widest text-moss-300">{course.code}</div>
                <h2 className="mt-0.5 font-display text-2xl leading-snug font-bold tracking-[-0.03em] text-sage-100">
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

            <div className="flex gap-1 border-b border-white/[0.06] px-5">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cx(
                    'relative cursor-pointer px-3 py-2.5 text-xs transition-colors',
                    activeTab === t.id ? 'text-sage-100' : 'text-fog hover:text-sage-200'
                  )}
                >
                  {t.label}
                  {t.badge && <span className="ml-1.5 text-[10px] text-moss-300">{t.badge}</span>}
                  {activeTab === t.id && (
                    <motion.div
                      layoutId="drawer-tab"
                      className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-moss-400"
                    />
                  )}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {activeTab === 'plan' && <PlanTab course={course} />}
              {activeTab === 'rubric' && (
                <div>
                  <div className="mb-4 text-xs leading-relaxed text-fog">
                    Paste each rubric aspect from the task (one per line). Check one off only when
                    your draft clearly meets &quot;competent&quot; for it. This is what evaluators
                    grade against.
                  </div>
                  <Checklist
                    course={course}
                    kind="rubric"
                    placeholder={
                      'One rubric aspect per line\ne.g.\nA. Describe the data set…\nB. Explain the cleaning plan…'
                    }
                  />
                </div>
              )}
              {activeTab === 'notes' && <NotesTab course={course} />}
              {activeTab === 'cards' && <CardsTab course={course} />}
              {activeTab === 'ai' && <AiTab course={course} />}
              {activeTab === 'setup' && <SetupTab course={course} />}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}
