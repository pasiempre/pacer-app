import { useEffect, useRef } from 'react'
import { elapsedSeconds } from '../lib/scene'
import { BREATH_SECONDS, breathAt, FocusKind } from '../lib/energy'
import { AmbientSound, BreathPattern } from '../lib/types'
import { soundscape, SoundMotion } from '../lib/soundscapes'

interface Style {
  lines: number
  amplitude: number
  speed: number
  dots: number
  rings: number
  accent: string
}

const STYLES: Record<FocusKind, Style> = {
  focus: { lines: 26, amplitude: 0.05, speed: 1, dots: 150, rings: 5, accent: '124,207,159' },
  review: { lines: 14, amplitude: 0.035, speed: 0.6, dots: 90, rings: 4, accent: '166,227,191' },
  recharge: { lines: 0, amplitude: 0, speed: 0.4, dots: 60, rings: 7, accent: '127,168,230' }
}

interface Dot {
  x: number
  y: number
  v: number
  phase: number
  size: number
  tinted: boolean
}

/**
 * Thin white lines and drifting points of light on black. Dots rise while energy is rising
 * and settle while it falls, so the direction of flow reads at a glance.
 */
export function FocusCanvas({
  active,
  kind,
  rising,
  pattern,
  idle,
  sound,
  /** Shift the ring center vertically in CSS pixels (negative = up). */
  offsetY = 0
}: {
  active: boolean
  kind: FocusKind
  rising: boolean
  pattern: BreathPattern
  idle: boolean
  sound: AmbientSound
  offsetY?: number
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const live = useRef({ active, kind, rising, pattern, idle, sound, offsetY })
  useEffect(() => {
    live.current = { active, kind, rising, pattern, idle, sound, offsetY }
  }, [active, kind, rising, pattern, idle, sound, offsetY])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let t = 0
    let breathClock = 0
    let last = performance.now()
    let lastDraw = 0
    let dots: Dot[] = []
    let blend = { speed: 1, amplitude: 0.05, lineAlpha: 1 }

    const seedDots = (w: number, h: number): void => {
      dots = Array.from({ length: 160 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        v: 0.2 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        size: Math.random() < 0.08 ? 1.6 : 0.9,
        tinted: Math.random() < 0.18
      }))
    }

    const resize = (): void => {
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.floor(canvas.clientWidth * dpr)
      canvas.height = Math.floor(canvas.clientHeight * dpr)
      seedDots(canvas.width, canvas.height)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const draw = (now: number): void => {
      raf = requestAnimationFrame(draw)
      if (now - lastDraw < 33) return
      lastDraw = now
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now

      const {
        active: on,
        kind: k,
        rising: up,
        pattern: pat,
        idle: isIdle,
        sound: snd,
        offsetY: oy
      } = live.current
      const sc = soundscape(snd)
      // The breathing rings only advance while the timer runs, freeze when paused, reset when idle.
      if (isIdle) breathClock = 0
      else breathClock = elapsedSeconds()
      const style = STYLES[k]
      // The soundscape tints everything and shapes how the motes drift; silence keeps the mode's own hue.
      const accent = snd === 'off' ? style.accent : sc.accent
      const motion: SoundMotion = k === 'recharge' ? 'still' : sc.motion
      const target = { speed: style.speed * (on ? 1 : 0.35), amplitude: style.amplitude }
      blend = {
        speed: blend.speed + (target.speed - blend.speed) * 0.03,
        amplitude: blend.amplitude + (target.amplitude - blend.amplitude) * 0.03,
        lineAlpha: blend.lineAlpha + ((style.lines ? 1 : 0) - blend.lineAlpha) * 0.03
      }
      t += dt * blend.speed

      const { width: w, height: h } = canvas
      if (!w || !h) return
      const dpr = w / Math.max(1, canvas.clientWidth)
      const m = Math.min(w, h)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)

      // Flowing hairlines, densest through the middle band.
      const count = Math.max(style.lines, 14)
      if (blend.lineAlpha > 0.01) {
        ctx.lineWidth = dpr
        for (let i = 0; i < count; i++) {
          const f = i / (count - 1)
          const baseY = h * (0.18 + 0.64 * f)
          const centerWeight = 1 - Math.abs(f - 0.5) * 2
          const alpha = (0.04 + 0.16 * centerWeight) * blend.lineAlpha
          ctx.strokeStyle = `rgba(255,255,255,${alpha})`
          ctx.beginPath()
          for (let x = 0; x <= w; x += 8 * dpr) {
            const nx = x / w
            const y =
              baseY +
              m *
                blend.amplitude *
                (Math.sin(nx * 6.2 + t * 0.35 + f * 4) * 0.6 +
                  Math.sin(nx * 13 - t * 0.22 + f * 9) * 0.25) *
                (0.4 + centerWeight)
            if (x === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.stroke()
        }
      }

      // Concentric rings around the center, breathing.
      const breath =
        k === 'recharge'
          ? breathAt(pat, breathClock).value
          : 0.5 - 0.5 * Math.cos((t / BREATH_SECONDS[k]) * Math.PI * 2)
      const cx = w / 2
      const cy = h / 2 + oy * dpr
      for (let i = 0; i < style.rings; i++) {
        const r = m * (0.16 + i * 0.045 + breath * (0.03 + i * 0.012))
        ctx.strokeStyle =
          i === 0
            ? `rgba(${accent},${0.25 + 0.25 * breath})`
            : `rgba(255,255,255,${0.12 - i * 0.012})`
        ctx.lineWidth = dpr
        ctx.beginPath()
        ctx.arc(cx, cy, r, 0, Math.PI * 2)
        ctx.stroke()
      }
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.3)
      glow.addColorStop(0, `rgba(${accent},${0.05 + 0.07 * breath})`)
      glow.addColorStop(1, `rgba(${accent},0)`)
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, w, h)

      // Points of light, moving in the character of the chosen soundscape.
      const dir = up ? -1 : 1
      const shown = Math.min(dots.length, style.dots)
      for (let i = 0; i < shown; i++) {
        const d = dots[i]
        const sp = dt * dpr * blend.speed
        switch (motion) {
          case 'rain': // fall straight down, quick
            d.y += (1.4 + d.v) * 34 * sp
            d.x += Math.sin(t * 0.2 + d.phase) * 0.05 * dpr
            break
          case 'wave': // roll sideways on a long swell
            d.x += (0.6 + d.v) * 26 * sp
            d.y += Math.sin(t * 0.5 + d.phase) * 0.6 * dpr
            break
          case 'spark': // embers rise and wobble
            d.y -= (0.8 + d.v) * 22 * sp
            d.x += Math.sin(t * 2 + d.phase) * 0.4 * dpr
            break
          case 'rise': // slow lift
            d.y -= d.v * 12 * sp
            d.x += Math.sin(t * 0.3 + d.phase) * 0.12 * dpr
            break
          case 'swirl': {
            // orbit the center gently
            const ang = t * 0.15 + d.phase
            d.x += Math.cos(ang) * 0.5 * dpr
            d.y += Math.sin(ang) * 0.5 * dpr
            break
          }
          case 'still': // barely breathe in place
            d.y += Math.sin(t * 0.4 + d.phase) * 0.25 * dpr
            d.x += Math.cos(t * 0.3 + d.phase) * 0.2 * dpr
            break
          default: // drift with the energy curve
            d.y += dir * d.v * 14 * sp
            d.x += Math.sin(t * 0.3 + d.phase) * 0.15 * dpr
        }
        if (d.y < -4) d.y = h + 4
        if (d.y > h + 4) d.y = -4
        if (d.x < -4) d.x = w + 4
        if (d.x > w + 4) d.x = -4
        const twinkle = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 1.4 + d.phase * 3))
        ctx.fillStyle = d.tinted
          ? `rgba(${accent},${0.55 * twinkle})`
          : `rgba(255,255,255,${0.45 * twinkle})`
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.size * dpr, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
    }
  }, [])

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}
