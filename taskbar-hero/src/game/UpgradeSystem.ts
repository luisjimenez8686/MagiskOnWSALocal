import { t } from '../i18n'
import { CRIT_CAP, HERO_BASE } from './config'

export type UpgradeId = 'sword' | 'armor' | 'agility' | 'precision'

export interface UpgradeDef {
  id: UpgradeId
  name: string
  stat: string
  baseCost: number
  /** Nivel máximo (Infinity si no tiene tope). */
  maxLevel: number
  describe(level: number): string
}

export type UpgradeLevels = Record<UpgradeId, number>

export const COST_GROWTH = 1.35

export const UPGRADE_EFFECT = {
  sword: 3, // +ataque
  armor: 20, // +HP máx
  agility: 0.15, // +ataques/s
  precision: 0.03, // +crítico
} as const

export const UPGRADES: readonly UpgradeDef[] = [
  {
    id: 'sword',
    get name() {
      return t('upg.sword.name')
    },
    get stat() {
      return t('upg.sword.stat')
    },
    baseCost: 15,
    maxLevel: Infinity,
    describe: (l) => t('upg.sword.desc', { n: l * UPGRADE_EFFECT.sword }),
  },
  {
    id: 'armor',
    get name() {
      return t('upg.armor.name')
    },
    get stat() {
      return t('upg.armor.stat')
    },
    baseCost: 15,
    maxLevel: Infinity,
    describe: (l) => t('upg.armor.desc', { n: l * UPGRADE_EFFECT.armor }),
  },
  {
    id: 'agility',
    get name() {
      return t('upg.agility.name')
    },
    get stat() {
      return t('upg.agility.stat')
    },
    baseCost: 25,
    maxLevel: Infinity,
    describe: (l) => t('upg.agility.desc', { n: (l * UPGRADE_EFFECT.agility).toFixed(2) }),
  },
  {
    id: 'precision',
    get name() {
      return t('upg.precision.name')
    },
    get stat() {
      return t('upg.precision.stat')
    },
    baseCost: 30,
    // Tope 75%: (0.75 - 0.15 base) / 0.03 = 20 niveles.
    maxLevel: Math.round((CRIT_CAP - HERO_BASE.critChance) / UPGRADE_EFFECT.precision),
    describe: (l) => t('upg.precision.desc', { n: Math.round(l * UPGRADE_EFFECT.precision * 100) }),
  },
]

export const UPGRADE_IDS: readonly UpgradeId[] = ['sword', 'armor', 'agility', 'precision']

export function emptyUpgrades(): UpgradeLevels {
  return { sword: 0, armor: 0, agility: 0, precision: 0 }
}

export function getUpgrade(id: UpgradeId): UpgradeDef {
  const def = UPGRADES.find((u) => u.id === id)
  if (!def) throw new Error(`Mejora desconocida: ${id}`)
  return def
}

/** costoBase * 1.35^nivel */
export function upgradeCost(id: UpgradeId, level: number): number {
  return Math.round(getUpgrade(id).baseCost * Math.pow(COST_GROWTH, level))
}

export function isMaxed(id: UpgradeId, level: number): boolean {
  return level >= getUpgrade(id).maxLevel
}

export type BuyResult =
  | { ok: true; cost: number }
  | { ok: false; reason: 'gold' | 'maxed' }

/** Intenta comprar un nivel. Muta `levels`; el oro lo descuenta quien llama con `cost`. */
export function tryBuyUpgrade(levels: UpgradeLevels, id: UpgradeId, gold: number): BuyResult {
  const level = levels[id]
  if (isMaxed(id, level)) return { ok: false, reason: 'maxed' }
  const cost = upgradeCost(id, level)
  if (gold < cost) return { ok: false, reason: 'gold' }
  levels[id] = level + 1
  return { ok: true, cost }
}
