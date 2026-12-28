import type { VocalFamily } from '../game/events/FxEvents'
import { bakeFar, VOICE_VARIANTS } from './effects'
import { Limiter } from './Limiter'
import { bakeBed, bakeCall, BEDS, NATURE_RATE, VARIANTS, type Bed, type Call } from './nature'

export type Beds = Partial<Record<Bed, number>>
/** (L5·81) Un dinosaurio que llama desde muy lejos. */
export type FarCall = `far-${VocalFamily}`
/** Un sonido suelto: cada cuántos segundos de media, con qué fuerza y a qué hora. */
export interface Caller { readonly call: Call | FarCall; readonly every: number; readonly gain: number; readonly when?: 'day' | 'night'; readonly fauna?: boolean }

const isFar = (c: Call | FarCall): c is FarCall => c.startsWith('far-')
/** Cuántas versiones tiene y cómo se hornea cada una. */
const variantsOf = (c: Call | FarCall): number => (isFar(c) ? VOICE_VARIANTS : VARIANTS)
const bake = (c: Call | FarCall, v: number): Float32Array => (isFar(c) ? bakeFar(c.slice(4) as VocalFamily, v) : bakeCall(c, v))

/** Constante de tiempo de los fundidos: unos 3 s de una mezcla a otra. */
export const FADE_TAU = 1

interface BedNodes { gain: GainNode; sources: AudioBufferSourceNode[]; level: number; offAt: number }

/** El AudioContext y los sonidos ya horneados, comunes al paisaje del lugar y a la mesa de ambiente. */
export class NatureStage {
  private ctx: AudioContext | null = null
  private limiter: Limiter | null = null
  private top = 1
  private readonly buffers = new Map<string, AudioBuffer>()
  private silentSince = 0

  /** Lo crea al pedirlo por primera vez. null sin Web Audio. */
  open(): AudioContext | null {
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext({ latencyHint: 'playback' })
      this.limiter = new Limiter(this.ctx)
      this.limiter.ceiling = this.top
    }
    return this.ctx
  }

  /** (L5·90) Por aquí sale todo: el lugar y la mesa de ambiente comparten limitador. */
  get output(): AudioNode | null {
    return this.limiter?.input ?? null
  }

  set ceiling(v: number) {
    this.top = v
    if (this.limiter) this.limiter.ceiling = v
  }

  get ready(): boolean {
    return this.ctx !== null
  }

  buffer(ctx: AudioContext, key: string, bake: () => Float32Array): AudioBuffer {
    let b = this.buffers.get(key)
    if (!b) {
      const data = bake()
      b = ctx.createBuffer(1, data.length, NATURE_RATE)
      b.copyToChannel(data as Float32Array<ArrayBuffer>, 0)
      this.buffers.set(key, b)
    }
    return b
  }

  /** Tras unos segundos en silencio se suspende el AudioContext (cero CPU). */
  rest(silent: boolean): void {
    const ctx = this.ctx
    if (!silent) this.silentSince = 0
    if (!silent || !ctx || ctx.state !== 'running') return
    if (this.silentSince === 0) this.silentSince = ctx.currentTime
    else if (ctx.currentTime - this.silentSince > 6) void ctx.suspend()
  }

  dispose(): void {
    void this.ctx?.close()
    this.ctx = null
    this.limiter = null
    this.buffers.clear()
  }
}

/** Una salida propia con sus camas en bucle y sus sonidos sueltos. */
export class NatureLayer {
  private out: GainNode | null = null
  private readonly beds = new Map<Bed, BedNodes>()
  private wanted: Beds | null = null
  private callers: readonly Caller[] = []
  /** Momento de la próxima llamada de cada animal o sonido suelto. */
  private due: number[] = []
  private on = false

  constructor(private readonly stage: NatureStage, private readonly tau: number) {}

