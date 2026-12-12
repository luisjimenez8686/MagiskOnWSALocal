import type { AnimName } from './SpriteAnimator'

/**
 * Manifiesto de sprites: datos puros (sin DOM) compartidos por la lógica (hitboxes) y el renderer
 * (carga de PNG, escala, anclaje). Para usar un pack de itch.io edita la entrada de la entidad:
 *
 *  - `mode: 'grid'`   → un PNG con 5 filas (idle, walk, attack, hit, death).
 *  - `mode: 'strips'` → un PNG horizontal por animación (`strips.idle`, `strips.walk`...).
 *  - `frameWidth/frameHeight` → tamaño de 1 frame en el PNG (0 = ancho de la tira / nº de frames).
 *  - `scale` → factor ENTERO (1, 2 o 3). Nunca se estira a un tamaño fijo.
 *  - `footOffsetY` → px vacíos (en el PNG) entre las botas y el borde inferior del frame.
 *  - `defaultFacing` → hacia dónde mira el arte original; el renderer voltea si hace falta.
 *  - `hitbox` → caja en px de PANTALLA sobre el cuerpo real (barras, proyectiles, click-through).
 *
 * Si el PNG no existe, se usa el respaldo procedural (`procedural`), sin crashear.
 */
export type SpriteKey =
  | 'hero_warrior'
  | 'hero_archer'
  | 'hero_mage'
  // Bosque del Reino
  | 'goblin_raider'
  | 'orc_warrior'
  | 'wild_wolf'
  | 'orc_warlord'
  // Catacumbas
  | 'skeleton_squire'
  | 'cave_troll'
  | 'dark_cultist'
  | 'troll_ancient'
  // Montaña del Dragón
  | 'orc_berserker'
  | 'obsidian_golem'
  | 'wyvern_hatchling'
  | 'dragon_crimson'
  // Páramo Helado
  | 'frost_troll'
  | 'undead_knight'
  | 'glacial_wraith'
  | 'dragon_frost'
  // Costa Abisal
  | 'drowned_sailor'
  | 'tide_naga'
  | 'armored_crab'
  | 'abyssal_leviathan'
  // Ciudadela Astral
  | 'star_sentinel'
  | 'void_sorcerer'
  | 'astral_wisp'
  | 'eclipse_king'
  | 'void_echo_knight'
  | 'void_weaver'
  | 'eclipsed_colossus'
  | 'void_sovereign'
  // Noche, Pomodoro y Twitch
  | 'vampire_bat'
  | 'tower_wraith'
  | 'dragon_golden'
  | 'chat_boss'
  // Eventos y mascotas
  | 'treasure_goblin'
  | 'merchant'
  | 'pet_wolf'
  | 'pet_fairy'
  | 'pet_dragon'
  | 'pet_cat'

export type SpriteMode = 'grid' | 'strips'
export type Facing = 'right' | 'left'
export type FrameCounts = Record<AnimName, number>

export interface SpriteEntry {
  mode: SpriteMode
  /** Modo grid: archivos candidatos (relativos a assets/sprites/), en orden de preferencia. */
  files: readonly string[]
  /** Modo strips: un archivo por animación (las que falten reutilizan idle). */
  strips: Partial<Record<AnimName, string>>
  frameWidth: number
  frameHeight: number
  frames: FrameCounts
  scale: number
  footOffsetY: number
  defaultFacing: Facing
  hitbox: { width: number; height: number }
  /** Respaldo procedural: tamaño del frame generado y su escala. */
  procedural: { frameWidth: number; frameHeight: number; scale: number }
}

export const DEFAULT_FRAMES: FrameCounts = { idle: 4, walk: 4, attack: 4, hit: 2, death: 4 }

type Art = 'small' | 'pet' | 'big' | 'boss' | 'dragon' | 'hero' | 'smallHd' | 'bigHd' | 'bossHd' | 'petHd'

const ART: Readonly<Record<Art, SpriteEntry['procedural']>> = {
  small: { frameWidth: 16, frameHeight: 16, scale: 4 },
  pet: { frameWidth: 16, frameHeight: 16, scale: 2 },
  big: { frameWidth: 24, frameHeight: 24, scale: 3 },
  boss: { frameWidth: 24, frameHeight: 24, scale: 4 },
  dragon: { frameWidth: 32, frameHeight: 24, scale: 4 },
  // Alta resolución: mismo tamaño en pantalla que small/big/boss con el doble de detalle.
  hero: { frameWidth: 32, frameHeight: 32, scale: 2 },
  smallHd: { frameWidth: 32, frameHeight: 32, scale: 2 },
  bigHd: { frameWidth: 36, frameHeight: 36, scale: 2 },
  bossHd: { frameWidth: 32, frameHeight: 32, scale: 3 },
  petHd: { frameWidth: 32, frameHeight: 32, scale: 1 },
}

/**
 * Las hitboxes se midieron con la escala anterior (personajes más pequeños); se escalan en la
 * misma proporción que el dibujo para que barras, proyectiles y clics sigan coincidiendo.
 */
