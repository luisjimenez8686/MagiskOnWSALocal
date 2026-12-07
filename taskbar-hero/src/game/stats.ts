import { getClass, type ClassId } from './classes/ClassRegistry'
import { CRIT_CAP, HERO_BASE, XP_CURVE } from './config'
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
  /** Bonos porcentuales de los Talentos de clase. */
  talentPct?: { hp: number; atk: number; aspd: number }
  /** Crítico plano extra (Sets de Equipo), respeta el tope. */
  critBonus?: number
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
      (w.critChance ?? 0) +
      (src.critBonus ?? 0),
  )

  const t = src.talentPct ?? { hp: 0, atk: 0, aspd: 0 }
  return {
    maxHp: Math.round(maxHp * (1 + t.hp)),
    attack: Math.round(attack * (src.attackMult ?? 1) * (1 + t.atk)),
    attackSpeed: Math.round(attackSpeed * (1 + t.aspd) * 100) / 100,
    critChance,
  }
}

/** XP necesaria para pasar de `level` a `level + 1` (curva polinómica lenta). */
export function xpToNextLevel(level: number): number {
  const L = Math.max(1, level)
  return Math.floor(XP_CURVE.a * Math.pow(L, XP_CURVE.exp) + XP_CURVE.lin * L)
}

/** Curva anterior (exponencial rápida): solo para migrar guardados ≤ v9. */
export function legacyXpToNextLevel(level: number): number {
  return Math.floor(20 * Math.pow(1.25, Math.max(1, level) - 1))
}
