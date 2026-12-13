import { t, type TranslationKey } from '../../i18n'
import { SPECIES_IDS } from '../speciesCatalog'

/** Logros (ids estables: se guardan y se mapean a Steam en `src/platform/steamAchievements.ts`). */
export const ACHIEVEMENT_IDS = [
  'first_rescue', 'rescues_25', 'all_species', 'first_hatch', 'rare_variant',
  'park_level_5', 'funds_100k', 'pomodoro_10', 'expedition_canyon', 'incident_10',
  'album_complete',
] as const
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number]

/** Lo que miran los logros (lo rellena GameWorld una vez por segundo). */
export interface AchievementStats {
  rescues: number
  speciesInPark: number
  hatched: number
  rareHatched: number
  parkLevel: number
  fundsEarned: number
  pomodoros: number
  canyonExpeditions: number
  incidents: number
  /** Especies vistas en el Álbum. */
  albumSeen: number
}

const CHECK: Readonly<Record<AchievementId, (s: AchievementStats) => boolean>> = {
  first_rescue: (s) => s.rescues >= 1,
  rescues_25: (s) => s.rescues >= 25,
  all_species: (s) => s.speciesInPark >= 6,
  first_hatch: (s) => s.hatched >= 1,
  rare_variant: (s) => s.rareHatched >= 1,
  park_level_5: (s) => s.parkLevel >= 5,
  funds_100k: (s) => s.fundsEarned >= 100_000,
  pomodoro_10: (s) => s.pomodoros >= 10,
  expedition_canyon: (s) => s.canyonExpeditions >= 1,
  incident_10: (s) => s.incidents >= 10,
  album_complete: (s) => s.albumSeen >= SPECIES_IDS.length,
}

export function achievementName(id: AchievementId): string {
  return t(`ach.${id}.name` as TranslationKey)
}
export function achievementText(id: AchievementId): string {
  return t(`ach.${id}.text` as TranslationKey)
}

export class AchievementSystem {
  readonly unlocked = new Set<AchievementId>()

  load(ids: readonly string[]): void {
    this.unlocked.clear()
    for (const id of ids) if ((ACHIEVEMENT_IDS as readonly string[]).includes(id)) this.unlocked.add(id as AchievementId)
  }

  /** Devuelve los recién desbloqueados (normalmente ninguno: lista vacía compartida). */
  check(s: AchievementStats, out: AchievementId[]): AchievementId[] {
    out.length = 0
    for (const id of ACHIEVEMENT_IDS) {
      if (this.unlocked.has(id) || !CHECK[id](s)) continue
      this.unlocked.add(id)
      out.push(id)
    }
    return out
  }

  list(): AchievementId[] {
    return ACHIEVEMENT_IDS.filter((id) => this.unlocked.has(id))
  }
}