const HITBOX_SCALE: Readonly<Record<Art, number>> = {
  small: 4 / 3, pet: 1, big: 3 / 2, boss: 4 / 3, dragon: 4 / 3, hero: 4 / 3, smallHd: 4 / 3, bigHd: 3 / 2, bossHd: 4 / 3, petHd: 1,
}

function entry(files: string[], art: Art, hitbox: [number, number], facing: Facing = 'right'): SpriteEntry {
  const p = ART[art]
  return {
    mode: 'grid',
    files,
    strips: {},
    frameWidth: p.frameWidth,
    frameHeight: p.frameHeight,
    frames: DEFAULT_FRAMES,
    scale: p.scale,
    footOffsetY: 0,
    defaultFacing: facing,
    hitbox: { width: Math.round(hitbox[0] * HITBOX_SCALE[art]), height: Math.round(hitbox[1] * HITBOX_SCALE[art]) },
    procedural: p,
  }
}

const enemy = (id: string, art: Art, hitbox: [number, number]): SpriteEntry => entry([`enemies/${id}.png`], art, hitbox)

export const SPRITE_MANIFEST: Readonly<Record<SpriteKey, SpriteEntry>> = {
  hero_warrior: entry(['heroes/hero_warrior.png', 'hero_warrior.png', 'hero.png'], 'hero', [28, 42]),
  hero_archer: entry(['heroes/hero_archer.png', 'hero_archer.png'], 'hero', [28, 42]),
  hero_mage: entry(['heroes/hero_mage.png', 'hero_mage.png'], 'hero', [28, 42]),

  goblin_raider: enemy('goblin_raider', 'smallHd', [26, 32]),
  orc_warrior: enemy('orc_warrior', 'smallHd', [30, 42]),
  wild_wolf: enemy('wild_wolf', 'smallHd', [38, 26]),
  orc_warlord: enemy('orc_warlord', 'bossHd', [54, 66]),

  skeleton_squire: enemy('skeleton_squire', 'smallHd', [26, 42]),
  cave_troll: enemy('cave_troll', 'bigHd', [36, 44]),
  dark_cultist: enemy('dark_cultist', 'smallHd', [26, 42]),
  troll_ancient: enemy('troll_ancient', 'bossHd', [58, 68]),

  orc_berserker: enemy('orc_berserker', 'smallHd', [30, 42]),
  obsidian_golem: enemy('obsidian_golem', 'bigHd', [38, 44]),
  wyvern_hatchling: enemy('wyvern_hatchling', 'smallHd', [36, 26]),
  dragon_crimson: enemy('dragon_crimson', 'dragon', [80, 60]),

  frost_troll: enemy('frost_troll', 'bigHd', [36, 44]),
  undead_knight: enemy('undead_knight', 'smallHd', [28, 44]),
  glacial_wraith: enemy('glacial_wraith', 'smallHd', [28, 40]),
  dragon_frost: enemy('dragon_frost', 'dragon', [80, 60]),

  drowned_sailor: enemy('drowned_sailor', 'smallHd', [28, 42]),
  tide_naga: enemy('tide_naga', 'smallHd', [28, 42]),
  armored_crab: enemy('armored_crab', 'bigHd', [42, 30]),
  abyssal_leviathan: enemy('abyssal_leviathan', 'dragon', [84, 60]),

  star_sentinel: enemy('star_sentinel', 'smallHd', [28, 44]),
  void_sorcerer: enemy('void_sorcerer', 'smallHd', [26, 42]),
  astral_wisp: enemy('astral_wisp', 'smallHd', [26, 30]),
  eclipse_king: enemy('eclipse_king', 'bossHd', [56, 68]),

  void_echo_knight: enemy('void_echo_knight', 'smallHd', [28, 44]),
  void_weaver: enemy('void_weaver', 'smallHd', [26, 42]),
  eclipsed_colossus: enemy('eclipsed_colossus', 'bigHd', [38, 44]),
  void_sovereign: enemy('void_sovereign', 'bossHd', [56, 68]),

  vampire_bat: enemy('vampire_bat', 'smallHd', [34, 24]),
  tower_wraith: enemy('tower_wraith', 'smallHd', [28, 40]),
  dragon_golden: enemy('dragon_golden', 'dragon', [84, 64]),
  chat_boss: enemy('chat_boss', 'bossHd', [54, 64]),

  treasure_goblin: entry(['enemies/treasure_goblin.png', 'treasure_goblin.png'], 'smallHd', [28, 34]),
  merchant: entry(['merchant.png'], 'smallHd', [30, 44]),
  pet_wolf: entry(['pets/wolf.png'], 'petHd', [22, 20]),
  pet_fairy: entry(['pets/fairy.png'], 'petHd', [22, 20]),
  pet_dragon: entry(['pets/dragon.png'], 'petHd', [22, 20]),
  pet_cat: entry(['pets/cat.png'], 'petHd', [22, 20]),
}

export const SPRITE_KEYS = Object.keys(SPRITE_MANIFEST) as SpriteKey[]

export function hitboxOf(key: SpriteKey): { width: number; height: number } {
  return SPRITE_MANIFEST[key].hitbox
}
