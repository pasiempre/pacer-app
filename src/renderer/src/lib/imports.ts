import { format, isValid, parse } from 'date-fns'
import type { ExerciseSet, MacroTargets, AppData } from './types'
export type Source = 'Hevy' | 'Cronometer' | 'Withings' | 'Apple Health'
export interface Measurement {
  sleepMinutes?: number
  screenMinutes?: number
  fastMinutes?: number
  kg?: number
  fatKg?: number
  muscleKg?: number
  boneKg?: number
  waterKg?: number
  activeKcal?: number
  exerciseMinutes?: number
  standHours?: number
}
export interface Draft {
  date: string
  source: Source
  sets?: ExerciseSet[]
  food?: MacroTargets
  metrics?: Measurement
}

function table(text: string): string[][] {
  const delimiter = text.split('\n')[0].includes(';') ? ';' : ','
  const rows: string[][] = []
  let row: string[] = [],
    field = '',
    quoted = false
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? '\n'
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && (c === delimiter || c === '\n')) {
      row.push(field.trim())
      field = ''
      if (c === '\n') {
        if (row.some(Boolean)) rows.push(row)
        row = []
      }
    } else field += c
  }
  if (quoted) throw Error('Incomplete CSV')
  return rows
}
function day(raw: string): string {
  for (const [v, pattern] of [
    [raw.slice(0, 10), 'yyyy-MM-dd'],
    [raw.split(' ').slice(0, 3).join(' '), 'd MMM yyyy'],
    [raw.split(' ')[0], 'M/d/yyyy']
  ]) {
    const d = parse(v, pattern, new Date())
    if (isValid(d)) return format(d, 'yyyy-MM-dd')
  }
  return ''
}
const numeric = (s: string): number | undefined => {
  const n = Number(s.replace(',', '.'))
  return s && Number.isFinite(n) && n >= 0 && n < 100000 ? n : undefined
}
export function readCsv(text: string, source: Source): { drafts: Draft[]; skipped: number } {
  const [header, ...rows] = table(text)
  if (!header) throw Error('Empty file')
  const keys = header.map((x) => x.toLowerCase().replace(/[^a-z0-9]/g, ''))
  const groups = new Map<string, Draft>()
  const stamps = new Map<string, string>()
  let skipped = 0
  for (const row of rows) {
    const get = (...names: string[]): string => row[keys.findIndex((k) => names.includes(k))] ?? ''
    const stamp = get('date', 'day', 'starttime', 'datetime')
    const date = day(stamp)
    if (!date) {
      skipped++
      continue
    }
    const draft: Draft = groups.get(date) ?? { source, date }
    if (source === 'Hevy') {
      const name = get('exercisetitle', 'exercise'),
        reps = numeric(get('reps'))
      const pounds = keys.includes('weightlbs') || keys.includes('weightlb')
      const load = get('weightkg', 'weightlbs', 'weightlb')
      const weight = numeric(load)
      if (
        !name ||
        !reps ||
        !Number.isInteger(reps) ||
        (!pounds && !keys.includes('weightkg')) ||
        (load && weight === undefined)
      ) {
        skipped++
        continue
      }
      draft.sets ??= []
      draft.sets.push({
        name,
        reps,
        unit: pounds ? 'lb' : 'kg',
        weight: weight ?? 0,
        id: 'hevy-' + date + '-' + draft.sets.length
      })
    } else if (source === 'Cronometer') {
      const calories = numeric(get('energykcal', 'calories', 'calorieskcal')),
        protein = numeric(get('proteing', 'protein')),
        carbs = numeric(get('carbsg', 'carbohydratesg', 'totalcarbsg', 'carbs')),
        fat = numeric(get('fatg', 'fat'))
      if (
        calories === undefined ||
        protein === undefined ||
        carbs === undefined ||
        fat === undefined
      ) {
        skipped++
        continue
      }
      if (draft.food) throw Error('Multiple rows for one day. Choose the Daily Nutrition export.')
      draft.food = { calories, protein, carbs, fat }
    } else if (source === 'Withings') {
      const kg = numeric(get('weightkg'))
      if (!kg) {
        skipped++
        continue
      }
      if ((stamps.get(date) ?? '') > stamp) continue
      stamps.set(date, stamp)
      draft.metrics = {
        kg,
        fatKg: numeric(get('fatmasskg')),
        muscleKg: numeric(get('musclemasskg')),
        waterKg: numeric(get('hydrationkg', 'watermasskg')),
        boneKg: numeric(get('bonemasskg'))
      }
    } else throw Error('Use Apple Health export.xml')
    groups.set(date, draft)
  }
  return { drafts: [...groups.values()], skipped }
}

