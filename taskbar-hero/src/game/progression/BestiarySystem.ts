import { ENEMY_DEFS, type EnemyTypeId } from '../entities/Enemy'
import type { GameEventBus } from '../events/GameEventBus'

/** Hitos de bajas por tipo de enemigo → bonus de daño permanente contra ese tipo. */
export const BESTIARY_MILESTONES: readonly { kills: number; damageBonus: number }[] = [
  { kills: 10, damageBonus: 0.02 },
  { kills: 50, damageBonus: 0.05 },
  { kills: 150, damageBonus: 0.1 },
  { kills: 500, damageBonus: 0.15 },
]

export type BestiaryState = Partial<Record<EnemyTypeId, number>>

export const BESTIARY_IDS = Object.keys(ENEMY_DEFS) as EnemyTypeId[]

export function isEnemyTypeId(v: unknown): v is EnemyTypeId {
  return typeof v === 'string' && v in ENEMY_DEFS
}

export function bestiaryBonus(kills: number): number {
  let bonus = 0
  for (const m of BESTIARY_MILESTONES) if (kills >= m.kills) bonus = m.damageBonus
  return bonus
}

export function nextMilestone(kills: number): number | null {
  return BESTIARY_MILESTONES.find((m) => kills < m.kills)?.kills ?? null
}

/** Bestiario: bajas por tipo (persistente entre ascensiones). */
export class BestiarySystem {
  constructor(public state: BestiaryState = {}) {}

  attach(bus: GameEventBus, onMilestone: (enemy: EnemyTypeId, bonus: number) => void): void {
    bus.on('enemy_killed', (e) => {
      const before = this.kills(e.enemy)
      const after = before + 1
      this.state[e.enemy] = after
      if (bestiaryBonus(after) > bestiaryBonus(before)) onMilestone(e.enemy, bestiaryBonus(after))
    })
  }

  kills(id: EnemyTypeId): number {
    return this.state[id] ?? 0
  }

  /** Multiplicador de daño contra un tipo. */
  damageMult(id: EnemyTypeId): number {
    return 1 + bestiaryBonus(this.kills(id))
  }

  get nightKills(): number {
    return this.kills('ghost') + this.kills('bat')
  }
}
