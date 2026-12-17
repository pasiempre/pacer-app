const { test, beforeEach, afterEach } = require('node:test')
const assert = require('node:assert/strict')
const ts = require('typescript')
const fs = require('node:fs')
// Compile only imported app modules in memory. Real Electron data is never opened.
require.extensions['.ts'] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText,
    file
  )
const { useStore: store } = require('../src/renderer/src/store.ts')
const { seedData } = require('../src/renderer/src/lib/seed.ts')
const { muted, period } = require('../src/renderer/src/lib/tracking.ts')
const { computeAlerts } = require('../src/renderer/src/lib/alerts.ts')
const { project } = require('../src/renderer/src/lib/pace.ts')
const { summarizeHours } = require('../src/renderer/src/lib/hours.ts')
const { parseNutrition, parseWorkout } = require('../src/renderer/src/lib/parse.ts')
const state = store.getState
const original = Date.now
let time, saved, legacy, writes
beforeEach(() => {
  store.setState(store.getInitialState(), true)
  time = original()
  Date.now = () => time
  saved = seedData()
  legacy = null
  writes = []
  global.localStorage = {
    getItem: () => legacy,
    removeItem: () => {
      legacy = null
    }
  }
  global.window = {
    api: {
      notify: () => undefined,
      windowMode: async () => 'normal',
      setWindowMode: () => undefined,
      loadData: async () => saved,
      saveData: async (data) => {
        writes.push(structuredClone(data))
      }
    }
  }
})
afterEach(() => {
  Date.now = original
})
test('missing file starts a clean plan', async () => {
  saved = null
  await state().load()
  assert.equal(state().loaded, true)
  assert.equal(state().data.sessions.length, 0)
})
test('unreadable file never seeds or writes', async () => {
  window.api.loadData = async () => {
    throw Error('unreadable')
  }
  await state().load()
  assert.ok(state().loadError)
  assert.equal(writes.length, 0)
})
test('unsupported or invalid records block saves', async () => {
  for (const bad of [
    { version: 2 },
    { ...seedData(), sessions: [{}] },
    { ...seedData(), courses: null }
  ]) {
    saved = bad
    await state().load()
    assert.ok(state().loadError)
    assert.equal(writes.length, 0)
  }
})
test('course and kind survive preference changes and pause', async () => {
  await state().load()
  const [a, b] = state().data.courses
  state().startCourse(a.code)
  state().startCourse(b.code)
  assert.equal(state().data.courses[1].phase, 'not_started')
  state().switchFocusKind('review')
  state().startTimer()
  time += 91000
  state().updateSettings({ focusMinutes: 90 })
  state().pauseTimer()
  time += 600000
  state().passCourse(a.code)
  state().startCourse(b.code)
  state().resumeTimer()
  time += 29000
  state().switchFocusKind('focus')
  assert.equal(state().timer.status, 'idle')
  assert.deepEqual(
    state().data.sessions.map((x) => [x.minutes, x.kind, x.code]),
    [
      [1, 'review', a.code],
      [1, 'review', a.code]
    ]
  )
})
test('timer and elapsed log persist together without double counting after restart', async () => {
  await state().load()
  state().startTimer()
  time += 63000
  state().pauseTimer()
  await Promise.resolve()
  saved = writes.at(-1)
  assert.equal(saved.runningBlock.loggedMs, 60000)
  assert.equal(saved.sessions.length, 1)
  store.setState(store.getInitialState(), true)
  await state().load()
  state().stopTimer()
  assert.equal(state().data.sessions.length, 1)
})
test('legacy timer restores and reset clears it', async () => {
  legacy = JSON.stringify({
    remainingMs: 120000,
    mode: 'focus',
    loggedMs: 0,
    status: 'paused',
    code: null
  })
  await state().load()
  assert.equal(state().timer.durationMs, 3000000)
  state().resetPlan()
  await Promise.resolve()
  assert.equal(writes.at(-1).runningBlock.status, 'idle')
  assert.equal(writes.at(-1).sessions.length, 0)
})
test('automatic break does not create a breathing session', async () => {
  await state().load()
  state().startTimer()
  time += 3000000
  state().tickTimer()
  time += 600000
  state().tickTimer()
  assert.equal(state().data.sessions[0].minutes, 50)
  assert.equal(state().data.breathing.length, 0)
})
test('explicit recharge logs only breathing', async () => {
  await state().load()
  state().switchFocusKind('recharge')
  state().toggleTimer()
  time += 120000
  state().stopTimer()
  assert.equal(state().data.breathing[0].minutes, 2)
  assert.equal(state().data.sessions.length, 0)
})
test('rest day suppresses behind alert', () => {
  const hours = {
    ...summarizeHours(saved, new Date()),
    weekExpectedSoFar: 30,
    todayTarget: 0,
    isRestDay: true
  }
  assert.equal(
    computeAlerts(saved, project(saved), hours).some((x) => x.key.startsWith('hours-behind')),
    false
  )
})
test('overnight quiet hours end on the boundary', () => {
  const settings = { quietStart: 22, quietEnd: 7 }
  assert.deepEqual(
    [22, 0, 6, 7, 15].map((h) => muted(settings, false, h)),
    [true, true, true, false, false]
  )
})
test('rolling coverage counts duration-only days, excludes outside period', () => {
  saved.workoutMeta = { '2026-12-01': { minutes: 20 }, '2026-12-08': { minutes: 10 } }
  saved.nutrition = { '2026-12-08': [{ calories: 100 }, { calories: 20 }] }
  const summary = period(saved, new Date(2026, 11, 8), 7)
  assert.equal(summary.workouts, 1)
  assert.equal(summary.calories, 120)
  assert.equal(summary.meals, 1)
})
test('OCR parses workout clocks, units and grouped calories', () => {
  assert.equal(parseWorkout('Duration 1:23:45').minutes, 83)
  assert.equal(parseWorkout('1 hr 20 min Active Calories 320').minutes, 80)
  assert.equal(parseWorkout('45 min 320 kcal').minutes, 45)
  assert.equal(parseNutrition('Calories 1,234 Protein 15g').calories, 1234)
})
test('recovery starts idle and preserves the chosen history', async () => {
  const backup = seedData()
  backup.sessions = [{ id: 's', code: null, date: '2026-12-01', minutes: 25, source: 'manual' }]
  backup.runningBlock = { status: 'paused', remainingMs: 1000 }
  window.api.recoverData = async () => backup
  await state().load(true)
  assert.equal(state().timer.status, 'idle')
  assert.equal(state().data.sessions[0].id, 's')
})
test('failed save can retry without dropping edits', async () => {
  const save = window.api.saveData
  window.api.saveData = async () => {
    throw Error('disk unavailable')
  }
  await state().load()
  await new Promise(setImmediate)
  assert.equal(state().saveError, true)
  window.api.saveData = save
  state().logMinutes(null, 10, 'manual')
  await new Promise(setImmediate)
  assert.equal(state().saveError, false)
  assert.equal(writes.at(-1).sessions[0].minutes, 10)
})
test('out of order start projects working course before queued courses', () => {
  saved.courses[2].phase = 'studying'
  const plan = project(saved)
  assert.ok(plan.items[saved.courses[2].code].end <= plan.items[saved.courses[0].code].start)
})
test('pause and resume count as one block in insights', async () => {
  await state().load()
  state().startTimer()
  time += 60000
  state().pauseTimer()
  state().resumeTimer()
  time += 60000
  state().stopTimer()
  const { weekInsights } = require('../src/renderer/src/lib/insights.ts')
  const w = weekInsights(state().data, new Date(new Date().setHours(0, 0, 0, 0)), new Date())
  assert.equal(w.focusBlocks, 1)
})
test('numeric energy before unit does not take next macro', () => {
  assert.equal(parseNutrition('1,420 kcal Protein 110g').calories, 1420)
  assert.equal(parseWorkout('45 min 320 kcal').calories, 320)
})
const { activityDays, aggregate, exerciseHistory } = require('../src/renderer/src/lib/activity.ts')
test('chart distinguishes missing logs from zero and averages only recorded dates', () => {
  saved.nutrition = {
    '2026-12-05': [{ calories: 0 }],
    '2026-12-07': [{ calories: 600 }, { calories: 200 }]
  }
  saved.workouts = { '2026-12-06': ['Chest'] }
  const days = activityDays(saved, new Date(2026, 11, 7), 7)
  assert.equal(days[0].iso, '2026-12-01')
  assert.equal(days[5].training, 1)
  assert.equal(days[5].minutes, null)
  assert.equal(days[4].calories, 0)
  assert.equal(aggregate(days, 'calories', true), 400)
  assert.equal(aggregate(days, 'sets', false), null)
})
test('exercise chart groups same-day sets, keeps units separate and honors cutoff', () => {
  const row = { name: 'Squat', weight: 80, reps: 5, unit: 'kg' }
  saved.workoutMeta = {
    '2026-12-05': {
      sets: [row, { ...row, name: 'squat ', weight: 90 }, { ...row, weight: 160, unit: 'lb' }]
    },
    '2026-12-06': { sets: [row] }
  }
  const h = exerciseHistory(saved, '2026-12-05')
  assert.deepEqual(h.get('Squat · kg'), [{ iso: '2026-12-05', best: 90, reps: 10, volume: 850 }])
  assert.equal(h.get('Squat · lb')[0].best, 160)
})
const { studyWeek, journal } = require('../src/renderer/src/lib/planning.ts')
test('weekly preview reserves logged minutes and existing plans and skips rest days', () => {
  saved.settings.weeklyHours = 10
  saved.settings.restDays = ['2026-12-04']
  saved.settings.plans = { '2026-11-30': 300, '2026-12-03': 120 }
  saved.sessions = [
    { date: '2026-11-30', minutes: 100 },
    { date: '2026-12-02', minutes: 20 }
  ]
  const week = studyWeek(saved, new Date(2026, 11, 2), '2026-12-02')
  assert.deepEqual(
    week.map((d) => d.suggested ?? 0),
    [0, 0, 140, 0, 0, 120, 120]
  )
  assert.equal(Object.keys(saved.settings.plans).length, 2)
})
test('short block preserves preferences and logs only the chosen duration', async () => {
  await state().load()
  state().startTimer('focus', 15)
  assert.equal(state().timer.durationMs, 900000)
  assert.equal(state().data.settings.focusMinutes, 50)
  time += 900000
  state().tickTimer()
  assert.equal(state().data.sessions[0].minutes, 15)
})
test('saved plans set daily targets and respect rest', () => {
  saved.settings.plans = { '2026-12-08': 90 }
  const today = new Date(2026, 11, 8)
  assert.equal(summarizeHours(saved, today).todayTarget, 1.5)
  saved.settings.restDays = ['2026-12-08']
  assert.equal(summarizeHours(saved, today).todayTarget, 0)
})
test('journal joins notes and page history without fabricating study records', () => {
  saved.settings.journal = [{ date: '2026-12-08', id: 'n', text: 'Good day' }]
  saved.books = [{ id: 'b', title: 'Example', page: 25, readingLog: { '2026-12-09': 5 } }]
  saved.workoutMeta = { '2026-12-07': { note: 'Legs' } }
  assert.deepEqual(
    journal(saved).map((x) => x.kind),
    ['Reading', 'Note', 'Training']
  )
  assert.equal(saved.sessions.length, 0)
})
test('planner caps new hours without moving a marked rest day or an explicit plan', () => {
  saved.settings.weeklyHours = 40
  saved.settings.restDays = ['2026-12-05']
  saved.settings.plans = { '2026-12-05': 200, '2026-12-04': 60 }
  const days = studyWeek(saved, new Date(2026, 11, 4), '2026-12-04', 120)
  assert.equal(days[4].suggested, undefined)
  assert.equal(days[5].suggested, undefined)
  assert.equal(days[6].suggested, 120)
  assert.equal(days[5].planned, 200)
})
test('post-block check-in points at the last saved segment and clears on a new block', async () => {
  await state().load()
  state().startTimer('focus', 15)
  time += 900000
  state().tickTimer()
  assert.equal(state().checkInId, state().data.sessions.at(-1).id)
  state().startTimer()
  assert.equal(state().checkInId, undefined)
})
const { readCsv, readHealth, mergeDrafts } = require('../src/renderer/src/lib/imports.ts')
test('Hevy CSV groups quoted exercise names and protects existing sets', () => {
  const { drafts } = readCsv(
    'start_time,exercise_title,weight_kg,reps\n12 Dec 2026 09:00,"Curl, seated",15,8\n12 Dec 2026 09:05,Curl,10,9',
    'Hevy'
  )
  const data = mergeDrafts(saved, drafts)
  assert.equal(mergeDrafts(data, drafts).workoutMeta['2026-12-12'].sets.length, 2)
})
test('Cronometer daily totals are separate from Apple active energy and Withings readings', async () => {
  const food = readCsv(
    'Date,Energy (kcal),Protein (g),Carbs (g),Fat (g)\n2026-12-12,2100,100,250,70',
    'Cronometer'
  )
  const scale = readCsv(
    'Date,Weight (kg),Fat mass (kg)\n2026-12-12 08:00,85,15\n2026-12-12 07:00,86,15',
    'Withings'
  )
  const watch = await readHealth(
    new Blob([
      '<ActivitySummary dateComponents="2026-12-12" activeEnergyBurned="500" activeEnergyBurnedUnit="kcal" appleStandHours="8"/>'
    ])
  )
  const d = mergeDrafts(saved, [...scale.drafts, ...watch, ...food.drafts])
  assert.equal(d.measurements['2026-12-12'].kg, 85)
  assert.equal(d.measurements['2026-12-12'].activeKcal, 500)
  assert.equal(d.nutrition['2026-12-12'][0].calories, 2100)
})
test('live study hours only add uncommitted focus seconds, including after pause', () => {
  const { liveHours, liveLabel } = require('../src/renderer/src/lib/hours.ts')
  const base = { todayHours: 1, weekHours: 4, todayTarget: 2, weekTarget: 5 }
  const timer = { durationMs: 3000000, loggedMs: 60000, status: 'running', mode: 'focus' }
  const h = liveHours(base, timer, 2878000)
  assert.equal(liveLabel(h.todayHours), '01:01:02')
  assert.equal(liveLabel(h.weekHours), '04:01:02')
  assert.equal(
    liveLabel(liveHours(base, { ...timer, status: 'paused' }, 2938000).todayHours),
    '01:00:02'
  )
  assert.equal(liveHours(base, { ...timer, mode: 'break' }, 0), base)
  assert.equal(liveHours(base, { ...timer, status: 'idle' }, 0), base)
})
test('sleep stages merge across midnight and overlapping devices without counting awake or in-bed time', async () => {
  const stage = (kind, start, end) =>
    '<Record type="HKCategoryTypeIdentifierSleepAnalysis" value="HKCategoryValueSleepAnalysis' +
    kind +
    '" startDate="2026-12-' +
    start +
    ':00 -0600" endDate="2026-12-' +
    end +
    ':00 -0600"/>'
  const list = [
    stage('InBed', '11 20:00', '12 08:00'),
    stage('AsleepCore', '11 23:00', '11 23:45'),
    stage('AsleepDeep', '11 23:45', '12 02:00'),
    stage('AsleepUnspecified', '11 23:30', '12 02:00'),
    stage('Awake', '12 02:00', '12 02:20'),
    stage('AsleepREM', '12 02:20', '12 03:00')
  ]
  const rows = await readHealth(new Blob([' '.repeat(65500), ...list]))
  assert.deepEqual(rows, [
    { date: '2026-12-12', source: 'Apple Health', metrics: { sleepMinutes: 220 } }
  ])
  saved.measurements = { '2026-12-12': { activeKcal: 421, fastMinutes: 840 } }
  const merged = mergeDrafts(saved, rows)
  assert.deepEqual(merged.measurements['2026-12-12'], {
    activeKcal: 421,
    fastMinutes: 840,
    sleepMinutes: 220
  })
  merged.measurements['2026-12-12'].sleepMinutes = 300
  assert.equal(mergeDrafts(merged, rows).measurements['2026-12-12'].sleepMinutes, 300)
})
test('daily report OCR accepts labeled durations without reading clock times as totals', () => {
  const { detectDuration, parseDuration } = require('../src/renderer/src/lib/durations.ts')
  assert.equal(detectDuration('Screen Time 4h 12m'), 'screenMinutes')
  assert.equal(parseDuration('10:18 Screen Time 4h 12m'), 252)
  assert.equal(parseDuration('Time Asleep 7 hr 49 min'), 469)
  assert.equal(parseDuration('Fast ended 14h'), 840)
  assert.equal(parseDuration('09:20'), undefined)
})

