import { Personalize } from '../components/Personalize'
import { useState } from 'react'
import { Download, FolderOpen, RefreshCw } from 'lucide-react'
import { useStore } from '../store'
import { useProjection } from '../hooks'

import { fetchPlaylist, playlistId } from '../lib/youtube'
import { cx } from '../lib/cx'
import { CHRONOTYPE_LABELS } from '../lib/energy'
import { Chronotype, HomeView } from '../lib/types'

const HOME_VIEW_LABELS: Record<HomeView, string> = {
  all: 'All',
  education: 'Study',
  workouts: 'Workouts',
  nutrition: 'Nutrition',
  reading: 'Reading'
}
import { Button, Card, Label, Segmented } from '../components/ui'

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
        <span className="font-display text-xl font-bold tracking-[-0.03em] text-sage-100">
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
        className="w-full accent-white"
      />
    </div>
  )
}

function Toggle({
  label,
  hint,
  value,
  onChange
}: {
  label: string
  hint: string
  value: boolean
  onChange: (v: boolean) => void
}): React.JSX.Element {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex w-full cursor-pointer items-center justify-between text-left"
    >
      <div>
        <div className="text-sm text-sage-200">{label}</div>
        <div className="text-xs text-fog">{hint}</div>
      </div>
      <div
        className={cx(
          'relative h-6 w-11 rounded-full transition-colors',
          value ? 'bg-moss-400' : 'bg-white/15'
        )}
      >
        <div
          className={cx(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all duration-300',
            value ? 'left-[22px]' : 'left-0.5'
          )}
        />
      </div>
    </button>
  )
}

