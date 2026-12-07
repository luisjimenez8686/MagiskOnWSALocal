import { t, translatedRecord } from '../../i18n'
import type { ClassId } from '../classes/ClassRegistry'
import { pick, type Rng } from '../types'

/**
 * Catálogo unificado de objetos (armas, armaduras y herramientas/reliquias) con 7 rarezas
 * piramidales, 9 Míticos únicos y 8 Celestiales (super legendarios, dos pasivas). Lógica pura.
 *
 * Cada plantilla tiene un `defId` numérico ESTABLE (no reutilizar nunca un id: los guardados y el
 * futuro Steam Inventory Service lo referencian): Armas 1001–1099, Armaduras 2001–2099,
 * Herramientas 3001–3099, Míticos 9001–9099 y Celestiales 9501–9599.
 */

export type ItemSlot = 'weapon' | 'armor' | 'tool'
export const ITEM_SLOTS: readonly ItemSlot[] = ['weapon', 'armor', 'tool']

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'celestial'
export const RARITY_ORDER: readonly Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'celestial']

/** Rarezas de objetos únicos con pasiva (no se generan con plantillas normales). */
export function isUniqueRarity(r: Rarity): boolean {
  return r === 'mythic' || r === 'celestial'
}

export type Enchant = 'fire' | 'ice' | 'lightning'

export type ItemStatKey =
  | 'attack'
  | 'critChance'
  | 'attackSpeed'
  | 'maxHp'
  | 'defensePercent'
  | 'bossResistPercent'
  | 'goldPercent'
  | 'dropPercent'
  | 'xpPercent'
  | 'pomodoroPercent'
  | 'energyPercent'
  | 'luckPercent'
  | 'nightDamagePercent'
export type ItemStats = Partial<Record<ItemStatKey, number>>
export const ITEM_STAT_KEYS: readonly ItemStatKey[] = [
  'attack',
  'critChance',
  'attackSpeed',
  'maxHp',
  'defensePercent',
  'bossResistPercent',
  'goldPercent',
  'dropPercent',
  'xpPercent',
  'pomodoroPercent',
  'energyPercent',
  'luckPercent',
  'nightDamagePercent',
]

/** Pasivas únicas de los Míticos. */
export type MythicPassive =
  | 'dawnStrike'
  | 'chainLightning'
  | 'meteor'
  | 'revive'
  | 'reflect'
  | 'eclipseShield'
  | 'midas'
  | 'timeStop'
  | 'destiny'

/** Instancia de objeto del jugador. */
export interface Item {
  /** Id único de esta copia. */
  instanceId: string
  /** Plantilla del catálogo (estable, compatible con Steam). */
  defId: number
  slot: ItemSlot
  name: string
  rarity: Rarity
  /** Nivel del objeto (nivel de poder en el que cayó). */
  itemLevel: number
  stats: ItemStats
  sellValue: number
  /** Marca de tiempo (ms) de obtención. */
  obtainedAt: number
  /** Número de serie local de Legendarios y Míticos (#0001...). */
  serial?: number
  /** Protegido contra venta y fusión. */
  locked: boolean
  /** Encantamiento elemental (solo armas, Forja). */
  enchant?: Enchant
  /** 'market' = comprado/recibido fuera del juego (rinde según el nivel: ver PurchaseRules). Sin campo = ganado jugando. */
  origin?: 'market'
  /** Solo en copias en memoria: pasivas dormidas por nivel insuficiente (nunca se guarda). */
  dormant?: true
}

export interface RarityInfo {
  label: string
  color: string
  /** Multiplicador de la stat principal. */
  mult: number
  secondaryCount: number
  secondaryMult: number
}

