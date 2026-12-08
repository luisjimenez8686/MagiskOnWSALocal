import { t } from '../../i18n'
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
    get name() {
      return t('petdef.wolf.name')
    },
    get description() {
      return t('petdef.wolf.description')
    },
    currency: 'gold',
    cost: 600,
    interval: 4,
    attackMult: 1.1,
    goldMult: 1,
    flying: false,
  },
  fairy: {
    id: 'fairy',
    get name() {
      return t('petdef.fairy.name')
    },
    get description() {
      return t('petdef.fairy.description')
    },
    currency: 'gold',
    cost: 2500,
    interval: 5,
    attackMult: 1,
    goldMult: 1,
    flying: true,
  },
  cat: {
    id: 'cat',
    get name() {
      return t('petdef.cat.name')
    },
    get description() {
      return t('petdef.cat.description')
    },
    currency: 'gold',
    cost: 6000,
    interval: 0,
    attackMult: 1,
    goldMult: 1.15,
    flying: false,
  },
  dragon: {
    id: 'dragon',
    get name() {
      return t('petdef.dragon.name')
    },
    get description() {
      return t('petdef.dragon.description')
    },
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

/** Etapa de evolución: 0 Cría/Base · 1 Crecido · 2 Alfa/Ancestral (persiste al Ascender). */
export type PetEvolutionStage = 0 | 1 | 2
export const MAX_PET_STAGE: PetEvolutionStage = 2

/** Efecto de una mascota en una etapa. */
export interface PetStageStats {
  /** Segundos entre habilidades (0 = solo pasiva). */
  interval: number
  attackMult: number
  goldMult: number
  /** Multiplicador del daño de la habilidad (mordisco / bola de fuego). */
  damageMult: number
  /** Curación del hada (fracción de la vida máxima). */
  healRatio: number
  /** Energía extra de la Definitiva en cada pulso de curación (fracción de la barra). */
  healEnergy: number
  /** Sangrado del mordisco: fracción del mordisco repartida en `bleedSeconds`. */
  bleedRatio: number
  bleedSeconds: number
  /** Quemadura de la bola de fuego: ticks del `burnRatio` del daño de la bola. */
  burnRatio: number
  burnTicks: number
  /** Radio en el que el gato atrapa al goblin. */
  catchRadius: number
  /** Probabilidad de botín extra (multiplicador de probabilidad). */
  lootPct: number
}

const BASE_STAGE: Omit<PetStageStats, 'interval' | 'attackMult' | 'goldMult'> = {
  damageMult: 1, healRatio: 0, healEnergy: 0, bleedRatio: 0, bleedSeconds: 0, burnRatio: 0, burnTicks: 0, catchRadius: 48, lootPct: 0,
}

export const PET_EVOLUTION: Readonly<Record<PetId, readonly [PetStageStats, PetStageStats, PetStageStats]>> = {
  wolf: [
    { ...BASE_STAGE, interval: 4, attackMult: 1.1, goldMult: 1 },
    { ...BASE_STAGE, interval: 3.5, attackMult: 1.15, goldMult: 1 },
    { ...BASE_STAGE, interval: 3, attackMult: 1.22, goldMult: 1, bleedRatio: 0.15, bleedSeconds: 3 },
  ],
  fairy: [
    { ...BASE_STAGE, interval: 5, attackMult: 1, goldMult: 1, healRatio: 0.03 },
    { ...BASE_STAGE, interval: 4.5, attackMult: 1, goldMult: 1, healRatio: 0.045 },
    { ...BASE_STAGE, interval: 4, attackMult: 1, goldMult: 1, healRatio: 0.06, healEnergy: 0.05 },
  ],
  cat: [
    { ...BASE_STAGE, interval: 0, attackMult: 1, goldMult: 1.15 },
    { ...BASE_STAGE, interval: 0, attackMult: 1, goldMult: 1.22, catchRadius: 80 },
    { ...BASE_STAGE, interval: 0, attackMult: 1, goldMult: 1.3, catchRadius: 120, lootPct: 0.05 },
  ],
  dragon: [
    { ...BASE_STAGE, interval: 6, attackMult: 1, goldMult: 1 },
    { ...BASE_STAGE, interval: 5, attackMult: 1, goldMult: 1, damageMult: 1.25 },
    { ...BASE_STAGE, interval: 4, attackMult: 1, goldMult: 1, damageMult: 1.5, burnRatio: 0.15, burnTicks: 2 },
  ],
}

/** Trigo para subir de etapa: [0→1, 1→2]. */
export const PET_FEED_COST: readonly number[] = [300, 1200]
/** Horas de mantenimiento del Ejército que alimentar a la mascota nunca puede tocar. */
export const PET_ARMY_RESERVE_HOURS = 4

export function isPetStage(v: unknown): v is PetEvolutionStage {
  return v === 0 || v === 1 || v === 2
}

export function petStage(state: PetState, id: PetId): PetEvolutionStage {
  return state.stages[id] ?? 0
}

export function petStageStats(id: PetId, stage: PetEvolutionStage): PetStageStats {
  return PET_EVOLUTION[id][stage]
}

/** Trigo para la siguiente etapa (null si ya es Alfa/Ancestral). */
export function feedCost(state: PetState, id: PetId): number | null {
  const st = petStage(state, id)
  return st >= MAX_PET_STAGE ? null : (PET_FEED_COST[st] ?? null)
}

export type FeedCheck =
  | { ok: true; cost: number }
  | { ok: false; reason: 'locked' | 'max' | 'wheat' | 'reserve'; cost: number; reserve: number }

/** ¿Se puede alimentar? `reserve`: Trigo que debe quedar para el Ejército. */
export function feedCheck(state: PetState, id: PetId, wheat: number, reserve: number): FeedCheck {
  const cost = feedCost(state, id) ?? 0
  if (!state.unlocked.includes(id)) return { ok: false, reason: 'locked', cost, reserve }
  if (petStage(state, id) >= MAX_PET_STAGE) return { ok: false, reason: 'max', cost, reserve }
  if (wheat < cost) return { ok: false, reason: 'wheat', cost, reserve }
  if (wheat - cost < reserve) return { ok: false, reason: 'reserve', cost, reserve }
  return { ok: true, cost }
}

export function isPetId(v: unknown): v is PetId {
  return typeof v === 'string' && v in PET_DEFS
}

/** Estado persistente: qué mascotas hay desbloqueadas y cuál acompaña al héroe. */
export interface PetState {
  unlocked: PetId[]
  active: PetId | null
  /** v15: etapa de evolución por mascota (ausente = 0). */
  stages: Partial<Record<PetId, PetEvolutionStage>>
}

export function newPetState(): PetState {
  return { unlocked: [], active: null, stages: {} }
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

  readonly stats: PetStageStats

  constructor(
    public readonly def: PetDef,
    public readonly stage: PetEvolutionStage = 0,
  ) {
    this.stats = petStageStats(def.id, stage)
    this.timer = this.stats.interval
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
    return this.stats.interval > 0 && this.timer <= 0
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
    if (this.stats.interval > 0 && this.timer > 0) this.timer -= dt
    if (this.actionTime > 0) this.actionTime = Math.max(0, this.actionTime - dt)
    if (this.loveTime > 0) this.loveTime = Math.max(0, this.loveTime - dt)
    if (this.anim.looping || this.anim.finished) this.anim.loop(moving ? 'walk' : 'idle')
  }

  /** Consume la habilidad y reinicia el temporizador. */
  use(): void {
    this.timer = this.stats.interval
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
  lootPct: number
}

export function petModifiers(state: PetState): PetModifiers {
  if (!state.active) return { attackMult: 1, goldMult: 1, lootPct: 0 }
  const st = petStageStats(state.active, petStage(state, state.active))
  return { attackMult: st.attackMult, goldMult: st.goldMult, lootPct: st.lootPct }
}
