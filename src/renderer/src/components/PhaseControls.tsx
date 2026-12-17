import { format, parseISO } from 'date-fns'
import { Check, Flag, Play, RotateCcw, Send, Sparkles, Undo2 } from 'lucide-react'
import { useStore } from '../store'
import { Course, Phase, PHASE_LABELS } from '../lib/types'
import { announcePass } from '../lib/celebrate'
import { fmtLong, fromISO } from '../lib/dates'
import { Button } from './ui'
import { cx } from '../lib/cx'

const STEPS: Phase[] = ['studying', 'test_prep', 'ready', 'submitted', 'passed']

export function PhaseStepper({ course }: { course: Course }): React.JSX.Element {
  const steps = course.assessment === 'OA' ? STEPS.filter((s) => s !== 'submitted') : STEPS
  const current = steps.indexOf(course.phase)
  return (
    <div className="flex items-center gap-1.5">
      {steps.map((s, i) => {
        const done = current > i || course.phase === 'passed'
        const active = current === i && course.phase !== 'passed'
        return (
          <div key={s} className="flex flex-1 flex-col gap-1.5">
            <div
              className={cx(
                'h-1.5 rounded-full transition-all duration-700',
                done ? 'bg-moss-400' : active ? 'bg-moss-400/50 animate-breathe' : 'bg-white/[0.07]'
              )}
            />
            <span
              className={cx(
                'text-[10px] tracking-wide',
                active ? 'text-moss-300' : done ? 'text-mist' : 'text-fog/70'
              )}
            >
              {s === 'ready'
                ? course.assessment === 'OA'
                  ? course.examAt
                    ? 'Exam booked'
                    : 'Ready to book'
                  : 'Ready to submit'
                : PHASE_LABELS[s]}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function RubricHint({ course }: { course: Course }): React.JSX.Element | null {
  if (!course.rubric.length) return null
  const done = course.rubric.filter((r) => r.done).length
  const all = done === course.rubric.length
  return (
    <span className={cx('text-xs', all ? 'text-moss-300' : 'text-honey')}>
      {all ? 'Every rubric item checked' : `${done}/${course.rubric.length} rubric items checked`}
    </span>
  )
}

const toLocalInput = (iso?: string): string =>
  iso ? format(parseISO(iso), "yyyy-MM-dd'T'HH:mm") : ''

export function PhaseActions({
  course,
  compact = false
}: {
  course: Course
  compact?: boolean
}): React.JSX.Element {
  const other = useStore((s) =>
    s.data.courses.find(
      (c) => c.code !== course.code && ['studying', 'test_prep', 'ready'].includes(c.phase)
    )
  )
  const { startCourse, setPhase, passCourse, failAttempt, updateCourse } = useStore()
  const pass = (): void => {
    passCourse(course.code)
    announcePass(course.code)
  }

  switch (course.phase) {
    case 'not_started':
      if (other) return <p>Finish or submit {other.code} to start this course.</p>
      return (
        <Button variant="primary" onClick={() => startCourse(course.code)}>
          <Play size={15} /> Start {course.code}
        </Button>
      )

    case 'studying': {
      const allDone = course.sections.length > 0 && course.sections.every((s) => s.done)
      return (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={allDone ? 'primary' : 'soft'}
            onClick={() => setPhase(course.code, 'test_prep')}
          >
            <Flag size={15} /> Done studying, start test prep
          </Button>
          {allDone && !compact && (
            <span className="text-xs text-moss-300">All sections checked off</span>
          )}
        </div>
      )
    }

    case 'test_prep':
      return (
        <div className="flex flex-wrap items-center gap-2">
          {course.assessment === 'OA' && (
            <label className="flex items-center gap-2 text-xs text-mist">
              Pre-assessment
              <input
                type="number"
                min={0}
                max={100}
                placeholder="%"
                value={course.preScore ?? ''}
                onChange={(e) =>
                  updateCourse(course.code, {
                    preScore: e.target.value === '' ? undefined : Number(e.target.value)
                  })
                }
                className="field w-20 py-1.5 text-sm"
              />
            </label>
          )}
          <Button variant="primary" onClick={() => setPhase(course.code, 'ready')}>
            <Sparkles size={15} />{' '}
            {course.assessment === 'OA' ? "I'm ready, book the exam" : 'Draft is ready'}
          </Button>
          {course.assessment === 'PA' && <RubricHint course={course} />}
        </div>
      )

    case 'ready':
      return (
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="datetime-local"
            value={toLocalInput(course.examAt)}
            onChange={(e) =>
              updateCourse(course.code, {
                examAt: e.target.value ? new Date(e.target.value).toISOString() : undefined
              })
            }
            className="field py-1.5 text-sm [color-scheme:dark]"
            title={course.assessment === 'OA' ? 'Exam date and time' : 'Planned submission time'}
          />
          {course.assessment === 'OA' ? (
            <>
              <Button variant="primary" onClick={pass}>
                <Check size={15} /> Passed
              </Button>
              <Button variant="ghost" onClick={() => failAttempt(course.code)}>
                <RotateCcw size={14} /> Didn&apos;t pass yet
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" onClick={() => setPhase(course.code, 'submitted')}>
                <Send size={15} /> Submitted
              </Button>
              <RubricHint course={course} />
            </>
          )}
        </div>
      )

    case 'submitted':
      return (
        <div className="flex flex-wrap items-center gap-2">
          {compact ? (
            <span className="text-xs text-mist">
              Submitted {course.submittedAt ? fmtLong(fromISO(course.submittedAt)) : ''} · grading
              takes 2–3 days
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-mist">
              Submitted
              <InlineDate
                value={course.submittedAt}
                onChange={(v) => updateCourse(course.code, { submittedAt: v })}
              />
              · grading takes 2–3 days
            </span>
          )}
          <Button variant="primary" onClick={pass}>
            <Check size={15} /> Passed
          </Button>
          <Button variant="ghost" onClick={() => failAttempt(course.code)}>
            <RotateCcw size={14} /> Returned for revision
          </Button>
        </div>
      )

    case 'passed':
      return (
        <div className="flex items-center gap-3">
          {compact ? (
            <span className="text-sm text-moss-300">
              Passed {course.passedAt ? fmtLong(fromISO(course.passedAt)) : ''} · +{course.cus} CUs
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-sm text-moss-300">
              Passed
              <InlineDate
                value={course.passedAt}
                onChange={(v) => updateCourse(course.code, { passedAt: v })}
              />
              · +{course.cus} CUs
            </span>
          )}
          {!compact && (
            <Button
              variant="ghost"
              onClick={() =>
                updateCourse(course.code, {
                  phase: course.assessment === 'PA' ? 'submitted' : 'ready',
                  passedAt: undefined,
                  attempts: Math.max(0, course.attempts - 1)
                })
              }
            >
              <Undo2 size={14} /> Undo
            </Button>
          )}
        </div>
      )
  }
}

/** A small date chip you can click to correct a passed or submitted day without digging into Setup. */
function InlineDate({
  value,
  onChange
}: {
  value?: string
  onChange: (v?: string) => void
}): React.JSX.Element {
  return (
    <input
      type="date"
      value={value ? value.slice(0, 10) : ''}
      onChange={(e) => onChange(e.target.value || undefined)}
      className="field cursor-pointer rounded-md px-1.5 py-0.5 text-xs [color-scheme:dark]"
      title="Set the exact day"
    />
  )
}
