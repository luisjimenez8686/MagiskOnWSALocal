import { BUDGET } from '../config'

/**
 * (L4·78) Hitos de Presupuesto de Reserva: cada meta de fondos generados en toda la cuenta mejora para siempre la
 * infraestructura. Salen del total histórico, que no baja nunca: no se guardan aparte.
 */
export const BUDGET_PERKS = ['speed', 'storage', 'queue'] as const
export type BudgetPerk = (typeof BUDGET_PERKS)[number]

/** Mejora que da el hito `i` (0-based): se turnan. */
export function budgetPerk(i: number): BudgetPerk {
  return BUDGET_PERKS[i % BUDGET_PERKS.length] ?? 'speed'
}

/** Hitos alcanzados con ese total. */
export function budgetReached(totalFunds: number): number {
  let n = 0
  while (n < BUDGET.marks.length && totalFunds >= (BUDGET.marks[n] ?? Infinity)) n++
  return n
}

/** Cuántas veces se ha ganado una mejora con `reached` hitos. */
export function budgetCount(reached: number, perk: BudgetPerk): number {
  let n = 0
  for (let i = 0; i < reached; i++) if (budgetPerk(i) === perk) n++
  return n
}

/** Avance hacia el hito siguiente (0–1; 1 si ya están todos). */
export function budgetProgress(totalFunds: number): number {
  const n = budgetReached(totalFunds)
  const next = BUDGET.marks[n]
  if (next === undefined) return 1
  const from = n === 0 ? 0 : (BUDGET.marks[n - 1] ?? 0)
  return Math.max(0, Math.min(1, (totalFunds - from) / (next - from)))
}