export const RARITIES: Readonly<Record<Rarity, RarityInfo>> = {
  common: { get label() { return t('items.rarity.common') }, color: '#a1a1aa', mult: 1, secondaryCount: 0, secondaryMult: 1 },
  uncommon: { get label() { return t('items.rarity.uncommon') }, color: '#4ade80', mult: 1.15, secondaryCount: 1, secondaryMult: 0.8 },
  rare: { get label() { return t('items.rarity.rare') }, color: '#3b82f6', mult: 1.35, secondaryCount: 1, secondaryMult: 1 },
  epic: { get label() { return t('items.rarity.epic') }, color: '#a855f7', mult: 1.8, secondaryCount: 2, secondaryMult: 1.2 },
  legendary: { get label() { return t('items.rarity.legendary') }, color: '#f59e0b', mult: 2.5, secondaryCount: 2, secondaryMult: 2 },
  mythic: { get label() { return t('items.rarity.mythic') }, color: '#f43f5e', mult: 3.2, secondaryCount: 2, secondaryMult: 2.5 },
  celestial: { get label() { return t('items.rarity.celestial') }, color: '#22d3ee', mult: 4.2, secondaryCount: 3, secondaryMult: 3 },
}

export function rarityIndex(r: Rarity): number {
  return RARITY_ORDER.indexOf(r)
}

/** Topes de las stats del equipo (proteger la economía y el combate). */
export const ITEM_CAPS = {
  defensePercent: 0.6,
  bossResistPercent: 0.5,
  /** Suerte de botín: tope estricto. */
  luckPercent: 0.15,
} as const

export interface ItemDef {
  defId: number
  slot: ItemSlot
  name: string
  icon: string
  /** Escalón temático: disponible desde itemLevel >= tier * 4 + 1. */
  tier: number
  /** Stat característica: siempre presente (herramientas: 1–2). */
  primary: readonly ItemStatKey[]
  /** Primera secundaria preferida (la firma del objeto). */
  signature?: ItemStatKey
  tradable: boolean
  marketable: boolean
  steamTags: readonly string[]
}

export interface MythicDef extends ItemDef {
  lore: string
  passive: MythicPassive
  /** Segunda pasiva (solo Celestiales). */
  passive2?: MythicPassive
  passiveText: string
  /** Colores del aura sobre el héroe. */
  aura: readonly string[]
}

/**
 * Ventaja limitada: los objetos se pueden intercambiar y vender en el Mercado de Steam, pero lo
 * comprado rinde según el nivel del héroe (PurchaseRules): ayuda, nunca permite saltarse niveles.
 */
const T = { tradable: true, marketable: true } as const

const weapon = (defId: number, name: string, icon: string, tier: number, signature: ItemStatKey, kind: string): ItemDef => ({
  defId,
  slot: 'weapon',
  name,
  icon,
  tier,
  primary: ['attack'],
  signature,
  ...T,
  steamTags: ['slot:weapon', `kind:${kind}`],
})
const armor = (defId: number, name: string, tier: number, signature: ItemStatKey, kind: string): ItemDef => ({
  defId,
  slot: 'armor',
  name,
  icon: '🛡️',
  tier,
  primary: ['maxHp', 'defensePercent'],
  signature,
  ...T,
  steamTags: ['slot:armor', `kind:${kind}`],
})
const tool = (defId: number, name: string, icon: string, tier: number, primary: readonly ItemStatKey[]): ItemDef => ({
  defId,
  slot: 'tool',
  name,
  icon,
  tier,
  primary,
  ...T,
  steamTags: ['slot:tool', ...primary.map((k) => `bonus:${k}`)],
})

