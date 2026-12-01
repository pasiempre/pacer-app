import { useState } from 'react'
import { Download, FolderOpen } from 'lucide-react'
import { useStore } from '../store'
import { useProjection } from '../hooks'
import { seedData } from '../lib/seed'
import { Button, Card, Label } from '../components/ui'

function Slider({
  label,
  value,
  min,
  max,
  unit,
  onChange
}: {
  label: string
  value: number
  min: number
  max: number
  unit: string
  onChange: (v: number) => void
}): React.JSX.Element {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-sm text-sage-200">{label}</span>
        <span className="font-display text-xl font-light text-sage-100">
          {value}
          <span className="ml-1 text-xs text-fog">{unit}</span>
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-moss-400)]"
      />
    </div>
  )
}

export function SettingsView(): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const p = useProjection()
  const s = data.settings
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="mx-auto max-w-[760px] px-10 pt-12 pb-16">
      <h1 className="mb-8 font-display text-4xl font-light text-sage-100">Settings</h1>

      <div className="flex flex-col gap-6">
        <Card className="space-y-6 p-6">
          <Label>Study rhythm</Label>
          <Slider
            label="Hours per week"
            value={s.weeklyHours}
            min={10}
            max={70}
            unit="hrs"
            onChange={(v) => updateSettings({ weeklyHours: v })}
          />
          <Slider
            label="Study days per week"
            value={s.studyDaysPerWeek}
            min={4}
            max={7}
            unit="days"
            onChange={(v) => updateSettings({ studyDaysPerWeek: v })}
          />
          <div className="text-xs text-fog">
            That&apos;s about {p.hoursPerStudyDay.toFixed(1)} hours per study day. Your pace so far
            is running at {Math.round(p.multiplier * 100)}% of budgeted time
            {p.multiplier < 0.98
              ? ' (faster than planned)'
              : p.multiplier > 1.02
                ? ' (slower than planned)'
                : ''}
            .
          </div>
        </Card>

        <Card className="grid grid-cols-3 gap-4 p-6">
          <div className="col-span-3">
            <Label>Program</Label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-fog">Pace measured from</span>
            <input
              type="date"
              value={s.programStart}
              onChange={(e) => e.target.value && updateSettings({ programStart: e.target.value })}
              className="field text-sm [color-scheme:dark]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-fog">CUs earned before</span>
            <input
              type="number"
              value={s.cusBefore}
              onChange={(e) => updateSettings({ cusBefore: Number(e.target.value) || 0 })}
              className="field text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-fog">Total CUs</span>
            <input
              type="number"
              value={s.totalCus}
              onChange={(e) => updateSettings({ totalCus: Number(e.target.value) || 0 })}
              className="field text-sm"
            />
          </label>
        </Card>

        <Card className="space-y-4 p-6">
          <Label>Your data</Label>
          <div className="text-sm text-mist">
            Everything is saved to a file on this Mac, with a daily backup kept for the last 14
            days.
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.api.revealData()}>
              <FolderOpen size={15} /> Show data file
            </Button>
            <Button onClick={() => window.api.exportData(data)}>
              <Download size={15} /> Export backup
            </Button>
            {confirmReset ? (
              <>
                <Button
                  variant="danger"
                  onClick={() => {
                    useStore.setState({ data: seedData() })
                    setConfirmReset(false)
                  }}
                >
                  Yes, erase all progress
                </Button>
                <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmReset(true)}>
                Reset to starting plan
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
