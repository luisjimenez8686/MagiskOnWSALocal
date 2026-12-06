import { LIMITS } from '../config'
import { pick, type Rng } from '../types'

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary'
export type WeaponStatKey = 'attack' | 'critChance' | 'attackSpeed' | 'maxHp'
export type WeaponStats = Partial<Record<WeaponStatKey, number>>

export type Enchant = 'fire' | 'ice' | 'lightning'

export interface Weapon {
  id: string
  name: string
  rarity: Rarity
  /** Encantamiento elemental (Forja). */
  enchant?: Enchant
  /** Oleada en la que se generó (para escalar su valor de venta). */
  wave: number
  stats: WeaponStats
  sellValue: number
}

export interface RarityInfo {
  label: string
  color: string
  mult: number
  secondaryCount: number
  secondaryMult: number
}

export const RARITIES: Readonly<Record<Rarity, RarityInfo>> = {
  common: { label: 'Común', color: '#a1a1aa', mult: 1, secondaryCount: 0, secondaryMult: 1 },
  rare: { label: 'Raro', color: '#3b82f6', mult: 1.35, secondaryCount: 1, secondaryMult: 1 },
  epic: { label: 'Épico', color: '#a855f7', mult: 1.8, secondaryCount: 2, secondaryMult: 1 },
  legendary: { label: 'Legendario', color: '#f59e0b', mult: 2.5, secondaryCount: 2, secondaryMult: 2 },
}

export const RARITY_ORDER: readonly Rarity[] = ['common', 'rare', 'epic', 'legendary']

export type DropSource = 'normal' | 'boss' | 'pomodoro' | 'treasure' | 'merchant'

/** Pesos de rareza por tipo de enemigo. */
const RARITY_WEIGHTS: Readonly<Record<DropSource, Readonly<Record<Rarity, number>>>> = {
  normal: { common: 70, rare: 22, epic: 7, legendary: 1 },
  boss: { common: 20, rare: 45, epic: 27, legendary: 8 },
  pomodoro: { common: 0, rare: 40, epic: 40, legendary: 20 },
  treasure: { common: 0, rare: 60, epic: 30, legendary: 10 },
  merchant: { common: 0, rare: 0, epic: 70, legendary: 30 },
}

export const DROP_CHANCE: Readonly<Record<DropSource, number>> = {
  normal: 0.15,
  boss: 1,
  pomodoro: 1,
  treasure: 1,
  merchant: 1,
}

/** Armas medievales: cuerpo a cuerpo, a distancia y mágicas. */
export const MEDIEVAL_WEAPONS = {
  melee: ['Espada Bastarda', 'Claymore', 'Hacha de Batalla', 'Martillo de Guerra', 'Espada Rúnica'],
  ranged: ['Arco Corto', 'Arco Largo Élfico', 'Ballesta Pesada', 'Arco de Cazadragones'],
  magic: ['Vara de Roble', 'Báculo Arcano', 'Cetro de Obsidiana', 'Grimorio Antiguo'],
} as const

const WEAPON_TYPES: readonly string[] = [...MEDIEVAL_WEAPONS.melee, ...MEDIEVAL_WEAPONS.ranged, ...MEDIEVAL_WEAPONS.magic]

/** Sufijos de las armas Épicas y Legendarias. */
export const EPIC_SUFFIXES = ['del Reino', 'de Fuego de Dragón', 'del Rey Caído', 'de Hierro Negro', 'de la Corona'] as const

function weaponName(rng: Rng, rarity: Rarity): string {
  const noun = pick(rng, WEAPON_TYPES)
  if (rarity === 'epic' || rarity === 'legendary') return `${noun} ${pick(rng, EPIC_SUFFIXES)}`
  return rarity === 'rare' ? `${noun} Templada` : noun
}

const SECONDARY_KEYS: readonly WeaponStatKey[] = ['critChance', 'attackSpeed', 'maxHp']

export const STAT_LABELS: Readonly<Record<WeaponStatKey, string>> = {
  attack: 'Ataque',
  critChance: 'Crítico',
  attackSpeed: 'Vel. Ataque',
  maxHp: 'HP Máx',
}

export function formatStat(key: WeaponStatKey, value: number): string {
  switch (key) {
    case 'critChance':
      return `+${(value * 100).toFixed(1)}% ${STAT_LABELS[key]}`
    case 'attackSpeed':
      return `+${value.toFixed(2)} ${STAT_LABELS[key]}`
    default:
      return `+${Math.round(value)} ${STAT_LABELS[key]}`
  }
}

