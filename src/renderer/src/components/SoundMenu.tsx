import { useState, useEffect, useRef, memo } from 'react'
import { createPortal } from 'react-dom'
import {
  AudioLines,
  Check,
  ChevronRight,
  ChevronLeft,
  X,
  Volume1,
  VolumeX,
  Volume2,
  Trash2,
  ArrowLeft,
  Bookmark
} from 'lucide-react'
import { useStore } from '../store'
import { soundscape, SOUNDSCAPES } from '../lib/soundscapes'
import type { AmbientSound } from '../lib/types'
import { playlistId } from '../lib/youtube'
import { BREATH_EXERCISES } from '../lib/energy'
import '../assets/studio.css'
import { SoundFolder } from './SoundFolder'

const presets = [
  ['Twilight tide', 'drone', 'ocean', 'rain', true],
  ['Woodland dusk', 'forest', 'summer-night', 'fireplace', true],
  ['Rain canopy', 'rain', 'forest', 'ocean', true],
  ['Night study', 'night', 'drone', 'wind', false],
  ['Quiet café', 'rain', 'coffee-shop', 'off', false],
  ['Coastal fire', 'ocean', 'fireplace', 'night', true],
  ['First light', 'stream', 'birds', 'forest', true],
  ['Open air', 'wind', 'drone', 'stream', true]
] as const
type Tab = 'Scenes' | 'Sounds' | 'Mix' | 'Saved' | 'Folder'
type Slot = 'ambientSound' | 'layer' | 'breakSound'
const slots = { ambientSound: 'Main sound', layer: 'Background', breakSound: 'On break' }
const label = (id: AmbientSound): string => soundscape(id).label

// Contours are generated once per selection. Only the rotation and scale animate.
const Sculpture = memo(function Sculpture({ sound }: { sound: AmbientSound }) {
  const index = SOUNDSCAPES.findIndex((x) => x.id === sound)
  return (
    <svg viewBox="-160 -160 320 320" aria-hidden="true" className="sculpture">
      {Array.from({ length: 40 }, (_, i) => {
        const f = i / 39,
          points: string[] = []
        for (let j = 0; j < 180; j++) {
          const t = (j * Math.PI) / 90
          const r =
            48 +
            f * 69 +
            13 * Math.sin((2 + (index % 4)) * t + 4 * f) +
            7 * Math.cos(5 * t - f * 7 + index) +
            6 * Math.sin(2 * t - 5 * f)
          points.push((r * Math.cos(t)).toFixed(1) + ',' + (r * Math.sin(t)).toFixed(1))
        }
        return (
          <polygon
            key={i}
            points={points.join(' ')}
            fill="none"
            stroke={i % 6 === 0 ? 'white' : 'currentColor'}
            strokeWidth={0.65}
            opacity={0.23 + 0.57 * Math.sin(f * Math.PI)}
          />
        )
      })}
    </svg>
  )
})

export function SoundMenu(): React.JSX.Element {
  const [open, set] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const {
    data: { settings: s },
    timer,
    focusKind
  } = useStore()
  const resting = timer.status === 'idle' ? focusKind === 'recharge' : timer.mode === 'break'
  const playing = resting ? (s.breakSound ?? s.ambientSound) : s.ambientSound
  return (
    <>
      <button
        ref={trigger}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="max-w-64 truncate flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-black/60 px-4 py-2 text-xs text-sage-200 hover:bg-white/10"
        onClick={() => set(true)}
      >
        <AudioLines size={15} />
        <span className="truncate">
          Sound studio · {label(s.replacements?.[playing] ?? playing)}
        </span>
      </button>
      {open &&
        createPortal(
          <Studio anchor={trigger} close={() => set(false)} playing={playing} resting={resting} />,
          document.body
        )}
    </>
  )
}

