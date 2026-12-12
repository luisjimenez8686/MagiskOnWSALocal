import { t } from '../../i18n'
import type { BiomeId } from './BiomeSystem'

/**
 * Mapa del Reino: regiones no lineales elegibles. Datos puros (sin DOM).
 * Cada región tiene su historia, su mecánica de combate, su profundidad (nivel de expedición)
 * independiente y su botín especializado.
 */

export type PlayableRegionId = 'forest' | 'catacombs' | 'volcano' | 'tundra' | 'abyssal_coast' | 'astral_citadel' | 'void_throne'
export type RegionId = PlayableRegionId

export type LootSlot = 'weapon' | 'armor' | 'tool'

/** Mecánica única de combate de cada región (la aplica Enemy/CombatSystem). */
export type WorldMechanic = 'ambush' | 'undying' | 'volcanic_fury' | 'frost_barrier' | 'abyssal_tide' | 'astral_rift' | 'void_echo' | 'none'

export interface MechanicDef {
  name: string
  description: string
  /** Multiplicador de vida de los enemigos. */
  enemyHpMult: number
  /** Multiplicador de velocidad de ataque de los enemigos. */
  enemyAttackSpeedMult: number
  /** Regeneración de los enemigos: fracción del HP máx. cada `regenInterval` s. */
  enemyRegenRatio: number
  /** Escudo inicial de los enemigos (fracción del HP máx.). */
  enemyShieldRatio: number
  /** Daño extra para AMBOS bandos. */
  damageMult: number
  /** Crítico extra para AMBOS bandos (los enemigos solo critican con esta mecánica). */
  critBonus: number
  /** Daño crítico extra para AMBOS bandos (fracción; Eco del Vacío +20 %). */
  critDamageBonus?: number
  /** Daño extra SOLO de los enemigos (Eco del Vacío +30 %). */
  enemyDamageMult?: number
}

