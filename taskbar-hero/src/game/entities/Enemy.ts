import { COMBAT } from '../config'
import { Combatant } from './Combatant'
import type { Rect } from '../types'

import { BOSS_TUNING, type EnemyDef } from './EnemyRegistry'

export {
  ENEMY_DEFS,
  ENEMY_IDS,
  BIOME_ROSTERS,
  NIGHT_ENEMIES,
  isEnemyTypeId,
  resolveEnemyId,
  type EnemyDef,
  type EnemyTypeId,
  type BossAbility,
} from './EnemyRegistry'

export const WAVE_SCALING = { hp: 1.18, attack: 1.12, reward: 1.15 } as const

export function waveScale(wave: number, growth: number): number {
  return Math.pow(growth, Math.max(0, wave - 1))
}

export interface Burn {
  ticksLeft: number
  tickDamage: number
  interval: number
  timer: number
}

let nextEnemyId = 1

export class Enemy extends Combatant {
  readonly id = nextEnemyId++
  readonly attack: number
  readonly gold: number
  readonly xp: number
  burn: Burn | null = null
  /** Ralentización por Hielo (s restantes). */
  chillTime = 0
  /** Nombre mostrado (p. ej. el espectador que invocó al Jefe del Chat). */
  displayName: string
  /** Tiempo desde la muerte (para retirarlo cuando acabe la animación). */
  deathTime = 0
  /** Temporizador de la regeneración del Troll Ancestral. */
  private regenTimer: number = BOSS_TUNING.regenInterval
  /** Temporizador de habilidades visuales de jefe (aliento, aura). */
  abilityTimer = 0

  constructor(
    public readonly def: EnemyDef,
    public readonly wave: number,
  ) {
    super(def.width, def.height, Math.round(def.hp * waveScale(wave, WAVE_SCALING.hp)))
    this.attack = Math.max(1, Math.round(def.attack * waveScale(wave, WAVE_SCALING.attack)))
    this.gold = Math.max(1, Math.round(def.gold * waveScale(wave, WAVE_SCALING.reward)))
    this.xp = Math.max(1, Math.round(def.xp * waveScale(wave, WAVE_SCALING.reward)))
    this.displayName = def.name
    this.anim.loop('walk')
  }

  /** Velocidad de ataque actual (el Hielo la reduce). */
  attackSpeedNow(chillMult: number): number {
    return this.def.attackSpeed * (this.chillTime > 0 ? chillMult : 1)
  }

  tickChill(dt: number): void {
    if (this.chillTime > 0) this.chillTime = Math.max(0, this.chillTime - dt)
  }

  /** Altura de vuelo (los voladores flotan sobre el suelo). */
  get hover(): number {
    return this.def.hover ?? 0
  }

  /** Los voladores elevan su hitbox (barras, proyectiles y click-through coinciden con el dibujo). */
  override get bounds(): Rect {
    const h = this.def.hover ?? 0
    return { x: this.x, y: this.feetY - this.height - h, width: this.width, height: this.height }
  }

  override get centerY(): number {
    return this.feetY - this.height / 2 - (this.def.hover ?? 0)
  }

  /**
   * Regeneración del Troll Ancestral: 2% del HP máximo cada 3 s.
   * Devuelve la vida curada este frame (0 si ninguna).
   */
  tickRegen(dt: number): number {
    if (this.def.ability !== 'regen' || this.dead) return 0
    this.regenTimer -= dt
    if (this.regenTimer > 0) return 0
    this.regenTimer += BOSS_TUNING.regenInterval
    if (this.hp >= this.maxHp) return 0
    const amount = Math.max(1, Math.round(this.maxHp * BOSS_TUNING.regenRatio))
    const healed = Math.min(amount, this.maxHp - this.hp)
    this.hp += healed
    return healed
  }

  get removable(): boolean {
    return this.dead && this.deathTime >= COMBAT.deathDuration
  }

  applyBurn(tickDamage: number, ticks: number, duration: number): void {
    const interval = duration / ticks
    this.burn = { ticksLeft: ticks, tickDamage, interval, timer: interval }
  }

  /** Avanza la quemadura. Devuelve el daño de tick aplicado este frame (0 si ninguno). */
  tickBurn(dt: number): number {
    const b = this.burn
    if (!b || this.dead) return 0
    b.timer -= dt
    if (b.timer > 0) return 0
    b.timer += b.interval
    b.ticksLeft--
    if (b.ticksLeft <= 0) this.burn = null
    return b.tickDamage
  }
}
