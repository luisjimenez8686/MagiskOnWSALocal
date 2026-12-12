import { t } from '../../i18n'
import type { BiomeId } from '../world/BiomeSystem'
import { PLAYABLE_REGIONS, REGIONS, type PlayableRegionId } from '../world/RegionRegistry'
import type { Rng } from '../types'
import { feedArmy, newArmyState, parseArmy, type ArmyState } from './ArmySystem'

/**
 * Reino: materias primas (Madera, Piedra, Trigo), tierras de producción y ciudades.
 * Lógica pura (sin DOM). La Piedra es la misma que la "Piedra de Reino" del Bastión (vive en
 * BastionState): aquí solo se decide cuánta se gana; quien llama la concede.
 * Todo se consigue jugando: botín por bioma y producción que sigue también offline.
 */

export type ResourceId = 'wood' | 'stone' | 'wheat'
export const RESOURCE_IDS: readonly ResourceId[] = ['wood', 'stone', 'wheat']

export const RESOURCE_INFO: Readonly<Record<ResourceId, { name: string; icon: string; color: string }>> = {
  wood: { get name() { return t('kd.wood.name') }, icon: '🪵', color: '#d6a46b' },
  stone: { get name() { return t('kd.stone.name') }, icon: '🪨', color: '#cbd5e1' },
  wheat: { get name() { return t('kd.wheat.name') }, icon: '🌾', color: '#fde047' },
}

export type ResourceBag = Record<ResourceId, number>

export function emptyBag(): ResourceBag {
  return { wood: 0, stone: 0, wheat: 0 }
}

// ---------- Botín por bioma ----------

/**
 * Lo que sueltan los enemigos de cada bioma (cantidad base por baja). La Piedra es escasa a
 * propósito: también paga el Bastión.
 */
export const BIOME_YIELDS: Readonly<Record<BiomeId, Readonly<Partial<ResourceBag>>>> = {
  forest: { wood: 2, wheat: 1 },
  catacombs: { stone: 1, wood: 1 },
  volcano: { stone: 1, wood: 1 },
  tundra: { stone: 1, wheat: 1 },
  coast: { wheat: 2, wood: 1 },
  astral: { stone: 1, wheat: 1, wood: 1 },
  void: { stone: 2, wood: 1 },
}

export const RESOURCE_DROPS = {
  /** Probabilidad de que un enemigo normal suelte materias primas. */
  normalChance: 0.35,
  /** Multiplicadores de cantidad. */
  eliteMult: 3,
  bossMult: 8,
  /** La Piedra de enemigos normales cae con menos frecuencia. */
  normalStoneChance: 0.25,
  /** +20% por nivel de expedición. */
  perTier: 0.2,
} as const

export type DropKind = 'normal' | 'elite' | 'boss'

/** Materias primas de una baja (vacío si no hubo suerte). */
export function rollResourceDrop(rng: Rng, biome: BiomeId, tier: number, kind: DropKind, mult = 1, chanceMult = 1): ResourceBag {
  const bag = emptyBag()
  if (kind === 'normal' && rng() >= RESOURCE_DROPS.normalChance * chanceMult) return bag
  const yields = BIOME_YIELDS[biome]
  const scale = (1 + (Math.max(1, tier) - 1) * RESOURCE_DROPS.perTier) * mult
  const kindMult = kind === 'boss' ? RESOURCE_DROPS.bossMult : kind === 'elite' ? RESOURCE_DROPS.eliteMult : 1
  for (const id of RESOURCE_IDS) {
    const base = yields[id] ?? 0
    if (base <= 0) continue
    if (id === 'stone' && kind === 'normal' && rng() >= RESOURCE_DROPS.normalStoneChance) continue
    bag[id] = Math.max(1, Math.round(base * kindMult * scale))
  }
  return bag
}

// ---------- Tierras de producción ----------

export type FieldId = 'farm' | 'sawmill' | 'quarry'
export const FIELD_IDS: readonly FieldId[] = ['farm', 'sawmill', 'quarry']
export const MAX_FIELD_LEVEL = 10
/** La producción se acumula como máximo estas horas sin pasar por el juego. */
export const PRODUCTION_CAP_HOURS = 12

