import { t } from '../../i18n'
import type { KingdomCost } from './KingdomSystem'

/**
 * Ejército del Reino: Cuartel, tropas que se reclutan con materias primas y se alimentan con
 * Trigo. Lógica pura (sin DOM). Las tropas acompañan al héroe: dan vida/ataque y atacan al
 * enemigo en cada descarga. Sin Trigo pasan hambre y no combaten (nunca desertan).
 */

export type UnitId = 'militia' | 'archers' | 'crossbowmen' | 'knights' | 'clerics'
export const UNIT_IDS: readonly UnitId[] = ['militia', 'archers', 'crossbowmen', 'knights', 'clerics']

export interface UnitDef {
  id: UnitId
  name: string
  icon: string
  /** Nivel de Cuartel necesario. */
  barracks: number
  /** Coste base de reclutar uno (sube un 4% por soldado de ese tipo ya reclutado). */
  cost: KingdomCost
  /** Trigo por hora y soldado. */
  upkeep: number
  /** Bonos por soldado (fracción). */
  hpPct: number
  atkPct: number
  /** Daño por segundo como fracción del ataque del héroe. */
  dpsRatio: number
  /** Ataca a distancia (flechas) o cuerpo a cuerpo. */
  ranged: boolean
  /** Curación al héroe en cada descarga, como fracción de su vida máx. (Clérigos). */
  healRatio: number
  text: string
  /** Colores del sprite procedural (cuerpo, detalle). */
  colors: readonly [string, string]
}

export const UNITS: Readonly<Record<UnitId, UnitDef>> = {
  militia: {
    id: 'militia',
    get name() {
      return t('unit.militia.name')
    },
    icon: '🛡️',
    barracks: 1,
    cost: { gold: 600, wood: 12, stone: 0, wheat: 15 },
    upkeep: 2,
    hpPct: 0.02,
    atkPct: 0,
    dpsRatio: 0.03,
    ranged: false,
    healRatio: 0,
    get text() {
      return t('unit.militia.text')
    },
    colors: ['#7c5a3a', '#cbd5e1'],
  },
  archers: {
    id: 'archers',
    get name() {
      return t('unit.archers.name')
    },
    icon: '🏹',
    barracks: 2,
    cost: { gold: 1200, wood: 25, stone: 2, wheat: 20 },
    upkeep: 3,
    hpPct: 0,
    atkPct: 0,
    dpsRatio: 0.07,
    ranged: true,
    healRatio: 0,
    get text() {
      return t('unit.archers.text')
    },
    colors: ['#3f6212', '#d6a46b'],
  },
  crossbowmen: {
    id: 'crossbowmen',
    get name() {
      return t('unit.crossbowmen.name')
    },
    icon: '🎯',
    barracks: 3,
    cost: { gold: 2400, wood: 40, stone: 6, wheat: 25 },
    upkeep: 4,
    hpPct: 0,
    atkPct: 0.01,
    dpsRatio: 0.09,
    ranged: true,
    healRatio: 0,
    get text() {
      return t('unit.crossbowmen.text')
    },
    colors: ['#7c2d12', '#94a3b8'],
  },
  knights: {
    id: 'knights',
    get name() {
      return t('unit.knights.name')
    },
    icon: '🐴',
    barracks: 4,
    cost: { gold: 4000, wood: 30, stone: 8, wheat: 45 },
    upkeep: 6,
    hpPct: 0.025,
    atkPct: 0.02,
    dpsRatio: 0.05,
    ranged: false,
    healRatio: 0,
    get text() {
      return t('unit.knights.text')
    },
    colors: ['#475569', '#facc15'],
  },
  clerics: {
    id: 'clerics',
    get name() {
      return t('unit.clerics.name')
    },
    icon: '✝️',
    barracks: 5,
    cost: { gold: 6000, wood: 20, stone: 12, wheat: 60 },
    upkeep: 5,
    hpPct: 0.015,
    atkPct: 0,
    dpsRatio: 0,
    ranged: false,
    healRatio: 0.002,
    get text() {
      return t('unit.clerics.text')
    },
    colors: ['#e7e5e4', '#eab308'],
  },
}

export const MAX_BARRACKS_LEVEL = 5
/** Plazas de tropa por nivel de Cuartel. */
export const BARRACKS_CAPACITY = [0, 6, 12, 20, 30, 40] as const

export function barracksCost(level: number): KingdomCost {
  return {
    gold: Math.round(2000 * Math.pow(2.3, level)),
    wood: Math.round(80 * Math.pow(1.8, level)),
    stone: Math.round(8 * Math.pow(1.8, level)),
    wheat: Math.round(30 * Math.pow(1.8, level)),
  }
}

export const ARMY = {
  /** Una descarga del ejército cada tantos segundos. */
  volleyInterval: 1.5,
  /** Distancia máxima héroe → enemigo para que el ejército ataque. */
  range: 150,
  /** Con hambre, vuelve a combatir al tener al menos estas horas de Trigo guardado. */
  recoverHours: 0.25,
  recoverMinWheat: 5,
  /** Tope de los bonos de vida/ataque del ejército. */
  maxHpPct: 0.8,
  maxAtkPct: 0.4,
  /** Tope de la curación de los Clérigos por descarga. */
  maxHealPct: 0.03,
} as const