export const ITEM_DEFS: readonly ItemDef[] = [
  weapon(1001, 'Daga Oxidada', '🗡️', 0, 'critChance', 'melee'),
  weapon(1002, 'Espada de Hierro', '⚔️', 1, 'maxHp', 'melee'),
  weapon(1003, 'Arco de Cazador', '🏹', 2, 'attackSpeed', 'ranged'),
  weapon(1004, 'Vara de Aprendiz', '🪄', 3, 'critChance', 'magic'),
  weapon(1005, 'Claymore Real', '⚔️', 4, 'maxHp', 'melee'),
  weapon(1006, 'Arco Élfico', '🏹', 5, 'attackSpeed', 'ranged'),
  weapon(1007, 'Báculo Arcano', '🪄', 6, 'critChance', 'magic'),
  weapon(1008, 'Hacha de Matadragones', '🪓', 7, 'critChance', 'melee'),
  // Arsenal medieval por clase (defIds nuevos: solo se añaden, nunca se renumeran).
  weapon(1009, 'Espada Bastarda', '⚔️', 2, 'maxHp', 'melee'),
  weapon(1010, 'Hacha de Batalla', '🪓', 3, 'critChance', 'melee'),
  weapon(1011, 'Martillo de Guerra', '🔨', 5, 'maxHp', 'melee'),
  weapon(1012, 'Espada Rúnica', '⚔️', 6, 'critChance', 'melee'),
  weapon(1013, 'Arco Corto', '🏹', 0, 'attackSpeed', 'ranged'),
  weapon(1014, 'Ballesta Pesada', '🏹', 3, 'critChance', 'ranged'),
  weapon(1015, 'Arco Largo Élfico', '🏹', 6, 'attackSpeed', 'ranged'),
  weapon(1016, 'Arco de Cazadragones', '🏹', 7, 'critChance', 'ranged'),
  weapon(1017, 'Vara de Roble', '🪄', 1, 'critChance', 'magic'),
  weapon(1018, 'Cetro de Obsidiana', '🪄', 5, 'critChance', 'magic'),
  weapon(1019, 'Grimorio Antiguo', '📖', 7, 'critChance', 'magic'),
  armor(2001, 'Túnica de Lino', 0, 'attackSpeed', 'cloth'),
  armor(2002, 'Cota de Malla', 1, 'bossResistPercent', 'mail'),
  armor(2003, 'Cuero de Montaraz', 2, 'attackSpeed', 'leather'),
  armor(2004, 'Placas del Reino', 3, 'bossResistPercent', 'plate'),
  armor(2005, 'Armadura de Obsidiana', 4, 'bossResistPercent', 'plate'),
  armor(2006, 'Escamas de Wyvern', 5, 'critChance', 'scale'),
  armor(2007, 'Manto del Archimago', 6, 'critChance', 'cloth'),
  armor(2008, 'Égida Real', 7, 'bossResistPercent', 'plate'),
  tool(3001, 'Bolsa de Mercader', '💰', 0, ['goldPercent']),
  tool(3002, 'Pico de Enano', '⛏️', 1, ['goldPercent', 'dropPercent']),
  tool(3003, 'Reloj de Arena del Sabio', '⏳', 2, ['xpPercent', 'pomodoroPercent']),
  tool(3004, 'Piedra de Afilar', '🪨', 3, ['energyPercent']),
  tool(3005, 'Amuleto del Trébol', '🍀', 4, ['luckPercent']),
  tool(3006, 'Linterna Nocturna', '🏮', 5, ['nightDamagePercent']),
  tool(3007, 'Grimorio de Bolsillo', '📖', 6, ['xpPercent']),
  tool(3008, 'Cuerno del Heraldo', '📯', 7, ['goldPercent', 'xpPercent']),
]

const mythic = (
  defId: number,
  slot: ItemSlot,
  name: string,
  icon: string,
  primary: readonly ItemStatKey[],
  lore: string,
  passive: MythicPassive,
  passiveText: string,
  aura: readonly string[],
): MythicDef => ({
  defId,
  slot,
  name,
  icon,
  tier: 0,
  primary,
  ...T,
  steamTags: [`slot:${slot}`, 'mythic:unique'],
  lore,
  passive,
  passiveText,
  aura,
})

const AURA_DAWN = ['#fff7cc', '#fde68a', '#ffffff'] as const
const AURA_STORM = ['#e0f2fe', '#a5b4fc', '#facc15'] as const
const AURA_DRAGON = ['#f43f5e', '#fb923c', '#fde047'] as const
const AURA_STAR = ['#f43f5e', '#c084fc', '#f5f3ff'] as const

