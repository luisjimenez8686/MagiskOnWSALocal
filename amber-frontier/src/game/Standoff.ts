import { ATTACK } from './config'
import { RARITIES, SPECIES, TRUST_OF, type SpeciesId } from './speciesCatalog'
import { nerveOf } from './StudyActs'
import type { Rng } from './types'
import { mulberry } from './world/AtlasSystem'

/**
 * «Cara a cara»: un animal carga contra el equipo y hay que elegir, huir en el vehículo o plantarle cara. Quien aguanta lo
 * frena con bengalas, dardos sedantes y la torreta sónica hasta que se le pasa. Pero también puede ganar él: cada vez que se
 * cuela, alcanza a alguien (`hit`); la primera lo derriba, y la última lo hiere y tienen que irse (`FieldRisk`).
 *
 * Va por cargas: se prepara (escarba y brama), arranca y, justo antes de llegar, las bengalas lo paran o no. Hay que pararlo
 * unas cuantas veces (según su talla) antes de que se cuele otras tantas. Aquí solo están las reglas y su azar propio (no toca el de
 * la expedición); quién se mueve y por dónde lo lleva `ExpeditionSystem`.
 */
export type StandPhase = 'off' | 'gather' | 'rush' | 'halt' | 'slip' | 'back'

/** Qué hace el equipo si un animal lo ataca y nadie elige: lo que vea más prudente, o siempre lo mismo. */
export type AttackPlan = 'auto' | 'flee' | 'stand'
export const ATTACK_PLANS: readonly AttackPlan[] = ['auto', 'flee', 'stand']
export const isAttackPlan = (v: unknown): v is AttackPlan => typeof v === 'string' && (ATTACK_PLANS as readonly string[]).includes(v)

/** ¿Puede llegar a cargar contra el equipo? Los cazadores y quien tiene con qué defenderse, salvo los que se dejan tratar. */
export const canCharge = (id: SpeciesId): boolean => TRUST_OF[id] !== 'sociable' && nerveOf(id) !== 'bolt'

/** Cargas que hay que pararle hasta que se le pasa. */
export const chargesOf = (id: SpeciesId): number => ATTACK.need[SPECIES[id].size]

/** Probabilidad de pararle una carga. `edge`: preparación del equipo para este nivel (1 = la justa). */
export function stopChance(id: SpeciesId, edge: number): number {
  const c = ATTACK.stop
  const ready = edge < 1 ? c.short * (edge - 1) : c.ahead * (Math.min(c.edgeMax, edge) - 1)
  return Math.max(c.min, Math.min(c.max, c.base + ready + c.size[SPECIES[id].size] - c.rare * RARITIES.indexOf(SPECIES[id].rarity)))
}

/** Probabilidad de pararlo `need` veces antes de que se cuele `lives`, si cada carga se para con probabilidad `p`. */
export function standOdds(p: number, need: number, lives: number): number {
  if (need <= 0) return 1
  if (lives <= 0) return 0
  let term = p ** need
  let sum = term
  for (let k = 1; k < lives; k++) {
    term *= ((need + k - 1) / k) * (1 - p)
    sum += term
  }
  return Math.min(1, sum)
}

/** Lo que pasa en un paso. */
export type StandBeat = 'none' | 'gather' | 'rush' | 'halt' | 'slip' | 'hit' | 'back' | 'won' | 'lost'
export type StandClick = 'dart' | 'flare' | 'hush'

export class Standoff {
  phase: StandPhase = 'off'
  /** s en la fase en curso, y los que dura prepararse esta vez. */
  t = 0
  wait = 0
  /** Cargas que hay que parar y que se llevan paradas; veces que se ha colado y las que se aguantan. */
  need = 2
  stopped = 0
  slips = 0
  readonly lives: number = ATTACK.lives
  /** Probabilidad de pararle una carga, sin contar los dardos, y dardos que lleva puestos. */
  chance = 0.5
  darts = 0
  /** Ya se le ha tirado uno mientras se prepara; y hay una bengala a punto: esta carga se para seguro. */
  shot = false
  flare = false
  /** Ya se sabe cómo acaba esta carga. */
  judged = false
  /** Se ha colado y ya ha dado el golpe. */
  struck = false
  private rng: Rng = Math.random

