import type { AchievementStats } from '../game/progression/AchievementSystem'

/**
 * (L3·48) Estadísticas numéricas de Steamworks (Partner → Stats & Achievements → Stats, tipo INT).
 * Todas son contadores que solo crecen; el proceso principal nunca baja un valor ya guardado en Steam
 * (otra partida o una Nueva Reserva no borran el historial del jugador).
 */
const STATS: readonly { api: string; read: (s: AchievementStats) => number }[] = [
  { api: 'STAT_SPECIES_SEEN', read: (s) => s.albumSeen },
  { api: 'STAT_DINOS_HATCHED', read: (s) => s.hatched },
  { api: 'STAT_RESCUES', read: (s) => s.rescues },
  { api: 'STAT_DEFEATS', read: (s) => s.kills },
  { api: 'STAT_PHOTOS', read: (s) => s.photos },
  { api: 'STAT_DEEPEST_LEVEL', read: (s) => s.deepest },
  { api: 'STAT_POMODOROS', read: (s) => s.pomodoros },
  { api: 'STAT_FOCUS_MINUTES', read: (s) => s.focusSeconds / 60 },
  { api: 'STAT_BEST_STREAK', read: (s) => s.bestStreak },
  { api: 'STAT_SKELETONS', read: (s) => s.skeletons },
  { api: 'STAT_FUNDS_EARNED', read: (s) => s.fundsEarned },
  // (L4·92)
  { api: 'STAT_ENDLESS_MAX', read: (s) => s.endlessMax },
  { api: 'STAT_BOSSRUSH_WINS', read: (s) => s.rushWins },
  { api: 'STAT_INSPECTIONS_S', read: (s) => s.inspectionsS },
  { api: 'STAT_INCLUSIONS', read: (s) => s.inclusions },
  { api: 'STAT_BRANCHES_DONE', read: (s) => s.clades },
]
export const STEAM_STAT_NAMES: readonly string[] = STATS.map((x) => x.api)

/** Entero con signo de 32 bits (el tipo INT de Steam). */
const INT32_MAX = 2_147_483_647

export function steamStatValues(s: AchievementStats): Record<string, number> {
  const out: Record<string, number> = {}
  for (const x of STATS) {
    const v = x.read(s)
    out[x.api] = Number.isFinite(v) ? Math.min(INT32_MAX, Math.max(0, Math.floor(v))) : 0
  }
  return out
}