export const MYTHIC_DEFS: readonly MythicDef[] = [
  mythic(9001, 'weapon', 'Excalibur del Alba', '⚔️', ['attack', 'critChance'],
    'Forjada con el primer rayo de sol sobre el Reino.', 'dawnStrike', '+8% crítico y 20% de Golpe de Luz extra (50% daño)', AURA_DAWN),
  mythic(9002, 'weapon', 'Arco de las Mil Tormentas', '🏹', ['attack', 'attackSpeed'],
    'Sus cuerdas se tensaron con relámpagos cautivos.', 'chainLightning', '30% de Rayo en Cadena (60% daño)', AURA_STORM),
  mythic(9003, 'weapon', 'Báculo del Dragón Ancestral', '🪄', ['attack', 'critChance'],
    'Late todavía el corazón del último wyrm.', 'meteor', 'Meteorito cada 5 ataques (150% daño)', AURA_DRAGON),
  mythic(9004, 'armor', 'Armadura del Rey Inmortal', '🛡️', ['maxHp', 'defensePercent'],
    'El rey que la vistió se levantó de su tumba tres veces.', 'revive', 'Resucita al instante una vez cada 60 s', AURA_DAWN),
  mythic(9005, 'armor', 'Manto de Escamas Carmesí', '🛡️', ['maxHp', 'defensePercent'],
    'Tejido con escamas del Dragón Rojo de Ceniza.', 'reflect', 'Refleja el 25% del daño recibido', AURA_DRAGON),
  mythic(9006, 'armor', 'Cota del Eclipse', '🛡️', ['maxHp', 'defensePercent'],
    'Absorbe la luz del sol y la devuelve como escudo.', 'eclipseShield', 'Escudo del 25% de HP en cada tramo', AURA_STAR),
  mythic(9007, 'tool', 'Corona de Midas', '👑', ['goldPercent'],
    'Todo lo que toca su portador se vuelve oro.', 'midas', '+40% Oro y lluvia de monedas extra', AURA_DAWN),
  mythic(9008, 'tool', 'Reloj del Tiempo Detenido', '⏱️', ['pomodoroPercent'],
    'Sus agujas no se movieron desde la Caída de la Torre.', 'timeStop', '+50% recompensas de Pomodoro', AURA_STAR),
  mythic(9009, 'tool', 'Cáliz del Destino', '🏆', ['luckPercent', 'xpPercent'],
    'Quien bebe de él ve su propio porvenir.', 'destiny', '+15% suerte de botín y +25% XP', AURA_STAR),
]

const AURA_CELESTIAL = ['#22d3ee', '#a78bfa', '#fde68a', '#f5f3ff'] as const
const AURA_TIDE = ['#22d3ee', '#5eead4', '#ffffff'] as const

const celestial = (
  defId: number,
  slot: ItemSlot,
  name: string,
  icon: string,
  primary: readonly ItemStatKey[],
  lore: string,
  passives: readonly [MythicPassive, MythicPassive],
  passiveText: string,
  aura: readonly string[],
  kind?: WeaponKind,
): MythicDef => ({
  ...mythic(defId, slot, name, icon, primary, lore, passives[0], passiveText, aura),
  passive2: passives[1],
  marketable: false,
  steamTags: [`slot:${slot}`, 'celestial:unique', ...(kind ? [`kind:${kind}`] : [])],
})

/**
 * Celestiales: objetos super legendarios. Solo caen de los jefes de la Costa Abisal y la Ciudadela
 * Astral (y, muy raramente, del Jefe Pomodoro). Cada uno combina DOS pasivas míticas.
 */
export const CELESTIAL_DEFS: readonly MythicDef[] = [
  celestial(9501, 'weapon', 'Espada del Amanecer Eterno', '⚔️', ['attack', 'critChance'],
    'El primer rey la clavó en el horizonte para que el sol no volviera a ponerse.',
    ['dawnStrike', 'chainLightning'], 'Golpe de Luz (20%) + Rayo en Cadena (30%)', AURA_CELESTIAL, 'melee'),
  celestial(9502, 'weapon', 'Arco de la Constelación', '🏹', ['attack', 'attackSpeed'],
    'Cada flecha es una estrella que regresa a su lugar en el cielo.',
    ['chainLightning', 'meteor'], 'Rayo en Cadena (30%) + Meteorito cada 5 ataques', AURA_CELESTIAL, 'ranged'),
  celestial(9503, 'weapon', 'Báculo del Fin de las Estrellas', '🪄', ['attack', 'critChance'],
    'Arrancado de la mano del Rey Eclipsado: todavía recuerda cómo apagar soles.',
    ['meteor', 'dawnStrike'], 'Meteorito cada 5 ataques + Golpe de Luz (20%)', AURA_CELESTIAL, 'magic'),
  celestial(9504, 'armor', 'Égida del Primer Rey', '🛡️', ['maxHp', 'defensePercent'],
    'Protegió al Reino antes de que tuviera nombre.',
    ['revive', 'eclipseShield'], 'Resucita cada 60 s + Escudo del 25% en cada tramo', AURA_CELESTIAL),
  celestial(9505, 'armor', 'Coraza de Escamas del Leviatán', '🛡️', ['maxHp', 'defensePercent'],
    'Las mareas obedecen a quien la viste.',
    ['reflect', 'eclipseShield'], 'Refleja el 25% del daño + Escudo del 25% en cada tramo', AURA_TIDE),
  celestial(9506, 'tool', 'Astrolabio del Destino', '🧭', ['luckPercent', 'xpPercent'],
    'Señala siempre hacia el próximo tesoro… y hacia el próximo peligro.',
    ['destiny', 'timeStop'], '+15% suerte y +25% XP · +50% recompensas de Pomodoro', AURA_CELESTIAL),
  celestial(9507, 'tool', 'Corona Celestial de Midas', '👑', ['goldPercent', 'xpPercent'],
    'Convierte en oro hasta la luz de las estrellas.',
    ['midas', 'destiny'], '+40% Oro y monedas extra · +15% suerte y +25% XP', AURA_CELESTIAL),
  celestial(9508, 'tool', 'Caracola de la Marea Eterna', '🐚', ['pomodoroPercent', 'goldPercent'],
    'Al soplarla, el tiempo se detiene como el mar antes de la ola.',
    ['timeStop', 'midas'], '+50% recompensas de Pomodoro · +40% Oro', AURA_TIDE),
]

