import { useMemo, useState } from 'react'
import { differenceInCalendarDays } from 'date-fns'
import { useStore } from '../store'
import { useProjection, useToday } from '../hooks'
import { fmtLong, fromISO } from '../lib/dates'
import { project } from '../lib/pace'
import { Card, Button, Label } from './ui'

export function PacePreview(): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const now = useToday()
  const baseline = useProjection()
  const s = data.settings
  const [hours, setHours] = useState(s.weeklyHours)
  const [days, setDays] = useState(s.studyDaysPerWeek)
  const [goal, setGoal] = useState(s.targetFinish ?? '')
  const proposed = useMemo(
    () =>
      project(
        { ...data, settings: { ...data.settings, weeklyHours: hours, studyDaysPerWeek: days } },
        now
      ),
    [data, now, hours, days]
  )
  const shift = differenceInCalendarDays(proposed.finish, baseline.finish)
  const gap = goal ? differenceInCalendarDays(proposed.finish, fromISO(goal)) : null
  const earned = baseline.earnedCus + s.cusBefore
  const changed =
    hours !== s.weeklyHours || days !== s.studyDaysPerWeek || goal !== (s.targetFinish ?? '')
  return (
    <Card className="mb-5 bg-linear-to-br from-[#12221e] to-[#0c1010] p-5">
      <div className="grid grid-cols-3 gap-5">
        <div>
          <Label>Degree progress</Label>
          <p className="text-xl">
            {earned} / {s.totalCus} CU
          </p>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="bg-mist"
              style={{ width: (100 * s.cusBefore) / Math.max(1, s.totalCus) + '%' }}
            />
            <div
              className="bg-moss-400"
              style={{ width: (100 * baseline.earnedCus) / Math.max(1, s.totalCus) + '%' }}
            />
          </div>
          <div className="mt-2 text-xs text-mist">
            {s.cusBefore} prior · {baseline.earnedCus} passed here
          </div>
        </div>
        <div>
          <Label>Current forecast</Label>
          <p className="text-xl">{fmtLong(baseline.finish)}</p>
          <p className="mt-2 text-xs text-mist">
            {s.weeklyHours} hours · {s.studyDaysPerWeek} days a week
          </p>
        </div>
        <div>
          <Label>Preview</Label>
          <p className="text-xl text-moss-300">{fmtLong(proposed.finish)}</p>
          <p className="mt-2 text-xs text-sage-200">
            {shift
              ? Math.abs(shift) + ' days ' + (shift > 0 ? 'later' : 'earlier')
              : 'Same finish date'}{' '}
            · {(hours / days).toFixed(1)} h/day
          </p>
        </div>
      </div>
      <details className="mt-4 text-sm">
        <summary className="text-owl">Adjust schedule</summary>
        <div className="mt-5 grid grid-cols-3 items-end gap-5 border-t border-white/10 pt-4 text-xs">
          <label>
            Weekly hours · {hours}
            <input
              className="mt-3 block w-full accent-moss-300"
              type="range"
              min={10}
              max={70}
              value={hours}
              onChange={(e) => setHours(+e.target.value)}
            />
          </label>
          <label>
            Study days · {days}
            <input
              className="mt-3 block w-full accent-moss-300"
              type="range"
              min={4}
              max={7}
              value={days}
              onChange={(e) => setDays(+e.target.value)}
            />
          </label>
          <label>
            Target finish
            <input
              className="field mt-1 block w-full"
              type="date"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-sage-200">
          <span>
            {gap === null
              ? 'Adjust the sliders to preview a schedule.'
              : gap === 0
                ? 'On target'
                : Math.abs(gap) + ' days ' + (gap > 0 ? 'past target' : 'before target')}
          </span>
          {changed && (
            <div className="flex gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  setHours(s.weeklyHours)
                  setDays(s.studyDaysPerWeek)
                  setGoal(s.targetFinish ?? '')
                }}
              >
                Discard
              </Button>
              <Button
                variant="primary"
                onClick={() =>
                  updateSettings({
                    weeklyHours: hours,
                    studyDaysPerWeek: days,
                    targetFinish: goal || undefined
                  })
                }
              >
                Apply schedule
              </Button>
            </div>
          )}
        </div>
      </details>
    </Card>
  )
}
