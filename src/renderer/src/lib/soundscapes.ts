import { AmbientSound } from './types'

/** How the drifting points of light behave for a given soundscape. */
export type SoundMotion = 'drift' | 'rise' | 'rain' | 'wave' | 'spark' | 'swirl' | 'still'

export interface Soundscape {
  id: AmbientSound
  label: string
  blurb: string
  /** rgb triplet used for the canvas accent and the menu glow. */
  accent: string
  motion: SoundMotion
}

export const SOUNDSCAPES: Soundscape[] = [
  {
    id: 'off',
    label: 'Silence',
    blurb: 'Just the visuals and your own focus.',
    accent: '160,170,165',
    motion: 'drift'
  },
  {
    id: 'forest',
    label: 'Forest',
    blurb: 'Wind through the canopy with a soft rustle of leaves.',
    accent: '124,207,159',
    motion: 'drift'
  },
  {
    id: 'rain',
    label: 'Rain',
    blurb: 'Steady rainfall over a low rooftop rumble.',
    accent: '132,170,205',
    motion: 'rain'
  },
  {
    id: 'ocean',
    label: 'Ocean',
    blurb: 'Slow surf that swells and recedes like the tide.',
    accent: '110,180,210',
    motion: 'wave'
  },
  {
    id: 'cafe',
    label: 'Café',
    blurb: 'A warm murmur of a room full of quiet work.',
    accent: '214,180,140',
    motion: 'drift'
  },
  {
    id: 'fire',
    label: 'Fire',
    blurb: 'Low embers with a gentle, flickering crackle.',
    accent: '230,150,90',
    motion: 'spark'
  },
  {
    id: 'night',
    label: 'Night',
    blurb: 'Still night air with a far-off cricket shimmer.',
    accent: '150,160,220',
    motion: 'rise'
  },
  {
    id: 'drone',
    label: 'Drift',
    blurb: 'A soft open chord, each voice breathing on its own.',
    accent: '127,168,230',
    motion: 'swirl'
  },
  {
    id: 'stream',
    label: 'Creek',
    blurb: 'Running water over stones',
    accent: '142,197,204',
    motion: 'wave'
  },
  {
    id: 'birds',
    label: 'Dawn chorus',
    blurb: 'Birdsong at first light',
    accent: '169,206,148',
    motion: 'rise'
  },
  {
    id: 'coffee-shop',
    label: 'Coffee shop',
    blurb: 'Conversation and clinking cups',
    accent: '208,180,147',
    motion: 'drift'
  },
  {
    id: 'summer-night',
    label: 'Crickets',
    blurb: 'A chorus in the evening grass',
    accent: '160,162,224',
    motion: 'rise'
  },
  {
    id: 'fireplace',
    label: 'Hearth',
    blurb: 'Wood settling in the fire',
    accent: '239,164,113',
    motion: 'spark'
  },
  {
    id: 'wind',
    label: 'Breeze',
    blurb: 'Soft gusts moving through open air',
    accent: '156,188,209',
    motion: 'swirl'
  }
]

export const soundscape = (id: AmbientSound): Soundscape =>
  id.startsWith('local:')
    ? {
        id,
        label: id.slice(6).replace(/\.[^.]+$/, ''),
        blurb: 'From your sound folder',
        accent: '147,199,190',
        motion: 'wave'
      }
    : (SOUNDSCAPES.find((s) => s.id === id) ?? SOUNDSCAPES[0])
