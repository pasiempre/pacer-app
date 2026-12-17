import { AmbientSound } from './types'

/** Generative soundscapes built from noise and slow oscillators, so there's nothing to license or download. */
class AmbientEngine {
  readonly recordings = new Map<string, string>()
  onFailure?: (sound: AmbientSound) => void
  private currentUrl?: string
  private nextUrl?: string
  private media?: HTMLAudioElement
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private nodes: AudioNode[] = []
  private sources: (AudioScheduledSourceNode | OscillatorNode)[] = []
  private current: AmbientSound = 'off'
  private pending?: ReturnType<typeof setTimeout>
  private target?: AmbientSound
  private volume = 0.4

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      const limiter = this.ctx.createDynamicsCompressor()
      limiter.threshold.value = -12
      limiter.ratio.value = 16
      limiter.attack.value = 0.003
      limiter.release.value = 0.35
      this.master.connect(limiter).connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    return this.ctx
  }

  private noiseBuffer(ctx: AudioContext, color: 'white' | 'brown' | 'pink'): AudioBuffer {
    const length = ctx.sampleRate * 6
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch)
      let last = 0
      let b0 = 0,
        b1 = 0,
        b2 = 0
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1
        if (color === 'white') data[i] = white * 0.5
        else if (color === 'brown') {
          last = (last + 0.02 * white) / 1.02
          data[i] = last * 3.5
        } else {
          b0 = 0.99765 * b0 + white * 0.099046
          b1 = 0.963 * b1 + white * 0.2965164
          b2 = 0.57 * b2 + white * 1.0526913
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11
        }
      }
    }
    return buffer
  }

  private noise(ctx: AudioContext, color: 'white' | 'brown' | 'pink'): AudioBufferSourceNode {
    const src = ctx.createBufferSource()
    src.buffer = this.noiseBuffer(ctx, color)
    src.loop = true
    this.sources.push(src)
    return src
  }

  /** A slow LFO wired onto an AudioParam: value drifts around its base. */
  private lfo(ctx: AudioContext, param: AudioParam, rate: number, depth: number): void {
    const osc = ctx.createOscillator()
    osc.frequency.value = rate
    const amt = ctx.createGain()
    amt.gain.value = depth
    osc.connect(amt).connect(param)
    osc.start()
    this.sources.push(osc)
    this.nodes.push(amt)
  }

  private build(kind: AmbientSound): void {
    const ctx = this.ensure()
    const out = this.master!
    const url = this.recordings.get(kind)
    if (url) {
      const media = new Audio(url)
      this.media = media
      media.loop = true
      const src = ctx.createMediaElementSource(media)
      const trim = ctx.createGain()
      // RMS varies by almost 10x. Leave headroom for crests, especially fire crackles.
      const gain: Partial<Record<AmbientSound, number>> = {
        'coffee-shop': 0.55,
        birds: 2.1,
        stream: 4,
        fireplace: 1.85,
        'summer-night': 1.35,
        wind: 0.9
      }
      trim.gain.value = gain[kind] ?? 0.55
      src.connect(trim).connect(out)
      this.nodes.push(src, trim)
      void media.play().catch(() => {
        if (this.media === media) this.onFailure?.(kind)
      })
      return
    }

    if (kind === 'forest') {
      const wind = this.noise(ctx, 'brown')
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 500
      this.lfo(ctx, lp.frequency, 0.05, 250)
      const g = ctx.createGain()
      g.gain.value = 0.7
      this.lfo(ctx, g.gain, 0.08, 0.25)
      wind.connect(lp).connect(g).connect(out)

      const leaves = this.noise(ctx, 'pink')
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 3200
      bp.Q.value = 0.6
      const lg = ctx.createGain()
      lg.gain.value = 0.06
      this.lfo(ctx, lg.gain, 0.13, 0.04)
      leaves.connect(bp).connect(lg).connect(out)
      this.nodes.push(lp, g, bp, lg)
      wind.start()
      leaves.start()
    }

    if (kind === 'rain') {
      const rain = this.noise(ctx, 'pink')
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 400
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 7000
      const g = ctx.createGain()
      g.gain.value = 0.9
      rain.connect(hp).connect(lp).connect(g).connect(out)

      const rumble = this.noise(ctx, 'brown')
      const rl = ctx.createBiquadFilter()
      rl.type = 'lowpass'
      rl.frequency.value = 160
      const rg = ctx.createGain()
      rg.gain.value = 0.35
      rumble.connect(rl).connect(rg).connect(out)
      this.nodes.push(hp, lp, g, rl, rg)
      rain.start()
      rumble.start()
    }

    if (kind === 'ocean') {
      // Brown-noise surf that swells and recedes like slow waves.
      const surf = this.noise(ctx, 'brown')
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 600
      this.lfo(ctx, lp.frequency, 0.09, 350)
      const g = ctx.createGain()
      g.gain.value = 0.55
      this.lfo(ctx, g.gain, 0.1, 0.4)
      surf.connect(lp).connect(g).connect(out)

      const foam = this.noise(ctx, 'pink')
      const hp = ctx.createBiquadFilter()
      hp.type = 'highpass'
      hp.frequency.value = 1800
      const fg = ctx.createGain()
      fg.gain.value = 0.05
      this.lfo(ctx, fg.gain, 0.1, 0.05)
      foam.connect(hp).connect(fg).connect(out)
      this.nodes.push(lp, g, hp, fg)
      surf.start()
      foam.start()
    }

    if (kind === 'cafe') {
      // A low murmur of voices plus a faint room rumble.
      const murmur = this.noise(ctx, 'pink')
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 650
      bp.Q.value = 0.8
      this.lfo(ctx, bp.frequency, 0.22, 180)
      const g = ctx.createGain()
      g.gain.value = 0.3
      this.lfo(ctx, g.gain, 0.3, 0.12)
      murmur.connect(bp).connect(g).connect(out)

      const room = this.noise(ctx, 'brown')
      const rl = ctx.createBiquadFilter()
      rl.type = 'lowpass'
      rl.frequency.value = 220
      const rg = ctx.createGain()
      rg.gain.value = 0.25
      room.connect(rl).connect(rg).connect(out)
      this.nodes.push(bp, g, rl, rg)
      murmur.start()
      room.start()
    }

    if (kind === 'fire') {
      // Low embers with a flickering crackle on top.
      const embers = this.noise(ctx, 'brown')
      const el = ctx.createBiquadFilter()
      el.type = 'lowpass'
      el.frequency.value = 300
      const eg = ctx.createGain()
      eg.gain.value = 0.5
      this.lfo(ctx, eg.gain, 0.18, 0.15)
      embers.connect(el).connect(eg).connect(out)

      const crackle = this.noise(ctx, 'white')
      const cb = ctx.createBiquadFilter()
      cb.type = 'bandpass'
      cb.frequency.value = 2600
      cb.Q.value = 0.5
      const cg = ctx.createGain()
      cg.gain.value = 0.04
      this.lfo(ctx, cg.gain, 1.7, 0.045)
      this.lfo(ctx, cg.gain, 3.3, 0.03)
      crackle.connect(cb).connect(cg).connect(out)
      this.nodes.push(el, eg, cb, cg)
      embers.start()
      crackle.start()
    }

    if (kind === 'night') {
      // Still night air with a slow cricket shimmer.
      const air = this.noise(ctx, 'brown')
      const al = ctx.createBiquadFilter()
      al.type = 'lowpass'
      al.frequency.value = 240
      const ag = ctx.createGain()
      ag.gain.value = 0.4
      this.lfo(ctx, ag.gain, 0.06, 0.1)
      air.connect(al).connect(ag).connect(out)

      const crickets = this.noise(ctx, 'pink')
      const cb = ctx.createBiquadFilter()
      cb.type = 'bandpass'
      cb.frequency.value = 4800
      cb.Q.value = 3
      const cg = ctx.createGain()
      cg.gain.value = 0.03
      this.lfo(ctx, cg.gain, 0.9, 0.028)
      crickets.connect(cb).connect(cg).connect(out)
      this.nodes.push(al, ag, cb, cg)
      air.start()
      crickets.start()
    }

    if (kind === 'drone') {
      // A soft open chord in A, each voice breathing at its own slow rate.
      const freqs = [110, 164.81, 220, 277.18, 329.63]
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 900
      this.lfo(ctx, lp.frequency, 0.03, 300)
      lp.connect(out)
      this.nodes.push(lp)
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator()
        osc.type = i % 2 ? 'sine' : 'triangle'
        osc.frequency.value = f
        this.lfo(ctx, osc.detune, 0.07 + i * 0.013, 6)
        const g = ctx.createGain()
        g.gain.value = 0.08
        this.lfo(ctx, g.gain, 0.04 + i * 0.017, 0.05)
        osc.connect(g).connect(lp)
        osc.start()
        this.sources.push(osc)
        this.nodes.push(g)
      })
      const air = this.noise(ctx, 'pink')
      const ag = ctx.createGain()
      ag.gain.value = 0.04
      air.connect(ag).connect(lp)
      this.nodes.push(ag)
      air.start()
    }
  }

  private teardown(): void {
    if (this.media) {
      this.media.pause()
      this.media.removeAttribute('src')
      this.media.load()
      this.media = undefined
    }
    for (const s of this.sources) {
      try {
        s.stop()
      } catch {
        // Already stopped.
      }
      s.disconnect()
    }
    for (const n of this.nodes) n.disconnect()
    this.sources = []
    this.nodes = []
  }

  play(kind: AmbientSound, volume: number): void {
    this.volume = volume
    const url = this.recordings.get(kind)
    if (this.target === kind && url === this.nextUrl) return
    this.nextUrl = url
    clearTimeout(this.pending)
    this.target = undefined
    if (kind === this.current && url === this.currentUrl) {
      this.setVolume(volume)
      return
    }
    const ctx = this.ensure()
    const g = this.master!.gain
    g.cancelAndHoldAtTime(ctx.currentTime)
    g.linearRampToValueAtTime(0, ctx.currentTime + 0.65)
    const next = kind
    this.target = kind
    this.pending = setTimeout(
      () => {
        this.target = undefined
        g.cancelScheduledValues(ctx.currentTime)
        g.setValueAtTime(0, ctx.currentTime)
        this.teardown()
        this.currentUrl = url
        this.current = next
        if (next === 'off') return
        this.build(next)
        g.setTargetAtTime(this.volume, ctx.currentTime, 1.5)
      },
      this.current === 'off' ? 0 : 720
    )
  }

  setVolume(volume: number): void {
    this.volume = volume
    if (!this.ctx || !this.master || this.current === 'off') return
    this.master.gain.cancelAndHoldAtTime(this.ctx.currentTime)
    this.master.gain.setTargetAtTime(
      volume,
      this.ctx.currentTime,
      volume > this.master.gain.value ? 1.1 : 0.4
    )
  }

  stop(): void {
    this.play('off', this.volume)
  }
}

export const ambient = new AmbientEngine()
export const layer = new AmbientEngine()