const DEF_BY_ID = new Map<number, ItemDef | MythicDef>([...ITEM_DEFS, ...MYTHIC_DEFS, ...CELESTIAL_DEFS].map((d) => [d.defId, d]))

export function getCelestialDef(defId: number): MythicDef | undefined {
  const d = DEF_BY_ID.get(defId)
  return d && 'passive2' in d ? d : undefined
}

/** Pasivas de un objeto único (Mítico: 1; Celestial: 2). */
export function passivesOf(def: MythicDef): MythicPassive[] {
  return def.passive2 ? [def.passive, def.passive2] : [def.passive]
}

export function getItemDef(defId: number): ItemDef | MythicDef | undefined {
  return DEF_BY_ID.get(defId)
}

export function getMythicDef(defId: number): MythicDef | undefined {
  const d = DEF_BY_ID.get(defId)
  return d && 'passive' in d ? d : undefined
}

export function isValidDefId(defId: number): boolean {
  return DEF_BY_ID.has(defId)
}

export const SLOT_INFO: Readonly<Record<ItemSlot, { label: string; icon: string }>> = {
  weapon: { get label() { return t('items.slot.weapon') }, icon: '⚔️' },
  armor: { get label() { return t('items.slot.armor') }, icon: '🛡️' },
  tool: { get label() { return t('items.slot.tool') }, icon: '🧰' },
}

// ------------------------------------------------------------------ Stats

export const STAT_LABELS: Readonly<Record<ItemStatKey, string>> = translatedRecord(
  ['attack', 'critChance', 'attackSpeed', 'maxHp', 'defensePercent', 'bossResistPercent', 'goldPercent', 'dropPercent', 'xpPercent', 'pomodoroPercent', 'energyPercent', 'luckPercent', 'nightDamagePercent'],
  (k) => `hero.stat.${k}`,
)

const FLAT_KEYS: ReadonlySet<ItemStatKey> = new Set(['attack', 'maxHp'])

export function formatStat(key: ItemStatKey, value: number): string {
  if (key === 'attackSpeed') return `+${value.toFixed(2)} ${STAT_LABELS[key]}`
  if (FLAT_KEYS.has(key)) return `+${Math.round(value)} ${STAT_LABELS[key]}`
  return `+${(value * 100).toFixed(1)}% ${STAT_LABELS[key]}`
}

