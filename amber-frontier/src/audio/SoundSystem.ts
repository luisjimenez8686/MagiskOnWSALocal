import type { ChoirPart, VocalFamily } from '../game/events/FxEvents'
import type { UiSound } from '../game/Settings'
import { bakeChoir, bakeEffect, bakeRide, bakeVoice, bakeWood, FX_RATE, isTabletSound, VOICE_VARIANTS, type RideName, type SoundName } from './effects'
import { Limiter } from './Limiter'
import { PLACE_TONE, placeEcho, type SoundPlace } from './places'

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
/** (L5·83) Suenan en la mano del jugador, no en la escena: ni eco de la mina ni agua por medio. */
const IN_HAND: ReadonlySet<SoundName> = new Set<SoundName>(['click', 'tab', 'coin', 'notify', 'pickup', 'eyeDone', 'bellField', 'bellHarp', 'bellSonar', 'levelUp', 'skeleton', 'inclusion', 'chest'])
/** Sin sonidos durante este rato, el audio de los efectos se duerme (ms). Más largo que cualquier efecto. */
const IDLE_MS = 20000
/** Entre dos voces de dinosaurio (ms); en modo oficina, muy de vez en cuando. */
const VOICE_GAP_MS = 3500
const VOICE_GAP_OFFICE_MS = 20000
/** Modo oficina: las voces llegan como a través de una pared, y el trabajo, desde la sala de al lado. */
const OFFICE = { gain: 0.35, lowpass: 700, workLowpass: 1400 } as const
/** (L5·83) Lo que tarda el oído en hacerse a otro sitio (s). */
const PLACE_TAU = 0.35
/** (L5·86) Viajes: fuerza y corte de cada uno, lo que tardan en entrar y en irse (s) y cuánto cambia el tono al subir o bajar. */
const RIDE = {
  pulley: { gain: 0.9, lowpass: 2400 },
  rotor: { gain: 0.85, lowpass: 420 },
  tau: 0.45,
  bend: 0.07,
  bendSeconds: 3.5,
} as const satisfies Record<RideName, { gain: number; lowpass: number }> & Record<string, unknown>

/** Cómo viaja el equipo de un piso a otro. */
export type Ride = 'down' | 'up' | 'heli'

interface Playing { readonly how: Ride; readonly src: AudioBufferSourceNode; readonly gain: GainNode }
interface FireOptions { readonly gain?: number; readonly lowpass?: number; readonly rate?: number; readonly pan?: number; readonly inHand?: boolean }

/**
 * Efectos de sonido. Vive fuera de src/game/: la lógica emite eventos y aquí se traducen a sonidos. Cada
 * sonido se hornea la primera vez que hace falta (`effects.ts`) y después solo se reproduce.
 *
 * La Tableta y los avisos van directos; lo que pasa en la escena cruza antes la acústica del sitio (L5·83).
 */
export class SoundSystem {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private limiter: Limiter | null = null
  private volume = 0.25
  private muted = false
  private readonly buffers = new Map<string, AudioBuffer>()
  private readonly lastPlayed = new Map<SoundName, number>()
  private lastVoice = -Infinity
  private turn = 0
  /** Cuenta atrás para dormir el audio. */
  private idle = 0
  private top = 1
  /** (L5·88) Con qué suena la Tableta. */
  profile: UiSound = 'classic'

  // ---- la acústica del sitio
  private scene: GainNode | null = null
  private low: BiquadFilterNode | null = null
  private high: BiquadFilterNode | null = null
  private readonly echoes = new Map<SoundPlace, GainNode>()
  private place: SoundPlace = 'open'
  private light = false
  private riding: Playing | null = null

  /** `dim` (L5·9): 1, o el nivel de «Atenuar al 20 %». */
  setVolume(volume: number, dim = 1): void {
    this.volume = Math.min(1, Math.max(0, volume)) * dim
    this.applyGain()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyGain()
  }

