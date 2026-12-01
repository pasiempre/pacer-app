import confetti from 'canvas-confetti'

export const PASSED_EVENT = 'pacer:passed'

export function announcePass(code: string): void {
  bloom()
  window.dispatchEvent(new CustomEvent(PASSED_EVENT, { detail: code }))
}

const LEAVES = ['#7ccf9f', '#a6e3bf', '#5fb88a', '#cfe5d6', '#e8d9a8']

/** A small, soft burst where you clicked: for checking off a section. */
export function sparkle(x: number, y: number): void {
  confetti({
    particleCount: 26,
    spread: 60,
    startVelocity: 16,
    gravity: 0.5,
    decay: 0.9,
    ticks: 140,
    scalar: 0.7,
    origin: { x: x / window.innerWidth, y: y / window.innerHeight },
    colors: LEAVES,
    shapes: ['circle'],
    disableForReducedMotion: true
  })
}

/** A slow, drifting bloom from both sides: for passing a course. */
export function bloom(): void {
  const end = Date.now() + 1600
  const frame = (): void => {
    for (const side of [0, 1]) {
      confetti({
        particleCount: 3,
        angle: side ? 120 : 60,
        spread: 70,
        startVelocity: 38,
        gravity: 0.45,
        drift: side ? -0.4 : 0.4,
        ticks: 320,
        scalar: 0.9,
        origin: { x: side, y: 0.75 },
        colors: LEAVES,
        disableForReducedMotion: true
      })
    }
    if (Date.now() < end) requestAnimationFrame(frame)
  }
  frame()
}
