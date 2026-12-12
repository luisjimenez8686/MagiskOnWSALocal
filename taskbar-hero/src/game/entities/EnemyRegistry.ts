import { localize } from '../../i18n'
import { hitboxOf, type SpriteKey } from '../graphics/SpriteManifest'
import type { BiomeId } from '../world/BiomeSystem'
import type { Rng } from '../types'

export type EnemyTypeId =
  | 'goblin_raider'
  | 'orc_warrior'
  | 'wild_wolf'
  | 'orc_warlord'
  | 'skeleton_squire'
  | 'cave_troll'
  | 'dark_cultist'
  | 'troll_ancient'
  | 'orc_berserker'
  | 'obsidian_golem'
  | 'wyvern_hatchling'
  | 'dragon_crimson'
  | 'frost_troll'
  | 'undead_knight'
  | 'glacial_wraith'
  | 'dragon_frost'
  | 'drowned_sailor'
  | 'tide_naga'
  | 'armored_crab'
  | 'abyssal_leviathan'
  | 'star_sentinel'
  | 'void_sorcerer'
  | 'astral_wisp'
  | 'eclipse_king'
  | 'void_echo_knight'
  | 'void_weaver'
  | 'eclipsed_colossus'
  | 'void_sovereign'
  | 'vampire_bat'
  | 'tower_wraith'
  | 'dragon_golden'
  | 'chat_boss'

/** Habilidad especial de jefe. */
export type BossAbility = 'none' | 'regen' | 'fireBreath' | 'iceBreath' | 'goldenAura' | 'tidalWave' | 'eclipse' | 'voidEclipse'

export interface EnemyDef {
  id: EnemyTypeId
  name: string
  sprite: SpriteKey
  /** Hitbox (px de pantalla), tomada del manifiesto de sprites. */
  width: number
  height: number
  /** Color principal (partículas de muerte). */
  color: string
  hp: number
  attack: number
  attackSpeed: number
  speed: number
  range: number
  gold: number
  xp: number
  isBoss: boolean
  /** Solo de noche: +30% oro y probabilidad de botín. */
  nocturnal?: boolean
  /** Altura de vuelo (px) sobre el suelo: vuela bajo. */
  hover?: number
  /** Semitransparente (espectros). */
  ghostly?: boolean
  ability: BossAbility
}

type Base = Omit<EnemyDef, 'width' | 'height' | 'sprite' | 'ability'> & { ability?: BossAbility }

function def(b: Base): EnemyDef {
  const box = hitboxOf(b.id)
  // El nombre se traduce al leerlo (clave `enemy.<id>`).
  return localize<EnemyDef>({ ...b, sprite: b.id, width: box.width, height: box.height, ability: b.ability ?? 'none' }, { name: `enemy.${b.id}` })
}

// Arquetipos base (oleada 1; se escalan con la oleada en Enemy).
const FAST = { hp: 30, attack: 4, attackSpeed: 1.3, speed: 85, range: 6, gold: 3, xp: 5 }
const SOLDIER = { hp: 45, attack: 7, attackSpeed: 1.0, speed: 55, range: 8, gold: 5, xp: 8 }
const TANK = { hp: 80, attack: 8, attackSpeed: 0.7, speed: 32, range: 10, gold: 7, xp: 11 }
const CASTER = { hp: 36, attack: 8, attackSpeed: 0.9, speed: 45, range: 8, gold: 5, xp: 8 }
const BOSS = { hp: 45 * 4, attack: 10, attackSpeed: 0.9, speed: 30, range: 12, gold: 25, xp: 40 }

