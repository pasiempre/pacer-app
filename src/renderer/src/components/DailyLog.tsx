import { useState } from 'react'
import { useStore } from '../store'
import type {
  ExerciseSet,
  WorkoutMeta,
  StudySession,
  BreathSession,
  NutritionEntry
} from '../lib/types'
import { parseWorkout } from '../lib/parse'
import { ScanButton } from './ScanButton'

function Amount({
  label,
  value,
  save,
  min = 0,
  max = 100000
}: {
  label: string
  value?: number
  save: (v: number) => void
  min?: number
  max?: number
}): React.JSX.Element {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step="any"
        key={value}
        defaultValue={value}
        onBlur={(e) => {
          if (e.target.value === String(value ?? '')) return
          if (e.target.validity.valid && Number(e.target.value) >= min) save(Number(e.target.value))
          else e.target.value = String(value ?? '')
        }}
      />
    </label>
  )
}

export function WorkoutDetails({ iso }: { iso: string }): React.JSX.Element {
  const { data, setWorkoutMeta, updateSettings, toggleWorkout } = useStore()
  const w = data.workoutMeta[iso] ?? {}
  const sets = w.sets ?? []
  const routines = data.settings.routines ?? []
  const [draft, setDraft] = useState<WorkoutMeta>()
  const [routine, setRoutine] = useState('')
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<'lb' | 'kg'>('lb')
  const patch = (change: WorkoutMeta): void => setWorkoutMeta(iso, change)
  const add = (rows: ExerciseSet[]): void =>
    patch({ sets: [...sets, ...rows.map((row) => ({ ...row, id: crypto.randomUUID() }))] })
  return (
    <div className="log">
      <details>
        <summary>
          Workout details · {w.minutes ?? 0}m · {sets.length} sets
        </summary>
        <Amount
          label="Minutes"
          max={1440}
          value={w.minutes}
          save={(minutes) => patch({ minutes, source: 'manual' })}
        />
        <Amount label="Active kcal" value={w.calories} save={(calories) => patch({ calories })} />
        <textarea
          className="w-full"
          placeholder="Training note"
          aria-label="Training note"
          defaultValue={w.note}
          onBlur={(e) => patch({ note: e.target.value })}
        />
        <ScanButton label="Review screenshot" onText={(t) => setDraft(parseWorkout(t))} />
        {draft && (
          <section>
            {draft.minutes || draft.calories ? (
              <>
                <p>
                  Replace detected daily totals · {draft.minutes ?? '—'} min ·{' '}
                  {draft.calories ?? '—'} kcal
                </p>
                <button
                  onClick={() => {
                    patch({
                      minutes: draft.minutes ?? w.minutes,
                      calories: draft.calories ?? w.calories,
                      source: 'scan'
                    })
                    setDraft(undefined)
                  }}
                >
                  Apply
                </button>
              </>
            ) : (
              <p>No duration or energy found.</p>
            )}
            <button onClick={() => setDraft(undefined)}>Cancel</button>
          </section>
        )}
        {w.source === 'scan' && <p>Imported from screenshot</p>}
        <section>
          {routines.map((r) => (
            <div key={r.name}>
              <button
                onClick={() => {
                  add(r.sets)
                  for (const group of r.groups)
                    if (!data.workouts[iso]?.includes(group)) toggleWorkout(iso, group)
                }}
              >
                Add {r.name} · {r.sets.length} sets
              </button>
              <button onClick={() => updateSettings({ routines: routines.filter((x) => x !== r) })}>
                Forget
              </button>
            </div>
          ))}
          {sets.map((row, i) => {
            const change = (p: Partial<ExerciseSet>): void =>
              patch({ sets: sets.map((x) => (x === row ? { ...row, ...p } : x)) })
            return (
              <section key={row.id}>
                <strong>
                  {i + 1} · {row.name}
                </strong>
                <Amount label="Reps" min={1} value={row.reps} save={(reps) => change({ reps })} />
                <Amount
                  label={'Weight · ' + row.unit}
                  value={row.weight}
                  save={(weight) => change({ weight })}
                />
                <button onClick={() => add([row])}>Repeat set</button>
                <button onClick={() => patch({ sets: sets.filter((x) => x !== row) })}>
                  Remove
                </button>
              </section>
            )
          })}
          <input
            placeholder="Exercise"
            aria-label="Exercise"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <select
            aria-label="Weight unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value === 'kg' ? 'kg' : 'lb')}
          >
            <option>lb</option>
            <option>kg</option>
          </select>
          <button
            disabled={!name.trim()}
            onClick={() => {
              add([{ id: '', name: name.trim(), weight: 0, reps: 1, unit }])
              setName('')
            }}
          >
            Add set
          </button>
        </section>
        {sets.length > 0 && (
          <section>
            <input
              placeholder="New routine name"
              value={routine}
              onChange={(e) => setRoutine(e.target.value)}
            />
            <button
              disabled={!routine.trim() || routines.some((r) => r.name === routine.trim())}
              onClick={() => {
                updateSettings({
                  routines: [
                    ...routines,
                    { name: routine.trim(), sets, groups: data.workouts[iso] ?? [] }
                  ]
                })
                setRoutine('')
              }}
            >
              Save routine
            </button>
          </section>
        )}
      </details>
    </div>
  )
}