/** `luck` > 1 aumenta el peso de todas las rarezas superiores a Común. */
export function rollRarity(rng: Rng, source: DropSource, luck = 1): Rarity {
  const base = RARITY_WEIGHTS[source]
  const weight = (r: Rarity): number => (r === 'common' ? base[r] : base[r] * luck)
  const total = RARITY_ORDER.reduce((sum, r) => sum + weight(r), 0)
  let roll = rng() * total
  for (const r of RARITY_ORDER) {
    roll -= weight(r)
    if (roll < 0) return r
  }
  return 'common'
}

function secondaryValue(key: WeaponStatKey, wave: number, mult: number): number {
  switch (key) {
    case 'critChance':
      return 0.03 * mult
    case 'attackSpeed':
      return 0.1 * mult
    case 'maxHp':
      return Math.round((15 + wave * 3) * mult)
    case 'attack':
      return Math.round((1 + wave) * mult)
  }
}

let idCounter = 0
function newId(rng: Rng): string {
  idCounter = (idCounter + 1) % 1_000_000
  return `${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.floor(rng() * 1e6).toString(36)}`
}

/** Genera un arma escalada a la oleada actual. */
export function generateWeapon(rng: Rng, wave: number, rarity: Rarity): Weapon {
  const info = RARITIES[rarity]
  const stats: WeaponStats = {
    attack: Math.max(1, Math.round((2 + wave * 1.5) * info.mult)),
  }
  const pool = [...SECONDARY_KEYS]
  for (let i = 0; i < info.secondaryCount && pool.length > 0; i++) {
    const idx = Math.floor(rng() * pool.length)
    const key = pool.splice(idx, 1)[0]
    if (key) stats[key] = secondaryValue(key, wave, info.secondaryMult)
  }
  return {
    id: newId(rng),
    name: weaponName(rng, rarity),
    rarity,
    wave,
    stats,
    sellValue: Math.round((4 + wave * 2) * info.mult * info.mult),
  }
}

/**
 * Tira el dado de drop. Devuelve null si no cae nada.
 * `chanceMult` escala la probabilidad de drop (p. ej. enemigos nocturnos) y `luck` las rarezas.
 */
export function rollDrop(rng: Rng, wave: number, source: DropSource, luck = 1, chanceMult = 1): Weapon | null {
  if (rng() >= Math.min(1, DROP_CHANCE[source] * chanceMult * luck)) return null
  return generateWeapon(rng, wave, rollRarity(rng, source, luck))
}

/** Inventario: lista acotada + arma equipada. Funciones puras sobre los datos. */
export interface InventoryState {
  equipped: Weapon | null
  items: Weapon[]
}

export type AddResult = { added: true } | { added: false; soldFor: number }

export function addToInventory(inv: InventoryState, weapon: Weapon): AddResult {
  if (inv.items.length >= LIMITS.inventory) return { added: false, soldFor: weapon.sellValue }
  inv.items.push(weapon)
  return { added: true }
}

/** Equipa un arma del inventario; la equipada anterior vuelve al inventario (intercambio). */
export function equipWeapon(inv: InventoryState, weaponId: string): boolean {
  const idx = inv.items.findIndex((w) => w.id === weaponId)
  const weapon = inv.items[idx]
  if (!weapon) return false
  inv.items.splice(idx, 1)
  if (inv.equipped) inv.items.splice(idx, 0, inv.equipped)
  inv.equipped = weapon
  return true
}

export function unequipWeapon(inv: InventoryState): boolean {
  if (!inv.equipped || inv.items.length >= LIMITS.inventory) return false
  inv.items.push(inv.equipped)
  inv.equipped = null
  return true
}

/** Vende un arma del inventario (nunca la equipada). Devuelve el oro obtenido. */
export function sellWeapon(inv: InventoryState, weaponId: string): number {
  const idx = inv.items.findIndex((w) => w.id === weaponId)
  const weapon = inv.items[idx]
  if (!weapon) return 0
  inv.items.splice(idx, 1)
  return weapon.sellValue
}

/** Vende todos los ítems no equipados de las rarezas indicadas. */
export function sellByRarity(inv: InventoryState, rarities: readonly Rarity[]): number {
  let gold = 0
  inv.items = inv.items.filter((w) => {
    if (!rarities.includes(w.rarity)) return true
    gold += w.sellValue
    return false
  })
  return gold
}
