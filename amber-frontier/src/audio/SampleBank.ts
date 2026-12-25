import { driveOf, THEMES, type MusicScene, type Voice } from '../game/audio/Themes'
import { UNPITCHED } from '../game/audio/Score'
import { BAKE_RATE, INSTRUMENTS, bakeSample, zoneFor } from './instruments'

export interface BankNote {
  buffer: AudioBuffer
  /** Velocidad de reproducción para llegar a la nota pedida. */
  rate: number
  loop: boolean
}

/** Tiempo máximo de horneado por llamada (ms): nunca más de medio fotograma. */
const BUDGET_MS = 12
/** Mientras quede algo por hornear, una tanda cada tantos ms. */
const PUMP_MS = 70
/** Tensión hasta la que un instrumento se considera imprescindible para empezar. */
const CORE = 0.3

/** Instrumentos de una pieza en el orden en que hacen falta: primero los de la cara que va a sonar. */
export function voicesOf(scene: MusicScene, action: boolean): { core: Voice[]; all: Voice[] } {
  const th = THEMES[scene]
  const drive = driveOf(scene)
  const calm: Voice[] = th.groove ? [th.pad, 'bass', th.lead[0], ...th.groove.lines.map((l) => l.voice)] : ['piano', th.pad]
  const calmAll: Voice[] = [...calm, 'piano', 'bass', ...th.lead, th.color, 'celesta', 'drum', 'tick', 'shaker']
  if (!drive) return { core: calm, all: [...new Set(calmAll)] }
  const by = [...drive.lines].sort((a, b) => (a.from ?? 0) - (b.from ?? 0))
  const core: Voice[] = [th.pad, 'bass', drive.lead[0], ...by.filter((l) => (l.from ?? 0) <= CORE).map((l) => l.voice)]
  const band: Voice[] = [...core, drive.lead[1], ...by.map((l) => l.voice), 'snare', 'drum', 'cymbal', 'stacc', 'strings', 'horn']
  return action ? { core, all: [...new Set([...band, ...calmAll])] } : { core: calm, all: [...new Set([...calmAll, ...band])] }
}

/** Instrumentos ya horneados. Se preparan poco a poco, por tandas cortas, para no dar tirones. */
export class SampleBank {
  private readonly buffers = new Map<string, { buffer: AudioBuffer; loop: boolean }>()
  private readonly queue: { voice: Voice; zone: number }[] = []
  private readonly asked = new Set<Voice>()
  private pump: number | null = null

  constructor(private readonly ctx: AudioContext) {}

  /** Pide los instrumentos de una pieza; los de la cara que suena pasan delante de lo que ya esperaba. */
  prepare(scene: MusicScene, action: boolean): void {
    const { all } = voicesOf(scene, action)
    for (const v of all) {
      if (this.asked.has(v)) continue
      this.asked.add(v)
      for (const zone of INSTRUMENTS[v].zones) this.queue.push({ voice: v, zone })
    }
    const rank = (v: Voice): number => { const i = all.indexOf(v); return i < 0 ? all.length : i }
    this.queue.sort((a, b) => rank(a.voice) - rank(b.voice))
    if (this.queue.length > 0 && this.pump === null) this.pump = window.setInterval(() => this.step(), PUMP_MS)
  }

  /** ¿Está lo imprescindible para empezar? */
  ready(scene: MusicScene, action: boolean): boolean {
    if (this.queue.length === 0) return true
    const { core } = voicesOf(scene, action)
    return !this.queue.some((q) => core.includes(q.voice))
  }

  private step(): void {
    const t0 = performance.now()
    while (this.queue.length > 0 && performance.now() - t0 < BUDGET_MS) {
      const q = this.queue.shift()
      if (q) this.zone(q.voice, q.zone)
    }
    if (this.queue.length === 0 && this.pump !== null) {
      window.clearInterval(this.pump)
      this.pump = null
    }
  }

  /** Muestra para una nota. Si su instrumento aún se está horneando, `null`: entrará en cuanto esté, sin tirones. */
  note(voice: Voice, midi: number, force = false): BankNote | null {
    const zone = zoneFor(voice, midi)
    if (!force && !this.buffers.has(`${voice}${zone}`) && this.queue.some((q) => q.voice === voice && q.zone === zone)) return null
    const z = this.zone(voice, zone)
    return { buffer: z.buffer, loop: z.loop, rate: UNPITCHED.has(voice) && INSTRUMENTS[voice].zones.length === 1 ? 1 : Math.pow(2, (midi - zone) / 12) }
  }

  private zone(voice: Voice, zone: number): { buffer: AudioBuffer; loop: boolean } {
    const key = `${voice}${zone}`
    let z = this.buffers.get(key)
    if (!z) {
      const s = bakeSample(voice, zone)
      const buffer = this.ctx.createBuffer(s.channels.length, s.channels[0]?.length ?? 1, BAKE_RATE)
      s.channels.forEach((c, i) => buffer.copyToChannel(c as Float32Array<ArrayBuffer>, i))
      z = { buffer, loop: s.loop }
      this.buffers.set(key, z)
    }
    return z
  }
}