function Studio({
  anchor,
  close,
  playing,
  resting
}: {
  anchor: React.RefObject<HTMLButtonElement | null>
  close: () => void
  playing: AmbientSound
  resting: boolean
}): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const {
    soundFolder,
    folderError,
    soundError,
    data: { settings: s, youtube },
    updateSettings: update,
    updateYouTube
  } = useStore()
  const previousVolume = useRef(0.3)
  const [tab, setTab] = useState<Tab>('Scenes')
  const [slot, choose] = useState<Slot>()
  const [name, rename] = useState('')
  const scenes = s.scenes ?? []
  const preset = presets.find(
    ([, a, b, c]) => s.ambientSound === a && s.layer === b && s.breakSound === c
  )
  const solo = playing === 'off' || !s.layer || s.layer === 'off' || s.layer === playing
  const target = slot ?? (resting ? 'breakSound' : 'ambientSound')
  const tone = soundscape(s.replacements?.[playing] ?? playing)
  const shown = (id: AmbientSound): string => label(s.replacements?.[id] ?? id)
  const local = (soundFolder?.tracks ?? []).map((t) => soundscape(`local:${t.name}`))
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    const position = (): void => {
      const box = anchor.current?.getBoundingClientRect()
      if (!box) return
      const margin = 12
      el.style.left =
        Math.max(
          margin,
          Math.min(innerWidth - el.offsetWidth - margin, box.right - el.offsetWidth)
        ) + 'px'
      const y = box.top - 10 - el.offsetHeight
      el.style.top =
        Math.min(
          innerHeight - el.offsetHeight - margin,
          Math.max(
            margin,
            y >= margin ? y : box.bottom + 10 + el.offsetHeight <= innerHeight ? box.bottom + 10 : y
          )
        ) + 'px'
    }
    position()
    window.addEventListener('resize', position)
    useStore.setState({ studioOpen: true })
    return () => {
      window.removeEventListener('resize', position)
      el.close()
      useStore.setState({ studioOpen: false })
    }
  }, [anchor])
  const range = (
    key: 'layerLevel' | 'ambientVolume',
    value: number,
    title: string
  ): React.JSX.Element => (
    <input
      type="range"
      aria-label={title}
      min={0}
      max={100}
      value={Math.round(value * 100)}
      style={{
        background:
          'linear-gradient(to right,#eee ' + value * 100 + '%,#ffffff30 ' + value * 100 + '%)'
      }}
      onChange={(e) => update({ [key]: +e.target.value / 100 })}
    />
  )
  const select = (id?: AmbientSound): void => {
    if (slot) {
      update({ [target]: id })
      choose(undefined)
    } else update({ [target]: id, layer: undefined })
  }
  const save = (): void => {
    const {
      ambientSound,
      layer,
      layerLevel,
      breakSound,
      ambientVolume,
      breathPattern,
      pulse,
      evolving,
      minimal,
      openPlaylist
    } = s
    update({
      scenes: [
        ...scenes,
        {
          name: name.trim(),
          playlist: youtube.playlistUrl,
          options: {
            ambientSound,
            layer,
            layerLevel,
            breakSound,
            ambientVolume,
            breathPattern,
            pulse,
            evolving,
            minimal,
            openPlaylist
          }
        }
      ]
    })
    rename('')
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Sound studio"
      className="studio no-drag"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      onCancel={(e) => {
        e.preventDefault()
        if (slot) choose(undefined)
        else close()
      }}
    >
      <div className="studio-shell">
        <header className="flex items-center justify-between">
          <span className="flex items-center gap-3">
            <AudioLines size={19} /> Sound studio
          </span>
          <button aria-label="Close sound studio" onClick={close}>
            <X size={21} />
          </button>
        </header>
        <div className="studio-grid">
          <section className="studio-art" style={{ color: 'rgb(' + tone.accent + ')' }}>
            <Sculpture sound={playing} />
            <div className="studio-caption">
              <span>
                {resting ? 'Recharge' : 'Focus'} ·{' '}
                {playing === 'off' || !s.ambientVolume
                  ? 'Silent'
                  : solo
                    ? 'Individual sound'
                    : 'Layered sound'}
              </span>
              <h2>{preset && !resting ? preset[0] : tone.label}</h2>
              <p>{solo ? tone.blurb : tone.label + '  +  ' + shown(s.layer!)}</p>
            </div>
          </section>
          <div className="studio-browser">
            <nav>
              {(['Scenes', 'Sounds', 'Mix', 'Saved', 'Folder'] as Tab[]).map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => {
                    choose(undefined)
                    setTab(t)
                  }}
                >
                  {t}
                </button>
              ))}
            </nav>
            <div className="studio-list" key={slot ?? tab}>
              {(folderError || soundError) && <p role="status">{folderError || soundError}</p>}
              {tab === 'Folder' && <SoundFolder play={select} />}
              {tab === 'Scenes' &&
                presets.map((row) => {
                  const [title, ambientSound, layer, breakSound, pulse] = row
                  return (
                    <button
                      className="studio-row"
                      key={title}
                      aria-pressed={preset === row}
                      onClick={() =>
                        update({
                          ambientSound,
                          layer,
                          breakSound,
                          pulse,
                          evolving: true,
                          layerLevel: layer === 'coffee-shop' ? 0.32 : 0.45
                        })
                      }
                    >
                      <span>
                        {title}
                        <small>
                          {shown(ambientSound)} + {shown(layer)}
                          {resting ? ' · Break · ' + label(breakSound) : ''}
                        </small>
                      </span>
                      {preset === row ? <AudioLines size={19} /> : <ChevronRight size={15} />}
                    </button>
                  )
                })}
              {(tab === 'Sounds' || slot) && (
                <>
                  {slot ? (
                    <button
                      className="flex items-center gap-2 py-3 text-sm"
                      onClick={() => choose(undefined)}
                    >
                      <ArrowLeft size={15} />
                      {slots[slot]}
                    </button>
                  ) : (
                    <p>
                      Play a single sound during {resting ? 'Recharge' : 'Focus'}. Choose Mix to add
                      a layer.
                    </p>
                  )}
                  {slot && slot !== 'ambientSound' && (
                    <button className="studio-row" onClick={() => select()}>
                      {slot === 'layer' ? 'No background' : 'Keep main sound'}
                      {!s[slot] && <Check size={16} />}
                    </button>
                  )}
                  {[SOUNDSCAPES[0], ...local, ...SOUNDSCAPES.slice(1)]
                    .filter((x) => slot !== 'layer' || (x.id !== 'off' && x.id !== s.ambientSound))
                    .map((x) => (
                      <button
                        key={x.id}
                        className="studio-row"
                        aria-pressed={s[target] === x.id && (!!slot || solo)}
                        onClick={() => select(x.id)}
                      >
                        <span>
                          {x.label}
                          <small>{s.replacements?.[x.id]?.slice(6) ?? x.blurb}</small>
                        </span>
                        {s[target] === x.id && (!!slot || solo) && <Check size={16} />}
                      </button>
                    ))}
                </>
              )}
              {tab === 'Mix' && !slot && (
                <>
                  {(Object.keys(slots) as Slot[]).map((k) => (
                    <button key={k} className="studio-row" onClick={() => choose(k)}>
                      {slots[k]}
                      <span className="flex items-center gap-2 text-sm text-mist">
                        {s[k] ? shown(s[k]) : k === 'layer' ? 'None' : 'Keep main'}
                        <ChevronRight size={15} />
                      </span>
                    </button>
                  ))}
                  {s.layer && s.layer !== 'off' && (
                    <div className="studio-row">
                      Blend {Math.round((s.layerLevel ?? 0.25) * 100)}%{' '}
                      {range('layerLevel', s.layerLevel ?? 0.25, 'Background level')}
                    </div>
                  )}
                  {(['evolving', 'pulse', 'minimal', 'openPlaylist'] as const).map((k) => (
                    <button
                      key={k}
                      role="switch"
                      aria-checked={s[k] ?? k === 'evolving'}
                      className="studio-row"
                      onClick={() => update({ [k]: !(s[k] ?? k === 'evolving') })}
                    >
                      {
                        {
                          evolving: 'Shift layers during focus',
                          pulse: 'Follow breath on breaks',
                          minimal: 'Minimal visuals',
                          openPlaylist: 'Open playlist with Focus'
                        }[k]
                      }
                      <i />
                    </button>
                  ))}
                  <div className="studio-row">
                    Breathing{' '}
                    <div className="flex items-center gap-3">
                      {[-1, 1].map((dir) => (
                        <button
                          className="flex items-center gap-2"
                          key={dir}
                          aria-label={dir === 1 ? 'Next pattern' : 'Previous pattern'}
                          onClick={() =>
                            update({
                              breathPattern:
                                BREATH_EXERCISES[
                                  (BREATH_EXERCISES.findIndex((b) => b.id === s.breathPattern) +
                                    dir +
                                    BREATH_EXERCISES.length) %
                                    BREATH_EXERCISES.length
                                ].id
                            })
                          }
                        >
                          {dir === 1 ? (
                            <ChevronRight size={15} />
                          ) : (
                            <>
                              <ChevronLeft size={15} />
                              {BREATH_EXERCISES.find((b) => b.id === s.breathPattern)?.label}
                            </>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
              {tab === 'Saved' && (
                <>
                  <p>
                    Save this mix, volume, breathing pattern and playlist. Loading it switches your
                    playlist if it differs.
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      save()
                    }}
                    className="studio-row"
                  >
                    <input
                      aria-label="Scene name"
                      placeholder="Name this scene"
                      maxLength={45}
                      required
                      value={name}
                      onChange={(e) => rename(e.target.value)}
                    />
                    <button
                      className="flex items-center gap-2"
                      disabled={!name.trim() || scenes.some((x) => x.name === name.trim())}
                    >
                      <Bookmark size={15} />
                      Save
                    </button>
                  </form>
                  {scenes.map((x) => (
                    <div key={x.name} className="studio-row">
                      <button
                        className="min-w-0 flex-1 truncate text-left"
                        onClick={() => {
                          useStore.setState({ playlistOpen: undefined })
                          update({
                            layer: undefined,
                            breakSound: undefined,
                            pulse: false,
                            evolving: true,
                            minimal: false,
                            openPlaylist: false,
                            layerLevel: 0.25,
                            ...x.options
                          })
                          if (playlistId(x.playlist) !== playlistId(youtube.playlistUrl))
                            updateYouTube({
                              playlistUrl: x.playlist,
                              videos: [],
                              fetchedAt: undefined
                            })
                        }}
                      >
                        {x.name}
                        <small>{label(x.options.ambientSound)}</small>
                      </button>
                      <button
                        aria-label={'Delete ' + x.name}
                        onClick={() => {
                          if (window.confirm('Remove ' + x.name + '?'))
                            update({ scenes: scenes.filter((v) => v !== x) })
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
        <footer className="flex items-center justify-center gap-4">
          <button
            aria-label={s.ambientVolume ? 'Mute studio' : 'Unmute studio'}
            onClick={() => {
              if (s.ambientVolume) previousVolume.current = s.ambientVolume
              update({ ambientVolume: s.ambientVolume ? 0 : previousVolume.current })
            }}
          >
            {s.ambientVolume ? <Volume1 size={17} /> : <VolumeX size={17} />}
          </button>
          {range('ambientVolume', s.ambientVolume, 'Sound volume')}
          <Volume2 size={17} />
          <span>{Math.round(s.ambientVolume * 100)}%</span>
        </footer>
      </div>
    </dialog>
  )
}