function YouTubeSettings(): React.JSX.Element {
  const { data, updateYouTube } = useStore()
  const yt = data.youtube
  const [status, setStatus] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const list = playlistId(yt.playlistUrl)
  const remaining = data.courses.filter((c) => c.phase !== 'passed')

  const refresh = async (): Promise<void> => {
    if (!list || !yt.apiKey) return
    setLoading(true)
    setStatus(null)
    try {
      const videos = await fetchPlaylist(list, yt.apiKey.trim())
      updateYouTube({ videos, fetchedAt: new Date().toISOString() })
      setStatus(`Loaded ${videos.length} videos`)
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Could not load the playlist')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <Label>Study playlist</Label>
      <input
        value={yt.playlistUrl}
        onChange={(e) => updateYouTube({ playlistUrl: e.target.value })}
        placeholder="Paste your unlisted playlist link (youtube.com/playlist?list=…)"
        className="field w-full text-sm"
      />
      <div className={cx('text-xs', list ? 'text-moss-300' : 'text-fog')}>
        {list
          ? 'Playlist found. It plays inside Focus mode.'
          : 'Set the playlist to Unlisted on YouTube, then paste its link.'}
      </div>

      <div className="border-t border-white/[0.05] pt-4">
        <div className="text-sm text-sage-200">Video titles and course tags (optional)</div>
        <div className="mt-1 text-xs leading-relaxed text-fog">
          A free YouTube Data API key lets Pacer list your videos so you can tag each one to a
          course. Create one in the Google Cloud console under APIs &amp; Services, with the YouTube
          Data API v3 enabled.
        </div>
        <div className="mt-3 flex gap-2">
          <input
            value={yt.apiKey}
            onChange={(e) => updateYouTube({ apiKey: e.target.value })}
            placeholder="API key"
            type="password"
            className="field flex-1 text-sm"
          />
          <Button onClick={refresh} disabled={!list || !yt.apiKey || loading}>
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />{' '}
            {yt.videos.length ? 'Refresh' : 'Load videos'}
          </Button>
        </div>
        {status && <div className="mt-2 text-xs text-mist">{status}</div>}
      </div>

      {yt.videos.length > 0 && (
        <div className="max-h-80 space-y-1 overflow-y-auto pr-1">
          {yt.videos.map((v) => (
            <div
              key={v.id}
              className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]"
            >
              {v.thumb && (
                <img src={v.thumb} alt="" className="h-9 w-16 shrink-0 rounded-md object-cover" />
              )}
              <span className="flex-1 truncate text-xs text-sage-200">{v.title}</span>
              <select
                value={yt.tags[v.id] ?? ''}
                onChange={(e) => {
                  const tags = { ...yt.tags }
                  if (e.target.value) tags[v.id] = e.target.value
                  else delete tags[v.id]
                  updateYouTube({ tags })
                }}
                className="field w-24 py-1 text-[11px] [color-scheme:dark]"
              >
                <option value="">No tag</option>
                {remaining.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

export function SettingsView(): React.JSX.Element {
  const { data, updateSettings } = useStore()
  const p = useProjection()
  const s = data.settings
  const [confirmReset, setConfirmReset] = useState(false)

  return (
    <div className="mx-auto max-w-[760px] px-10 pt-12 pb-16">
      <h1 className="mb-8 font-display text-4xl font-bold tracking-[-0.03em] text-sage-100">
        Settings
      </h1>

      <div className="flex flex-col gap-6">
        <Card className="space-y-6 p-6">
          <Label>Desktop</Label>
          <label className="flex justify-between">
            Menu bar
            <select
              className="field"
              value={s.trayView ?? 'auto'}
              onChange={(e) => updateSettings({ trayView: e.target.value as typeof s.trayView })}
            >
              {[
                'Automatic · timer or goal',
                'Today',
                'Week',
                'Remaining today',
                'Course',
                'Icon only'
              ].map((name, i) => (
                <option
                  key={name}
                  value={['auto', 'today', 'week', 'remaining', 'course', 'icon'][i]}
                >
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-mist">
            ⌘/Ctrl + 1 full · 2 compact · 3 mini · Ctrl + Alt + Space toggles the timer
          </p>
          <label className="block">
            <input
              type="checkbox"
              checked={!!s.muteAlerts}
              onChange={(e) => updateSettings({ muteAlerts: e.target.checked })}
            />{' '}
            Mute reminders
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={!!s.muteTimers}
              onChange={(e) => updateSettings({ muteTimers: e.target.checked })}
            />{' '}
            Mute timer notifications
          </label>
          <div className="flex items-center gap-3">
            Quiet hours{' '}
            {(['quietStart', 'quietEnd'] as const).map((k) => (
              <select
                className="field"
                aria-label={k}
                key={k}
                value={s[k] ?? 0}
                onChange={(e) => updateSettings({ [k]: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>
                    {i}:00
                  </option>
                ))}
              </select>
            ))}
            {s.quietStart === s.quietEnd || !(s.quietStart || s.quietEnd) ? 'Off' : ''}
          </div>
        </Card>
        <Personalize />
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

        <Card className="space-y-6 p-6">
          <Label>Focus timer</Label>
          <Slider
            label="Focus block"
            value={s.focusMinutes}
            min={15}
            max={90}
            unit="min"
            onChange={(v) => updateSettings({ focusMinutes: v })}
          />
          <Slider
            label="Break"
            value={s.breakMinutes}
            min={3}
            max={30}
            unit="min"
            onChange={(v) => updateSettings({ breakMinutes: v })}
          />
          <div className="text-xs text-fog">
            Start or pause from anywhere with <span className="text-mist">⌃⌥Space</span>. Time logs
            to the course in progress.
          </div>
          <div>
            <div className="mb-2 text-sm text-sage-200">Your energy rhythm</div>
            <Segmented
              id="chronotype"
              stretch
              value={s.chronotype}
              onChange={(c) => updateSettings({ chronotype: c })}
              options={(Object.keys(CHRONOTYPE_LABELS) as Chronotype[]).map((c) => ({
                id: c,
                label: CHRONOTYPE_LABELS[c]
              }))}
            />
            <div className="mt-2 text-xs text-fog">
              Shifts the daily energy curve that suggests Focus, Review or Recharge.
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <Label>Today</Label>
          <div>
            <div className="mb-2 text-sm text-sage-200">Opens on</div>
            <Segmented
              id="home-default"
              stretch
              value={s.homeView}
              onChange={(v) => updateSettings({ homeView: v })}
              options={(Object.keys(HOME_VIEW_LABELS) as HomeView[]).map((v) => ({
                id: v,
                label: HOME_VIEW_LABELS[v]
              }))}
            />
            <div className="mt-2 text-xs text-fog">
              Which section the Today screen shows first — study, workouts, nutrition, or all three.
            </div>
          </div>
        </Card>

        <Card className="space-y-4 p-6">
          <Label>Mac app</Label>
          <Toggle
            label="Open at login"
            hint="Starts quietly in the menu bar when you log in."
            value={s.launchAtLogin}
            onChange={(v) => updateSettings({ launchAtLogin: v })}
          />
          <Toggle
            label="Show in Dock"
            hint="Turn off to live only in the menu bar."
            value={s.showInDock}
            onChange={(v) => updateSettings({ showInDock: v })}
          />
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm text-sage-200">Notifications</div>
              <div className="text-xs text-fog">
                Alerts arrive as macOS banners. If nothing shows, allow WGU Pacer in System Settings
                › Notifications.
              </div>
            </div>
            <Button
              onClick={() =>
                window.api.notify(
                  'D199 submitted. Keep the momentum going.',
                  'This is what a Pacer alert looks like. Click it to open the app.'
                )
              }
            >
              Send a test
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm text-sage-200">Evening check-in</div>
              <div className="text-xs text-fog">
                One nudge if today&apos;s target isn&apos;t met yet. Skipped on rest days.
              </div>
            </div>
            <select
              value={s.checkInHour ?? 'off'}
              onChange={(e) =>
                updateSettings({
                  checkInHour: e.target.value === 'off' ? null : Number(e.target.value)
                })
              }
              className="field text-sm [color-scheme:dark]"
            >
              <option value="off">Off</option>
              {[17, 18, 19, 20, 21, 22].map((h) => (
                <option key={h} value={h}>
                  {h - 12}:00 PM
                </option>
              ))}
            </select>
          </div>
          <Toggle
            label="Back up to iCloud Drive"
            hint="Copies your data to iCloud Drive › WGU Pacer at most once an hour."
            value={s.icloudBackup}
            onChange={(v) => updateSettings({ icloudBackup: v })}
          />
        </Card>

        <YouTubeSettings />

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
              min={0}
              max={s.totalCus}
              defaultValue={s.cusBefore}
              onBlur={(e) => {
                if (e.target.value && e.target.validity.valid)
                  updateSettings({ cusBefore: Number(e.target.value) })
                else e.target.value = String(s.cusBefore)
              }}
              className="field text-sm"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-fog">Total CUs</span>
            <input
              type="number"
              min={Math.max(1, s.cusBefore)}
              defaultValue={s.totalCus}
              onBlur={(e) => {
                if (e.target.value && e.target.validity.valid)
                  updateSettings({ totalCus: Number(e.target.value) })
                else e.target.value = String(s.totalCus)
              }}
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
                    useStore.getState().resetPlan()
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