/** Valor de una stat para un nivel y multiplicador de rareza. */
export function statValue(key: ItemStatKey, level: number, mult: number, slot: ItemSlot, primary: boolean): number {
  const L = Math.max(1, level)
  const toolBase = (0.04 + Math.min(L, 60) * 0.0012) * mult * 0.8 * (primary ? 1 : 0.5)
  switch (key) {
    case 'attack':
      return primary ? Math.max(1, Math.round((2 + L * 1.5) * mult)) : Math.max(1, Math.round((1 + L) * mult))
    case 'maxHp':
      return primary && slot === 'armor' ? Math.round((12 + L * 4) * mult) : Math.round((15 + L * 3) * mult)
    case 'critChance':
      return round4(0.03 * mult)
    case 'attackSpeed':
      return round4(0.1 * mult)
    case 'defensePercent':
      return round4(Math.min(0.45, (0.04 + Math.min(L, 80) * 0.003) * mult * 0.6))
    case 'bossResistPercent':
      return round4(Math.min(0.4, 0.05 * mult))
    case 'luckPercent':
      return round4(Math.min(ITEM_CAPS.luckPercent, toolBase * 0.6))
    case 'nightDamagePercent':
      return round4(toolBase * 2)
    case 'pomodoroPercent':
    case 'energyPercent':
      return round4(toolBase * 1.5)
    case 'goldPercent':
    case 'dropPercent':
    case 'xpPercent':
      return round4(toolBase)
  }
}

function round4(v: number): number {
  return Math.round(v * 10_000) / 10_000
}

const SECONDARY_POOL: Readonly<Record<ItemSlot, readonly ItemStatKey[]>> = {
  weapon: ['critChance', 'attackSpeed', 'maxHp'],
  armor: ['bossResistPercent', 'attack', 'critChance', 'attackSpeed'],
  tool: ['goldPercent', 'xpPercent', 'dropPercent'],
}

/** Stats fijas de los Míticos (escalan con el nivel del objeto). */
function mythicStats(def: MythicDef, level: number, rng?: Rng): ItemStats {
  const celestialItem = def.passive2 !== undefined
  const info = RARITIES[celestialItem ? 'celestial' : 'mythic']
  const s: ItemStats = {}
  for (const key of def.primary) s[key] = statValue(key, level, info.mult, def.slot, true)
  // Celestiales: 3 secundarias del slot además de sus pasivas.
  if (celestialItem && rng) {
    const pool = SECONDARY_POOL[def.slot].filter((k) => !def.primary.includes(k))
    for (let i = 0; i < info.secondaryCount && pool.length > 0; i++) {
      const key = pool.splice(Math.floor(rng() * pool.length), 1)[0]
      if (key) s[key] = statValue(key, level, info.secondaryMult, def.slot, false)
    }
  }
  for (const p of passivesOf(def)) applyPassiveStats(s, p)
  return s
}

function applyPassiveStats(s: ItemStats, passive: MythicPassive): void {
  switch (passive) {
    case 'dawnStrike':
      s.critChance = 0.08
      break
    case 'midas':
      s.goldPercent = 0.4
      break
    case 'timeStop':
      s.pomodoroPercent = 0.5
      break
    case 'destiny':
      s.luckPercent = ITEM_CAPS.luckPercent
      s.xpPercent = 0.25
      break
    default:
      break
  }
}

// ------------------------------------------------------------------ Generación

let idCounter = 0
export function newInstanceId(rng: Rng, now: number): string {
  idCounter = (idCounter + 1) % 1_000_000
  return `${now.toString(36)}-${idCounter.toString(36)}-${Math.floor(rng() * 1e6).toString(36)}`
}

export function sellValueFor(level: number, rarity: Rarity): number {
  const m = RARITIES[rarity].mult
  return Math.round((4 + Math.max(1, level) * 2) * m * m)
}

/** Plantillas normales disponibles para un slot y nivel. */
export function defsFor(slot: ItemSlot, level: number): ItemDef[] {
  // Ordenadas por escalón (los defId nuevos se añaden al final del catálogo).
  const all = ITEM_DEFS.filter((d) => d.slot === slot).sort((a, b) => a.tier - b.tier || a.defId - b.defId)
  const unlocked = all.filter((d) => level >= d.tier * 4 + 1)
  return unlocked.length > 0 ? unlocked : all.slice(0, 1)
}

export type WeaponKind = 'melee' | 'ranged' | 'magic'

/** Tipo de arma de cada clase: Paladín cuerpo a cuerpo, Montaraz a distancia, Archimago mágica. */
export const CLASS_WEAPON_KIND: Readonly<Record<ClassId, WeaponKind>> = {
  warrior: 'melee',
  archer: 'ranged',
  mage: 'magic',
}