export interface FieldDef {
  id: FieldId
  name: string
  icon: string
  resource: ResourceId
  /** Producción por hora y nivel. */
  perHour: number
  /** Coste de subir de `level` a `level + 1`. */
  cost(level: number): KingdomCost
}

export interface KingdomCost {
  gold: number
  wood: number
  stone: number
  wheat: number
}

const grow = (base: number, factor: number, level: number): number => Math.round(base * Math.pow(factor, level))

export const FIELDS: Readonly<Record<FieldId, FieldDef>> = {
  farm: {
    id: 'farm',
    get name() {
      return t('kd.farm.name')
    },
    icon: '🌾',
    resource: 'wheat',
    perHour: 30,
    cost: (l) => ({ gold: grow(800, 1.75, l), wood: grow(20, 1.55, l), stone: l < 2 ? 0 : 2 + l * 2, wheat: 0 }),
  },
  sawmill: {
    id: 'sawmill',
    get name() {
      return t('kd.sawmill.name')
    },
    icon: '🪓',
    resource: 'wood',
    perHour: 24,
    cost: (l) => ({ gold: grow(1000, 1.75, l), wood: grow(15, 1.5, l), stone: l < 1 ? 0 : 2 + l * 2, wheat: grow(10, 1.5, l) }),
  },
  quarry: {
    id: 'quarry',
    get name() {
      return t('kd.quarry.name')
    },
    icon: '⛏️',
    resource: 'stone',
    perHour: 2,
    cost: (l) => ({ gold: grow(1500, 1.8, l), wood: grow(40, 1.55, l), stone: 0, wheat: grow(20, 1.5, l) }),
  },
}

// ---------- Ciudades ----------

export type CityBonus = 'xp' | 'woodProd' | 'stoneProd' | 'attack' | 'hp' | 'wheatProd'
export const MAX_CITY_LEVEL = 5
const CITY_TITLE_KEYS = ['kd.cityTitle.0', 'kd.cityTitle.1', 'kd.cityTitle.2', 'kd.cityTitle.3', 'kd.cityTitle.4', 'kd.cityTitle.5'] as const
/** Título de la ciudad por nivel (0 = sin fundar), en el idioma actual. */
export function cityTitle(level: number): string {
  const key = CITY_TITLE_KEYS[level]
  return key ? t(key) : ''
}

export interface CityDef {
  region: PlayableRegionId
  name: string
  bonus: CityBonus
  /** Bono por nivel (fracción). */
  perLevel: number
}

export const CITIES: Readonly<Record<PlayableRegionId, CityDef>> = {
  forest: { region: 'forest', get name() { return t('kd.forest.name') }, bonus: 'woodProd', perLevel: 0.1 },
  catacombs: { region: 'catacombs', get name() { return t('kd.catacombs.name') }, bonus: 'stoneProd', perLevel: 0.1 },
  volcano: { region: 'volcano', get name() { return t('kd.volcano.name') }, bonus: 'attack', perLevel: 0.03 },
  tundra: { region: 'tundra', get name() { return t('kd.tundra.name') }, bonus: 'hp', perLevel: 0.03 },
  abyssal_coast: { region: 'abyssal_coast', get name() { return t('kd.abyssal_coast.name') }, bonus: 'wheatProd', perLevel: 0.1 },
  astral_citadel: { region: 'astral_citadel', get name() { return t('kd.astral_citadel.name') }, bonus: 'xp', perLevel: 0.04 },
  void_throne: { region: 'void_throne', get name() { return t('kd.void_throne.name') }, bonus: 'attack', perLevel: 0.04 },
}

/** Todas las ciudades dan además +2% de oro por nivel. */
export const CITY_GOLD_PER_LEVEL = 0.02