  get on(): boolean {
    return this.phase !== 'off'
  }

  /** Lo de una carga cualquiera, con el sedante que lleve encima. */
  get hold(): number {
    return Math.min(ATTACK.stop.max, this.chance + ATTACK.dart.calm * this.darts)
  }

  /** Probabilidad de salirse con la suya, tal como está ahora la cosa. */
  get odds(): number {
    return standOdds(this.hold, this.need - this.stopped, this.lives - this.slips)
  }

  /** El instante de la bengala: desde que arranca hasta que casi ha llegado. */
  get prime(): boolean {
    return this.phase === 'rush' && !this.judged && !this.flare
  }

  /** s desde el golpe (negativos, los que faltan); −99 si no hay ninguno en marcha. */
  get sinceBlow(): number {
    return this.phase === 'slip' ? this.t - ATTACK.blow.at : -99
  }

  /** La que no aguantan: hiere a alguien. */
  get mortal(): boolean {
    return this.slips >= this.lives
  }

  /** Hay algo que hacer con un clic. */
  get open(): boolean {
    return this.prime || (this.phase === 'gather' && !this.shot && this.darts < ATTACK.dart.max)
  }

  /** Aún no ha empezado: se sabe a quién hay delante y lo que se puede esperar. */
  size(id: SpeciesId, edge: number, seed: number): void {
    this.phase = 'off'
    this.need = chargesOf(id)
    this.chance = stopChance(id, edge)
    this.stopped = this.slips = this.darts = 0
    this.shot = this.flare = this.judged = this.struck = false
    this.rng = mulberry(seed >>> 0)
  }

  begin(): void {
    this.gather(ATTACK.round.first)
  }

  stop(): void {
    this.phase = 'off'
  }

  private go(phase: StandPhase): void {
    this.phase = phase
    this.t = 0
  }

  private gather(r: readonly [number, number]): void {
    this.go('gather')
    this.wait = r[0] + (r[1] - r[0]) * this.rng()
    this.shot = this.flare = this.judged = false
  }

  /** Avanza `dt`. `home`: el animal ya ha vuelto a su sitio y está de cara. */
  step(dt: number, home: boolean): StandBeat {
    const r = ATTACK.round
    this.t += dt
    switch (this.phase) {
      case 'gather':
        if (this.t < this.wait) return 'none'
        this.go('rush')
        return 'rush'
      case 'rush': {
        const u = this.t / r.rush
        if (!this.judged && u >= r.judge) {
          this.judged = true
          // El azar se gasta siempre: la bengala a tiempo no cambia lo que venga después.
          const held = this.rng() < this.hold
          if (held || this.flare) {
            this.stopped++
            this.go('halt')
            return 'halt'
          }
        }
        if (u < 1) return 'none'
        this.slips++
        this.struck = false
        this.go('slip')
        return 'slip'
      }
      case 'halt':
        if (this.t < r.halt) return 'none'
        if (this.stopped >= this.need) {
          this.go('off')
          return 'won'
        }
        this.go('back')
        return 'back'
      case 'slip':
        if (!this.struck && this.t >= ATTACK.blow.at) {
          this.struck = true
          return 'hit'
        }
        if (this.t < r.slip) return 'none'
        // No aguantan otra: en cuanto se aparta para coger carrera, al vehículo.
        if (this.mortal) {
          this.go('off')
          return 'lost'
        }
        this.go('back')
        return 'back'
      case 'back':
        if (!home) return 'none'
        this.gather(r.gather)
        return 'gather'
      default:
        return 'none'
    }
  }

  /** Un clic: mientras se prepara, un dardo sedante (uno por vez); en plena carrera, la bengala que lo para en seco. */
  click(): StandClick {
    if (this.prime) {
      this.flare = true
      return 'flare'
    }
    if (!this.open) return 'hush'
    this.shot = true
    this.darts++
    return 'dart'
  }
}
