export interface Palette {
  name: string
  bg: string
  blobs: string[]
}

export const PALETTES: Palette[] = [
  { name: 'Dawn', bg: '#0c1c18', blobs: ['#5fd3a8', '#9fe3c4', '#3e9f86', '#d8e9a8'] },
  { name: 'Day', bg: '#0b1a12', blobs: ['#6cc495', '#3f8f6b', '#b9e38f', '#4fb3a0'] },
  { name: 'Dusk', bg: '#121a12', blobs: ['#4f8f6a', '#d9b26a', '#6b9f7a', '#c98a6a'] },
  { name: 'Night', bg: '#070f14', blobs: ['#2b5a4a', '#3d6f86', '#6f9fe0', '#1f4a3c'] }
]

export function paletteFor(hour: number): Palette {
  if (hour >= 5 && hour < 11) return PALETTES[0]
  if (hour >= 11 && hour < 17) return PALETTES[1]
  if (hour >= 17 && hour < 21) return PALETTES[2]
  return PALETTES[3]
}
