import { useEffect } from 'react'
import { useStore } from '../store'
import { ambient, layer } from './ambient'
import { breathAt } from './energy'

const files = import.meta.glob<string>('../assets/audio/*.ogg', {
  query: '?url',
  import: 'default',
  eager: true
})
for (const [path, url] of Object.entries(files)) {
  const key = path.split('/').pop()!.split('.')[0]
  ambient.recordings.set(key, url)
  layer.recordings.set(key, url)
}

export async function loadFolder(
  action: Parameters<typeof window.api.soundFolder>[0] = 'refresh'
): Promise<void> {
  try {
    const folder = await window.api.soundFolder(action)
    if (!folder) return
    for (const engine of [ambient, layer]) {
      for (const key of engine.recordings.keys())
        if (key.startsWith('local:')) engine.recordings.delete(key)
      for (const track of folder.tracks) engine.recordings.set('local:' + track.name, track.url)
      engine.onFailure = (kind) =>
        useStore.setState({
          soundError: 'Cannot play ' + kind.replace(/^local:/, '') + '. Try MP3 or WAV.'
        })
    }
    useStore.setState({ soundFolder: folder, folderError: undefined, soundError: undefined })
  } catch {
    useStore.setState({ folderError: 'Folder unavailable. Reconnect it or choose another folder.' })
  }
}
export function elapsedSeconds(): number {
  const t = useStore.getState().timer
  const remaining =
    t.status === 'running' && t.endsAt ? Math.max(0, t.endsAt - Date.now()) : t.remainingMs
  return t.status === 'idle' ? 0 : Math.max(0, t.durationMs - remaining) / 1000
}
export function useScene(): void {
  const {
    data: { settings: s },
    timer,
    studioOpen,
    soundFolder,
    focusOpen,
    windowMode,
    focusKind
  } = useStore()
  const visible = studioOpen || focusOpen || windowMode !== 'normal'
  const breathing = timer.mode === 'break' || (timer.status === 'idle' && focusKind === 'recharge')
  useEffect(() => {
    if (!useStore.getState().soundFolder) void loadFolder()
  }, [])
  const primary = breathing ? (s.breakSound ?? s.ambientSound) : s.ambientSound
  const main = s.replacements?.[primary] ?? primary
  const back = s.layer ? (s.replacements?.[s.layer] ?? s.layer) : 'off'
  const missing = (id: string): boolean => id.startsWith('local:') && !ambient.recordings.has(id)
  const sound = missing(main) ? 'off' : main
  const secondary = missing(back) ? 'off' : back
  const { ambientVolume, layerLevel, evolving, pulse, breathPattern } = s
  useEffect(() => {
    const absent = [main, back].find(missing)
    useStore.setState({
      soundError:
        absent && soundFolder
          ? 'Missing file · ' + absent.slice(6) + ' · Check your folder.'
          : undefined
    })
  }, [main, back, soundFolder])
  useEffect(() => {
    if (!visible) {
      ambient.stop()
      layer.stop()
      return
    }
    const mix = (): void => {
      const seconds = elapsedSeconds()
      const progress = timer.durationMs ? Math.min(1, (seconds * 1000) / timer.durationMs) : 0
      const ratio =
        secondary && secondary !== 'off' && secondary !== sound
          ? Math.max(0, Math.min(1, layerLevel ?? 0.25))
          : 0
      // Two slow cycles vary the blend while keeping the total gain bounded.
      const blend =
        ratio *
        (evolving !== false && !breathing ? 0.75 + 0.25 * Math.cos(progress * 4 * Math.PI) : 1)
      const envelope = breathing
        ? pulse
          ? 0.55 + 0.35 * breathAt(breathPattern, seconds).value
          : 0.75
        : 0.55 +
          0.45 * Math.min(1, seconds / 180, Math.max(0, timer.durationMs / 1000 - seconds) / 180)
      const level = (Math.min(1, Math.max(0, ambientVolume)) * envelope) / (1 + blend)
      ambient.play(sound, level)
      layer.play(sound === 'off' || !ratio ? 'off' : secondary!, level * blend)
    }
    mix()
    if (timer.status !== 'running') return
    const id = setInterval(mix, breathing && pulse ? 150 : 2000)
    return () => clearInterval(id)
  }, [
    visible,
    soundFolder,
    breathing,
    sound,
    ambientVolume,
    secondary,
    layerLevel,
    pulse,
    breathPattern,
    evolving,
    timer.durationMs,
    timer.status
  ])
}