const { patternDays, metricSummary, studySplit } = require('../src/renderer/src/lib/patterns.ts')
test('daily patterns align phone, watch and reading while preserving recorded zeroes', () => {
  const day = '2026-12-12'
  saved.measurements = {
    [day]: { screenMinutes: 0, sleepMinutes: 385, activeKcal: 450, fastMinutes: 710 }
  }
  saved.books = [{ readingLog: { [day]: 9 } }, { readingLog: { [day]: 4 } }]
  saved.workoutMeta = { [day]: { calories: 240, minutes: 55 } }
  saved.nutrition = { [day]: [{ calories: 1230 }] }
  const days = patternDays(saved, new Date(2026, 11, 12), 7)
  const last = days.at(-1)
  assert.equal(last.reading, 13)
  assert.equal(last.calories, 1230)
  assert.equal(last.activeKcal, 450)
  assert.equal(last.fast, 710)
  assert.equal(last.training, 1)
  assert.equal(metricSummary(days, 'sleep').value, 385)
  assert.equal(metricSummary(days, 'screen').value, 0)
  assert.equal(metricSummary(days, 'screen').count, 1)
  assert.equal(metricSummary(days.slice(0, -1), 'screen').value, null)
})
test('paired comparisons exclude unlogged dates and require three observations per side', () => {
  const days = [1, 2, 3, 4, 5, 6].map((i) => ({
    study: i * 10,
    sleep: 300 + i * 20,
    training: i > 3 ? 1 : null
  }))
  const result = studySplit(
    [...days, { study: null, sleep: 500 }, { study: 120, sleep: null }],
    'sleep'
  )
  assert.equal(result.ready, true)
  assert.deepEqual(result.groups, [
    { count: 3, minutes: 20 },
    { count: 3, minutes: 50 }
  ])
  assert.equal(studySplit(days, 'training').ready, true)
  assert.equal(studySplit(days.slice(0, -1), 'sleep').ready, false)
  assert.equal(
    studySplit(
      days.map((d) => ({ ...d, sleep: 420 })),
      'sleep'
    ).ready,
    false
  )
})

