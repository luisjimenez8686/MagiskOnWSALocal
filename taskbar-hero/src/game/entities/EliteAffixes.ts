import { t } from '../../i18n'
import type { BiomeId } from '../world/BiomeSystem'
import type { EnemyMods } from './Enemy'

/**
 * Élites: el último enemigo de cada oleada es una versión reforzada con un afijo propio del bioma.
 * Lógica pura (sin DOM). Dan más oro, XP, botín y Emblemas de Valor.
 */

export type EliteAffixId = 'savage' | 'undying' | 'molten' | 'glacial' | 'abyssal' | 'stellar' | 'hollow'

export interface EliteAffix {
  id: EliteAffixId
  /** Adjetivo que se añade al nombre ("Orco Guerrero Salvaje"). */
  name: string
  /** Efecto en una línea para avisos y tooltips. */
  effect: string
  /** Color del nombre y del marco de la barra. */
  color: string
  /** Modificadores extra (se combinan con los de la región). */
  mods: Partial<EnemyMods>
}

/** Multiplicadores base de toda Élite (además de su afijo). */
export const ELITE = {
  hpMult: 2.6,
  damageMult: 1.3,
  goldMult: 3,
  xpMult: 2.5,
  /** Multiplicador de probabilidad de botín. */
  dropMult: 2,
} as const

export const ELITE_AFFIXES: Readonly<Record<BiomeId, EliteAffix>> = {
  forest: { id: 'savage', get name() { return t('affix.forest.name') }, get effect() { return t('affix.forest.effect') }, color: '#86efac', mods: { attackSpeedMult: 1.35 } },
  catacombs: { id: 'undying', get name() { return t('affix.catacombs.name') }, get effect() { return t('affix.catacombs.effect') }, color: '#d8b4fe', mods: { regenRatio: 0.03 } },
  volcano: { id: 'molten', get name() { return t('affix.volcano.name') }, get effect() { return t('affix.volcano.effect') }, color: '#fb923c', mods: { critChance: 0.2 } },
  tundra: { id: 'glacial', get name() { return t('affix.tundra.name') }, get effect() { return t('affix.tundra.effect') }, color: '#93c5fd', mods: { shieldRatio: 0.3 } },
  coast: { id: 'abyssal', get name() { return t('affix.coast.name') }, get effect() { return t('affix.coast.effect') }, color: '#5eead4', mods: { damageMult: 1.25 } },
  astral: { id: 'stellar', get name() { return t('affix.astral.name') }, get effect() { return t('affix.astral.effect') }, color: '#e879f9', mods: { shieldRatio: 0.15, regenRatio: 0.015 } },
  void: { id: 'hollow', get name() { return t('affix.void.name') }, get effect() { return t('affix.void.effect') }, color: '#a78bfa', mods: { damageMult: 1.15, critChance: 0.1 } },
}

/** Combina los modificadores de la región con los de la Élite. */
export function eliteMods(base: Readonly<EnemyMods>, affix: EliteAffix): EnemyMods {
  const m = affix.mods
  return {
    hpMult: base.hpMult * ELITE.hpMult * (m.hpMult ?? 1),
    attackSpeedMult: base.attackSpeedMult * (m.attackSpeedMult ?? 1),
    regenRatio: Math.max(base.regenRatio, m.regenRatio ?? 0),
    shieldRatio: base.shieldRatio + (m.shieldRatio ?? 0),
    damageMult: base.damageMult * ELITE.damageMult * (m.damageMult ?? 1),
    critChance: base.critChance + (m.critChance ?? 0),
    critDamage: base.critDamage ?? 0,
  }
}