export const MECHANICS: Readonly<Record<WorldMechanic, MechanicDef>> = {
  ambush: {
    get name() {
      return t('rg.ambush.name')
    },
    get description() {
      return t('rg.ambush.description')
    },
    enemyHpMult: 0.9, enemyAttackSpeedMult: 1.15, enemyRegenRatio: 0, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  undying: {
    get name() {
      return t('rg.undying.name')
    },
    get description() {
      return t('rg.undying.description')
    },
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0.015, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  volcanic_fury: {
    get name() {
      return t('rg.volcanic_fury.name')
    },
    get description() {
      return t('rg.volcanic_fury.description')
    },
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0, damageMult: 1.15, critBonus: 0.1,
  },
  frost_barrier: {
    get name() {
      return t('rg.frost_barrier.name')
    },
    get description() {
      return t('rg.frost_barrier.description')
    },
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0.15, damageMult: 1, critBonus: 0,
  },
  abyssal_tide: {
    get name() {
      return t('rg.abyssal_tide.name')
    },
    get description() {
      return t('rg.abyssal_tide.description')
    },
    enemyHpMult: 1.2, enemyAttackSpeedMult: 0.9, enemyRegenRatio: 0.01, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  astral_rift: {
    get name() {
      return t('rg.astral_rift.name')
    },
    get description() {
      return t('rg.astral_rift.description')
    },
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0.1, damageMult: 1.25, critBonus: 0.05,
  },
  void_echo: {
    get name() {
      return t('rg.void_echo.name')
    },
    get description() {
      return t('rg.void_echo.description')
    },
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0.15, damageMult: 1, critBonus: 0.05,
    critDamageBonus: 0.2, enemyDamageMult: 1.3,
  },
  none: {
    name: '—',
    description: '',
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
}

/** Condición de desbloqueo: se cumple con CUALQUIERA de los requisitos presentes. */
export interface UnlockCondition {
  heroLevel?: number
  seals?: number
  /** Expediciones completadas en otra región. */
  expeditionsIn?: { region: PlayableRegionId; count: number }
  /** Requisito compuesto (Y): el Sello de esa región junto con N Ascensiones. */
  sealOf?: PlayableRegionId
  ascensions?: number
  /** Texto para la tarjeta del mapa cuando aún está bloqueada. */
  label: string
}

export interface LootBias {
  slotWeights: Readonly<Record<LootSlot, number>>
  /** Multiplica la suerte (peso de rarezas altas). En Ciudadela solo aplica a jefes. */
  rarityBonusMultiplier: number
  rarityBonusBossOnly: boolean
  /** XP base extra de la región (Catacumbas +15%). */
  xpMult: number
  /** Probabilidad de que un jefe suelte un Celestial (solo regiones del final). */
  celestialChance?: number
}

export interface BossNarrative {
  introLine: string
  defeatLine: string
}

export interface StoryChapters {
  /** Se desbloquea al completar la Expedición Nv.1. */
  chapter1: string
  /** Se desbloquea al completar Nv.3 (junto con el Sello). */
  chapter2: string
  /** Se desbloquea tras la primera Ascensión. */
  chapterAscended: string
}

export interface RegionDefinition {
  id: RegionId
  name: string
  /** Nombre corto para el mini HUD. */
  shortName: string
  icon: string
  crisisTitle: string
  biomeId: BiomeId
  /** Posición del nodo en el mapa (porcentaje 0..100). */
  mapCoords: { x: number; y: number }
  unlockCondition: UnlockCondition
  lootBias: LootBias
  worldMechanic: WorldMechanic
  /** Sello que se obtiene al completar la Expedición Nv.3. */
  seal: string
  bossNarrative: BossNarrative
  storyChapters: StoryChapters
  /** Dificultad base de la región (en "oleadas equivalentes" de poder). */
  powerOffset: number
  comingSoon: boolean
}

const BALANCED_SLOTS = { weapon: 0.34, armor: 0.33, tool: 0.33 } as const

export const REGIONS: Readonly<Record<RegionId, RegionDefinition>> = {
  forest: {
    id: 'forest',
    get name() {
      return t('regions.forest.name')
    },
    get shortName() {
      return t('regions.forest.short')
    },
    icon: '🌲',
    get crisisTitle() {
      return t('rg.forest.crisisTitle')
    },
    biomeId: 'forest',
    mapCoords: { x: 16, y: 66 },
    unlockCondition: { get label() { return t('rg.forest.label') } },
    lootBias: { slotWeights: { weapon: 0.65, armor: 0.2, tool: 0.15 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1 },
    worldMechanic: 'ambush',
    get seal() {
      return t('rg.forest.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.forest.bossNarrative.introLine') },
      get defeatLine() { return t('rg.forest.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.forest.storyChapters.chapter1') },
      get chapter2() {
        return t('rg.forest.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.forest.storyChapters.chapterAscended') },
    },
    powerOffset: 0,
    comingSoon: false,
  },
  catacombs: {
    id: 'catacombs',
    get name() {
      return t('regions.catacombs.name')
    },
    get shortName() {
      return t('regions.catacombs.short')
    },
    icon: '💀',
    get crisisTitle() {
      return t('rg.catacombs.crisisTitle')
    },
    biomeId: 'catacombs',
    mapCoords: { x: 38, y: 32 },
    unlockCondition: { heroLevel: 3, expeditionsIn: { region: 'forest', count: 1 }, get label() { return t('rg.catacombs.label') } },
    lootBias: { slotWeights: { tool: 0.65, weapon: 0.175, armor: 0.175 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1.15 },
    worldMechanic: 'undying',
    get seal() {
      return t('rg.catacombs.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.catacombs.bossNarrative.introLine') },
      get defeatLine() { return t('rg.catacombs.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.catacombs.storyChapters.chapter1') },
      get chapter2() {
        return t('rg.catacombs.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.catacombs.storyChapters.chapterAscended') },
    },
    powerOffset: 2,
    comingSoon: false,
  },
  volcano: {
    id: 'volcano',
    get name() {
      return t('regions.volcano.name')
    },
    get shortName() {
      return t('regions.volcano.short')
    },
    icon: '🌋',
    get crisisTitle() {
      return t('rg.volcano.crisisTitle')
    },
    biomeId: 'volcano',
    mapCoords: { x: 64, y: 62 },
    unlockCondition: { heroLevel: 6, seals: 1, get label() { return t('rg.volcano.label') } },
    lootBias: { slotWeights: { armor: 0.65, weapon: 0.2, tool: 0.15 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1 },
    worldMechanic: 'volcanic_fury',
    get seal() {
      return t('rg.volcano.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.volcano.bossNarrative.introLine') },
      get defeatLine() { return t('rg.volcano.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.volcano.storyChapters.chapter1') },
      get chapter2() {
        return t('rg.volcano.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.volcano.storyChapters.chapterAscended') },
    },
    powerOffset: 4,
    comingSoon: false,
  },
  tundra: {
    id: 'tundra',
    get name() {
      return t('regions.tundra.name')
    },
    get shortName() {
      return t('regions.tundra.short')
    },
    icon: '❄️',
    get crisisTitle() {
      return t('rg.tundra.crisisTitle')
    },
    biomeId: 'tundra',
    mapCoords: { x: 84, y: 26 },
    unlockCondition: { heroLevel: 10, seals: 2, get label() { return t('rg.tundra.label') } },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1.25, rarityBonusBossOnly: true, xpMult: 1 },
    worldMechanic: 'frost_barrier',
    get seal() {
      return t('rg.tundra.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.tundra.bossNarrative.introLine') },
      get defeatLine() { return t('rg.tundra.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() {
        return t('rg.tundra.storyChapters.chapter1')
      },
      get chapter2() {
        return t('rg.tundra.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.tundra.storyChapters.chapterAscended') },
    },
    powerOffset: 6,
    comingSoon: false,
  },
  abyssal_coast: {
    id: 'abyssal_coast',
    get name() {
      return t('regions.abyssal_coast.name')
    },
    get shortName() {
      return t('regions.abyssal_coast.short')
    },
    icon: '🌊',
    get crisisTitle() {
      return t('rg.abyssal_coast.crisisTitle')
    },
    biomeId: 'coast',
    mapCoords: { x: 10, y: 22 },
    unlockCondition: { heroLevel: 14, seals: 3, get label() { return t('rg.abyssal_coast.label') } },
    lootBias: { slotWeights: { weapon: 0.4, armor: 0.2, tool: 0.4 }, rarityBonusMultiplier: 1.15, rarityBonusBossOnly: false, xpMult: 1.1, celestialChance: 0.006 },
    worldMechanic: 'abyssal_tide',
    get seal() {
      return t('rg.abyssal_coast.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.abyssal_coast.bossNarrative.introLine') },
      get defeatLine() { return t('rg.abyssal_coast.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.abyssal_coast.storyChapters.chapter1') },
      get chapter2() {
        return t('rg.abyssal_coast.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.abyssal_coast.storyChapters.chapterAscended') },
    },
    powerOffset: 8,
    comingSoon: false,
  },
  astral_citadel: {
    id: 'astral_citadel',
    get name() {
      return t('regions.astral_citadel.name')
    },
    get shortName() {
      return t('regions.astral_citadel.short')
    },
    icon: '✨',
    get crisisTitle() {
      return t('rg.astral_citadel.crisisTitle')
    },
    biomeId: 'astral',
    mapCoords: { x: 58, y: 12 },
    unlockCondition: { heroLevel: 18, seals: 5, get label() { return t('rg.astral_citadel.label') } },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1.35, rarityBonusBossOnly: false, xpMult: 1.2, celestialChance: 0.012 },
    worldMechanic: 'astral_rift',
    get seal() {
      return t('rg.astral_citadel.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.astral_citadel.bossNarrative.introLine') },
      get defeatLine() { return t('rg.astral_citadel.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.astral_citadel.storyChapters.chapter1') },
      get chapter2() {
        return t('rg.astral_citadel.storyChapters.chapter2')
      },
      get chapterAscended() { return t('rg.astral_citadel.storyChapters.chapterAscended') },
    },
    powerOffset: 10,
    comingSoon: false,
  },
  void_throne: {
    id: 'void_throne',
    get name() {
      return t('regions.void_throne.name')
    },
    get shortName() {
      return t('regions.void_throne.short')
    },
    icon: '',
    get crisisTitle() {
      return t('rg.void_throne.crisisTitle')
    },
    biomeId: 'void',
    mapCoords: { x: 36, y: 10 },
    unlockCondition: { heroLevel: 24, sealOf: 'astral_citadel', ascensions: 1, get label() { return t('rg.void_throne.label') } },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1.45, rarityBonusBossOnly: false, xpMult: 1.3, celestialChance: 0.02 },
    worldMechanic: 'void_echo',
    get seal() {
      return t('rg.void_throne.seal')
    },
    bossNarrative: {
      get introLine() { return t('rg.void_throne.bossNarrative.introLine') },
      get defeatLine() { return t('rg.void_throne.bossNarrative.defeatLine') },
    },
    storyChapters: {
      get chapter1() { return t('rg.void_throne.storyChapters.chapter1') },
      get chapter2() { return t('rg.void_throne.storyChapters.chapter2') },
      get chapterAscended() { return t('rg.void_throne.storyChapters.chapterAscended') },
    },
    powerOffset: 12,
    comingSoon: false,
  },
}

