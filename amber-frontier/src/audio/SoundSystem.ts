import type { VocalFamily } from '../game/events/FxEvents'
import { bakeEffect, bakeVoice, FX_RATE, VOICE_VARIANTS, type SoundName } from './effects'

export type { SoundName } from './effects'

/** Separación mínima entre sonidos iguales (ms) para no saturar con acciones rápidas. */
const MIN_GAP_MS: Readonly<Partial<Record<SoundName, number>>> = {
  coin: 140, click: 40, pickup: 90, notify: 400, warn: 1500, tab: 70, combo: 1500, inclusion: 600,
  pick: 2600, pickFirm: 2600, pickBone: 2600, sonar: 2200, shutter: 900, stabilize: 1500, alarm: 4000, dart: 650, shock: 1200,
  dig: 480, crumble: 700, gem: 260, torch: 900, timber: 1500, cart: 2500, lift: 2500, clank: 1500, discovery: 2500,
  spool: 6000, settle: 4000, glide: 2500, rope: 1200, bridge: 2500, chip: 2200,
  cable: 4000, slab: 520, unseal: 3000, grotto: 3000, seeds: 500, resin: 260, zipline: 3500, landing: 700, rest: 4000, chomp: 700, ram: 700, spill: 700,
  heart: 420, breath: 3500, sniff: 1500, stare: 2500, twig: 900, hush: 700, gallop: 1500, flash: 700, sketch: 1500, fork: 4000,
}
/** Los que hace el trabajo por sí solo: en modo oficina llegan amortiguados y mucho más espaciados. */
const WORK_SOUNDS: ReadonlySet<SoundName> = new Set<SoundName>(['pick', 'pickFirm', 'pickBone', 'sonar', 'shutter', 'stabilize', 'alarm', 'dart', 'shock', 'dig', 'crumble', 'torch', 'timber', 'cart', 'lift', 'clank', 'spool', 'settle', 'glide', 'rope', 'chip', 'cable', 'slab', 'landing', 'heart', 'breath', 'sniff', 'stare', 'twig', 'hush', 'gallop', 'flash', 'chomp', 'ram', 'spill'])
const OFFICE_GAP = 4
/** Entre dos voces de dinosaurio (ms); en modo oficina, muy de vez en cuando. */
/** Sin sonidos durante este rato, el audio de los efectos se duerme (ms). Más largo que cualquier efecto. */
const IDLE_MS = 20000
const VOICE_GAP_MS = 3500
const VOICE_GAP_OFFICE_MS = 20000
/** Modo oficina: las voces llegan como a través de una pared, y el trabajo, desde la sala de al lado. */
const OFFICE = { gain: 0.35, lowpass: 700, workLowpass: 1400 } as const

/**
 * Efectos de sonido. Vive fuera de src/game/: la lógica emite eventos y aquí se traducen a sonidos. Cada
 * sonido se hornea la primera vez que hace falta (`effects.ts`) y después solo se reproduce.
 */
export class SoundSystem {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private volume = 0.25
  private muted = false
  private readonly buffers = new Map<string, AudioBuffer>()
  private readonly lastPlayed = new Map<SoundName, number>()
  private lastVoice = -Infinity
  private turn = 0

  /** `dim` (L5·9): 1, o el nivel de «Atenuar al 20 %». */
  setVolume(volume: number, dim = 1): void {
    this.volume = Math.min(1, Math.max(0, volume)) * dim
    this.applyGain()
  }

  /** Cuenta atrás para dormir el audio. */
  private idle = 0

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyGain()
  }

  private applyGain(): void {
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02)
  }

  /** Crea el AudioContext de forma perezosa (no consume nada hasta el primer sonido). */
  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return null
      const ctx = new AudioContext()
      this.ctx = ctx
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.master.connect(ctx.destination)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    // (L4·95) Los efectos son sueltos: entre uno y otro el dispositivo de audio se duerme.
    window.clearTimeout(this.idle)
    this.idle = window.setTimeout(() => void this.ctx?.suspend(), IDLE_MS)
    return this.ctx
  }

  /** `gain` = fuerza relativa: el final del descanso toca la misma campana, más lejos. `rate` = tono (la roca de cada isla). */
  play(name: SoundName, office = false, gain = 1, rate = 1): void {
    if (this.muted || this.volume <= 0) return
    const now = performance.now()
    const soft = office && WORK_SOUNDS.has(name)
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < (MIN_GAP_MS[name] ?? 0) * (soft ? OFFICE_GAP : 1)) return
    this.lastPlayed.set(name, now)
    this.fire(name, () => bakeEffect(name), (soft ? OFFICE.gain : 1) * gain, soft ? OFFICE.workLowpass : 0, rate)
  }

  /** (21) Voz de una familia de dinosaurios. */
  vocalize(family: VocalFamily, office: boolean): void {
    if (this.muted || this.volume <= 0) return
    const now = performance.now()
    if (now - this.lastVoice < (office ? VOICE_GAP_OFFICE_MS : VOICE_GAP_MS)) return
    this.lastVoice = now
    const v = this.turn++ % VOICE_VARIANTS
    this.fire(`${family}${v}`, () => bakeVoice(family, v), office ? OFFICE.gain : 1, office ? OFFICE.lowpass : 0)
  }

  private fire(key: string, bake: () => Float32Array, gain: number, lowpass = 0, rate = 1): void {
    const ctx = this.ensureContext()
    const master = this.master
    if (!ctx || !master) return
    let buffer = this.buffers.get(key)
    if (!buffer) {
      const data = bake()
      buffer = ctx.createBuffer(1, data.length, FX_RATE)
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0)
      this.buffers.set(key, buffer)
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    // Un pelo distinto cada vez, como en la vida.
    src.playbackRate.value = (0.985 + Math.random() * 0.03) * rate
    const g = ctx.createGain()
    g.gain.value = gain
    let filter: BiquadFilterNode | null = null
    if (lowpass > 0) {
      filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = lowpass
      src.connect(filter)
      filter.connect(g)
    } else src.connect(g)
    g.connect(master)
    src.start(ctx.currentTime + 0.005)
    src.onended = () => {
      src.disconnect()
      filter?.disconnect()
      g.disconnect()
    }
  }
}