export function describeCityBonus(def: CityDef, level: number): string {
  const v = Math.round(def.perLevel * Math.max(1, level) * 100)
  const gold = Math.round(CITY_GOLD_PER_LEVEL * Math.max(1, level) * 100)
  const main: Record<CityBonus, string> = {
    xp: t('kd.city.xp', { v }),
    woodProd: t('kd.city.woodProd', { v }),
    stoneProd: t('kd.city.stoneProd', { v }),
    attack: t('kd.city.attack', { v }),
    hp: t('kd.city.hp', { v }),
    wheatProd: t('kd.city.wheatProd', { v }),
  }
  return t('kd.city.withGold', { main: main[def.bonus], gold })
}

/** Coste de subir una ciudad de `level` a `level + 1` (fundarla es el paso 0 → 1). */
export function cityCost(level: number): KingdomCost {
  return {
    gold: grow(2500, 2.2, level),
    wood: grow(60, 1.9, level),
    stone: grow(6, 1.8, level),
    wheat: grow(40, 1.9, level),
  }
}

// ---------- Estado ----------

export interface KingdomState {
  wood: number
  wheat: number
  /** Restos fraccionarios de la producción (no se pierden entre ticks). */
  carry: ResourceBag
  fields: Record<FieldId, number>
  cities: Record<PlayableRegionId, number>
  /** Último instante en que se contabilizó la producción (ms). 0 = aún no. */
  lastProductionAt: number
  /** Totales ganados (estadística). */
  lifetime: ResourceBag
  /** Cuartel y tropas (se alimentan con Trigo). */
  army: ArmyState
}

export function newKingdomState(): KingdomState {
  const cities = {} as Record<PlayableRegionId, number>
  for (const id of PLAYABLE_REGIONS) cities[id] = 0
  return {
    wood: 0,
    wheat: 0,
    carry: emptyBag(),
    fields: { farm: 0, sawmill: 0, quarry: 0 },
    cities,
    lastProductionAt: 0,
    lifetime: emptyBag(),
    army: newArmyState(),
  }
}

/** Bonos de las ciudades para el resto del juego. */
export interface KingdomModifiers {
  goldMult: number
  xpMult: number
  attackMult: number
  hpMult: number
  production: ResourceBag
}

export function kingdomModifiers(s: KingdomState): KingdomModifiers {
  const m: KingdomModifiers = { goldMult: 1, xpMult: 1, attackMult: 1, hpMult: 1, production: { wood: 1, stone: 1, wheat: 1 } }
  for (const id of PLAYABLE_REGIONS) {
    const lv = s.cities[id]
    if (lv <= 0) continue
    const def = CITIES[id]
    const v = def.perLevel * lv
    m.goldMult += CITY_GOLD_PER_LEVEL * lv
    switch (def.bonus) {
      case 'xp':
        m.xpMult += v
        break
      case 'attack':
        m.attackMult += v
        break
      case 'hp':
        m.hpMult += v
        break
      case 'woodProd':
        m.production.wood += v
        break
      case 'stoneProd':
        m.production.stone += v
        break
      case 'wheatProd':
        m.production.wheat += v
        break
    }
  }
  return m
}

/** Producción por hora de cada recurso con los bonos de las ciudades. */
export function productionPerHour(s: KingdomState): ResourceBag {
  const mods = kingdomModifiers(s).production
  const out = emptyBag()
  for (const id of FIELD_IDS) {
    const f = FIELDS[id]
    out[f.resource] += f.perHour * s.fields[id] * mods[f.resource]
  }
  return out
}

export interface ProductionResult {
  /** Unidades enteras producidas (la Piedra la concede quien llama). */
  out: ResourceBag
  hours: number
  wheatEaten: number
  hungerChanged: boolean
}

export type KingdomBuyResult = { ok: true; cost: KingdomCost } | { ok: false; reason: 'max' | 'locked' | 'cost'; cost: KingdomCost | null }

export class KingdomSystem {
  constructor(public state: KingdomState) {}

  get modifiers(): KingdomModifiers {
    return kingdomModifiers(this.state)
  }

  /** Recursos disponibles (la Piedra la aporta quien llama: vive en el Bastión). */
  canAfford(cost: KingdomCost, gold: number, stone: number): boolean {
    return gold >= cost.gold && this.state.wood >= cost.wood && stone >= cost.stone && this.state.wheat >= cost.wheat
  }

