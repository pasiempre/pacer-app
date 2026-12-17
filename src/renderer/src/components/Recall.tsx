import { useState } from 'react'
import { addDays } from 'date-fns'
import { fromISO, toISODate } from '../lib/dates'
import { JournalItem } from '../lib/planning'
import { useStore } from '../store'
import { Button, Card, Label } from './ui'

export function Recall({ row, today }: { row: JournalItem; today: string }): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const recall = data.settings.recall ?? {}
  const item = recall[row.id]
  const [answer, write] = useState('')
  const [shown, show] = useState(false)
  if (!item) return <></>
  return (
    <Card className="mb-4 p-5">
      <Label>Active recall · {row.code ?? row.kind}</Label>
      <p className="mb-3">{item.prompt}</p>
      <textarea
        className="field w-full text-sm"
        value={answer}
        onChange={(e) => write(e.target.value)}
        placeholder="Explain from memory, give an example, then check the original. This draft stays temporary."
      />
      {!shown ? (
        <Button onClick={() => show(true)}>Reveal original</Button>
      ) : (
        <>
          <p className="my-3 whitespace-pre-wrap break-words rounded-xl bg-white/5 p-3 text-sm">
            {row.text}
          </p>
          <div className="flex flex-wrap gap-2">
            {[1, 3, 7, 14].map((days) => (
              <Button
                key={days}
                onClick={() =>
                  updateSettings({
                    recall: {
                      ...recall,
                      [row.id]: { ...item, due: toISODate(addDays(fromISO(today), days)) }
                    }
                  })
                }
              >
                Review in {days}d
              </Button>
            ))}
          </div>
        </>
      )}
    </Card>
  )
}
export function RecallLink({ row, today }: { row: JournalItem; today: string }): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const [prompt, setPrompt] = useState('')
  const recall = data.settings.recall ?? {}
  if (recall[row.id])
    return (
      <button
        className="mt-3 text-xs text-owl"
        onClick={() => {
          const next = { ...recall }
          delete next[row.id]
          updateSettings({ recall: next })
        }}
      >
        Review {recall[row.id].due} · Remove from queue
      </button>
    )
  return (
    <details className="mt-3 text-xs text-owl">
      <summary>Add recall question</summary>
      <div className="mt-2 flex gap-2">
        <input
          className="field min-w-0 flex-1"
          placeholder="What question does this note answer?"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <Button
          disabled={!prompt.trim()}
          onClick={() =>
            updateSettings({
              recall: { ...recall, [row.id]: { prompt: prompt.trim(), due: today } }
            })
          }
        >
          Queue for review
        </Button>
      </div>
    </details>
  )
}