export const ENEMY_DEFS: Readonly<Record<EnemyTypeId, EnemyDef>> = {
  // ---- Bosque del Reino ----
  goblin_raider: def({ id: 'goblin_raider', name: 'enemy.goblin_raider', color: '#84cc16', isBoss: false, ...FAST }),
  orc_warrior: def({ id: 'orc_warrior', name: 'enemy.orc_warrior', color: '#166534', isBoss: false, ...SOLDIER }),
  wild_wolf: def({ id: 'wild_wolf', name: 'enemy.wild_wolf', color: '#78716c', isBoss: false, ...FAST, hp: 26, speed: 105 }),
  orc_warlord: def({ id: 'orc_warlord', name: 'enemy.orc_warlord', color: '#14532d', isBoss: true, ...BOSS }),
  // ---- Catacumbas ----
  skeleton_squire: def({ id: 'skeleton_squire', name: 'enemy.skeleton_squire', color: '#e7e5e4', isBoss: false, ...SOLDIER }),
  cave_troll: def({ id: 'cave_troll', name: 'enemy.cave_troll', color: '#6b7280', isBoss: false, ...TANK, hp: 100 }),
  dark_cultist: def({ id: 'dark_cultist', name: 'enemy.dark_cultist', color: '#6d28d9', isBoss: false, ...CASTER }),
  troll_ancient: def({
    id: 'troll_ancient', name: 'enemy.troll_ancient', color: '#4d7c0f', isBoss: true, ...BOSS, hp: 45 * 5, speed: 24, ability: 'regen',
  }),
  // ---- Montaña del Dragón ----
  orc_berserker: def({ id: 'orc_berserker', name: 'enemy.orc_berserker', color: '#b91c1c', isBoss: false, ...SOLDIER, attack: 9, attackSpeed: 1.2 }),
  obsidian_golem: def({ id: 'obsidian_golem', name: 'enemy.obsidian_golem', color: '#27272a', isBoss: false, ...TANK }),
  wyvern_hatchling: def({ id: 'wyvern_hatchling', name: 'enemy.wyvern_hatchling', color: '#ea580c', isBoss: false, ...FAST, hover: 14 }),
  dragon_crimson: def({ id: 'dragon_crimson', name: 'enemy.dragon_crimson', color: '#dc2626', isBoss: true, ...BOSS, ability: 'fireBreath' }),
  // ---- Páramo Helado ----
  frost_troll: def({ id: 'frost_troll', name: 'enemy.frost_troll', color: '#bae6fd', isBoss: false, ...TANK }),
  undead_knight: def({ id: 'undead_knight', name: 'enemy.undead_knight', color: '#1f2937', isBoss: false, ...SOLDIER, hp: 55 }),
  glacial_wraith: def({ id: 'glacial_wraith', name: 'enemy.glacial_wraith', color: '#e0f2fe', isBoss: false, ...CASTER, ghostly: true }),
  dragon_frost: def({ id: 'dragon_frost', name: 'enemy.dragon_frost', color: '#7dd3fc', isBoss: true, ...BOSS, ability: 'iceBreath' }),
  // ---- Costa Abisal ----
  drowned_sailor: def({ id: 'drowned_sailor', name: 'enemy.drowned_sailor', color: '#0f766e', isBoss: false, ...SOLDIER, hp: 50 }),
  tide_naga: def({ id: 'tide_naga', name: 'enemy.tide_naga', color: '#14b8a6', isBoss: false, ...CASTER, attack: 9 }),
  armored_crab: def({ id: 'armored_crab', name: 'enemy.armored_crab', color: '#c2410c', isBoss: false, ...TANK, hp: 95 }),
  abyssal_leviathan: def({
    id: 'abyssal_leviathan', name: 'enemy.abyssal_leviathan', color: '#0e7490', isBoss: true, ...BOSS, hp: 45 * 5, ability: 'tidalWave',
  }),
  // ---- Ciudadela Astral ----
  star_sentinel: def({ id: 'star_sentinel', name: 'enemy.star_sentinel', color: '#fde68a', isBoss: false, ...SOLDIER, hp: 55, attack: 8 }),
  void_sorcerer: def({ id: 'void_sorcerer', name: 'enemy.void_sorcerer', color: '#a21caf', isBoss: false, ...CASTER, attack: 10 }),
  astral_wisp: def({ id: 'astral_wisp', name: 'enemy.astral_wisp', color: '#c4b5fd', isBoss: false, ...FAST, hover: 12, ghostly: true }),
  eclipse_king: def({
    id: 'eclipse_king', name: 'enemy.eclipse_king', color: '#4c1d95', isBoss: true, ...BOSS, hp: 45 * 6, attack: 11, ability: 'eclipse',
  }),
  // ---- Trono del Vacío ----
  void_echo_knight: def({ id: 'void_echo_knight', name: 'enemy.void_echo_knight', color: '#7c3aed', isBoss: false, ...SOLDIER, hp: 60, attack: 9 }),
  void_weaver: def({ id: 'void_weaver', name: 'enemy.void_weaver', color: '#c026d3', isBoss: false, ...CASTER, attack: 11 }),
  eclipsed_colossus: def({ id: 'eclipsed_colossus', name: 'enemy.eclipsed_colossus', color: '#312e81', isBoss: false, ...TANK, hp: 110 }),
  void_sovereign: def({
    id: 'void_sovereign', name: 'enemy.void_sovereign', color: '#2e1065', isBoss: true, ...BOSS, hp: 45 * 7, attack: 12, ability: 'voidEclipse',
  }),
  // ---- Noche ----
  vampire_bat: def({ id: 'vampire_bat', name: 'enemy.vampire_bat', color: '#7f1d1d', isBoss: false, ...FAST, hover: 16, nocturnal: true }),
  tower_wraith: def({ id: 'tower_wraith', name: 'enemy.tower_wraith', color: '#c7d2fe', isBoss: false, ...CASTER, ghostly: true, nocturnal: true }),
  // ---- Especiales ----
  dragon_golden: def({
    id: 'dragon_golden', name: 'enemy.dragon_golden', color: '#facc15', isBoss: true,
    ...BOSS, hp: 45 * 8, attack: 9, speed: 36, gold: 50, xp: 80, ability: 'goldenAura',
  }),
  chat_boss: def({ id: 'chat_boss', name: 'enemy.chat_boss', color: '#9146ff', isBoss: true, ...BOSS, hp: 45 * 6, gold: 40, xp: 60 }),
}

