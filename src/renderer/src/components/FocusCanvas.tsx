import { useEffect, useRef } from 'react'
import { paletteFor } from '../lib/palettes'

const BREATH_SECONDS = 11

/** Slow, soft color fields that drift and breathe, in the spirit of Endel's visuals. */
export function FocusCanvas({ active }: { active: boolean }): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const activeRef = useRef(active)
  useEffect(() => {
    activeRef.current = active
  }, [active])

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let raf = 0
    let t = 0
    let last = performance.now()
    let lastDraw = 0

    const resize = (): void => {
      canvas.width = Math.floor(window.innerWidth / 2)
      canvas.height = Math.floor(window.innerHeight / 2)
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = (now: number): void => {
      raf = requestAnimationFrame(draw)
      if (now - lastDraw < 33) return
      lastDraw = now
      const dt = (now - last) / 1000
      last = now
      t += dt * (activeRef.current ? 1 : 0.35)

      const { width: w, height: h } = canvas
      const pal = paletteFor(new Date().getHours())
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = pal.bg
      ctx.fillRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'screen'

      const m = Math.min(w, h)
      pal.blobs.forEach((color, i) => {
        const sp = 0.025 + i * 0.011
        const x = w * (0.5 + 0.34 * Math.sin(t * sp * 2 + i * 1.7))
        const y = h * (0.5 + 0.3 * Math.cos(t * sp * 1.6 + i * 2.3))
        const r = m * (0.55 + 0.12 * Math.sin(t * 0.05 + i))
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, color + '55')
        g.addColorStop(0.5, color + '22')
        g.addColorStop(1, color + '00')
        ctx.fillStyle = g
        ctx.fillRect(0, 0, w, h)
      })

      const breath = 0.5 - 0.5 * Math.cos((t / BREATH_SECONDS) * Math.PI * 2)
      const r = m * (0.22 + 0.06 * breath)
      const g = ctx.createRadialGradient(w / 2, h / 2, r * 0.2, w / 2, h / 2, r)
      g.addColorStop(0, `rgba(230,242,234,${0.05 + 0.06 * breath})`)
      g.addColorStop(1, 'rgba(230,242,234,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      className="absolute -inset-16 h-[calc(100%+8rem)] w-[calc(100%+8rem)]"
      style={{ filter: 'blur(24px) saturate(1.1)' }}
    />
  )
}