  /** Suma Madera y Trigo (la Piedra se concede fuera). */
  add(bag: Readonly<ResourceBag>): void {
    this.state.wood += bag.wood
    this.state.wheat += bag.wheat
    for (const id of RESOURCE_IDS) this.state.lifetime[id] += bag[id]
  }

  /** Descuenta Madera y Trigo de un coste ya comprobado. */
  pay(cost: KingdomCost): void {
    this.state.wood -= cost.wood
    this.state.wheat -= cost.wheat
  }

  /** Gasta Trigo (mantenimiento del ejército). Devuelve lo que pudo pagar. */
  spendWheat(amount: number): number {
    const paid = Math.min(this.state.wheat, Math.max(0, amount))
    this.state.wheat -= paid
    return paid
  }

  fieldCost(id: FieldId): KingdomCost | null {
    const lv = this.state.fields[id]
    return lv >= MAX_FIELD_LEVEL ? null : FIELDS[id].cost(lv)
  }

  cityCost(region: PlayableRegionId): KingdomCost | null {
    const lv = this.state.cities[region]
    return lv >= MAX_CITY_LEVEL ? null : cityCost(lv)
  }

  /**
   * Contabiliza la producción desde la última vez (online u offline, con tope de 12 h).
   * `armyMult`: fracción del tiempo que come el ejército (0 en Guarnición); `armyExtraHours`: horas
   * desplegado de verdad (Guarnición contra Élites/Jefes).
   * Devuelve las unidades enteras producidas; la Piedra la debe conceder quien llama.
   */
  produce(now: number, armyMult = 1, armyExtraHours = 0): ProductionResult {
    const s = this.state
    const out = emptyBag()
    const res: ProductionResult = { out, hours: 0, wheatEaten: 0, hungerChanged: false }
    if (s.lastProductionAt <= 0 || now < s.lastProductionAt) {
      s.lastProductionAt = now
      return res
    }
    const hours = Math.min(PRODUCTION_CAP_HOURS, (now - s.lastProductionAt) / 3_600_000)
    s.lastProductionAt = now
    if (hours <= 0) return res
    res.hours = hours
    const rates = productionPerHour(s)
    for (const id of RESOURCE_IDS) {
      const total = s.carry[id] + rates[id] * hours
      const whole = Math.floor(total)
      s.carry[id] = total - whole
      out[id] = whole
    }
    this.add({ wood: out.wood, wheat: out.wheat, stone: 0 })
    s.lifetime.stone += out.stone
    // El ejército come después de la cosecha.
    const fed = feedArmy(s.army, s.wheat, hours * armyMult + armyExtraHours)
    res.wheatEaten = s.wheat - fed.wheat
    s.wheat = fed.wheat
    res.hungerChanged = fed.changed
    return res
  }

  /** Recursos que daría la baja de un enemigo de esta región. */
  static regionBiome(region: PlayableRegionId): BiomeId {
    return REGIONS[region].biomeId
  }
}

// ---------- Persistencia ----------

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function parseKingdom(raw: unknown): KingdomState {
  const s = newKingdomState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  s.wood = Math.floor(num(o['wood']))
  s.wheat = Math.floor(num(o['wheat']))
  const carry = (o['carry'] ?? {}) as Record<string, unknown>
  const life = (o['lifetime'] ?? {}) as Record<string, unknown>
  for (const id of RESOURCE_IDS) {
    s.carry[id] = Math.min(0.999, num(carry[id]))
    s.lifetime[id] = Math.floor(num(life[id]))
  }
  const fields = (o['fields'] ?? {}) as Record<string, unknown>
  for (const id of FIELD_IDS) s.fields[id] = Math.min(MAX_FIELD_LEVEL, Math.floor(num(fields[id])))
  const cities = (o['cities'] ?? {}) as Record<string, unknown>
  for (const id of PLAYABLE_REGIONS) s.cities[id] = Math.min(MAX_CITY_LEVEL, Math.floor(num(cities[id])))
  s.lastProductionAt = num(o['lastProductionAt'])
  s.army = parseArmy(o['army'])
  return s
}