export interface ArmyState {
  barracks: number
  units: Record<UnitId, number>
  /** Sin Trigo suficiente: las tropas no combaten ni dan bonos. */
  hungry: boolean
  /** Resto fraccionario del consumo de Trigo. */
  upkeepCarry: number
}

export function newArmyState(): ArmyState {
  return { barracks: 0, units: { militia: 0, archers: 0, crossbowmen: 0, knights: 0, clerics: 0 }, hungry: false, upkeepCarry: 0 }
}

export function armySize(s: ArmyState): number {
  let n = 0
  for (const id of UNIT_IDS) n += s.units[id]
  return n
}

export function armyCapacity(s: ArmyState): number {
  return BARRACKS_CAPACITY[Math.min(MAX_BARRACKS_LEVEL, s.barracks)] ?? 0
}

/** Trigo por hora que consume el ejército. */
export function armyUpkeep(s: ArmyState): number {
  let t = 0
  for (const id of UNIT_IDS) t += s.units[id] * UNITS[id].upkeep
  return t
}

export function recruitCost(s: ArmyState, id: UnitId): KingdomCost {
  const c = UNITS[id].cost
  const f = 1 + s.units[id] * 0.04
  return { gold: Math.round(c.gold * f), wood: Math.round(c.wood * f), stone: Math.round(c.stone * f), wheat: Math.round(c.wheat * f) }
}

export interface ArmyBonuses {
  hpPct: number
  atkPct: number
  /** Daño por segundo como fracción del ataque del héroe (cuerpo a cuerpo / a distancia). */
  meleeDps: number
  rangedDps: number
  /** Curación por descarga (fracción de la vida máx. del héroe). */
  healPct: number
}

export const NO_ARMY: Readonly<ArmyBonuses> = { hpPct: 0, atkPct: 0, meleeDps: 0, rangedDps: 0, healPct: 0 }

export function armyBonuses(s: ArmyState): ArmyBonuses {
  if (s.hungry || armySize(s) === 0) return { ...NO_ARMY }
  const b: ArmyBonuses = { ...NO_ARMY }
  for (const id of UNIT_IDS) {
    const n = s.units[id]
    const d = UNITS[id]
    b.hpPct += n * d.hpPct
    b.atkPct += n * d.atkPct
    if (d.ranged) b.rangedDps += n * d.dpsRatio
    else b.meleeDps += n * d.dpsRatio
    b.healPct += n * d.healRatio
  }
  b.healPct = Math.min(ARMY.maxHealPct, b.healPct)
  b.hpPct = Math.min(ARMY.maxHpPct, b.hpPct)
  b.atkPct = Math.min(ARMY.maxAtkPct, b.atkPct)
  return b
}

export type RecruitCheck = { ok: true; cost: KingdomCost } | { ok: false; reason: 'barracks' | 'full' | 'cost'; cost: KingdomCost }

/** Requisitos de reclutar (el coste lo comprueba quien llama, con los recursos del Reino). */
export function recruitCheck(s: ArmyState, id: UnitId): RecruitCheck {
  const cost = recruitCost(s, id)
  if (s.barracks < UNITS[id].barracks) return { ok: false, reason: 'barracks', cost }
  if (armySize(s) >= armyCapacity(s)) return { ok: false, reason: 'full', cost }
  return { ok: true, cost }
}

/**
 * Alimenta al ejército durante `hours`. Descuenta el Trigo de `wheat` y devuelve el Trigo restante
 * y si cambió el estado de hambre.
 */
export function feedArmy(s: ArmyState, wheat: number, hours: number): { wheat: number; changed: boolean } {
  const before = s.hungry
  const upkeep = armyUpkeep(s)
  if (upkeep <= 0) {
    s.hungry = false
    s.upkeepCarry = 0
    return { wheat, changed: before !== s.hungry }
  }
  const total = s.upkeepCarry + upkeep * Math.max(0, hours)
  const whole = Math.floor(total)
  s.upkeepCarry = total - whole
  if (wheat >= whole) {
    wheat -= whole
    // Recupera la moral solo con algo de reserva (evita parpadeos con el granero a cero).
    if (s.hungry && wheat >= Math.max(ARMY.recoverMinWheat, upkeep * ARMY.recoverHours)) s.hungry = false
  } else {
    wheat = 0
    s.hungry = true
  }
  return { wheat, changed: before !== s.hungry }
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

export function parseArmy(raw: unknown): ArmyState {
  const s = newArmyState()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return s
  const o = raw as Record<string, unknown>
  s.barracks = Math.min(MAX_BARRACKS_LEVEL, Math.floor(num(o['barracks'])))
  const units = (o['units'] ?? {}) as Record<string, unknown>
  const cap = armyCapacity(s)
  let room = cap
  for (const id of UNIT_IDS) {
    const n = Math.min(room, Math.floor(num(units[id])))
    s.units[id] = n
    room -= n
  }
  s.hungry = o['hungry'] === true
  s.upkeepCarry = Math.min(0.999, num(o['upkeepCarry']))
  return s
}
