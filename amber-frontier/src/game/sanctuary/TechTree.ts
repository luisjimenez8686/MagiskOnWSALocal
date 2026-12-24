import { TECH } from '../config'

/**
 * (L4·71) Centro de I+D: 15 tecnologías permanentes en 3 ramas de 5. Cada una pide la anterior de su rama y se
 * paga con fondos, fósiles, madera y piedra. Sobreviven a la Nueva Reserva. Lógica pura.
 */
export const TECH_BRANCHES = ['infra', 'bio', 'field'] as const
export type TechBranch = (typeof TECH_BRANCHES)[number]

export const TECH_TREE = {
  infra: ['solar', 'feeders', 'water', 'fence', 'grid'],
  bio: ['cryo', 'thermal', 'biobank', 'telemetry', 'nests'],
  field: ['mapping', 'depot', 'ballistics', 'medic', 'airlift'],
} as const
export type TechId = (typeof TECH_TREE)[TechBranch][number]

/** Todas, rama a rama: el orden de los bits de `techMask`. */
export const TECH_IDS: readonly TechId[] = TECH_BRANCHES.flatMap((b) => TECH_TREE[b])

export interface TechCost {
  readonly funds: number
  readonly fossils: number
  readonly wood: number
  readonly stone: number
}

export function branchOf(id: TechId): TechBranch {
  return TECH_BRANCHES.find((b) => (TECH_TREE[b] as readonly TechId[]).includes(id)) ?? 'infra'
}

/** Escalón dentro de su rama (0–4). */
export function tierOf(id: TechId): number {
  return (TECH_TREE[branchOf(id)] as readonly TechId[]).indexOf(id)
}

export function techCost(id: TechId): TechCost {
  const [funds, fossils, material] = TECH.cost[tierOf(id)] ?? [0, 0, 0]
  const [wood, stone] = TECH.lean[branchOf(id)]
  return { funds, fossils, wood: Math.round(material * wood), stone: Math.round(material * stone) }
}

/** Tecnología que hay que tener antes, o null si abre la rama. */
export function techNeeds(id: TechId): TechId | null {
  const t = tierOf(id)
  return t === 0 ? null : (TECH_TREE[branchOf(id)][t - 1] ?? null)
}

/** Siguiente de una rama, o null si está completa. */
export function nextTech(list: readonly TechId[], b: TechBranch): TechId | null {
  return TECH_TREE[b].find((id) => !list.includes(id)) ?? null
}

/** Un bit por tecnología (para el dibujo del edificio). */
export function techMask(list: readonly TechId[]): number {
  let m = 0
  for (const id of list) m |= 1 << TECH_IDS.indexOf(id)
  return m
}

/** Lista guardada → tecnologías válidas: sin repetidas, desconocidas ni huecos en una rama. Nunca lanza. */
export function parseTech(v: unknown): TechId[] {
  if (!Array.isArray(v)) return []
  const raw = v as readonly unknown[]
  const out: TechId[] = []
  for (const b of TECH_BRANCHES) {
    for (const id of TECH_TREE[b]) {
      if (!raw.includes(id)) break
      out.push(id)
    }
  }
  return out
}