type Row = StudySession | BreathSession | NutritionEntry
export function DailyLog({ iso }: { iso: string }): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const [undo, setUndo] = useState<() => void>()
  const food = data.nutrition[iso] ?? []
  const breaths = data.breathing.filter((s) => s.date === iso)
  function replace(row: Row, next?: Row): void {
    const kind = 'calories' in row ? 'nutrition' : 'pattern' in row ? 'breathing' : 'sessions'
    const apply = (old: Row | undefined, value: Row | undefined): void =>
      useStore.setState((s) => {
        const d = s.data
        const rows: Row[] = kind === 'nutrition' ? (d.nutrition[iso] ?? []) : d[kind]
        const updated = old
          ? rows.flatMap((r) => (r.id === old.id ? (value ? [value] : []) : [r]))
          : [...rows, value]
        return {
          data: {
            ...d,
            [kind]: kind === 'nutrition' ? { ...d.nutrition, [iso]: updated } : updated
          }
        }
      })
    apply(row, next)
    setUndo(() => () => {
      apply(next, row)
      setUndo(undefined)
    })
  }
  return (
    <div className="log">
      <Amount
        label="Planned study · min"
        max={1440}
        value={data.settings.plans?.[iso]}
        save={(v) => updateSettings({ plans: { ...data.settings.plans, [iso]: v } })}
      />
      <WorkoutDetails iso={iso} />
      {undo && <button onClick={undo}>Undo last log change</button>}
      {data.sessions
        .filter((x) => x.date === iso)
        .map((x) => (
          <details key={x.id}>
            <summary>
              {x.code ?? 'General'} · {x.kind ?? 'focus'} · {x.minutes}m · {x.source}
            </summary>
            <Amount
              label="Minutes"
              min={1}
              max={1440}
              value={x.minutes}
              save={(minutes) => replace(x, { ...x, minutes })}
            />
            <label>
              Course
              <select
                value={x.code ?? ''}
                onChange={(e) => replace(x, { ...x, code: e.target.value || null })}
              >
                <option value="">General</option>
                {data.courses.map((c) => (
                  <option key={c.code}>{c.code}</option>
                ))}
              </select>
            </label>
            <label>
              Kind
              <select
                value={x.kind ?? 'focus'}
                onChange={(e) =>
                  replace(x, { ...x, kind: e.target.value === 'review' ? 'review' : 'focus' })
                }
              >
                <option>focus</option>
                <option>review</option>
              </select>
            </label>
            <label>
              Energy
              <select
                value={x.energy ?? ''}
                onChange={(e) => replace(x, { ...x, energy: Number(e.target.value) || undefined })}
              >
                <option value="">Unrated</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <textarea
              key={x.reflection}
              aria-label="Session note"
              placeholder="What helped?"
              defaultValue={x.reflection}
              onBlur={(e) => replace(x, { ...x, reflection: e.target.value })}
            />
            <button onClick={() => replace(x)}>Remove block</button>
          </details>
        ))}
      <p>Breathing · {breaths.reduce((a, b) => a + b.minutes, 0)} min</p>
      {breaths.map((x) => (
        <details key={x.id}>
          <summary>
            {x.pattern} · {x.minutes}m
          </summary>
          <Amount
            label="Minutes"
            min={1}
            max={1440}
            value={x.minutes}
            save={(minutes) => replace(x, { ...x, minutes })}
          />
          <button onClick={() => replace(x)}>Remove</button>
        </details>
      ))}
      <p>Nutrition · {food.reduce((a, b) => a + b.calories, 0)} kcal</p>
      {food.map((x) => (
        <details key={x.id}>
          <summary>
            {x.name} · {x.calories} kcal · {x.source ?? 'logged'}
          </summary>
          <input
            aria-label="Food name"
            key={x.name}
            defaultValue={x.name}
            onBlur={(e) => {
              if (e.target.value.trim()) replace(x, { ...x, name: e.target.value.trim() })
              else e.target.value = x.name
            }}
          />
          {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
            <Amount key={k} label={k} value={x[k]} save={(v) => replace(x, { ...x, [k]: v })} />
          ))}
          <button onClick={() => replace(x)}>Remove food</button>
        </details>
      ))}
    </div>
  )
}