export const PLAYABLE_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra', 'abyssal_coast', 'astral_citadel', 'void_throne']
/** Las 6 regiones del Libro Primero (logro de 6 Sellos, Páginas Perdidas). */
export const BOOK_ONE_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra', 'abyssal_coast', 'astral_citadel']
/** Las 4 regiones del mapa original (migración de guardados por oleadas). */
export const CLASSIC_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra']
export const ALL_REGIONS: readonly RegionId[] = PLAYABLE_REGIONS

/** Rutas punteadas del mapa (pares de nodos). */
export const MAP_ROUTES: ReadonlyArray<readonly [RegionId, RegionId]> = [
  ['forest', 'catacombs'],
  ['catacombs', 'volcano'],
  ['volcano', 'tundra'],
  ['forest', 'abyssal_coast'],
  ['tundra', 'astral_citadel'],
  ['abyssal_coast', 'astral_citadel'],
  ['astral_citadel', 'void_throne'],
]

export function isPlayableRegionId(v: unknown): v is PlayableRegionId {
  return typeof v === 'string' && (PLAYABLE_REGIONS as readonly string[]).includes(v)
}

export function region(id: RegionId): RegionDefinition {
  return REGIONS[id]
}

/** Slot dominante del botín, para la tarjeta del mapa ("⚔️ 65% Armas"). */
export function dominantLoot(id: RegionId): { slot: LootSlot; weight: number } {
  const w = REGIONS[id].lootBias.slotWeights
  const slots: LootSlot[] = ['weapon', 'armor', 'tool']
  let best: LootSlot = 'weapon'
  for (const s of slots) if (w[s] > w[best]) best = s
  return { slot: best, weight: w[best] }
}

export const SLOT_LABEL: Readonly<Record<LootSlot, { icon: string; name: string }>> = {
  weapon: { icon: '⚔️', get name() { return t('rg.slot.weapon') } },
  armor: { icon: '🛡️', get name() { return t('rg.slot.armor') } },
  tool: { icon: '🔧', get name() { return t('rg.slot.tool') } },
}

/** Región jugable de cada bioma (la ciudad del Reino que se ve en su horizonte). */
export const REGION_OF_BIOME: Readonly<Record<BiomeId, PlayableRegionId>> = {
  forest: 'forest',
  catacombs: 'catacombs',
  volcano: 'volcano',
  tundra: 'tundra',
  coast: 'abyssal_coast',
  astral: 'astral_citadel',
  void: 'void_throne',
}
