import type { PlayerProgress } from '../Progress'
import { emptyUpgrades } from '../UpgradeSystem'

/** Ascensión / Prestigio: reinicia la partida a cambio de Fragmentos de Alma y mejoras permanentes. */
export const ASCENSION = {
  /** Se puede ascender al SUPERAR esta oleada. */
  minWave: 25,
  /** Oleadas durante las que dura el bonus de "Inicio Veloz" en cada nueva partida. */
  quickStartWaves: 10,
} as const

export type PerkId = 'gold' | 'damage' | 'luck' | 'quickStart'

export interface PerkDef {
  id: PerkId
  name: string
  describe(level: number): string
  baseCost: number
  growth: number
  maxLevel: number
}

export const PERKS: readonly PerkDef[] = [
  { id: 'gold', name: 'Codicia Eterna', describe: (l) => `+${l * 20}% oro permanente`, baseCost: 3, growth: 1.6, maxLevel: 10 },
  { id: 'damage', name: 'Filo Ancestral', describe: (l) => `+${l * 15}% daño base`, baseCost: 4, growth: 1.6, maxLevel: 10 },
  { id: 'luck', name: 'Ojo del Buscador', describe: (l) => `+${l * 10}% prob. armas raras`, baseCost: 5, growth: 1.7, maxLevel: 5 },
  {
    id: 'quickStart',
    name: 'Inicio Veloz',
    describe: (l) => (l > 0 ? `+50% vel. ataque oleadas 1-${ASCENSION.quickStartWaves}` : `+50% vel. ataque al empezar`),
    baseCost: 10,
    growth: 1,
    maxLevel: 1,
  },
]

export const PERK_IDS: readonly PerkId[] = ['gold', 'damage', 'luck', 'quickStart']

export type PerkLevels = Record<PerkId, number>

export interface AscensionState {
  souls: number
  ascensions: number
  /** Oleada más alta alcanzada en cualquier partida. */
  bestWave: number
  perks: PerkLevels
}

export function newAscensionState(): AscensionState {
  return { souls: 0, ascensions: 0, bestWave: 1, perks: { gold: 0, damage: 0, luck: 0, quickStart: 0 } }
}

export function getPerk(id: PerkId): PerkDef {
  const def = PERKS.find((p) => p.id === id)
  if (!def) throw new Error(`Perk desconocido: ${id}`)
  return def
}

export function perkCost(id: PerkId, level: number): number {
  const def = getPerk(id)
  return Math.round(def.baseCost * Math.pow(def.growth, level))
}

export function canAscend(wave: number): boolean {
  return wave > ASCENSION.minWave
}

/** Fragmentos según la oleada alcanzada: floor((wave - 20)^1.4). */
export function soulsForWave(wave: number): number {
  return wave > ASCENSION.minWave ? Math.floor(Math.pow(wave - 20, 1.4)) : 0
}

export function buyPerk(state: AscensionState, id: PerkId): boolean {
  const level = state.perks[id]
  if (level >= getPerk(id).maxLevel) return false
  const cost = perkCost(id, level)
  if (state.souls < cost) return false
  state.souls -= cost
  state.perks[id] = level + 1
  return true
}

/** Multiplicadores derivados de los perks. */
export function perkModifiers(state: AscensionState, wave: number): {
  goldMult: number
  damageMult: number
  luckMult: number
  attackSpeedMult: number
} {
  return {
    goldMult: 1 + state.perks.gold * 0.2,
    damageMult: 1 + state.perks.damage * 0.15,
    luckMult: 1 + state.perks.luck * 0.1,
    attackSpeedMult: state.perks.quickStart > 0 && wave <= ASCENSION.quickStartWaves ? 1.5 : 1,
  }
}

/**
 * Asciende: reinicia nivel, XP, oro, oleada y mejoras básicas. Conserva armas Legendarias,
 * mascotas, logros, bestiario y estadísticas (viven fuera de lo que se reinicia aquí).
 * Devuelve los Fragmentos obtenidos (0 si no se puede ascender).
 */
export function ascend(progress: PlayerProgress): number {
  if (!canAscend(progress.wave)) return 0
  const souls = soulsForWave(progress.wave)
  const asc = progress.ascension
  asc.souls += souls
  asc.ascensions++
  asc.bestWave = Math.max(asc.bestWave, progress.wave)
  progress.level = 1
  progress.xp = 0
  progress.gold = 0
  progress.wave = 1
  progress.waveKills = 0
  progress.upgrades = emptyUpgrades()
  const inv = progress.inventory
  inv.items = inv.items.filter((w) => w.rarity === 'legendary')
  if (inv.equipped && inv.equipped.rarity !== 'legendary') inv.equipped = null
  return souls
}
