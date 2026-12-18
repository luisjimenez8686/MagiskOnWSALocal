import { t, type TranslationKey } from '../../i18n'
import { SPECIES_IDS } from '../speciesCatalog'

/** Logros (ids estables: se guardan y se mapean a Steam en `src/platform/steamAchievements.ts`). */
export const ACHIEVEMENT_IDS = [
  'first_rescue', 'rescues_25', 'all_species', 'first_hatch', 'rare_variant',
  'park_level_5', 'funds_100k', 'pomodoro_10', 'expedition_canyon', 'incident_10',
  'album_complete',
  // Fase 6: hasta 25 (Steam).
  'photos_100', 'three_stars', 'three_stars_10', 'hatch_10', 'sectors_10', 'camps_3', 'chronicle_done',
  'ranger_20', 'spec_full', 'synergy_max', 'daily_10', 'flow_first', 'prestige_1', 'onboarding',
  // L2·50: hasta 30 (Laguna, biomas 4–6, morfos, 5 estrellas, Pomodoro).
  'lagoon_dive', 'frontier_biomes', 'morph_first', 'stars_5', 'pomodoro_50',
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
  photos: number
  threeStars: number
  sectors: number
  camps: number
  chronicle: boolean
  rangerLevel: number
  specFull: boolean
  synergyMax: boolean
  dailyDone: number
  flows: number
  prestiges: number
  onboarded: boolean
  lagoonRuns: number
  /** Biomas 4–6 (Marisma, Meseta, Picos) con al menos una expedición. */
  frontierBiomes: number
  morphsSeen: number
  stars: number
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
  photos_100: (s) => s.photos >= 100,
  three_stars: (s) => s.threeStars >= 1,
  three_stars_10: (s) => s.threeStars >= 10,
  hatch_10: (s) => s.hatched >= 10,
  sectors_10: (s) => s.sectors >= 10,
  camps_3: (s) => s.camps >= 3,
  chronicle_done: (s) => s.chronicle,
  ranger_20: (s) => s.rangerLevel >= 20,
  spec_full: (s) => s.specFull,
  synergy_max: (s) => s.synergyMax,
  daily_10: (s) => s.dailyDone >= 10,
  flow_first: (s) => s.flows >= 1,
  prestige_1: (s) => s.prestiges >= 1,
  onboarding: (s) => s.onboarded,
  lagoon_dive: (s) => s.lagoonRuns >= 1,
  frontier_biomes: (s) => s.frontierBiomes >= 3,
  morph_first: (s) => s.morphsSeen >= 1,
  stars_5: (s) => s.stars >= 5,
  pomodoro_50: (s) => s.pomodoros >= 50,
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
