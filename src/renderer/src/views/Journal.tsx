import { Recall, RecallLink } from '../components/Recall'
import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useStore } from '../store'
import { useToday } from '../hooks'
import { journal } from '../lib/planning'
import { activeCourse } from '../lib/pace'
import { fromISO, toISODate } from '../lib/dates'
import { Button, Card, Label } from '../components/ui'

export function Journal(): React.JSX.Element {
  const { data, updateSettings, openDay, openCourse } = useStore()
  const today = toISODate(useToday())
  const [date, setDate] = useState(today)
  const [code, setCode] = useState(activeCourse(data.courses)?.code ?? '')
  const [text, setText] = useState('')
  const [editing, setEditing] = useState('')
  const [kind, setKind] = useState('')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)
  const rows = useMemo(() => journal(data), [data])
  const [reviewing, review] = useState(false)
  const due = rows
    .filter((r) => (data.settings.recall?.[r.id]?.due ?? '9999') <= today)
    .sort((a, b) => data.settings.recall![a.id].due.localeCompare(data.settings.recall![b.id].due))
  const filtered = rows.filter(
    (x) =>
      (!kind || x.kind === kind) &&
      [x.code, x.date, x.text].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  )
  const notes = data.settings.journal ?? []
  const clear = (): void => {
    setText('')
    setEditing('')
    setDate(today)
  }
  return (
    <div className="mx-auto max-w-[980px] px-10 pt-12 pb-16">
      <h1 className="mb-2 text-4xl font-bold tracking-tight">Journal</h1>
      <p className="mb-5 text-sm text-mist">
        Search your takeaways, reflections, reading history, training notes and weekly reviews.
      </p>
      <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-owl/10 p-4 text-sm">
        <span>Active recall · {due.length} due today</span>
        <Button onClick={() => review(!reviewing)}>
          {reviewing ? 'Back to journal' : 'Practice recall'}
        </Button>
      </div>
      {reviewing ? (
        due.length ? (
          <Recall row={due[0]} key={due[0].id} today={today} />
        ) : (
          <p>No questions due. Use “Add recall question” under a note, takeaway or reflection.</p>
        )
      ) : (
        <>
          <Card className="mb-6 p-5">
            <Label>{editing ? 'Edit note' : 'Quick note'}</Label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What helped today? Where will you pick up next?"
              className="field mb-2 w-full text-sm"
            />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <input
                type="date"
                aria-label="Note date"
                className="field"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
              <select
                aria-label="Link note to course"
                value={code}
                className="field min-w-0 flex-1"
                onChange={(e) => setCode(e.target.value)}
              >
                <option value="">Personal</option>
                {data.courses.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </select>
              {editing && <Button onClick={clear}>Cancel</Button>}
              <Button
                variant="primary"
                disabled={!text.trim() || !date}
                onClick={() => {
                  const note = {
                    text: text.trim(),
                    date,
                    code: code || undefined,
                    id: editing || crypto.randomUUID()
                  }
                  updateSettings({
                    journal: editing
                      ? notes.map((n) => (n.id === editing ? note : n))
                      : [note, ...notes]
                  })
                  clear()
                  setKind('')
                  setQuery('')
                  setLimit(30)
                }}
              >
                Save note
              </Button>
            </div>
          </Card>
          <div className="mb-4 flex items-center gap-3 text-sm">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by phrase, course code or date"
              className="field min-w-0 flex-1"
            />
            <select
              aria-label="Filter journal"
              className="field"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              <option value="">All sources</option>
              {['Note', 'Takeaway', 'Reflection', 'Training', 'Reading', 'Weekly review'].map(
                (k) => (
                  <option key={k}>{k}</option>
                )
              )}
            </select>
            <span className="text-mist">
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
          {!filtered.length && (
            <p className="text-mist">
              {rows.length
                ? 'No entries match this search.'
                : 'Save a note here or a takeaway in Focus to begin.'}
            </p>
          )}
          {filtered.slice(0, limit).map((x) => (
            <Card key={x.id} className="mb-3 p-5">
              <div className="flex flex-wrap items-center gap-3 text-xs text-mist">
                <button className="text-owl" onClick={() => openDay(x.date)}>
                  {x.kind === 'Weekly review' ? 'Week of ' : ''}
                  {format(fromISO(x.date), 'MMM d, yyyy')} ↗
                </button>
                <span>{x.kind}</span>
                {x.code && (
                  <button
                    className="text-moss-300"
                    disabled={!data.courses.some((c) => c.code === x.code)}
                    onClick={() => openCourse(x.code ?? null)}
                  >
                    {x.code} ↗
                  </button>
                )}
                {x.kind === 'Note' && (
                  <>
                    <button
                      className="ml-auto"
                      onClick={() => {
                        setDate(x.date)
                        setEditing(x.id)
                        setText(x.text)
                        setCode(x.code ?? '')
                        document.querySelector('main')?.scrollTo({ top: 0 })
                      }}
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm('Delete this journal note?')) {
                          updateSettings({ journal: notes.filter((n) => n.id !== x.id) })
                          if (editing === x.id) clear()
                        }
                      }}
                    >
                      Delete
                    </button>
                  </>
                )}
              </div>
              <p className="mt-3 text-sm whitespace-pre-wrap break-words">{x.text}</p>
              {['Note', 'Takeaway', 'Reflection'].includes(x.kind) && (
                <RecallLink row={x} today={today} />
              )}
            </Card>
          ))}
          {limit < filtered.length && (
            <Button onClick={() => setLimit(limit + 30)}>More entries</Button>
          )}
        </>
      )}{' '}
    </div>
  )
}
