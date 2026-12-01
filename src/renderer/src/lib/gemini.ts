import { Course, PHASE_LABELS } from './types'

export function geminiPrompt(c: Course): string {
  const kind =
    c.assessment === 'OA'
      ? 'an objective assessment (proctored multiple-choice exam)'
      : 'a performance assessment (project or paper graded against a rubric)'
  return [
    `I'm a WGU B.S. Data Analytics student working on ${c.code}: ${c.name}. It's assessed by ${kind}.`,
    `My current phase: ${PHASE_LABELS[c.phase]}.`,
    c.sections.length
      ? `Course sections: ${c.sections.map((s) => `${s.title}${s.done ? ' (done)' : ''}`).join('; ')}.`
      : '',
    c.notes.trim() ? `My notes and key topics:\n${c.notes.trim()}` : '',
    'Act as my tutor. Quiz me one question at a time on the topics most likely to be assessed, and tell me what I seem to be missing.'
  ]
    .filter(Boolean)
    .join('\n\n')
}