export const ENEMY_IDS = Object.keys(ENEMY_DEFS) as EnemyTypeId[]

export interface BiomeRoster {
  normals: readonly EnemyTypeId[]
  boss: EnemyTypeId
}

/** Cada bioma genera sus propios monstruos y un jefe único cada 5 oleadas. */
export const BIOME_ROSTERS: Readonly<Record<BiomeId, BiomeRoster>> = {
  forest: { normals: ['goblin_raider', 'orc_warrior', 'wild_wolf'], boss: 'orc_warlord' },
  catacombs: { normals: ['skeleton_squire', 'cave_troll', 'dark_cultist'], boss: 'troll_ancient' },
  volcano: { normals: ['orc_berserker', 'obsidian_golem', 'wyvern_hatchling'], boss: 'dragon_crimson' },
  tundra: { normals: ['frost_troll', 'undead_knight', 'glacial_wraith'], boss: 'dragon_frost' },
  coast: { normals: ['drowned_sailor', 'tide_naga', 'armored_crab'], boss: 'abyssal_leviathan' },
  astral: { normals: ['star_sentinel', 'void_sorcerer', 'astral_wisp'], boss: 'eclipse_king' },
  void: { normals: ['void_echo_knight', 'void_weaver', 'eclipsed_colossus'], boss: 'void_sovereign' },
}

export const NIGHT_ENEMIES: readonly EnemyTypeId[] = ['vampire_bat', 'tower_wraith']

export const BOSS_TUNING = {
  /** Troll Ancestral: regenera 2% del HP máximo cada 3 s. */
  regenRatio: 0.02,
  regenInterval: 3,
  /** Leviatán Abisal: cada 3er ataque es un Maremoto (x1.6 de daño). */
  tidalEvery: 3,
  tidalMult: 1.6,
  /** Rey Eclipsado: cada 8 s se cubre con un escudo del 8% de su vida. */
  eclipseInterval: 8,
  eclipseShieldRatio: 0.08,
  /** Soberano del Vacío: escudo de eclipse cada 7 s (10% de su vida). */
  voidEclipseInterval: 7,
  voidEclipseShieldRatio: 0.1,
} as const

/**
 * IDs de partidas antiguas → nuevos (bestiario de guardados previos).
 */
export const LEGACY_ENEMY_IDS: Readonly<Record<string, EnemyTypeId>> = {
  slime: 'goblin_raider',
  goblin: 'orc_warrior',
  boss: 'orc_warlord',
  pomodoro_boss: 'dragon_golden',
  ghost: 'tower_wraith',
  bat: 'vampire_bat',
}

export function isEnemyTypeId(v: unknown): v is EnemyTypeId {
  return typeof v === 'string' && v in ENEMY_DEFS
}

/** Normaliza un ID guardado (nuevo o antiguo). */
export function resolveEnemyId(v: unknown): EnemyTypeId | null {
  if (isEnemyTypeId(v)) return v
  return typeof v === 'string' ? (LEGACY_ENEMY_IDS[v] ?? null) : null
}

/** Elige un enemigo normal del bioma (los más duros son algo menos frecuentes). */
export function pickBiomeEnemy(rng: Rng, biome: BiomeId, wave: number): EnemyTypeId {
  const list = BIOME_ROSTERS[biome].normals
  // El segundo/tercero aparecen más conforme avanza la oleada dentro del bioma.
  const weights = list.map((_id, i) => (i === 0 ? 1 : Math.min(1, 0.45 + (wave % 5) * 0.12)))
  const total = weights.reduce((a, b) => a + b, 0)
  let roll = rng() * total
  for (let i = 0; i < list.length; i++) {
    roll -= weights[i] ?? 0
    if (roll < 0) return list[i] ?? list[0] ?? 'goblin_raider'
  }
  return list[0] ?? 'goblin_raider'
}
