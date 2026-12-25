/**
 * (L5·5) Fenómenos del archipiélago: cada 10–12 minutos de juego pasa algo bonito en el cielo o en la costa, sin que haya que
 * tocar nada. Cometas al atardecer o de noche (los huevos van más deprisa), una bandada de pterosaurios de paso (las fotos valen
 * más), una marea que se retira y descubre conchas y vetas de ADN, y un arcoíris doble cuando escampa (bienestar en el Parque).
 * Con la ventana oculta o el equipo descansando, espera. Lógica pura, con su propio azar: no gasta el de la partida.
 */
import { PHENOMENA } from './config'
import type { DayPhase } from './world/DayNightSystem'

export const PHENOMENON_IDS = ['comets', 'flock', 'lowTide', 'rainbow'] as const
export type PhenomenonId = (typeof PHENOMENON_IDS)[number]

/** Lo que deja al descubierto la marea: nautilo, almeja, estrella y veta de ADN. */
export interface TideFind {
  /** Posición en la isla (distancia recorrida + x de pantalla). */
  x: number
  kind: 0 | 1 | 2 | 3
  /** Segundos desde el principio a los que alguien lo recoge; −1 cuando ya no está. */
  at: number
}

/** Dónde está la vista (objeto reutilizado). */
export interface PhenomenaScene {
  /** ¿Se ve el cielo? (ni bajo tierra, ni bajo el agua, ni entre las nubes). */
  sky: boolean
  /** ¿Es una costa con marea? */
  coast: boolean
  phase: DayPhase
  /** ¿Llueve o hay tormenta? El arcoíris sale al terminar. */
  wet: boolean
  distance: number
  width: number
}

export type PhenomenaOutcome =
  | { type: 'start'; id: PhenomenonId }
  | { type: 'find'; x: number; kind: TideFind['kind'] }
  | { type: 'boonEnd'; id: PhenomenonId }

export interface PhenomenaState {
  /** Segundos hasta el siguiente. */
  wait: number
  /** Veces que se ha visto cada uno, en el orden de `PHENOMENON_IDS`. */
  seen: number[]
}

export class PhenomenaSystem {
  active: PhenomenonId | null = null
  /** Segundos desde que empezó el que está a la vista. */
  t = 0
  /** Su efecto dura más que su estampa. */
  boon: PhenomenonId | null = null
  boonLeft = 0
  readonly finds: TideFind[] = []
  readonly state: PhenomenaState
  /** Semilla de su azar (cambia en cada sesión; en las pruebas, fija). */
  seed = 1
  private draws = 0
  private last: PhenomenonId | null = null
  /** Lo que llevaba lloviendo (s) y lo pasado desde el último fenómeno. */
  private wet = 0
  private since: number = PHENOMENA.rainbowGap
  private readonly out: PhenomenaOutcome[] = []

  constructor() {
    this.state = { wait: this.roll(PHENOMENA.minSeconds, PHENOMENA.maxSeconds), seen: PHENOMENON_IDS.map(() => 0) }
  }

