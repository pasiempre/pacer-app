import { Course, PHASE_LABELS } from './types'

function context(c: Course): string[] {
  const kind =
    c.assessment === 'OA'
      ? 'an objective assessment (proctored multiple-choice exam)'
      : 'a performance assessment (project or paper graded against a rubric)'
  return [
    `I'm a WGU B.S. Data Analytics student working on ${c.code}: ${c.name}. It's assessed by ${kind}.`,
    c.summary.trim() ? `Course overview: ${c.summary.trim()}` : '',
    `My current phase: ${PHASE_LABELS[c.phase]}.`,
    c.sections.length
      ? `Course sections: ${c.sections.map((s) => `${s.title}${s.done ? ' (done)' : ''}`).join('; ')}.`
      : '',
    c.notes.trim() ? `My notes and key topics:\n${c.notes.trim()}` : ''
  ]
}

const join = (parts: string[]): string => parts.filter(Boolean).join('\n\n')

export const tutorPrompt = (c: Course): string =>
  join([
    ...context(c),
    'Act as my tutor. Quiz me one question at a time on the topics most likely to be assessed, and tell me what I seem to be missing.'
  ])

export const flashcardPrompt = (c: Course): string =>
  join([
    ...context(c),
    'Make 25 flashcards covering what is most likely to be assessed. Output only the cards, one per line, in exactly this format with nothing else:\nfront :: back'
  ])

export const rubricPrompt = (c: Course): string =>
  join([
    ...context(c),
    c.rubric.length
      ? `The rubric aspects:\n${c.rubric.map((r, i) => `${i + 1}. ${r.title}`).join('\n')}`
      : '',
    'I will paste my draft next. Grade it against each rubric aspect as "competent" or "not yet", quote the part that meets or misses it, and tell me exactly what to fix before I submit.'
  ])

export const summaryPrompt = (c: Course): string =>
  join([
    ...context(c),
    'Give me a one-page study guide for this course: the key concepts in the order to learn them, the terms I must know, and the most common mistakes students make on the assessment.'
  ])

/** Parses "front :: back" lines (also accepts tabs or " - "), ignoring anything else. */
export function parseCards(text: string): { front: string; back: string }[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').trim())
    .map((line) => {
      const parts = line.split(/\s*::\s*|\t|\s+-\s+/)
      if (parts.length < 2) return null
      const [front, ...rest] = parts
      const back = rest.join(' - ').trim()
      return front.trim() && back ? { front: front.trim(), back } : null
    })
    .filter((x): x is { front: string; back: string } => x !== null)
}