  /** (L5·90) Hasta dónde puede llegar esta salida. */
  set ceiling(v: number) {
    this.top = v
    if (this.limiter) this.limiter.ceiling = v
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
      this.limiter = new Limiter(ctx)
      this.limiter.ceiling = this.top
      this.master = ctx.createGain()
      this.master.gain.value = this.muted ? 0 : this.volume
      this.master.connect(this.limiter.input)
      this.scene = ctx.createGain()
      this.low = ctx.createBiquadFilter()
      this.low.type = 'lowpass'
      this.low.Q.value = 0.5
      this.high = ctx.createBiquadFilter()
      this.high.type = 'highpass'
      this.high.Q.value = 0.5
      this.scene.connect(this.low)
      this.low.connect(this.high)
      this.high.connect(this.master)
      this.furnish(0)
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    // (L4·95) Los efectos son sueltos: entre uno y otro el dispositivo de audio se duerme.
    window.clearTimeout(this.idle)
    this.idle = window.setTimeout(() => void this.ctx?.suspend(), IDLE_MS)
    return this.ctx
  }

  // ---------- (L5·83) Acústica ----------

  /** Dónde pasa lo que se oye. `light`: con batería se queda el filtro y se quita el eco, que es lo que cuesta. */
  setPlace(place: SoundPlace, light = false): void {
    if (place === this.place && light === this.light) return
    this.place = place
    this.light = light
    this.furnish(PLACE_TAU)
  }

  private furnish(tau: number): void {
    const { ctx, low, high, master, place } = this
    if (!ctx || !low || !high || !master) return
    const tone = PLACE_TONE[place]
    const now = ctx.currentTime
    const go = (p: AudioParam, v: number): void => {
      if (tau > 0) p.setTargetAtTime(v, now, tau)
      else p.value = v
    }
    go(low.frequency, tone.low)
    go(high.frequency, tone.high)
    if (tone.echo > 0 && !this.light && !this.echoes.has(place) && place !== 'open') {
      const [l, r] = placeEcho(place, ctx.sampleRate)
      const impulse = ctx.createBuffer(2, l.length, ctx.sampleRate)
      impulse.copyToChannel(l as Float32Array<ArrayBuffer>, 0)
      impulse.copyToChannel(r as Float32Array<ArrayBuffer>, 1)
      const walls = ctx.createConvolver()
      walls.normalize = false
      walls.buffer = impulse
      const wet = ctx.createGain()
      wet.gain.value = 0
      high.connect(walls)
      walls.connect(wet)
      wet.connect(master)
      this.echoes.set(place, wet)
    }
    for (const [p, wet] of this.echoes) go(wet.gain, p === place && !this.light ? tone.echo : 0)
  }

  // ---------- (L5·86) Viajes ----------

  /** Mientras dura el trayecto suena lo que los lleva; al llegar se apaga solo. Se llama ~5 veces por segundo. */
  ride(how: Ride | null, office: boolean): void {
    const on = this.muted || this.volume <= 0 ? null : how
    const now = this.riding
    if (now && on === now.how) {
      // El trayecto puede durar más que la cuenta atrás para dormirse.
      this.ensureContext()
      return
    }
    if (now) this.arrive(now)
    this.riding = null
    if (on === null) return
    const ctx = this.ensureContext()
    if (!ctx || !this.scene) return
    const name: RideName = on === 'heli' ? 'rotor' : 'pulley'
    const src = ctx.createBufferSource()
    src.buffer = this.baked(ctx, `ride-${name}`, () => bakeRide(name))
    src.loop = true
    // El cable baja de tono al soltar y sube al recoger.
    const bend = on === 'heli' ? 0 : on === 'down' ? RIDE.bend : -RIDE.bend
    src.playbackRate.setValueAtTime(1 + bend, ctx.currentTime)
    src.playbackRate.linearRampToValueAtTime(1 - bend, ctx.currentTime + RIDE.bendSeconds)
    const wall = ctx.createBiquadFilter()
    wall.type = 'lowpass'
    wall.frequency.value = office ? Math.min(OFFICE.workLowpass, RIDE[name].lowpass) : RIDE[name].lowpass
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.gain.setTargetAtTime(RIDE[name].gain * (office ? OFFICE.gain : 1), ctx.currentTime, RIDE.tau)
    src.connect(wall)
    wall.connect(gain)
    gain.connect(this.scene)
    src.start()
    src.onended = () => {
      src.disconnect()
      wall.disconnect()
      gain.disconnect()
    }
    this.riding = { how: on, src, gain }
  }

