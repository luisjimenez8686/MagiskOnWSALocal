import { THEMES, type MusicScene, type Voice } from '../game/audio/Themes'
import { BAKE_RATE, INSTRUMENTS, bakeSample, zoneFor } from './instruments'

export interface BankNote {
  buffer: AudioBuffer
  /** Velocidad de reproducción para llegar a la nota pedida. */
  rate: number
  loop: boolean
}

/** Tiempo máximo de horneado por llamada (ms): nunca más de medio fotograma. */
const BUDGET_MS = 12

/** Instrumentos ya horneados. Se preparan poco a poco (`step`) para no dar tirones. */
export class SampleBank {
  private readonly buffers = new Map<string, { buffer: AudioBuffer; loop: boolean }>()
  private readonly queue: { voice: Voice; zone: number }[] = []
  private readonly asked = new Set<Voice>()

  constructor(private readonly ctx: AudioContext) {}

  /** Pide los instrumentos de una pieza: primero los imprescindibles, luego los que quizá hagan falta. */
  prepare(scene: MusicScene): void {
    const th = THEMES[scene]
    for (const v of ['piano', th.pad, 'bass', ...th.lead, th.color, 'celesta', 'strings', 'drum', 'tick'] as Voice[]) {
      if (this.asked.has(v)) continue
      this.asked.add(v)
      for (const zone of INSTRUMENTS[v].zones) this.queue.push({ voice: v, zone })
    }
  }

  /** ¿Está lo mínimo para empezar (piano y colchón)? */
  ready(scene: MusicScene): boolean {
    const pad = THEMES[scene].pad
    return !this.queue.some((q) => q.voice === 'piano' || q.voice === pad)
  }

  step(): void {
    const t0 = performance.now()
    while (this.queue.length > 0 && performance.now() - t0 < BUDGET_MS) {
      const q = this.queue.shift()
      if (q) this.zone(q.voice, q.zone)
    }
  }

  note(voice: Voice, midi: number): BankNote {
    const zone = zoneFor(voice, midi)
    const z = this.zone(voice, zone)
    return { buffer: z.buffer, loop: z.loop, rate: Math.pow(2, (midi - zone) / 12) }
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