  private rnd(): number {
    const x = Math.sin((this.seed % 9973) * 12.9898 + ++this.draws * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  private roll(a: number, b: number): number {
    return a + (b - a) * this.rnd()
  }

  has(id: PhenomenonId): boolean {
    return this.boon === id
  }

  /** 0..1: entra y se va poco a poco. */
  get alpha(): number {
    if (this.active === null) return 0
    return Math.max(0, Math.min(1, this.t / PHENOMENA.fade, (PHENOMENA.seconds[this.active] - this.t) / PHENOMENA.fade))
  }

  private fits(id: PhenomenonId, s: PhenomenaScene): boolean {
    switch (id) {
      case 'comets': return s.sky && s.phase !== 'day' && !s.wet
      case 'flock': return s.sky && s.phase !== 'night' && !s.wet
      case 'lowTide': return s.coast
      case 'rainbow': return s.sky && s.phase !== 'night'
    }
  }

  update(dt: number, s: PhenomenaScene): readonly PhenomenaOutcome[] {
    this.out.length = 0
    this.since += dt
    if (this.boon !== null) {
      this.boonLeft -= dt
      if (this.boonLeft <= 0) {
        this.out.push({ type: 'boonEnd', id: this.boon })
        this.boon = null
      }
    }
    const dried = !s.wet && this.wet >= PHENOMENA.rainSeconds
    this.wet = s.wet ? this.wet + dt : 0
    if (this.active !== null) this.step(dt, s)
    else {
      this.state.wait = Math.max(0, this.state.wait - dt)
      if (dried && this.since >= PHENOMENA.rainbowGap && this.fits('rainbow', s)) this.start('rainbow', s)
      else if (this.state.wait <= 0) {
        const pick = this.pick(s)
        if (pick) this.start(pick, s)
        else this.state.wait = PHENOMENA.retry
      }
    }
    return this.out
  }

  private step(dt: number, s: PhenomenaScene): void {
    const id = this.active
    if (id === null) return
    this.t += dt
    // La marea se queda en su isla: al irse, se acaba.
    if (this.t >= PHENOMENA.seconds[id] || (id === 'lowTide' && !s.coast)) {
      this.active = null
      this.finds.length = 0
      return
    }
    for (const f of this.finds) {
      if (f.at < 0 || (this.t < f.at && f.x - s.distance > PHENOMENA.reach)) continue
      f.at = -1
      this.out.push({ type: 'find', x: f.x - s.distance, kind: f.kind })
    }
  }

  /** Uno de los que caben en la escena; si hay otro, no se repite el último. */
  private pick(s: PhenomenaScene): PhenomenonId | null {
    const can = PHENOMENON_IDS.filter((id) => id !== 'rainbow' && this.fits(id, s))
    const fresh = can.length > 1 ? can.filter((id) => id !== this.last) : can
    return fresh[Math.floor(this.rnd() * fresh.length)] ?? null
  }

  /** Empieza uno (también a mano, en las pruebas). */
  start(id: PhenomenonId, s: PhenomenaScene): void {
    this.active = id
    this.last = id
    this.t = 0
    this.since = 0
    this.boon = id
    this.boonLeft = PHENOMENA.boonSeconds
    this.state.wait = this.roll(PHENOMENA.minSeconds, PHENOMENA.maxSeconds)
    const i = PHENOMENON_IDS.indexOf(id)
    this.state.seen[i] = (this.state.seen[i] ?? 0) + 1
    this.finds.length = 0
    if (id === 'lowTide') {
      const n = PHENOMENA.finds
      for (let k = 0; k < n; k++) {
        this.finds.push({
          x: Math.round(s.distance + s.width * (0.3 + (0.66 * (k + 0.2 + this.rnd() * 0.6)) / n)),
          kind: (k % 2 === 1 ? 3 : Math.floor(this.rnd() * 3)) as TideFind['kind'],
          at: PHENOMENA.fade + 6 + (k * (PHENOMENA.seconds.lowTide - PHENOMENA.fade * 2 - 12)) / n,
        })
      }
    }
    this.out.push({ type: 'start', id })
  }

  load(v: unknown): void {
    const o = typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
    const wait = o['wait']
    if (typeof wait === 'number' && Number.isFinite(wait)) this.state.wait = Math.min(PHENOMENA.maxSeconds, Math.max(PHENOMENA.retry, wait))
    const seen = Array.isArray(o['seen']) ? (o['seen'] as unknown[]) : []
    PHENOMENON_IDS.forEach((_, i) => {
      const n = seen[i]
      this.state.seen[i] = typeof n === 'number' && Number.isFinite(n) ? Math.min(1e6, Math.max(0, Math.floor(n))) : 0
    })
    this.active = null
    this.boon = null
    this.finds.length = 0
  }
}