  /** Nivel general (0 = se desvanece) y lo que se oye. `beds` null deja el sonido como está. */
  set(level: number, beds: Beds | null, callers: readonly Caller[]): void {
    this.on = level > 0
    if (!this.on && !this.stage.ready) return
    const ctx = this.stage.open()
    const door = this.stage.output
    if (!ctx || !door) return
    if (this.on && ctx.state === 'suspended') void ctx.resume()
    if (!this.out) {
      this.out = ctx.createGain()
      this.out.gain.value = 0
      this.out.connect(door)
    }
    this.out.gain.setTargetAtTime(level, ctx.currentTime, this.tau)
    if (beds) this.wanted = beds
    const now = ctx.currentTime
    const before = new Map(this.callers.map((c, i) => [c.call, this.due[i] ?? 0]))
    this.callers = callers
    // Mover un mando no hace que todos los animales vuelvan a empezar.
    this.due = callers.map((c) => before.get(c.call) ?? now + 1 + Math.random() * c.every)
  }

  /** ~5 veces por segundo. Al apagarse se sigue atendiendo hasta que se desvanece del todo. */
  tend(): void {
    if (!this.on && this.beds.size === 0) return
    this.tendBeds()
    if (this.on) this.tendCallers()
  }

  clear(): void {
    this.beds.clear()
    this.out = null
  }

  /** Enciende la cama que falte (una por llamada), ajusta su nivel y apaga las que ya no se oyen. */
  private tendBeds(): void {
    const ctx = this.stage.open()
    const { out, wanted } = this
    if (!ctx || !out || !wanted) return
    const now = ctx.currentTime
    let opened = false
    for (const bed of BEDS) {
      const level = wanted[bed] ?? 0
      let n = this.beds.get(bed)
      if (!n) {
        if (level <= 0 || opened) continue
        opened = true
        n = this.openBed(ctx, out, bed)
        this.beds.set(bed, n)
      }
      if (n.level !== level) {
        n.level = level
        n.gain.gain.setTargetAtTime(level, now, FADE_TAU)
        n.offAt = level > 0 ? 0 : now + FADE_TAU * 6
      } else if (n.offAt > 0 && now > n.offAt) {
        for (const s of n.sources) {
          s.stop()
          s.disconnect()
        }
        n.gain.disconnect()
        this.beds.delete(bed)
      }
    }
  }

  /** La misma cama a dos alturas del bucle, una a cada lado: estéreo ancho sin gastar el doble de memoria. */
  private openBed(ctx: AudioContext, out: GainNode, bed: Bed): BedNodes {
    const buf = this.stage.buffer(ctx, bed, () => bakeBed(bed))
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(out)
    const at = Math.random() * buf.duration
    const sources = [-0.7, 0.7].map((side, i) => {
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const pan = ctx.createStereoPanner()
      pan.pan.value = side
      src.connect(pan)
      pan.connect(gain)
      src.start(0, (at + (i * buf.duration) / 2.3) % buf.duration)
      return src
    })
    return { gain, sources, level: 0, offAt: 0 }
  }

  /** Lanza los sonidos sueltos que tocan, cada uno en su sitio y a su distancia. */
  private tendCallers(): void {
    const ctx = this.stage.open()
    const { out } = this
    if (!ctx || !out) return
    const now = ctx.currentTime
    for (let i = 0; i < this.callers.length; i++) {
      const c = this.callers[i]
      if (!c || now < (this.due[i] ?? 0)) continue
      this.due[i] = now + c.every * (0.45 + Math.random() * 1.1)
      const v = Math.floor(Math.random() * variantsOf(c.call))
      const src = ctx.createBufferSource()
      src.buffer = this.stage.buffer(ctx, `${c.call}${v}`, () => bake(c.call, v))
      src.playbackRate.value = c.call === 'crystal' ? 1 : 0.94 + Math.random() * 0.12
      const g = ctx.createGain()
      g.gain.value = c.gain * (0.4 + Math.random() * 0.6)
      const pan = ctx.createStereoPanner()
      pan.pan.value = Math.random() * 1.6 - 0.8
      src.connect(g)
      g.connect(pan)
      pan.connect(out)
      src.start(now + 0.02 + Math.random() * 0.15)
      src.onended = () => {
        src.disconnect()
        g.disconnect()
        pan.disconnect()
      }
      // Uno por llamada: nunca dos horneados seguidos ni dos animales a la vez.
      return
    }
  }
}