  private arrive(r: Playing): void {
    const ctx = this.ctx
    if (!ctx) return
    r.gain.gain.cancelScheduledValues(ctx.currentTime)
    r.gain.gain.setTargetAtTime(0, ctx.currentTime, RIDE.tau)
    r.src.stop(ctx.currentTime + RIDE.tau * 7)
  }

  // ---------- Sonidos ----------

  /** `gain` = fuerza relativa: el final del descanso toca la misma campana, más lejos. `rate` = tono (la roca de cada isla). */
  play(name: SoundName, office = false, gain = 1, rate = 1): void {
    if (this.muted || this.volume <= 0) return
    // (L5·88) La Tableta suena como el jugador quiera; en «Silencioso», no suena.
    const tablet = isTabletSound(name)
    if (tablet && this.profile === 'silent') return
    const now = performance.now()
    const soft = office && WORK_SOUNDS.has(name)
    if (now - (this.lastPlayed.get(name) ?? -Infinity) < (MIN_GAP_MS[name] ?? 0) * (soft ? OFFICE_GAP : 1)) return
    this.lastPlayed.set(name, now)
    const wood = tablet && this.profile === 'wood'
    this.fire(wood ? `wood-${name}` : name, () => (wood ? bakeWood(name) : bakeEffect(name)), {
      gain: (soft ? OFFICE.gain : 1) * gain, lowpass: soft ? OFFICE.workLowpass : 0, rate, inHand: IN_HAND.has(name),
    })
  }

  /** (21) Voz de una familia de dinosaurios. */
  vocalize(family: VocalFamily, office: boolean): void {
    if (this.muted || this.volume <= 0) return
    const now = performance.now()
    if (now - this.lastVoice < (office ? VOICE_GAP_OFFICE_MS : VOICE_GAP_MS)) return
    this.lastVoice = now
    const v = this.turn++ % VOICE_VARIANTS
    this.fire(`${family}${v}`, () => bakeVoice(family, v), { gain: office ? OFFICE.gain : 1, lowpass: office ? OFFICE.lowpass : 0 })
  }

  /** (L5·84) Un turno de un coro del Parque: siempre al volumen de oficina, se tenga puesto o no. */
  choir(part: ChoirPart, pan: number): void {
    if (this.muted || this.volume <= 0) return
    this.lastVoice = performance.now()
    this.fire(part, () => bakeChoir(part), { gain: CHOIR.gain, lowpass: CHOIR.lowpass, pan })
  }

  private baked(ctx: AudioContext, key: string, bake: () => Float32Array): AudioBuffer {
    let buffer = this.buffers.get(key)
    if (!buffer) {
      const data = bake()
      buffer = ctx.createBuffer(1, data.length, FX_RATE)
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0)
      this.buffers.set(key, buffer)
    }
    return buffer
  }

  private fire(key: string, bake: () => Float32Array, o: FireOptions): void {
    const ctx = this.ensureContext()
    const out = o.inHand ? this.master : this.scene
    if (!ctx || !out) return
    const src = ctx.createBufferSource()
    src.buffer = this.baked(ctx, key, bake)
    // Un pelo distinto cada vez, como en la vida.
    src.playbackRate.value = (0.985 + Math.random() * 0.03) * (o.rate ?? 1)
    const nodes: AudioNode[] = [src]
    const chain = (n: AudioNode): void => {
      nodes[nodes.length - 1]?.connect(n)
      nodes.push(n)
    }
    if (o.lowpass) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = o.lowpass
      chain(filter)
    }
    const g = ctx.createGain()
    g.gain.value = o.gain ?? 1
    chain(g)
    if (o.pan) {
      const p = ctx.createStereoPanner()
      p.pan.value = o.pan
      chain(p)
    }
    nodes[nodes.length - 1]?.connect(out)
    src.start(ctx.currentTime + 0.005)
    src.onended = () => {
      for (const n of nodes) n.disconnect()
    }
  }
}

/** (L5·84) El techo de los coros es el de las voces en modo oficina; el corte, un poco más abierto: son cantos, no rugidos. */
export const CHOIR = { gain: OFFICE.gain, lowpass: 1100 } as const