/** Probabilidad de que un arma caída sea del tipo de la clase actual. */
export const CLASS_WEAPON_BIAS = 0.8

export function weaponKindOf(def: ItemDef): WeaponKind | null {
  for (const k of ['melee', 'ranged', 'magic'] as const) if (def.steamTags.includes(`kind:${k}`)) return k
  return null
}

/**
 * Elige plantilla: armas/armaduras entre los 3 escalones más altos; herramientas entre todas.
 * Con `weaponKind`, el 80% de las armas son del tipo de la clase (nombres temáticos por clase).
 */
export function pickDef(rng: Rng, slot: ItemSlot, level: number, weaponKind?: WeaponKind): ItemDef {
  let list = defsFor(slot, level)
  if (slot === 'weapon' && weaponKind && rng() < CLASS_WEAPON_BIAS) {
    const own = list.filter((d) => weaponKindOf(d) === weaponKind)
    if (own.length > 0) list = own
  }
  const window = slot === 'tool' ? list : list.slice(-3)
  return pick(rng, window)
}

const NAME_SUFFIX: Partial<Record<Rarity, readonly string[]>> = {
  rare: ['Templada', 'Reforzada'],
  epic: ['del Reino', 'de Hierro Negro', 'de la Corona'],
  legendary: ['de Fuego de Dragón', 'del Rey Caído', 'de los Antiguos'],
}

/**
 * Genera un objeto escalado al nivel. Con rareza `mythic` se elige un Único del slot.
 * `defId` fuerza la plantilla (migraciones, pruebas).
 */
export function generateItem(
  rng: Rng,
  slot: ItemSlot,
  level: number,
  rarity: Rarity,
  now: number,
  defId?: number,
  weaponKind?: WeaponKind,
): Item {
  const L = Math.max(1, Math.round(level))
  if (isUniqueRarity(rarity)) {
    const catalog = rarity === 'celestial' ? CELESTIAL_DEFS : MYTHIC_DEFS
    const forcedDef = defId !== undefined ? getMythicDef(defId) : undefined
    const forced = forcedDef && (forcedDef.passive2 !== undefined) === (rarity === 'celestial') ? forcedDef : undefined
    const inSlot = catalog.filter((d) => d.slot === slot)
    // Armas celestiales: prefieren el tipo de la clase.
    const own = weaponKind ? inSlot.filter((d) => d.steamTags.includes(`kind:${weaponKind}`)) : []
    const def = forced ?? pick(rng, own.length > 0 && rng() < CLASS_WEAPON_BIAS ? own : inSlot)
    return {
      instanceId: newInstanceId(rng, now),
      defId: def.defId,
      slot: def.slot,
      name: def.name,
      rarity,
      itemLevel: L,
      stats: mythicStats(def, L, rng),
      sellValue: sellValueFor(L, rarity),
      obtainedAt: now,
      locked: false,
    }
  }
  const forced = defId !== undefined ? getItemDef(defId) : undefined
  const def = forced && !('passive' in forced) && forced.slot === slot ? forced : pickDef(rng, slot, L, weaponKind)
  const info = RARITIES[rarity]
  const stats: ItemStats = {}
  for (const key of def.primary) stats[key] = statValue(key, L, info.mult, slot, true)
  const pool = SECONDARY_POOL[slot].filter((k) => !def.primary.includes(k) && k !== def.signature)
  const order: ItemStatKey[] = def.signature && !def.primary.includes(def.signature) ? [def.signature] : []
  while (pool.length > 0) {
    const idx = Math.floor(rng() * pool.length)
    const key = pool.splice(idx, 1)[0]
    if (key) order.push(key)
  }
  for (let i = 0; i < info.secondaryCount && i < order.length; i++) {
    const key = order[i]
    if (key) stats[key] = statValue(key, L, info.secondaryMult, slot, false)
  }
  const suffixes = NAME_SUFFIX[rarity]
  const name = suffixes ? `${def.name} ${pick(rng, suffixes)}` : def.name
  return {
    instanceId: newInstanceId(rng, now),
    defId: def.defId,
    slot,
    name,
    rarity,
    itemLevel: L,
    stats,
    sellValue: sellValueFor(L, rarity),
    obtainedAt: now,
    locked: false,
  }
}

