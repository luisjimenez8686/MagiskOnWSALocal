import type { DayPhase } from '../../game/world/DayNightSystem'

/** Dibujo que se va pintando a ratos: mientras llega el nuevo se queda el de antes, y luego se funde con él. */
export interface Slot {
  readonly key: number
  value: unknown
  old: unknown
  /** Fundido del nuevo sobre el de antes (0–1). */
  fade: number
  phase: DayPhase | null
  gen: number
  job: Generator<void, unknown> | null
  /** Última vez que se pidió (s). */
  seen: number
}

/** ms por fotograma: con todo a la vista listo y si todavía falta algo. */
const CALM = 4
const HURRY = 11
/** s que tarda en fundirse un dibujo nuevo, y lo que se guarda uno que ya no se ve. */
const FADE = 0.9
const KEEP = 14

/**
 * Reparte el horneado del cielo entre fotogramas. Cada dibujo tiene su número (`key`) y se pide en cada fotograma por
 * orden de prisa; lo que nadie pide durante un rato se olvida.
 */
export class SkyBaker {
  private readonly slots = new Map<number, Slot>()
  private readonly queue: Slot[] = []
  private phase: DayPhase = 'day'
  private gen = 0
  private time = 0
  private hurry = false

  constructor(private readonly start: (key: number, phase: DayPhase) => Generator<void, unknown>) {}

  begin(phase: DayPhase, time: number): void {
    this.phase = phase
    this.time = time
    this.queue.length = 0
    this.hurry = false
  }

  /** Lo pintado ya no vale (otra isla): se olvida; o (hallazgos nuevos en los mismos pilares) se queda hasta que haya otro. */
  renew(forget: boolean): void {
    this.gen++
    if (forget) this.slots.clear()
  }

  /** ¿Está ya pintado? */
  ready(key: number): boolean {
    return (this.slots.get(key)?.value ?? null) !== null
  }

  /** Pide un dibujo. `now`: se está viendo ya. */
  ask(key: number, now: boolean): Slot {
    let s = this.slots.get(key)
    if (!s) this.slots.set(key, (s = { key, value: null, old: null, fade: 1, phase: null, gen: -1, job: null, seen: 0 }))
    s.seen = this.time
    if (s.phase !== this.phase || s.gen !== this.gen) {
      s.phase = this.phase
      s.gen = this.gen
      s.job = this.start(key, this.phase)
    }
    if (s.job) {
      this.queue.push(s)
      if (now && s.value === null) this.hurry = true
    }
    return s
  }

  /** Pinta lo que quepa en este fotograma. Devuelve true si no queda nada pendiente. */
  run(dt: number, ms = this.hurry ? HURRY : CALM): boolean {
    const end = performance.now() + ms
    let k = 0
    while (k < this.queue.length && performance.now() < end) {
      const s = this.queue[k]
      const r = s?.job?.next()
      if (!s || !r) {
        k++
        continue
      }
      if (!r.done) continue
      s.job = null
      s.old = s.value
      s.value = r.value
      s.fade = 0
      k++
    }
    for (const s of this.slots.values()) {
      if (s.fade < 1 && (s.fade += dt / FADE) >= 1) {
        s.fade = 1
        s.old = null
      }
      if (this.time - s.seen > KEEP || s.seen > this.time + 1) this.slots.delete(s.key)
    }
    return k >= this.queue.length
  }

  clear(): void {
    if (this.slots.size > 0) this.slots.clear()
  }
}
