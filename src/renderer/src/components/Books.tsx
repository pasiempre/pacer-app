import { ReadingProgress } from './ReadingProgress'
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BookOpen, Plus, X } from 'lucide-react'
import { useStore } from '../store'
import { Book } from '../lib/types'
import { cx } from '../lib/cx'
import { Card, Label } from './ui'

const STATUS: { id: Book['status']; label: string }[] = [
  { id: 'queued', label: 'Queued' },
  { id: 'reading', label: 'Reading' },
  { id: 'done', label: 'Done' }
]

const next: Record<Book['status'], Book['status']> = {
  queued: 'reading',
  reading: 'done',
  done: 'queued'
}

export function BooksCard(): React.JSX.Element {
  const { data, addBook, updateBook, removeBook } = useStore()
  const [adding, setAdding] = useState(false)
  const [title, setTitle] = useState('')
  const [author, setAuthor] = useState('')
  const books = data.books
  const reading = books.filter((b) => b.status === 'reading')

  const submit = (): void => {
    if (!title.trim()) return
    addBook(title.trim(), author.trim() || undefined)
    setTitle('')
    setAuthor('')
    setAdding(false)
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <Label>Bookshelf</Label>
        <button
          onClick={() => setAdding(!adding)}
          className="flex cursor-pointer items-center gap-1 text-xs text-mist hover:text-sage-100"
        >
          <Plus size={13} /> Add
        </button>
      </div>

      <AnimatePresence>
        {adding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mb-3 flex flex-wrap gap-2 pt-1">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                placeholder="Title"
                className="field min-w-24 flex-1 text-sm"
                autoFocus
              />
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
                placeholder="Author"
                className="field w-28 text-sm"
              />
              <button
                disabled={!title.trim()}
                onClick={submit}
                className="text-sm text-moss-300 disabled:opacity-40"
              >
                Save book
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {books.length > 0 && (
        <p className="mb-3 text-xs text-mist">
          Set Page to correct your position. Log pages to add to your reading history.
        </p>
      )}
      {books.length === 0 ? (
        <div className="text-sm text-fog">
          {reading.length === 0 && 'Keep a short reading list alongside your coursework.'}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {books.map((b) => (
            <div
              key={b.id}
              className="group flex items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-white/[0.03]"
            >
              <BookOpen
                size={14}
                className={cx(b.status === 'done' ? 'text-moss-300' : 'text-fog')}
              />
              <div className="min-w-0 flex-1">
                <div
                  className={cx(
                    'truncate text-sm',
                    b.status === 'done' ? 'text-fog line-through' : 'text-sage-200'
                  )}
                >
                  {b.title}
                </div>
                {b.author && <div className="truncate text-[11px] text-fog">{b.author}</div>}

                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-fog">
                  <span>Page</span>
                  {b.pages ? (
                    <span className="h-1 w-16 overflow-hidden rounded-full bg-white/10">
                      <span
                        className="block h-full bg-moss-300"
                        style={{ width: `${Math.min(100, ((b.page ?? 0) / b.pages) * 100)}%` }}
                      />
                    </span>
                  ) : null}
                  <input
                    type="number"
                    min={0}
                    max={b.pages}
                    value={b.page ?? 0}
                    aria-label={`Current page for ${b.title}`}
                    onChange={(e) =>
                      updateBook(b.id, {
                        page: Math.max(
                          0,
                          Math.min(b.pages ?? Infinity, Math.floor(Number(e.target.value)) || 0)
                        )
                      })
                    }
                    className="field w-16 py-0.5 text-[11px]"
                  />
                  of{' '}
                  <input
                    className="field w-16"
                    aria-label={'Total pages for ' + b.title}
                    placeholder="Total"
                    type="number"
                    min={Math.max(1, b.page ?? 0)}
                    defaultValue={b.pages}
                    onBlur={(e) => {
                      const n = e.currentTarget.valueAsNumber
                      if (!e.target.value) updateBook(b.id, { pages: undefined })
                      else if (e.target.validity.valid) updateBook(b.id, { pages: n })
                      else e.target.value = String(b.pages ?? '')
                    }}
                  />
                </div>
                {b.status !== 'done' && <ReadingProgress book={b} />}
              </div>
              <button
                onClick={() => updateBook(b.id, { status: next[b.status] })}
                className={cx(
                  'cursor-pointer rounded-full px-2.5 py-1 text-[10px] transition-colors',
                  b.status === 'reading'
                    ? 'bg-moss-400/15 text-moss-300'
                    : b.status === 'done'
                      ? 'bg-moss-500/20 text-moss-300'
                      : 'bg-white/[0.06] text-mist'
                )}
                title="Click to advance status"
              >
                {STATUS.find((s) => s.id === b.status)!.label}
              </button>
              <button
                aria-label={'Remove ' + b.title}
                onClick={() => {
                  if (window.confirm('Remove this book and its reading history?')) removeBook(b.id)
                }}
                className="cursor-pointer text-fog opacity-0 transition-opacity group-hover:opacity-100 hover:text-clay"
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