/** Línea de tooltip compacta: stats + pasiva. */
export function describeItem(item: Item): string {
  const lines = [`${item.name} · ${RARITIES[item.rarity].label} · Nv.${item.itemLevel}`]
  for (const key of ITEM_STAT_KEYS) {
    const v = item.stats[key]
    if (v !== undefined) lines.push(formatStat(key, v))
  }
  const m = getMythicDef(item.defId)
  if (m) lines.push(`${m.passive2 ? '✧✦' : '✦'} ${m.passiveText}`, `“${m.lore}”`)
  if (item.serial !== undefined) lines.push(formatSerial(item.serial))
  return lines.join('\n')
}

export function formatSerial(serial: number): string {
  return `#${String(serial).padStart(4, '0')}`
}

export function itemIcon(item: Item): string {
  return getItemDef(item.defId)?.icon ?? SLOT_INFO[item.slot].icon
}

export function isMarketable(item: Item): boolean {
  return getItemDef(item.defId)?.marketable ?? false
}

// ------------------------------------------------------------------ Bonos del equipo

export interface EquipmentBonuses {
  defensePercent: number
  bossResistPercent: number
  goldPercent: number
  dropPercent: number
  xpPercent: number
  pomodoroPercent: number
  energyPercent: number
  luckPercent: number
  nightDamagePercent: number
  passives: readonly MythicPassive[]
  /** Aura a dibujar sobre el héroe (Legendario dorado / Mítico propio). */
  aura: readonly string[] | null
}

export const NO_EQUIPMENT_BONUSES: EquipmentBonuses = {
  defensePercent: 0,
  bossResistPercent: 0,
  goldPercent: 0,
  dropPercent: 0,
  xpPercent: 0,
  pomodoroPercent: 0,
  energyPercent: 0,
  luckPercent: 0,
  nightDamagePercent: 0,
  passives: [],
  aura: null,
}

export const LEGENDARY_AURA = ['#fde68a', '#f59e0b', '#fff7cc'] as const

/** Suma las stats porcentuales del equipo (con topes) y recoge pasivas/aura. */
export function computeEquipmentBonuses(equipped: readonly (Item | null)[], mult = 1): EquipmentBonuses {
  const out = { ...NO_EQUIPMENT_BONUSES, passives: [] as MythicPassive[], aura: null as readonly string[] | null }
  let bestAura = -1
  for (const item of equipped) {
    if (!item) continue
    const s = item.stats
    out.defensePercent += (s.defensePercent ?? 0) * mult
    out.bossResistPercent += (s.bossResistPercent ?? 0) * mult
    out.goldPercent += (s.goldPercent ?? 0) * mult
    out.dropPercent += (s.dropPercent ?? 0) * mult
    out.xpPercent += (s.xpPercent ?? 0) * mult
    out.pomodoroPercent += (s.pomodoroPercent ?? 0) * mult
    out.energyPercent += (s.energyPercent ?? 0) * mult
    out.luckPercent += s.luckPercent ?? 0
    out.nightDamagePercent += (s.nightDamagePercent ?? 0) * mult
    const m = getMythicDef(item.defId)
    if (m && !item.dormant) out.passives.push(...passivesOf(m))
    const rank = rarityIndex(item.rarity)
    if (rank >= rarityIndex('legendary') && rank > bestAura) {
      bestAura = rank
      out.aura = m ? m.aura : LEGENDARY_AURA
    }
  }
  out.defensePercent = Math.min(ITEM_CAPS.defensePercent, out.defensePercent)
  out.bossResistPercent = Math.min(ITEM_CAPS.bossResistPercent, out.bossResistPercent)
  out.luckPercent = Math.min(ITEM_CAPS.luckPercent, out.luckPercent)
  return out
}

/** Pasivas de los Míticos: parámetros de combate. */
export const MYTHIC_TUNING = {
  dawnStrike: { chance: 0.2, damageRatio: 0.5 },
  chainLightning: { chance: 0.3, damageRatio: 0.6 },
  meteor: { every: 5, damageRatio: 1.5 },
  revive: { cooldown: 60, hpRatio: 1 },
  reflect: { ratio: 0.25 },
  eclipseShield: { hpRatio: 0.25 },
  midas: { extraCoins: 4 },
} as const
