import { useState } from 'react'
import { FolderOpen, RefreshCw, ArrowLeft, Check } from 'lucide-react'
import { useStore } from '../store'
import { loadFolder } from '../lib/scene'
import type { AmbientSound } from '../lib/types'
import { SOUNDSCAPES, soundscape } from '../lib/soundscapes'

export function SoundFolder({ play }: { play: (id: AmbientSound) => void }): React.JSX.Element {
  const {
    soundFolder: folder,
    data: { settings: s },
    updateSettings: update
  } = useStore()
  const [file, pick] = useState<AmbientSound>()
  const [query, search] = useState('')
  const replacements = s.replacements ?? {}
  const assign = (id: AmbientSound, local?: AmbientSound): void => {
    const next = { ...replacements }
    if (local) next[id] = local
    else delete next[id]
    update({ replacements: next })
    pick(undefined)
  }
  if (file)
    return (
      <>
        <button className="studio-row" onClick={() => pick(undefined)}>
          <ArrowLeft size={16} />
          <span className="truncate">{file.slice(6)}</span>
        </button>
        <p>Choose a sound to replace in every scene. You can restore it here anytime.</p>
        {SOUNDSCAPES.slice(1).map((x) => (
          <button key={x.id} className="studio-row" onClick={() => assign(x.id, file)}>
            <span>
              {x.label}
              <small>{replacements[x.id]?.slice(6)}</small>
            </span>
            {replacements[x.id] === file && <Check size={16} />}
          </button>
        ))}
      </>
    )
  const tracks =
    folder?.tracks.filter((t) => t.name.toLowerCase().includes(query.toLowerCase())) ?? []
  return (
    <>
      <div className="studio-row">
        <button
          className="flex min-w-0 items-center gap-2"
          onClick={() => void loadFolder('choose')}
        >
          <FolderOpen size={17} />
          {folder?.name ? 'Change folder' : 'Choose folder'}
        </button>
        {folder?.name && (
          <button aria-label="Refresh folder" onClick={() => void loadFolder()}>
            <RefreshCw size={15} />
          </button>
        )}
      </div>
      {folder?.name ? (
        <div className="flex items-center justify-between gap-3 py-3 text-xs text-mist">
          <button className="truncate" onClick={() => void loadFolder('show')}>
            {folder.name} ↗ · {folder.tracks.length} tracks
          </button>
          <button
            onClick={() => {
              if (
                window.confirm(
                  'Disconnect folder? Replacement sounds will revert to originals. Your files stay on disk.'
                )
              ) {
                update({
                  replacements: {},
                  ...(s.ambientSound.startsWith('local:') ? { ambientSound: 'off' } : {}),
                  ...(s.layer?.startsWith('local:') ? { layer: undefined } : {}),
                  ...(s.breakSound?.startsWith('local:') ? { breakSound: undefined } : {})
                })
                void loadFolder('forget')
              }
            }}
          >
            Disconnect
          </button>
        </div>
      ) : null}
      {Object.entries(replacements).map(([id, value]) => (
        <div key={id} className="studio-row">
          <span>
            {soundscape(id as AmbientSound).label}
            <small>{value?.slice(6)}</small>
          </span>
          <button className="text-xs text-moss-300" onClick={() => assign(id as AmbientSound)}>
            Restore
          </button>
        </div>
      ))}
      {!folder?.tracks.length ? (
        <p>
          Link a folder on this Mac. Put MP3, WAV, FLAC, Ogg or compatible M4A files directly
          inside. Files stay in place and loop during playback.
        </p>
      ) : (
        <>
          <p>
            Choose a track to play it solo, or replace a sound across all scenes. Add layers in Mix.
          </p>
          {folder.tracks.length > 5 && (
            <input
              className="field w-full text-xs"
              type="search"
              placeholder="Find a track"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {tracks.map(({ name }) => (
            <div key={name} className="studio-row">
              <button
                className="min-w-0 flex-1 truncate text-left"
                title={name}
                onClick={() => play(('local:' + name) as AmbientSound)}
              >
                {name}
              </button>
              <button
                className="text-xs text-moss-300"
                onClick={() => pick(('local:' + name) as AmbientSound)}
              >
                Replace…
              </button>
            </div>
          ))}
        </>
      )}
    </>
  )
}
