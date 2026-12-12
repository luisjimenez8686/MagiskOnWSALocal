import { t } from '../../i18n'
import { COMBAT, ENEMY_XP_PER_WAVE } from '../config'
import { Combatant } from './Combatant'
import type { Rect } from '../types'

import { BOSS_TUNING, type EnemyDef } from './EnemyRegistry'
import { ELITE, eliteMods, type EliteAffix } from './EliteAffixes'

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

/** Modificadores de la región (mecánica del mundo) aplicados al crear el enemigo. */
export interface EnemyMods {
  hpMult: number
  attackSpeedMult: number
  /** Fracción del HP máx. regenerada cada `BOSS_TUNING.regenInterval` s. */
  regenRatio: number
  /** Escudo inicial como fracción del HP máx. */
  shieldRatio: number
  damageMult: number
  critChance: number
  /** Daño crítico extra de los enemigos (Eco del Vacío). */
  critDamage?: number
}

export const NO_MODS: Readonly<EnemyMods> = {
  hpMult: 1, attackSpeedMult: 1, regenRatio: 0, shieldRatio: 0, damageMult: 1, critChance: 0,
}

export const WAVE_SCALING = { hp: 1.18, attack: 1.12, reward: 1.15 } as const

export function waveScale(wave: number, growth: number): number {
  return Math.pow(growth, Math.max(0, wave - 1))
}

/**
 * Curva de dificultad de vida y daño enemigos por nivel de poder (oleada equivalente w):
 *   escala = crecimiento^w * (1 + pendiente * w)^potencia
 * La parte polinómica endurece los primeros niveles (cada nivel temprano cuesta) y crece de forma
 * gradual después, al ritmo de las mejoras del héroe (sin un muro brusco). El oro sigue WAVE_SCALING.
 */
export const DIFFICULTY_CURVE = {
  /** Vida: solo polinómica, (1 + 0.35·w)^3.2. Calibrada por simulación: un jugador que mejora
   *  supera el Bosque Nv.3–4 en ~1 h, Nv.6–7 en ~3 h y Nv.10 en ~6–9 h. */
  hpGrowth: 1,
  /** Daño: exponencial suave (el golpe enemigo crece al ritmo de la vida del héroe). */
  atkGrowth: 1.12,
  slope: 0.35,
  hpPower: 3.2,
  atkPower: 0,
}

