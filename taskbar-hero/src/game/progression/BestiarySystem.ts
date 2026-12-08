import { ENEMY_DEFS, isEnemyTypeId, type EnemyTypeId } from '../entities/EnemyRegistry'
import type { GameEventBus } from '../events/GameEventBus'

/**
 * Maestría de Caza: cada tipo de enemigo sube de rango con sus bajas (persiste al Ascender).
 * I: +5% daño · II: +12% oro y +15% probabilidad de materias primas · III: +10% daño extra y la
 * Nota de Campo de Fray Ondo. Los Jefes piden muchas menos bajas.
 */
export const HUNT_RANKS = {
  /** Bajas para los rangos I, II y III (enemigos normales). */
  kills: [25, 100, 500],
  /** Bajas para los rangos I, II y III (Jefes). */
  bossKills: [3, 10, 25],
  rank1Damage: 0.05,
  rank2Gold: 0.12,
  rank2Materials: 0.15,
  rank3Damage: 0.1,
} as const

export type HuntRank = 0 | 1 | 2 | 3

export type BestiaryState = Partial<Record<EnemyTypeId, number>>

export const BESTIARY_IDS = Object.keys(ENEMY_DEFS) as EnemyTypeId[]

export { isEnemyTypeId }

export function rankThresholds(id: EnemyTypeId): readonly number[] {
  return ENEMY_DEFS[id].isBoss ? HUNT_RANKS.bossKills : HUNT_RANKS.kills
}

export function huntRank(id: EnemyTypeId, kills: number): HuntRank {
  const t = rankThresholds(id)
  let r = 0
  for (const k of t) if (kills >= k) r++
  return r as HuntRank
}

/** Bajas del siguiente rango (null en el III). */
export function nextRankKills(id: EnemyTypeId, kills: number): number | null {
  return rankThresholds(id).find((k) => kills < k) ?? null
}

/** Bonus de daño de un rango (I +5%, III +15% en total). */
export function rankDamageBonus(rank: HuntRank): number {
  return (rank >= 1 ? HUNT_RANKS.rank1Damage : 0) + (rank >= 3 ? HUNT_RANKS.rank3Damage : 0)
}

/** Bestiario: bajas por tipo (persistente entre ascensiones) y su Maestría de Caza. */
export class BestiarySystem {
  constructor(public state: BestiaryState = {}) {}

  attach(bus: GameEventBus, onRankUp: (enemy: EnemyTypeId, rank: HuntRank) => void): void {
    bus.on('enemy_killed', (e) => {
      const before = this.kills(e.enemy)
      const after = before + 1
      this.state[e.enemy] = after
      const r = huntRank(e.enemy, after)
      if (r > huntRank(e.enemy, before)) onRankUp(e.enemy, r)
    })
  }

  kills(id: EnemyTypeId): number {
    return this.state[id] ?? 0
  }

  rank(id: EnemyTypeId): HuntRank {
    return huntRank(id, this.kills(id))
  }

  /** Multiplicador de daño contra un tipo. */
  damageMult(id: EnemyTypeId): number {
    return 1 + rankDamageBonus(this.rank(id))
  }

  /** Multiplicador de oro de un tipo (rango II+). */
  goldMult(id: EnemyTypeId): number {
    return this.rank(id) >= 2 ? 1 + HUNT_RANKS.rank2Gold : 1
  }

  /** Multiplicador de la probabilidad de materias primas de un tipo (rango II+). */
  materialChanceMult(id: EnemyTypeId): number {
    return this.rank(id) >= 2 ? 1 + HUNT_RANKS.rank2Materials : 1
  }

  /** Tipos con la Nota de Campo desbloqueada (rango III). */
  get masteredCount(): number {
    let n = 0
    for (const id of BESTIARY_IDS) if (this.rank(id) >= 3) n++
    return n
  }

  get nightKills(): number {
    return this.kills('tower_wraith') + this.kills('vampire_bat')
  }
}

/** Rangos de Maestría de Caza (instantánea guardada en v14; siempre se derivan de las bajas). */
export type HuntRankState = Partial<Record<EnemyTypeId, HuntRank>>

export function huntRanksOf(state: BestiaryState): HuntRankState {
  const out: HuntRankState = {}
  for (const id of BESTIARY_IDS) {
    const r = huntRank(id, state[id] ?? 0)
    if (r > 0) out[id] = r
  }
  return out
}
