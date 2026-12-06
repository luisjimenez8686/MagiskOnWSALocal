import { getClass, type ClassId } from './classes/ClassRegistry'
import { CRIT_CAP, HERO_BASE } from './config'
import type { Item } from './items/ItemCatalog'
import { UPGRADE_EFFECT, type UpgradeLevels } from './UpgradeSystem'

export interface StatBlock {
  maxHp: number
  attack: number
  attackSpeed: number
  critChance: number
}

export interface StatSources {
  level: number
  classId: ClassId
  upgrades: UpgradeLevels
  /** Objetos equipados (arma, armadura, herramienta). */
  equipment: readonly (Item | null)[]
  /** Multiplicador final de ataque (perks de Ascensión, mascotas...). */
  attackMult?: number
  /** Multiplicador de las stats del equipo (Herrería del Bastión). */
  equipmentMult?: number
}

/**
 * Estadísticas permanentes del héroe (sin buffs temporales).
 * Orden: base + nivel → multiplicadores de clase → + mejoras + arma.
 */
export function computeStats(src: StatSources): StatBlock {
  const cls = getClass(src.classId)
  const lv = Math.max(0, src.level - 1)
  const em = src.equipmentMult ?? 1
  const w = { maxHp: 0, attack: 0, attackSpeed: 0, critChance: 0 }
  for (const item of src.equipment) {
    if (!item) continue
    const raw = item.stats
    w.maxHp += (raw.maxHp ?? 0) * em
    w.attack += (raw.attack ?? 0) * em
    w.attackSpeed += (raw.attackSpeed ?? 0) * em
    w.critChance += (raw.critChance ?? 0) * em
  }

  const baseHp = HERO_BASE.maxHp + lv * HERO_BASE.perLevel.maxHp
  const baseAtk = HERO_BASE.attack + lv * HERO_BASE.perLevel.attack

  const maxHp =
    baseHp * cls.hpMult + src.upgrades.armor * UPGRADE_EFFECT.armor + (w.maxHp ?? 0)
  const attack =
    baseAtk * cls.attackMult + src.upgrades.sword * UPGRADE_EFFECT.sword + (w.attack ?? 0)
  const attackSpeed =
    HERO_BASE.attackSpeed * cls.attackSpeedMult +
    src.upgrades.agility * UPGRADE_EFFECT.agility +
    (w.attackSpeed ?? 0)
  const critChance = Math.min(
    CRIT_CAP,
    HERO_BASE.critChance +
      cls.critBonus +
      src.upgrades.precision * UPGRADE_EFFECT.precision +
      (w.critChance ?? 0),
  )

  return {
    maxHp: Math.round(maxHp),
    attack: Math.round(attack * (src.attackMult ?? 1)),
    attackSpeed: Math.round(attackSpeed * 100) / 100,
    critChance,
  }
}

export function xpToNextLevel(level: number, base = 20, growth = 1.25): number {
  return Math.floor(base * Math.pow(growth, level - 1))
}