export function enemyScale(wave: number, stat: 'hp' | 'attack'): number {
  const c = DIFFICULTY_CURVE
  const w = Math.max(0, wave - 1)
  const hp = stat === 'hp'
  return Math.pow(hp ? c.hpGrowth : c.atkGrowth, w) * Math.pow(1 + c.slope * w, hp ? c.hpPower : c.atkPower)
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
  /** Vulnerable (Lluvia de Flechas): recibe más daño (s restantes). */
  vulnerableTime = 0
  /** Nombre mostrado (p. ej. el espectador que invocó al Jefe del Chat). */
  displayName: string
  /** Tiempo desde la muerte (para retirarlo cuando acabe la animación). */
  deathTime = 0
  /** Temporizador de la regeneración del Troll Ancestral. */
  private regenTimer: number = BOSS_TUNING.regenInterval
  /** Temporizador de habilidades visuales de jefe (aliento, aura). */
  abilityTimer = 0

  /** Golpes automáticos recibidos del héroe (Carga del Juramento / Primer Disparo). */
  heroHits = 0

  // --- Estados de las familias de arma ---
  /** Desgarro (hacha): cargas, daño por carga y segundo, y tiempo restante. */
  bleedStacks = 0
  bleedPerStack = 0
  bleedTime = 0
  private bleedTimer = 1
  /** Expuesto (virote rompe-escudos / Rompeguardias): recibe `exposedMult` de daño. */
  exposedTime = 0
  exposedMult = 1
  /** Descarga Fluida (varita): hechizos seguidos recibidos. */
  flowHits = 0
  /** Runa Detonante (grimorio): estalla al llegar a 0. */
  runeTime = 0
  runeDamage = 0

  /** Aturdido (Golpe de Escudo, Impacto Sísmico): s restantes. Lo usa la reacción Punto Débil. */
  stunTime = 0
  /** Enfriamiento interno de las Reacciones Elementales sobre este enemigo (s). */
  reactionCd = 0

  /** Telegrafiado de jefe: s que faltan para el golpe avisado (0 = sin aviso). */
  telegraphTime = 0
  /** Ataques de jefe empezados (cada `GAME_FEEL.bossTelegraphEvery` se avisa). */
  bossSwings = 0
  /** Estado de la parada del aviso actual: pendiente, parado o fallado (clic demasiado pronto). */
  parryState: 'pending' | 'parried' | 'missed' = 'pending'

  /** Escudo restante (absorbe daño antes que la vida). */
  shield = 0
  maxShield: number
  /** Modificadores efectivos (región + Élite). */
  readonly mods: Readonly<EnemyMods>

  constructor(
    public readonly def: EnemyDef,
    public readonly wave: number,
    /** Modificadores de la región, sin la Élite (para recrearlo igual). */
    public readonly baseMods: Readonly<EnemyMods> = NO_MODS,
    /** Afijo de Élite (último enemigo de cada oleada) o null. */
    public readonly elite: EliteAffix | null = null,
  ) {
    const mods = elite ? eliteMods(baseMods, elite) : baseMods
    super(def.width, def.height, Math.max(1, Math.round(def.hp * enemyScale(wave, 'hp') * mods.hpMult)))
    this.mods = mods
    this.maxShield = Math.round(this.maxHp * mods.shieldRatio)
    this.shield = this.maxShield
    this.attack = Math.max(1, Math.round(def.attack * enemyScale(wave, 'attack') * mods.damageMult))
    const eliteGold = elite ? ELITE.goldMult : 1
    const eliteXp = elite ? ELITE.xpMult : 1
    this.gold = Math.max(1, Math.round(def.gold * waveScale(wave, WAVE_SCALING.reward) * eliteGold))
    this.xp = Math.max(1, Math.round(def.xp * (1 + (Math.max(1, wave) - 1) * ENEMY_XP_PER_WAVE) * eliteXp))
    this.displayName = elite ? t('affix.displayName', { name: def.name, affix: elite.name }) : def.name
    this.anim.loop('walk')
  }

  /** Velocidad de ataque actual (el Hielo la reduce). */
  attackSpeedNow(chillMult: number): number {
    return this.def.attackSpeed * this.mods.attackSpeedMult * (this.chillTime > 0 ? chillMult : 1)
  }

  /** El escudo (Barrera de Escarcha) absorbe el daño primero. */
  override takeDamage(amount: number): boolean {
    if (this.dead) return false
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount)
      this.shield -= absorbed
      amount -= absorbed
      if (amount <= 0) {
        this.hitTimer = COMBAT.hitDuration
        return false
      }
    }
    return super.takeDamage(amount)
  }

  /** Suma una carga de sangrado (hasta `max`) y renueva su duración. */
  addBleed(perStack: number, max: number, duration: number): void {
    this.bleedStacks = Math.min(max, this.bleedStacks + 1)
    this.bleedPerStack = Math.max(this.bleedPerStack, perStack)
    if (this.bleedTime <= 0) this.bleedTimer = 1
    this.bleedTime = duration
  }

  /** Daño de sangrado de este frame (cada segundo, por carga). */
  tickBleed(dt: number): number {
    if (this.bleedTime <= 0 || this.dead) return 0
    this.bleedTime -= dt
    this.bleedTimer -= dt
    let out = 0
    if (this.bleedTimer <= 0) {
      this.bleedTimer += 1
      out = Math.max(1, Math.round(this.bleedPerStack * this.bleedStacks))
    }
    if (this.bleedTime <= 0) {
      this.bleedTime = 0
      this.bleedStacks = 0
    }
    return out
  }

  expose(mult: number, seconds: number): void {
    this.exposedMult = Math.max(this.exposedTime > 0 ? this.exposedMult : 1, mult)
    this.exposedTime = Math.max(this.exposedTime, seconds)
  }

  /** Planta una runa (si ya hay una, se queda la más fuerte). */
  plantRune(damage: number, delay: number): void {
    if (this.runeTime > 0 && this.runeDamage >= damage) return
    this.runeDamage = damage
    this.runeTime = delay
  }

  /** Daño de la runa si estalla este frame. */
  tickRune(dt: number): number {
    if (this.runeTime <= 0 || this.dead) return 0
    this.runeTime -= dt
    if (this.runeTime > 0) return 0
    this.runeTime = 0
    const d = this.runeDamage
    this.runeDamage = 0
    return d
  }

  tickChill(dt: number): void {
    if (this.chillTime > 0) this.chillTime = Math.max(0, this.chillTime - dt)
    if (this.exposedTime > 0) this.exposedTime = Math.max(0, this.exposedTime - dt)
    if (this.vulnerableTime > 0) this.vulnerableTime = Math.max(0, this.vulnerableTime - dt)
    if (this.stunTime > 0) this.stunTime = Math.max(0, this.stunTime - dt)
    if (this.reactionCd > 0) this.reactionCd = Math.max(0, this.reactionCd - dt)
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
  /** Escudo temporal (Eclipse del Rey Eclipsado). Devuelve los puntos añadidos. */
  addShield(ratio: number): number {
    const amount = Math.max(1, Math.round(this.maxHp * ratio))
    this.shield = Math.min(this.shield + amount, Math.max(this.maxShield, amount))
    this.maxShield = Math.max(this.maxShield, amount)
    return amount
  }

  tickRegen(dt: number): number {
    // Troll Ancestral (2%) o mecánica No-Muertos de la región (1.5%): se usa la mayor.
    const ratio = Math.max(this.def.ability === 'regen' ? BOSS_TUNING.regenRatio : 0, this.mods.regenRatio)
    if (ratio <= 0 || this.dead) return 0
    this.regenTimer -= dt
    if (this.regenTimer > 0) return 0
    this.regenTimer += BOSS_TUNING.regenInterval
    if (this.hp >= this.maxHp) return 0
    const amount = Math.max(1, Math.round(this.maxHp * ratio))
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
