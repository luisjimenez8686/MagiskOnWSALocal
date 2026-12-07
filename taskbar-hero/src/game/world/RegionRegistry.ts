import { t } from '../../i18n'
import type { BiomeId } from './BiomeSystem'

/**
 * Mapa del Reino: regiones no lineales elegibles. Datos puros (sin DOM).
 * Cada región tiene su historia, su mecánica de combate, su profundidad (nivel de expedición)
 * independiente y su botín especializado.
 */

export type PlayableRegionId = 'forest' | 'catacombs' | 'volcano' | 'tundra' | 'abyssal_coast' | 'astral_citadel'
export type FutureRegionId = 'void_throne'
export type RegionId = PlayableRegionId | FutureRegionId

export type LootSlot = 'weapon' | 'armor' | 'tool'

/** Mecánica única de combate de cada región (la aplica Enemy/CombatSystem). */
export type WorldMechanic = 'ambush' | 'undying' | 'volcanic_fury' | 'frost_barrier' | 'abyssal_tide' | 'astral_rift' | 'none'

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
}

export const MECHANICS: Readonly<Record<WorldMechanic, MechanicDef>> = {
  ambush: {
    name: 'Emboscada',
    description: 'Enemigos +15% vel. de ataque, pero −10% de vida.',
    enemyHpMult: 0.9, enemyAttackSpeedMult: 1.15, enemyRegenRatio: 0, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  undying: {
    name: 'No-Muertos',
    description: 'Los enemigos regeneran 1.5% de vida cada 3 s.',
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0.015, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  volcanic_fury: {
    name: 'Furia Volcánica',
    description: '+15% de daño y +10% de crítico para ambos bandos.',
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0, damageMult: 1.15, critBonus: 0.1,
  },
  frost_barrier: {
    name: 'Barrera de Escarcha',
    description: 'Los enemigos empiezan con un escudo del 15% de su vida.',
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0.15, damageMult: 1, critBonus: 0,
  },
  abyssal_tide: {
    name: 'Marea Abisal',
    description: 'Enemigos +20% de vida y regeneran 1% cada 3 s, pero atacan −10% más lento.',
    enemyHpMult: 1.2, enemyAttackSpeedMult: 0.9, enemyRegenRatio: 0.01, enemyShieldRatio: 0, damageMult: 1, critBonus: 0,
  },
  astral_rift: {
    name: 'Grieta Astral',
    description: '+25% de daño para ambos bandos y los enemigos llevan un escudo del 10%.',
    enemyHpMult: 1, enemyAttackSpeedMult: 1, enemyRegenRatio: 0, enemyShieldRatio: 0.1, damageMult: 1.25, critBonus: 0.05,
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
    crisisTitle: 'Saqueadores orcos queman las granjas de la frontera.',
    biomeId: 'forest',
    mapCoords: { x: 16, y: 66 },
    unlockCondition: { label: 'Abierta desde el inicio' },
    lootBias: { slotWeights: { weapon: 0.65, armor: 0.2, tool: 0.15 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1 },
    worldMechanic: 'ambush',
    seal: 'Sello del Roble',
    bossNarrative: {
      introLine: 'Caudillo Orco: «¡Esta frontera ahora es MÍA, humano!»',
      defeatLine: 'Caudillo Orco: «Los clanes… volverán…»',
    },
    storyChapters: {
      chapter1: 'Las aldeas del linde respiran: la primera horda orca huye hacia los pinos negros.',
      chapter2: 'En la tienda del Caudillo hallas mapas sellados con la marca de un culto bajo tierra.',
      chapterAscended: 'Renacido, ves el bosque con otros ojos: los orcos solo huían de algo más antiguo.',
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
    crisisTitle: 'Los muertos rompen el juramento y se alzan de sus nichos.',
    biomeId: 'catacombs',
    mapCoords: { x: 38, y: 32 },
    unlockCondition: { heroLevel: 3, expeditionsIn: { region: 'forest', count: 1 }, label: 'Héroe Nv. 3 o 1 expedición en el Bosque' },
    lootBias: { slotWeights: { tool: 0.65, weapon: 0.175, armor: 0.175 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1.15 },
    worldMechanic: 'undying',
    seal: 'Sello del Juramento',
    bossNarrative: {
      introLine: 'Troll Ancestral: «Mil años guardo estas criptas. Mil años más guardaré.»',
      defeatLine: 'Troll Ancestral: «El juramento… se cumple…»',
    },
    storyChapters: {
      chapter1: 'Los cultistas grababan runas de fuego en los sarcófagos: alguien despierta al dragón.',
      chapter2: 'El Troll guardaba la cripta de los Reyes. Sus huesos señalan la Fragua del este.',
      chapterAscended: 'Los muertos te reconocen: ya caminaste entre ellos en otra vida.',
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
    crisisTitle: 'El Dragón Carmesí funde las minas del Reino.',
    biomeId: 'volcano',
    mapCoords: { x: 64, y: 62 },
    unlockCondition: { heroLevel: 6, seals: 1, label: 'Héroe Nv. 6 o 1 Sello' },
    lootBias: { slotWeights: { armor: 0.65, weapon: 0.2, tool: 0.15 }, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1 },
    worldMechanic: 'volcanic_fury',
    seal: 'Sello de la Brasa',
    bossNarrative: {
      introLine: 'Dragón Carmesí: «Tu acero se fundirá como el de todos los demás.»',
      defeatLine: 'Dragón Carmesí: «El frío… del norte… te espera…»',
    },
    storyChapters: {
      chapter1: 'Las forjas enanas vuelven a arder. Entre la ceniza, escamas azules: otro dragón vive.',
      chapter2: 'El Dragón Carmesí custodiaba un huevo helado robado de la Ciudadela de Escarcha.',
      chapterAscended: 'El fuego del dragón ya no te quema: lo llevas dentro.',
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
    crisisTitle: 'Una ventisca eterna sepulta la ciudadela del norte.',
    biomeId: 'tundra',
    mapCoords: { x: 84, y: 26 },
    unlockCondition: { heroLevel: 10, seals: 2, label: 'Héroe Nv. 10 o 2 Sellos' },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1.25, rarityBonusBossOnly: true, xpMult: 1 },
    worldMechanic: 'frost_barrier',
    seal: 'Sello del Invierno',
    bossNarrative: {
      introLine: 'Dragón de Escarcha: «Duerme, mortal. El invierno es eterno.»',
      defeatLine: 'Dragón de Escarcha: «La primavera… al fin…»',
    },
    storyChapters: {
      chapter1: 'Los caballeros no-muertos de la ciudadela juraron lealtad a un rey que ya no existe.',
      chapter2: 'Con los cuatro Sellos, la Corona del Reino vuelve a brillar. Pero el mar ruge al oeste…',
      chapterAscended: 'Cada Ascensión resquebraja el hielo: bajo él late la Ciudadela Astral.',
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
    crisisTitle: 'La marea negra arrastra barcos fantasma hasta la playa.',
    biomeId: 'coast',
    mapCoords: { x: 10, y: 22 },
    unlockCondition: { heroLevel: 14, seals: 3, label: 'Héroe Nv. 14 o 3 Sellos' },
    lootBias: { slotWeights: { weapon: 0.4, armor: 0.2, tool: 0.4 }, rarityBonusMultiplier: 1.15, rarityBonusBossOnly: false, xpMult: 1.1, celestialChance: 0.006 },
    worldMechanic: 'abyssal_tide',
    seal: 'Sello de la Marea',
    bossNarrative: {
      introLine: 'Leviatán Abisal: «El Rey Eclipsado me prometió todas las costas. Empezaré por ti.»',
      defeatLine: 'Leviatán Abisal: «Las estrellas… ya se están apagando…»',
    },
    storyChapters: {
      chapter1: 'Los marineros ahogados repiten un nombre en sus cantos: «el Rey que devora la luz».',
      chapter2: 'En el vientre del Leviatán hallas una llave de cristal astral que zumba hacia el cielo.',
      chapterAscended: 'El mar te devuelve tu reflejo de otra vida: ya sellaste esta costa una vez.',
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
    crisisTitle: 'Las estrellas se apagan una a una sobre la Ciudadela.',
    biomeId: 'astral',
    mapCoords: { x: 58, y: 12 },
    unlockCondition: { heroLevel: 18, seals: 5, label: 'Héroe Nv. 18 o 5 Sellos' },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1.35, rarityBonusBossOnly: false, xpMult: 1.2, celestialChance: 0.012 },
    worldMechanic: 'astral_rift',
    seal: 'Sello de las Estrellas',
    bossNarrative: {
      introLine: 'Rey Eclipsado: «Fui el primer rey de este Reino. Ahora seré el último.»',
      defeatLine: 'Rey Eclipsado: «El Trono del Vacío… sigue… esperando…»',
    },
    storyChapters: {
      chapter1: 'La llave de cristal abre la Ciudadela: aquí juraron los primeros reyes, y aquí uno traicionó.',
      chapter2: 'El Rey Eclipsado cae y la luz vuelve al cielo. Pero su corona rota señala un trono vacío más allá.',
      chapterAscended: 'Ascender es recordar: tú eras el escudero que lo vio caer en la oscuridad.',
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
    icon: '🕳️',
    crisisTitle: 'Algo se sienta en el trono que nadie debía ocupar…',
    biomeId: 'astral',
    mapCoords: { x: 36, y: 10 },
    unlockCondition: { label: 'Próximamente' },
    lootBias: { slotWeights: BALANCED_SLOTS, rarityBonusMultiplier: 1, rarityBonusBossOnly: false, xpMult: 1 },
    worldMechanic: 'none',
    seal: '—',
    bossNarrative: { introLine: '', defeatLine: '' },
    storyChapters: { chapter1: '', chapter2: '', chapterAscended: '' },
    powerOffset: 12,
    comingSoon: true,
  },
}

export const PLAYABLE_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra', 'abyssal_coast', 'astral_citadel']
/** Las 4 regiones del mapa original (migración de guardados por oleadas). */
export const CLASSIC_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra']
export const ALL_REGIONS: readonly RegionId[] = [...PLAYABLE_REGIONS, 'void_throne']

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
  weapon: { icon: '⚔️', name: 'Armas' },
  armor: { icon: '🛡️', name: 'Armaduras' },
  tool: { icon: '🔧', name: 'Herramientas' },
}

/** Región jugable de cada bioma (la ciudad del Reino que se ve en su horizonte). */
export const REGION_OF_BIOME: Readonly<Record<BiomeId, PlayableRegionId>> = {
  forest: 'forest',
  catacombs: 'catacombs',
  volcano: 'volcano',
  tundra: 'tundra',
  coast: 'abyssal_coast',
  astral: 'astral_citadel',
}