// Merge overlapping sleep stages across devices. Attribute each sleep session to its wake date.
function sleepTotals(intervals: [number, number, string][]): Map<string, number> {
  const totals = new Map<string, number>()
  let end = 0,
    wake = '',
    elapsed = 0
  const finish = (): void => {
    if (wake) totals.set(wake, (totals.get(wake) ?? 0) + elapsed)
  }
  for (const [start, stop, date] of intervals.sort((a, b) => a[0] - b[0])) {
    if (start > end + 3 * 3600000) {
      finish()
      elapsed = 0
    }
    if (stop > end) {
      elapsed += stop - Math.max(start, end)
      end = stop
      wake = date
    }
  }
  finish()
  return totals
}
// Stream activity and asleep intervals only. Never load the full Health archive into memory.
export async function readHealth(file: File): Promise<Draft[]> {
  const reader = file.stream().pipeThrough(new TextDecoderStream()).getReader()
  const groups = new Map<string, Draft>()
  const intervals: [number, number, string][] = []
  let tail = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = tail + value
    for (const m of chunk.matchAll(
      /<Record\s+([^>]*?type="HKCategoryTypeIdentifierSleepAnalysis"[^>]*)>/g
    )) {
      const attr = (name: string): string =>
        m[1].match(new RegExp('(?:^|\\s)' + name + '="([^"]+)"'))?.[1] ?? ''
      if (!/^HKCategoryValueSleepAnalysisAsleep(?:Core|Deep|REM|Unspecified)?$/.test(attr('value')))
        continue
      const timestamp = (s: string): number =>
        Date.parse(s.replace(' ', 'T').replace(/ ([+-]\d\d)(\d\d)$/, '$1:$2'))
      const raw = attr('endDate'),
        start = timestamp(attr('startDate')),
        stop = timestamp(raw)
      if (stop > start && stop - start <= 86400000 && /^\d{4}-\d{2}-\d{2}/.test(raw))
        intervals.push([start, stop, raw.slice(0, 10)])
    }
    for (const m of chunk.matchAll(/<ActivitySummary\s+([^>]+)>/g)) {
      const attr = (key: string): string =>
        m[1].match(new RegExp('(?:^|\\s)' + key + '="([^"]*)"'))?.[1] ?? ''
      const date = day(attr('dateComponents')),
        energy = numeric(attr('activeEnergyBurned'))
      const unit = attr('activeEnergyBurnedUnit')
      if (!date || energy === undefined || !['kcal', 'kJ', 'Cal'].includes(unit)) continue
      groups.set(date, {
        source: 'Apple Health',
        date,
        metrics: {
          activeKcal: Math.round(unit === 'kJ' ? energy / 4.184 : energy),
          exerciseMinutes: numeric(attr('appleExerciseTime')),
          standHours: numeric(attr('appleStandHours'))
        }
      })
    }
    tail = chunk.slice(Math.max(chunk.lastIndexOf('>') + 1, chunk.length - 4096))
  }
  for (const [date, ms] of sleepTotals(intervals)) {
    const minutes = Math.round(ms / 60000)
    if (minutes < 1 || minutes > 1440) continue
    groups.set('sleep' + date, { date, source: 'Apple Health', metrics: { sleepMinutes: minutes } })
  }
  return [...groups.values()]
}
export function conflict(data: AppData, d: Draft): boolean {
  if (d.food) return !!data.nutrition[d.date]?.length
  if (d.sets) return !!data.workoutMeta[d.date]?.sets?.length
  const old = data.measurements?.[d.date]
  return Object.entries(d.metrics ?? {}).every(
    ([key, value]) => value === undefined || old?.[key as keyof Measurement] !== undefined
  )
}
export function mergeDrafts(data: AppData, rows: Draft[]): AppData {
  const result = {
    ...data,
    nutrition: { ...data.nutrition },
    workoutMeta: { ...data.workoutMeta },
    measurements: { ...data.measurements }
  }
  for (const d of rows) {
    if (conflict(result, d)) continue
    if (d.food)
      result.nutrition[d.date] = [
        { ...d.food, name: 'Cronometer daily total', id: 'crono-' + d.date, source: 'Cronometer' }
      ]
    else if (d.sets) result.workoutMeta[d.date] = { ...result.workoutMeta[d.date], sets: d.sets }
    else {
      const record = { ...result.measurements[d.date] }
      for (const [key, value] of Object.entries(d.metrics ?? {}))
        if (value !== undefined) record[key as keyof Measurement] ??= value
      result.measurements[d.date] = record
    }
  }
  return result
}
