import { numberText } from '../lib/activity'
import { ActivityChart } from './ActivityChart'
import { format } from 'date-fns'
import { fromISO } from '../lib/dates'
import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { Flame, Plus, X, Star } from 'lucide-react'
import { useStore } from '../store'
import { toISODate } from '../lib/dates'
import { MacroTargets, Meal, NutritionEntry } from '../lib/types'
import { cx } from '../lib/cx'
import { Button, Card, Label, Ring } from './ui'
import { ScanButton } from './ScanButton'
import { parseNutrition } from '../lib/parse'

interface Totals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

function dayTotals(entries: NutritionEntry[] = []): Totals {
  return entries.reduce(
    (a, e) => ({
      calories: a.calories + e.calories,
      protein: a.protein + e.protein,
      carbs: a.carbs + e.carbs,
      fat: a.fat + e.fat
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )
}

function MacroBar({
  label,
  value,
  target,
  color
}: {
  label: string
  value: number
  target: number
  color: string
}): React.JSX.Element {
  const pct = target > 0 ? Math.min(1, value / target) : 0
  return (
    <div>
      <div className="mb-1 flex justify-between text-[11px]">
        <span className="text-mist">{label}</span>
        <span className="text-fog">
          {Math.round(value)}
          <span className="text-fog/60"> / {target}g</span>
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          animate={{ width: `${pct * 100}%` }}
          transition={{ duration: 0.8 }}
        />
      </div>
    </div>
  )
}

function AddFood({ iso, onDone }: { iso: string; onDone?: () => void }): React.JSX.Element {
  const [source, setSource] = useState<'scan' | 'repeat' | 'manual'>('manual')
  const [error, setError] = useState('')
  const { data, logNutrition, addMeal } = useStore()
  const [name, setName] = useState('')
  const [cal, setCal] = useState('')
  const [p, setP] = useState('')
  const [c, setC] = useState('')
  const [f, setF] = useState('')
  const [cheat, setCheat] = useState(false)
  const [save, setSave] = useState(false)

  const fields = [
    { v: cal, set: setCal, ph: 'kcal' },
    { v: p, set: setP, ph: 'P' },
    { v: c, set: setC, ph: 'C' },
    { v: f, set: setF, ph: 'F' }
  ]

  const [portion, setPortion] = useState(1)
  const scale = (v: string): number => Math.round(Number(v) * portion * 100) / 100
  const before = dayTotals(data.nutrition[iso])
  const valid =
    fields.every((x) => Number.isFinite(scale(x.v)) && scale(x.v) >= 0 && scale(x.v) <= 100000) &&
    fields.some((x) => scale(x.v) > 0)
  const submit = (): void => {
    if (!name.trim() || !valid) {
      setError('Enter a name and at least one positive amount. Check all values.')
      return
    }
    const entry = {
      name: name.trim(),
      calories: scale(cal),
      protein: scale(p),
      carbs: scale(c),
      fat: scale(f),
      cheat
    }
    if (
      data.nutrition[iso]?.some(
        (x) => x.name.toLowerCase() === entry.name.toLowerCase() && x.calories === entry.calories
      ) &&
      !window.confirm('A matching entry is already logged on this date. Add another?')
    )
      return
    logNutrition(iso, { ...entry, source })
    setPortion(1)
    setSource('manual')
    setError('')
    if (save) addMeal(entry)
    setName('')
    setCal('')
    setP('')
    setC('')
    setF('')
    setCheat(false)
    setSave(false)
    onDone?.()
  }

  const fill = (text: string): void => {
    const n = parseNutrition(text)
    setPortion(1)
    setSource('scan')
    setError('Review the scanned amounts before logging.')
    setCal(String(n.calories ?? ''))
    setP(String(n.protein ?? ''))
    setC(String(n.carbs ?? ''))
    setF(String(n.fat ?? ''))
    setName(n.name ?? '')
  }

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
      {error && (
        <p role="status" className="text-xs text-honey">
          {error}
        </p>
      )}
      <div className="log">
        {Array.from(
          new Map(
            Object.keys(data.nutrition)
              .sort()
              .flatMap((d) => data.nutrition[d].map((x) => [x.name, x] as const))
          ).values()
        )
          .reverse()
          .slice(0, 4)
          .map((x) => (
            <button
              key={x.id}
              onClick={() => {
                setPortion(1)
                setSource('repeat')
                setError('')
                setName(x.name)
                setCal(String(x.calories))
                setP(String(x.protein))
                setC(String(x.carbs))
                setF(String(x.fat))
                setCheat(!!x.cheat)
              }}
            >
              ↻ {x.name}
            </button>
          ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="Food or meal"
          className="field flex-1 text-sm"
        />
        <ScanButton onText={fill} label="Scan label" />
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {fields.map((fd, i) => (
          <input
            key={i}
            value={fd.v}
            onChange={(e) => fd.set(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder={fd.ph}
            inputMode="numeric"
            className="field text-center text-sm"
          />
        ))}
      </div>
      {valid && (
        <div className="mt-3 rounded-xl bg-honey/5 p-2 text-xs text-sage-200">
          <div className="flex flex-wrap items-center justify-between gap-1">
            Servings
            <div className="pills">
              {[0.5, 1, 1.5, 2].map((n) => (
                <button key={n} aria-pressed={portion === n} onClick={() => setPortion(n)}>
                  {n}×
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-honey">
            Adds {numberText(scale(cal))} kcal · {numberText(scale(p))} g protein
          </p>
          <p className="mt-1">
            After adding · {numberText(before.calories + scale(cal))} kcal ·{' '}
            {numberText(before.protein + scale(p))} g protein
          </p>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
        <div className="flex gap-2">
          <button
            onClick={() => setCheat(!cheat)}
            className={cx(
              'flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px]',
              cheat ? 'bg-clay/20 text-clay' : 'border border-white/10 text-fog'
            )}
          >
            <Flame size={11} /> Cheat
          </button>
          <button
            onClick={() => setSave(!save)}
            className={cx(
              'flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px]',
              save ? 'bg-white/15 text-sage-100' : 'border border-white/10 text-fog'
            )}
          >
            <Star size={11} /> Save meal
          </button>
        </div>
        <Button variant="primary" className="py-1.5 text-xs" onClick={submit}>
          <Plus size={13} /> Add
        </Button>
      </div>
    </div>
  )
}

/** Compact nutrition summary for the Today column. */
export function NutritionCard({ now }: { now: Date }): React.JSX.Element {
  const data = useStore((s) => s.data)
  const iso = toISODate(now)
  const t = dayTotals(data.nutrition[iso])
  const tgt = data.settings.macroTargets
  const [open, setOpen] = useState(false)
  const calPct = tgt.calories > 0 ? t.calories / tgt.calories : 0

  return (
    <Card className="p-6">
      <div className="flex items-center gap-5">
        <Ring value={calPct} size={84} stroke={6}>
          <div className="text-center leading-tight">
            <div className="font-display text-xl font-bold tracking-[-0.03em] text-sage-100">
              {Math.round(t.calories)}
            </div>
            <div className="text-[10px] text-fog">of {tgt.calories}</div>
          </div>
        </Ring>
        <div className="min-w-0 flex-1">
          <Label>Nutrition</Label>
          <div className="text-sm text-sage-200">
            {t.calories === 0
              ? 'Nothing logged yet today.'
              : calPct >= 1
                ? 'Calorie target reached.'
                : `${Math.max(0, Math.round(tgt.calories - t.calories))} kcal to go`}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <MacroBar
              label="Protein"
              value={t.protein}
              target={tgt.protein}
              color="var(--color-moss-400)"
            />
            <MacroBar label="Carbs" value={t.carbs} target={tgt.carbs} color="var(--color-honey)" />
            <MacroBar label="Fat" value={t.fat} target={tgt.fat} color="var(--color-sage-200)" />
          </div>
        </div>
      </div>
      <button
        onClick={() => setOpen(!open)}
        className="mt-4 flex w-full cursor-pointer items-center justify-center gap-1 rounded-full border border-white/10 py-1.5 text-xs text-mist transition-colors hover:text-sage-100"
      >
        <Plus size={13} /> {open ? 'Close' : 'Log food'}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="pt-3">
              <SavedMeals iso={iso} />
              <div className="mt-2">
                <AddFood iso={iso} />
              </div>
              <DayLog iso={iso} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}

function SavedMeals({ iso }: { iso: string }): React.JSX.Element | null {
  const { data, logNutrition, removeMeal } = useStore()
  if (data.meals.length === 0) return null
  return (
    <div className="mb-1 flex flex-wrap gap-1.5">
      {data.meals.map((m: Meal) => (
        <span key={m.id} className="group flex items-center">
          <button
            onClick={() =>
              logNutrition(iso, {
                source: 'repeat',
                name: m.name,
                calories: m.calories,
                protein: m.protein,
                carbs: m.carbs,
                fat: m.fat
              })
            }
            className="flex cursor-pointer items-center gap-1 rounded-l-full border border-white/10 py-1 pr-2 pl-2.5 text-[11px] text-mist transition-colors hover:bg-white/[0.06] hover:text-sage-100"
            title={`${m.calories} kcal`}
          >
            <Plus size={10} /> {m.name}
          </button>
          <button
            onClick={() => removeMeal(m.id)}
            className="cursor-pointer rounded-r-full border border-l-0 border-white/10 py-1 pr-2 pl-1 text-fog opacity-0 transition-opacity group-hover:opacity-100 hover:text-clay"
            title="Forget this saved meal"
          >
            <X size={10} />
          </button>
        </span>
      ))}
    </div>
  )
}

function DayLog({ iso }: { iso: string }): React.JSX.Element | null {
  const { data, removeNutrition } = useStore()
  const entries = data.nutrition[iso] ?? []
  if (entries.length === 0) return null
  return (
    <div className="mt-2 flex flex-col gap-1">
      {entries.map((e) => (
        <div
          key={e.id}
          className="group flex items-center justify-between rounded-md px-1 py-0.5 text-[12px] hover:bg-white/[0.03]"
        >
          <span className="flex items-center gap-1.5 text-sage-200/80">
            {e.cheat && <Flame size={11} className="text-clay" />}
            {e.name}
          </span>
          <span className="flex items-center gap-2 text-fog">
            {Math.round(e.calories)} kcal
            <button
              onClick={() => removeNutrition(iso, e.id)}
              className="cursor-pointer opacity-0 transition-opacity group-hover:opacity-100 hover:text-clay"
            >
              <X size={12} />
            </button>
          </span>
        </div>
      ))}
    </div>
  )
}

function MacroTargetEditor(): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const t = data.settings.macroTargets
  const set = (patch: Partial<MacroTargets>): void =>
    updateSettings({ macroTargets: { ...t, ...patch } })
  const rows: { key: keyof MacroTargets; label: string; unit: string }[] = [
    { key: 'calories', label: 'Calories', unit: 'kcal' },
    { key: 'protein', label: 'Protein', unit: 'g' },
    { key: 'carbs', label: 'Carbs', unit: 'g' },
    { key: 'fat', label: 'Fat', unit: 'g' }
  ]
  return (
    <div className="grid grid-cols-2 gap-3">
      {rows.map((r) => (
        <label key={r.key} className="flex flex-col gap-1">
          <span className="text-[11px] text-fog">
            {r.label} <span className="text-fog/60">{r.unit}</span>
          </span>
          <input
            type="number"
            min={0}
            value={t[r.key]}
            onChange={(e) => set({ [r.key]: Math.max(0, Number(e.target.value) || 0) })}
            className="field text-sm"
          />
        </label>
      ))}
    </div>
  )
}

/** Full nutrition view for the Today → Nutrition tab. */
export function NutritionPanel({ now }: { now: Date }): React.JSX.Element {
  const data = useStore((s) => s.data)
  const today = toISODate(now)
  const [selected, select] = useState<string>()
  const iso = selected ?? today
  const entries = data.nutrition[iso] ?? []
  const t = dayTotals(entries)
  const tgt = data.settings.macroTargets
  const [sort, setSort] = useState<keyof MacroTargets>('calories')
  const label = iso === today ? 'Today' : format(fromISO(iso), 'EEE, MMM d')
  const prior = Object.keys(data.nutrition)
    .filter((d) => d < iso && data.nutrition[d].length)
    .sort()
    .at(-1)
  const { logNutrition } = useStore()
  return (
    <>
      <ActivityChart food now={now} selected={iso} select={select} />
      <div className="tracker-grid">
        <div className="grid min-w-0 gap-4">
          <Card className="p-5">
            <Label>
              {label} · {entries.length} {entries.length === 1 ? 'entry' : 'entries'}
            </Label>
            <div className="flex items-center gap-5">
              <Ring value={tgt.calories ? t.calories / tgt.calories : 0} size={108} stroke={7}>
                <div className="text-center">
                  <b className="text-xl">{numberText(t.calories)}</b>
                  <div className="text-[11px] text-mist">kcal logged</div>
                </div>
              </Ring>
              <div className="min-w-0 flex-1 space-y-3">
                {(['protein', 'carbs', 'fat'] as const).map((k, i) => (
                  <MacroBar
                    key={k}
                    label={k[0].toUpperCase() + k.slice(1)}
                    value={t[k]}
                    target={tgt[k]}
                    color={['#97dfb4', '#eac27e', '#96bdf5'][i]}
                  />
                ))}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 border-t border-white/10 pt-3 text-xs">
              {(['calories', 'protein'] as const).map((k) => {
                const gap = tgt[k] - t[k]
                return tgt[k] > 0 ? (
                  <span key={k} className="text-sage-200">
                    {numberText(Math.abs(gap))} {k === 'calories' ? 'kcal' : 'g protein'}{' '}
                    {gap < 0 ? 'over' : 'to'} target
                  </span>
                ) : null
              })}
            </div>
          </Card>
          <Card className="p-5">
            <Label>Log food · {label}</Label>
            <SavedMeals iso={iso} />
            <AddFood key={iso} iso={iso} />
            <DayLog iso={iso} />
          </Card>
        </div>
        <div className="grid min-w-0 gap-4">
          <Card className="p-5">
            <Label>Food breakdown</Label>
            <select
              aria-label="Rank foods by"
              className="field mb-3 w-full text-sm"
              value={sort}
              onChange={(e) => setSort(e.target.value as keyof MacroTargets)}
            >
              {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
                <option key={k} value={k}>
                  Share of {k}
                </option>
              ))}
            </select>
            {!entries.length && (
              <p className="text-sm text-mist">
                Log a food to see how much it contributes to each daily total.
              </p>
            )}
            {[...entries]
              .sort((a, b) => b[sort] - a[sort])
              .map((x) => {
                const share = t[sort] ? (100 * x[sort]) / t[sort] : 0
                return (
                  <div key={x.id} className="mt-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="truncate">{x.name}</span>
                      <span className="shrink-0 text-sage-200">
                        {numberText(x[sort])}
                        {sort === 'calories' ? ' kcal' : ' g'} · {Math.round(share)}%
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-honey transition-all"
                        style={{ width: share + '%' }}
                      />
                    </div>
                  </div>
                )
              })}
          </Card>
          {prior && (
            <Card className="p-5">
              <Label>Repeat from {format(fromISO(prior), 'MMM d')}</Label>
              {data.nutrition[prior].map((x) => (
                <button
                  key={x.id}
                  className="flex w-full items-center justify-between gap-2 rounded-lg p-2 text-sm hover:bg-white/10"
                  onClick={() => {
                    if (
                      entries.some((e) => e.name === x.name && e.calories === x.calories) &&
                      !window.confirm('Already logged. Add another serving?')
                    )
                      return
                    const { name, calories, protein, carbs, fat, cheat } = x
                    logNutrition(iso, {
                      name,
                      calories,
                      protein,
                      carbs,
                      fat,
                      cheat,
                      source: 'repeat'
                    })
                  }}
                >
                  <span className="truncate">{x.name}</span>
                  <span className="shrink-0 text-xs text-honey">
                    + {numberText(x.calories)} kcal
                  </span>
                </button>
              ))}
            </Card>
          )}
          <Card className="p-5">
            <Label>Daily targets</Label>
            <MacroTargetEditor />
          </Card>
        </div>
      </div>
    </>
  )
}
