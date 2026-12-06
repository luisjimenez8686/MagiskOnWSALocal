import { HERO_BASE, HERO_BOOST } from '../config'
import { Combatant } from './Combatant'

/**
 * Héroe en combate: cuerpo + recursos temporales (Prisa del Golpe Sagrado, impulso manual).
 * La energía de la Definitiva vive en UltimateSystem.
 * El progreso permanente (nivel, oro, mejoras...) vive en PlayerProgress.
 */
export class Hero extends Combatant {
  /** Golpe Sagrado: +30% velocidad de ataque (s restantes). */
  hasteTime = 0
  hasteMult = 1
  boostTime = 0
  boostCooldown = 0
  /** Tiempo restante caído antes de revivir. */
  reviveTimer = 0
  /** Escudo absorbente (Cota del Eclipse). */
  shield = 0
  /** Enfriamiento de la resurrección de la Armadura del Rey Inmortal. */
  mythicReviveCooldown = 0
  /** Ataques hasta el próximo meteorito (Báculo del Dragón Ancestral). */
  meteorCounter = 0
  /** Ataques automáticos (habilidades "cada N ataques" del Camino del Héroe). */
  attackCount = 0
  /** Enfriamiento de Segundo Aliento / Rodar / Escudo de Maná (s). */
  secondWindCooldown = 0

  constructor(maxHp: number) {
    super(HERO_BASE.width, HERO_BASE.height, maxHp)
  }

  get hasted(): boolean {
    return this.hasteTime > 0
  }

  get boosted(): boolean {
    return this.boostTime > 0
  }

  /** Impulso manual de velocidad de ataque. Devuelve false si está en cooldown. */
  tryBoost(): boolean {
    if (this.boostCooldown > 0 || this.dead) return false
    this.boostTime = HERO_BOOST.duration
    this.boostCooldown = HERO_BOOST.cooldown
    return true
  }

  attackSpeedMultiplier(): number {
    return (
      (this.boosted ? HERO_BOOST.attackSpeedMult : 1) *
      (this.hasted ? this.hasteMult : 1)
    )
  }

  tickBuffs(dt: number): void {
    if (this.hasteTime > 0) this.hasteTime = Math.max(0, this.hasteTime - dt)
    if (this.boostTime > 0) this.boostTime = Math.max(0, this.boostTime - dt)
    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt)
    if (this.mythicReviveCooldown > 0) this.mythicReviveCooldown = Math.max(0, this.mythicReviveCooldown - dt)
    if (this.secondWindCooldown > 0) this.secondWindCooldown = Math.max(0, this.secondWindCooldown - dt)
  }

  /** Cambia la vida máxima conservando la proporción (o curando la diferencia). */
  setMaxHp(maxHp: number, mode: 'keepRatio' | 'healDiff' | 'full'): void {
    const old = this.maxHp
    this.maxHp = maxHp
    if (this.dead) return
    if (mode === 'full') this.hp = maxHp
    else if (mode === 'healDiff') this.hp = Math.min(maxHp, this.hp + Math.max(0, maxHp - old))
    else this.hp = Math.max(1, Math.round((this.hp / Math.max(1, old)) * maxHp))
  }
}
