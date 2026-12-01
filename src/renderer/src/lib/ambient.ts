import { AmbientSound } from './types'

/** Generative soundscapes built from noise and slow oscillators, so there's nothing to license or download. */
class AmbientEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private nodes: AudioNode[] = []
  private sources: (AudioScheduledSourceNode | OscillatorNode)[] = []
  private current: AmbientSound = 'off'
  private volume = 0.4

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(this.ctx.destination)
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
    if (kind === this.current) {
      this.setVolume(volume)
      return
    }
    const ctx = this.ensure()
    const g = this.master!.gain
    g.cancelScheduledValues(ctx.currentTime)
    g.setTargetAtTime(0, ctx.currentTime, 0.4)
    const next = kind
    setTimeout(
      () => {
        this.teardown()
        this.current = next
        if (next === 'off') return
        this.build(next)
        g.cancelScheduledValues(ctx.currentTime)
        g.setTargetAtTime(this.volume, ctx.currentTime, 1.2)
      },
      this.current === 'off' ? 0 : 900
    )
  }

  setVolume(volume: number): void {
    this.volume = volume
    if (!this.ctx || !this.master || this.current === 'off') return
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.3)
  }

  stop(): void {
    this.play('off', this.volume)
  }
}

export const ambient = new AmbientEngine()
