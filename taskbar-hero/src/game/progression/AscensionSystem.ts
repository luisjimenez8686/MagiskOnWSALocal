import { t } from '../../i18n'
import type { PlayerProgress } from '../Progress'
import { emptyUpgrades } from '../UpgradeSystem'

/** Ascensión / Prestigio: reinicia la partida a cambio de Fragmentos de Alma y mejoras permanentes. */
export const ASCENSION = {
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
  { id: 'gold', get name() { return t('perk.gold.name') }, describe: (l) => t('perk.gold.desc', { n: l * 20 }), baseCost: 3, growth: 1.6, maxLevel: 10 },
  { id: 'damage', get name() { return t('perk.damage.name') }, describe: (l) => t('perk.damage.desc', { n: l * 15 }), baseCost: 4, growth: 1.6, maxLevel: 10 },
  { id: 'luck', get name() { return t('perk.luck.name') }, describe: (l) => t('perk.luck.desc', { n: l * 10 }), baseCost: 5, growth: 1.7, maxLevel: 5 },
  {
    id: 'quickStart',
    get name() {
      return t('perk.quickStart.name')
    },
    describe: (l) => (l > 0 ? t('perk.quickStart.desc', { waves: ASCENSION.quickStartWaves }) : t('perk.quickStart.descNone')),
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
export function ascend(progress: PlayerProgress, souls: number): number {
  if (souls <= 0) return 0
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
  // Se conservan Legendarios, Míticos, Celestiales y todo lo bloqueado con 🔒 (de los 3 héroes).
  const keep = (w: { rarity: string; locked: boolean }): boolean => w.locked || w.rarity === 'legendary' || w.rarity === 'mythic' || w.rarity === 'celestial'
  inv.items = inv.items.filter(keep)
  for (const loadout of Object.values(inv.equippedByClass)) {
    for (const slot of ['weapon', 'armor', 'tool'] as const) {
      const eq = loadout[slot]
      if (eq && !keep(eq)) loadout[slot] = null
    }
  }
  return souls
}
