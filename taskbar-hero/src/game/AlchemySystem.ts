import { t } from '../i18n'
import { asObj, int } from './ExpansionState'
import type { PartialMods } from './ExpansionMods'
import type { ResourceId } from './kingdom/KingdomSystem'

/**
 * Alquimia del Bastión (Torre Arcana o Taberna Nv.1+): elixires con materias primas del Reino.
 * Máximo 1 activo (15 min de juego), reserva de hasta 5 frascos y opción "Beber automáticamente".
 * Lógica pura.
 */
export type ElixirId = 'fury' | 'seeker' | 'sage'
export const ELIXIR_IDS: readonly ElixirId[] = ['fury', 'seeker', 'sage']

export const ALCHEMY = {
  duration: 15 * 60,
  maxStock: 5,
} as const

interface ElixirDef {
  cost: Partial<Record<ResourceId, number>>
  mods: PartialMods
  color: string
}

export const ELIXIRS: Readonly<Record<ElixirId, ElixirDef>> = {
  fury: { cost: { wheat: 40, wood: 40 }, mods: { atkPct: 0.2, aspdPct: 0.1 }, color: '#ef4444' },
  seeker: { cost: { wheat: 40, stone: 4 }, mods: { goldPct: 0.25, dropPct: 0.2, materialPct: 0.2 }, color: '#fbbf24' },
  sage: { cost: { wood: 40, stone: 4 }, mods: { xpPct: 0.25, energyPct: 0.25 }, color: '#60a5fa' },
}

export interface AlchemyState {
  stock: Record<ElixirId, number>
  active: ElixirId | null
  /** Segundos que le quedan al elixir activo. */
  remaining: number
  autoDrink: boolean
  /** Último bebido (el que repite "Beber automáticamente"). */
  last: ElixirId | null
  brewed: number
}

export function newAlchemyState(): AlchemyState {
  return { stock: { fury: 0, seeker: 0, sage: 0 }, active: null, remaining: 0, autoDrink: false, last: null, brewed: 0 }
}

export function stockTotal(s: AlchemyState): number {
  return s.stock.fury + s.stock.seeker + s.stock.sage
}

export function canStore(s: AlchemyState): boolean {
  return stockTotal(s) < ALCHEMY.maxStock
}

export function addBrew(s: AlchemyState, id: ElixirId): void {
  s.stock[id]++
  s.brewed++
}

/** Bebe uno de la reserva (solo si no hay otro activo). */
export function drink(s: AlchemyState, id: ElixirId): boolean {
  if (s.active !== null || s.stock[id] <= 0) return false
  s.stock[id]--
  s.active = id
  s.remaining = ALCHEMY.duration
  s.last = id
  return true
}

/** Avanza el tiempo. Devuelve 'expired' / 'refilled' si cambió el elixir activo. */
export function tickAlchemy(s: AlchemyState, dt: number): 'none' | 'expired' | 'refilled' {
  if (s.active === null) return 'none'
  s.remaining -= dt
  if (s.remaining > 0) return 'none'
  s.active = null
  s.remaining = 0
  if (s.autoDrink) {
    const pick = s.last && s.stock[s.last] > 0 ? s.last : ELIXIR_IDS.find((id) => s.stock[id] > 0)
    if (pick && drink(s, pick)) return 'refilled'
  }
  return 'expired'
}

export function alchemyMods(s: AlchemyState): PartialMods {
  return s.active ? ELIXIRS[s.active].mods : {}
}

export function elixirName(id: ElixirId): string {
  return t(`elixir.${id}.name`)
}

export function elixirDesc(id: ElixirId): string {
  return t(`elixir.${id}.desc`)
}

export function parseAlchemy(v: unknown): AlchemyState {
  const o = asObj(v)
  const st = asObj(o['stock'])
  const s = newAlchemyState()
  for (const id of ELIXIR_IDS) s.stock[id] = int(st[id], 0, 0, ALCHEMY.maxStock)
  while (stockTotal(s) > ALCHEMY.maxStock) {
    const id = ELIXIR_IDS.find((e) => s.stock[e] > 0)
    if (!id) break
    s.stock[id]--
  }
  const active = o['active']
  s.active = typeof active === 'string' && (ELIXIR_IDS as readonly string[]).includes(active) ? (active as ElixirId) : null
  s.remaining = s.active ? int(o['remaining'], 0, 0, ALCHEMY.duration) : 0
  if (s.remaining <= 0) s.active = null
  s.autoDrink = o['autoDrink'] === true
  const last = o['last']
  s.last = typeof last === 'string' && (ELIXIR_IDS as readonly string[]).includes(last) ? (last as ElixirId) : null
  s.brewed = int(o['brewed'], 0)
  return s
}
