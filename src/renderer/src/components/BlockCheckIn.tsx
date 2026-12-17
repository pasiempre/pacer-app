import { useState } from 'react'
import { useStore } from '../store'
import type { StudySession } from '../lib/types'

export function BlockCheckIn({ session }: { session: StudySession }): React.JSX.Element {
  const [note, setNote] = useState(session.reflection ?? '')
  const [energy, setEnergy] = useState(session.energy)
  const [expanded, setExpanded] = useState(false)
  const dismiss = (): void => useStore.setState({ checkInId: undefined })
  const save = (): void =>
    useStore.setState(({ data }) => ({
      checkInId: undefined,
      data: {
        ...data,
        sessions: data.sessions.map((x) =>
          x.id === session.id ? { ...x, energy, reflection: note.trim() || undefined } : x
        )
      }
    }))
  return (
    <div className="no-drag absolute bottom-6 left-1/2 z-30 w-[320px] -translate-x-1/2 rounded-2xl border border-white/10 bg-black/90 p-3 text-xs shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <button onClick={() => setExpanded(!expanded)} className="text-moss-300">
          {session.code ?? 'Study'} · {expanded ? 'Close' : 'Reflect on last block'}
        </button>
        <button onClick={dismiss} className="text-mist">
          Skip
        </button>
      </div>
      {expanded && (
        <>
          <div className="my-2 flex items-center gap-2">
            <span className="mr-auto">Energy</span>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={'Energy ' + n}
                aria-pressed={energy === n}
                className="h-7 w-7 rounded-full bg-white/10 aria-pressed:bg-moss-300 aria-pressed:text-black"
                onClick={() => setEnergy(n === energy ? undefined : n)}
              >
                {n}
              </button>
            ))}
          </div>
          <textarea
            value={note}
            className="field w-full"
            rows={2}
            placeholder="What helped? Where to resume?"
            onChange={(e) => setNote(e.target.value)}
          />
          <button className="mt-2 w-full rounded-full bg-white py-1.5 text-black" onClick={save}>
            Save reflection
          </button>
        </>
      )}
    </div>
  )
}
