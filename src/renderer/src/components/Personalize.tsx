import { useState } from 'react'
import { useStore } from '../store'
import { SoundMenu } from './SoundMenu'

import type { Settings } from '../lib/types'
import { Card, Label } from './ui'

export function Personalize(): React.JSX.Element {
  const {
    data: { settings: s },
    updateSettings
  } = useStore()
  const [message, setMessage] = useState('')

  const hidden = s.hideCards ?? []
  const change = (patch: Partial<Settings>): void => updateSettings(patch)
  return (
    <Card className="p-6">
      <Label>Personalize</Label>
      <div className="log">
        <details>
          <summary>Today cards and weekly goals</summary>
          {['Training', 'Nutrition', 'Books'].map((k) => (
            <label key={k}>
              {k}
              <input
                type="checkbox"
                checked={!hidden.includes(k)}
                onChange={(e) =>
                  change({
                    hideCards: e.target.checked ? hidden.filter((x) => x !== k) : [...hidden, k]
                  })
                }
              />
            </label>
          ))}
          {(['workoutGoal', 'breathGoal'] as const).map((k) => (
            <label key={k}>
              {k === 'workoutGoal' ? 'Training days' : 'Breathing minutes'}
              <input
                type="number"
                min={0}
                max={k === 'workoutGoal' ? 7 : 10080}
                value={s[k] ?? 0}
                onChange={(e) => {
                  if (e.target.validity.valid) change({ [k]: Number(e.target.value) })
                }}
              />
            </label>
          ))}
          <p>Set a goal to zero to hide it.</p>
        </details>
        <details>
          <summary>Phone screenshots · {s.inbox ? 'On' : 'Off'}</summary>
          <p>
            On your phone, save a PNG or JPEG to iCloud Drive → WGU Pacer → Inbox. Today checks this
            folder every minute while open. Review the date and values before saving. Images remain
            in iCloud. Recognition runs on this Mac with Tesseract.
          </p>
          <button
            onClick={async () => {
              const ok = await window.api.inboxOpen().catch(() => false)
              if (ok) change({ inbox: true })
              setMessage(
                ok
                  ? 'Open Today to review drafts.'
                  : 'Check iCloud Drive and local Tesseract availability.'
              )
            }}
          >
            {s.inbox ? 'Show folder' : 'Enable and open folder'}
          </button>
          {s.inbox && (
            <button
              onClick={() => {
                change({ inbox: false })
                setMessage('')
              }}
            >
              Stop checking
            </button>
          )}
          <p role="status">{message}</p>
        </details>
      </div>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span>Sound scenes · {s.scenes?.length ?? 0} saved</span>
        <SoundMenu />
      </div>
    </Card>
  )
}