const {
  suggestedType,
  scalarValue,
  screenshotDate
} = require('../src/renderer/src/lib/screenshots.ts')
test('screenshot drafts distinguish daily activity from workout, sleep and food', () => {
  assert.equal(suggestedType('Move 520/640 CAL', false), 'activeKcal')
  assert.equal(scalarValue('Move 520/640 CAL', 'activeKcal'), 520)
  assert.equal(suggestedType('Workout Time 00:37:00 Active Calories 220', false), 'Workout')
  assert.equal(suggestedType('Screen Time 4h 16m', true), 'screenMinutes')
  assert.equal(suggestedType('Time Asleep 7 hr 45 min', true), 'sleepMinutes')
  assert.equal(suggestedType('Cronometer 1760 kcal', true), 'Food')
  assert.equal(suggestedType('Withings 184lbs', false), 'kg')
  assert.equal(scalarValue('Weight 184lbs', 'kg'), 83.46)
  assert.equal(screenshotDate('Yesterday', new Date(2026, 11, 1)), '2026-11-30')
  assert.equal(screenshotDate('2026-02-30', new Date(2026, 11, 1)), '2026-12-01')
})
test('exports can complete existing screenshot totals without overwriting them', () => {
  const date = '2026-12-11'
  saved.measurements = { [date]: { kg: 71, activeKcal: 0, screenMinutes: 14 } }
  const merged = mergeDrafts(saved, [
    { date, source: 'Withings', metrics: { kg: 72, fatKg: 10 } },
    { date, source: 'Apple Health', metrics: { activeKcal: 50, standHours: 10 } }
  ])
  assert.deepEqual(merged.measurements[date], {
    kg: 71,
    fatKg: 10,
    activeKcal: 0,
    standHours: 10,
    screenMinutes: 14
  })
})
test('duration OCR prefers the labeled result over other numbers and clock times', () => {
  const { parseDuration } = require('../src/renderer/src/lib/durations.ts')
  assert.equal(parseDuration('Time in bed 9h 42m\nTime asleep 7h 38m', 'sleepMinutes'), 458)
  assert.equal(parseDuration('10:27\nFasting time 15:17:01', 'fastMinutes'), 917)
  assert.equal(parseDuration('12m social\nTotal screen time 4h 10m', 'screenMinutes'), 250)
})
