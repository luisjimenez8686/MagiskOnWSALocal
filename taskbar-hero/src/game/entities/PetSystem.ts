import { AnimState } from '../graphics/SpriteAnimator'
import { pointInRect } from '../types'

export type PetId = 'wolf' | 'fairy' | 'dragon' | 'cat'
export type PetCurrency = 'gold' | 'souls'

export interface PetDef {
  id: PetId
  name: string
  description: string
  currency: PetCurrency
  cost: number
  /** Segundos entre habilidades (0 = solo pasiva). */
  interval: number
  /** Multiplicadores pasivos. */
  attackMult: number
  goldMult: number
  /** Vuela (se dibuja más arriba). */
  flying: boolean
}

export const PET_DEFS: Readonly<Record<PetId, PetDef>> = {
  wolf: {
    id: 'wolf',
    name: 'Lobo',
    description: '+10% ataque · Muerde cada 4 s',
    currency: 'gold',
    cost: 600,
    interval: 4,
    attackMult: 1.1,
    goldMult: 1,
    flying: false,
  },
  fairy: {
    id: 'fairy',
    name: 'Hada',
    description: 'Cura 3% de HP máx. cada 5 s',
    currency: 'gold',
    cost: 2500,
    interval: 5,
    attackMult: 1,
    goldMult: 1,
    flying: true,
  },
  cat: {
    id: 'cat',
    name: 'Gato Negro',
    description: '+15% oro · Atrapa al Goblin del Tesoro si pasa cerca',
    currency: 'gold',
    cost: 6000,
    interval: 0,
    attackMult: 1,
    goldMult: 1.15,
    flying: false,
  },
  dragon: {
    id: 'dragon',
    name: 'Mini Dragón',
    description: 'Lanza una bola de fuego cada 6 s',
    currency: 'souls',
    cost: 12,
    interval: 6,
    attackMult: 1,
    goldMult: 1,
    flying: true,
  },
}

export const PET_IDS = Object.keys(PET_DEFS) as PetId[]

export const PET_TUNING = {
  /** Daño del mordisco del lobo (fracción del ataque del héroe). */
  biteRatio: 0.6,
  /** Distancia máxima héroe → enemigo para morder. */
  biteRange: 70,
  /** Daño de la bola de fuego del dragón. */
  fireballRatio: 0.9,
  fireballRange: 420,
  /** Curación del hada (fracción del HP máximo). */
  healRatio: 0.03,
  /** Radio en el que el gato atrapa al goblin. */
  catchRadius: 48,
  /** Velocidad al ir a por botín físico (px/s): ~1.2 s hasta un objeto junto al enemigo. */
  fetchSpeed: 150,
  /** Separación detrás del héroe. */
  followOffset: 10,
} as const

export function isPetId(v: unknown): v is PetId {
  return typeof v === 'string' && v in PET_DEFS
}

/** Estado persistente: qué mascotas hay desbloqueadas y cuál acompaña al héroe. */
export interface PetState {
  unlocked: PetId[]
  active: PetId | null
}

export function newPetState(): PetState {
  return { unlocked: [], active: null }
}

/**
 * Mascota activa en el mundo: sigue al héroe y avisa cuando su habilidad está lista.
 * GameWorld decide si puede usarse (p. ej. el lobo necesita un enemigo cerca).
 */
export class Pet {
  readonly width = 22
  readonly height = 20
  readonly anim = new AnimState()
  x = 0
  feetY = 0
  private timer: number
  /** Tiempo del ataque visual (embestida/lanzamiento). */
  actionTime = 0
  /** Corazón al acariciarla. */
  loveTime = 0
  private time = 0
  /** Botín físico: x del objeto al que va a por él (null = sigue al héroe). */
  fetchX: number | null = null

  constructor(public readonly def: PetDef) {
    this.timer = def.interval
    this.anim.loop('idle')
  }

  get centerX(): number {
    return this.x + this.width / 2
  }

  /** Línea de dibujo: las voladoras flotan a media altura del héroe. */
  get drawFeetY(): number {
    return this.def.flying ? this.feetY - 18 + Math.round(Math.sin(this.time * 3) * 2) : this.feetY
  }

  get ready(): boolean {
    return this.def.interval > 0 && this.timer <= 0
  }

  /** Sigue al héroe por detrás. `moving`: si el héroe camina. */
  update(dt: number, heroX: number, feetY: number, moving: boolean): void {
    this.time += dt
    this.anim.update(dt)
    this.feetY = feetY
    if (this.fetchX !== null) {
      // Trota hacia el objeto a velocidad fija (~1.2 s en llegar desde detrás del grupo).
      const d = this.fetchX - this.centerX
      const step = Math.min(Math.abs(d), PET_TUNING.fetchSpeed * dt)
      this.x += Math.sign(d) * step
      moving = true
    } else {
      const target = heroX - this.width - PET_TUNING.followOffset
      const diff = target - this.x
      this.x += Math.abs(diff) < 1 ? diff : diff * Math.min(1, dt * 6)
    }
    if (this.def.interval > 0 && this.timer > 0) this.timer -= dt
    if (this.actionTime > 0) this.actionTime = Math.max(0, this.actionTime - dt)
    if (this.loveTime > 0) this.loveTime = Math.max(0, this.loveTime - dt)
    if (this.anim.looping || this.anim.finished) this.anim.loop(moving ? 'walk' : 'idle')
  }

  /** Consume la habilidad y reinicia el temporizador. */
  use(): void {
    this.timer = this.def.interval
    this.actionTime = 0.35
    this.anim.play('attack', 0.35)
  }

  hitTest(px: number, py: number): boolean {
    const top = this.drawFeetY - this.height
    return pointInRect(px, py, { x: this.x, y: top, width: this.width, height: this.height }, 2)
  }

  pet(): void {
    this.loveTime = 1.2
  }
}

export interface PetModifiers {
  attackMult: number
  goldMult: number
}

export function petModifiers(state: PetState): PetModifiers {
  if (!state.active) return { attackMult: 1, goldMult: 1 }
  const def = PET_DEFS[state.active]
  return { attackMult: def.attackMult, goldMult: def.goldMult }
}
