import { UNIQUES } from '../config'
import type { ParkCombatBonuses } from '../combat/Combat'

export type UniqueTier = 'rare' | 'epic' | 'legendary' | 'mythic'
export type UniqueSource = 'normal' | 'elite' | 'boss' | 'fossil' | 'safari'
/** Bono permanente de un hallazgo. */
export type UniqueBonus = 'atk' | 'hp' | 'crit' | 'def' | 'dna' | 'funds' | 'xp' | 'safari'
/** Forma del icono procedural. */
export type UniqueShape = 'tooth' | 'amber' | 'compass' | 'book' | 'feather' | 'egg' | 'claw' | 'lens' | 'shell' | 'map' | 'badge' | 'skull'

export interface UniqueDef {
  readonly id: string
  readonly tier: UniqueTier
  readonly bonus: UniqueBonus
  /** Valor del bono (fracción: 0.05 = +5 %). */
  readonly value: number
  readonly shape: UniqueShape
}

const U = (id: string, tier: UniqueTier, bonus: UniqueBonus, value: number, shape: UniqueShape): UniqueDef => ({ id, tier, bonus, value, shape })

/** 24 hallazgos únicos (nombres y textos en i18n: unique.<id>.name / .text). */
export const UNIQUE_DEFS: readonly UniqueDef[] = [
  U('fern_tooth', 'rare', 'atk', 0.03, 'tooth'),
  U('field_compass', 'rare', 'safari', 0.08, 'compass'),
  U('ranger_badge', 'rare', 'def', 0.02, 'badge'),
  U('cracked_lens', 'rare', 'funds', 0.04, 'lens'),
  U('sketch_journal', 'rare', 'xp', 0.05, 'book'),
  U('spiral_shell', 'rare', 'dna', 0.05, 'shell'),
  U('river_map', 'rare', 'safari', 0.08, 'map'),
  U('green_feather', 'rare', 'crit', 0.01, 'feather'),
  U('mossy_egg', 'rare', 'hp', 0.04, 'egg'),
  U('canyon_claw', 'epic', 'atk', 0.06, 'claw'),
  U('amber_mosquito', 'epic', 'dna', 0.1, 'amber'),
  U('captains_journal', 'epic', 'xp', 0.1, 'book'),
  U('storm_feather', 'epic', 'crit', 0.02, 'feather'),
  U('reef_shell', 'epic', 'hp', 0.08, 'shell'),
  U('golden_lens', 'epic', 'funds', 0.08, 'lens'),
  U('nest_egg', 'epic', 'dna', 0.1, 'egg'),
  U('sky_compass', 'legendary', 'safari', 0.2, 'compass'),
  U('apex_tooth', 'legendary', 'atk', 0.1, 'tooth'),
  U('sealed_amber', 'legendary', 'dna', 0.18, 'amber'),
  U('founders_badge', 'legendary', 'def', 0.05, 'badge'),
  U('first_map', 'legendary', 'funds', 0.15, 'map'),
  U('crowned_skull', 'mythic', 'atk', 0.18, 'skull'),
  U('heart_of_amber', 'mythic', 'dna', 0.3, 'amber'),
  U('eternal_egg', 'mythic', 'hp', 0.2, 'egg'),
]

export const UNIQUE_TIER_COLOR: Readonly<Record<UniqueTier, string>> = {
  rare: '#60a5fa', epic: '#c084fc', legendary: '#fbbf24', mythic: '#f43f5e',
}

export interface UniqueState {
  /** id → marca de tiempo (ms) del hallazgo. */
  found: Record<string, number>
}

export function newUniqueState(): UniqueState {
  return { found: {} }
}

export function parseUniqueState(raw: unknown): UniqueState {
  const s = newUniqueState()
  if (!raw || typeof raw !== 'object') return s
  const f = (raw as Record<string, unknown>)['found']
  if (!f || typeof f !== 'object') return s
  for (const d of UNIQUE_DEFS) {
    const v = (f as Record<string, unknown>)[d.id]
    if (typeof v === 'number' && Number.isFinite(v)) s.found[d.id] = v
  }
  return s
}

/** Hallazgos únicos: tirada rara por fuente, nunca repite y suma bonos permanentes. */
export class UniqueSystem {
  private readonly totals: Record<UniqueBonus, number> = { atk: 0, hp: 0, crit: 0, def: 0, dna: 0, funds: 0, xp: 0, safari: 0 }

  constructor(public state: UniqueState, private readonly rng: () => number) {
    this.recompute()
  }

  get count(): number {
    return Object.keys(this.state.found).length
  }

  has(id: string): boolean {
    return this.state.found[id] !== undefined
  }

  bonus(k: UniqueBonus): number {
    return this.totals[k]
  }

  /** Tira un hallazgo de una fuente. Devuelve el objeto encontrado o null. */
  roll(source: UniqueSource, now: number, luck = 1): UniqueDef | null {
    if (this.rng() >= UNIQUES.chance[source] * luck) return null
    let total = 0
    for (const d of UNIQUE_DEFS) if (this.eligible(d, source)) total += UNIQUES.tierWeight[d.tier]
    if (total <= 0) return null
    let r = this.rng() * total
    for (const d of UNIQUE_DEFS) {
      if (!this.eligible(d, source)) continue
      r -= UNIQUES.tierWeight[d.tier]
      if (r <= 0) {
        this.state.found[d.id] = now
        this.recompute()
        return d
      }
    }
    return null
  }

  /** Suma los bonos de combate a los del Parque. */
  applyCombat(b: ParkCombatBonuses): void {
    b.atk += this.totals.atk
    b.hp += this.totals.hp
    b.crit += this.totals.crit
    b.def += this.totals.def
  }

  private eligible(d: UniqueDef, source: UniqueSource): boolean {
    if (this.has(d.id)) return false
    return d.tier !== 'mythic' || source === 'boss'
  }

  /** Tras cargar otra partida. */
  reload(): void {
    this.recompute()
  }

  private recompute(): void {
    for (const k of Object.keys(this.totals) as UniqueBonus[]) this.totals[k] = 0
    for (const d of UNIQUE_DEFS) if (this.has(d.id)) this.totals[d.bonus] += d.value
  }
}
