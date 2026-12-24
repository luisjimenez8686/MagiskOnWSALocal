/** (L3·25) Modificadores de la Expedición Semanal; los retos con código (L4·76) usan los mismos. */
export const WEEKLY_MODS = ['fog', 'carnivores', 'herbivores', 'elites', 'ancestral', 'glass', 'titans', 'rich'] as const
export type WeeklyMod = (typeof WEEKLY_MODS)[number]

export function isWeeklyMod(v: unknown): v is WeeklyMod {
  return typeof v === 'string' && (WEEKLY_MODS as readonly string[]).includes(v)
}
