import { WORLD_EVENTS } from '../config'
import { randRange, type Rng } from '../types'

/**
 * (12) Eventos del mundo durante la expedición: uno cada 15–25 min de juego VISIBLE en modo
 * Expedición, como mucho uno activo y sin acumularse con la ventana oculta (el reloj se congela).
 *  - Dron Perdido: flota sobre el camino; clic → ADN.
 *  - Excavación Relámpago: 30 s con fósiles ×2.
 *  - Convoy de Suministros: escolta durante un tramo → suministros + fondos.
 */
export type WorldEventKind = 'drone' | 'dig' | 'convoy'

export interface WorldEvent {
  active: boolean
  kind: WorldEventKind
  /** Segundos restantes (dron, excavación) o transcurridos (convoy). */
  time: number
  x: number
}

export type WorldEventOutcome =
  | { type: 'worldStart'; kind: WorldEventKind }
  | { type: 'worldEnd'; kind: WorldEventKind; success: boolean }

export class WorldEventSystem {
  readonly event: WorldEvent = { active: false, kind: 'drone', time: 0, x: 0 }
  private timer: number
  private readonly out: WorldEventOutcome[] = []

  constructor(private readonly rng: Rng) {
    this.timer = randRange(rng, WORLD_EVENTS.minSeconds, WORLD_EVENTS.maxSeconds)
  }

  get fossilMult(): number {
    return this.event.active && this.event.kind === 'dig' ? WORLD_EVENTS.digMult : 1
  }

  /** Solo avanza si la franja se ve y estamos en Expedición (`running`). */
  update(dt: number, running: boolean, width: number): readonly WorldEventOutcome[] {
    this.out.length = 0
    if (!running) return this.out
    const e = this.event
    if (e.active) {
      if (e.kind === 'convoy') e.time += dt
      else {
        e.time -= dt
        if (e.time <= 0) this.end(e.kind === 'dig')
      }
      return this.out
    }
    this.timer -= dt
    if (this.timer > 0) return this.out
    this.start(this.pick(), width)
    return this.out
  }

  /** Fuerza un evento (depuración / pruebas). */
  force(kind: WorldEventKind, width: number): void {
    if (this.event.active) this.event.active = false
    this.out.length = 0
    this.start(kind, width)
  }

  private pick(): WorldEventKind {
    const r = this.rng()
    return r < 0.4 ? 'drone' : r < 0.7 ? 'dig' : 'convoy'
  }

  private start(kind: WorldEventKind, width: number): void {
    const e = this.event
    e.active = true
    e.kind = kind
    e.time = kind === 'drone' ? WORLD_EVENTS.droneLife : kind === 'dig' ? WORLD_EVENTS.digSeconds : 0
    e.x = Math.round(width * randRange(this.rng, 0.45, 0.7))
    this.out.push({ type: 'worldStart', kind })
  }

  private end(success: boolean): void {
    const kind = this.event.kind
    this.event.active = false
    this.timer = randRange(this.rng, WORLD_EVENTS.minSeconds, WORLD_EVENTS.maxSeconds)
    this.out.push({ type: 'worldEnd', kind, success })
  }

  /** Clic en el dron: lo recoge. */
  collectDrone(): readonly WorldEventOutcome[] {
    this.out.length = 0
    if (this.event.active && this.event.kind === 'drone') this.end(true)
    return this.out
  }

  /** El equipo terminó un tramo: si había convoy, llega a destino. */
  stageDone(): readonly WorldEventOutcome[] {
    this.out.length = 0
    if (this.event.active && this.event.kind === 'convoy') this.end(true)
    return this.out
  }
}
