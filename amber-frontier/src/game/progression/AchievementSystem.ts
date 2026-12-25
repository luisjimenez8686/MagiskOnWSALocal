import { t } from '../../i18n'
import { MINE, PARK, SKY } from '../config'
import { RELIC_IDS } from '../crew/FieldCrew'
import { MAX_BOND } from '../park/Care'
import { INCLUSION_IDS, SKELETON_IDS } from '../sanctuary/Lab'
import { TECH_IDS } from '../sanctuary/TechTree'
import { BIOME_IDS } from '../world/biomes'
import { CLADE_IDS } from './Cladogram'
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
  // L3·48: hasta 45 (laboratorio vivo, endgame, rachas y enfoque).
  'skeleton_first', 'skeletons_all', 'rift_first', 'ancestral_first', 'weekly_full', 'research_5', 'depth_25', 'abyss_10',
  'migrant_5', 'defeats_1000', 'streak_7', 'streak_30', 'focus_25h', 'visitor_services', 'morphs_10',
  // L4·51–59: genética de vanguardia y cladograma.
  'crystal_first', 'regional_5', 'clade_first', 'clades_all', 'inclusions_all',
  // L4·92: hasta 65 (islas y niveles del mundo, desafíos, Parque al completo y epílogo).
  'engineer_max', 'biomes_10', 'species_108', 'bossrush_clear', 'endless_25', 'inspector_s', 'park_lv8', 'districts_3',
  'mascot_bond', 'relics_all', 'rd_complete', 'mine_deep', 'sky_top', 'wonders_all', 'epilogue',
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
  /** (L3·48) Esqueletos completos, expediciones a la Sima, archivo histórico, encargos y servicios. */
  skeletons: number
  riftRuns: number
  ancestralKills: number
  fullWeeks: number
  researchSteps: number
  deepest: number
  abyssKills: number
  migrantKills: number
  kills: number
  bestStreak: number
  focusSeconds: number
  /** Museo, Cafetería y Tienda de Fósiles abiertos (0–3). */
  services: number
  /** (L4·51–59) Especies con sello mítico y con adaptación regional, ramas completas del cladograma e inclusiones. */
  crystals: number
  regionals: number
  clades: number
  inclusions: number
  /** (L4·92) Bio-Ingeniera con sus tres ramas y todo el equipo al máximo; islas pisadas; nivel más hondo de la mina y más alto del cielo. */
  engineerMax: boolean
  islands: number
  mineLevel: number
  skyLevel: number
  wonders: number
  epilogue: boolean
  /** Simulacros ganados, oleada más honda de la Expedición Sin Fin, inspecciones con S y distritos formados. */
  rushWins: number
  endlessMax: number
  inspectionsS: number
  districts: number
  /** Vínculo (0–5) con la especie de la mascota que más confía, reliquias y tecnologías conseguidas. */
  petBond: number
  relics: number
  techs: number
}

/** Qué cuenta cada logro y cuánto pide (`true` cuenta como 1). */
const GOAL: Readonly<Record<AchievementId, readonly [stat: keyof AchievementStats, need: number]>> = {
  first_rescue: ['rescues', 1],
  rescues_25: ['rescues', 25],
  all_species: ['speciesInPark', 6],
  first_hatch: ['hatched', 1],
  rare_variant: ['rareHatched', 1],
  park_level_5: ['parkLevel', 5],
  funds_100k: ['fundsEarned', 100_000],
  pomodoro_10: ['pomodoros', 10],
  expedition_canyon: ['canyonExpeditions', 1],
  incident_10: ['incidents', 10],
  album_complete: ['albumSeen', SPECIES_IDS.length],
  photos_100: ['photos', 100],
  three_stars: ['threeStars', 1],
  three_stars_10: ['threeStars', 10],
  hatch_10: ['hatched', 10],
  sectors_10: ['sectors', 10],
  camps_3: ['camps', 3],
  chronicle_done: ['chronicle', 1],
  ranger_20: ['rangerLevel', 20],
  spec_full: ['specFull', 1],
  synergy_max: ['synergyMax', 1],
  daily_10: ['dailyDone', 10],
  flow_first: ['flows', 1],
  prestige_1: ['prestiges', 1],
  onboarding: ['onboarded', 1],
  lagoon_dive: ['lagoonRuns', 1],
  frontier_biomes: ['frontierBiomes', 3],
  morph_first: ['morphsSeen', 1],
  stars_5: ['stars', 5],
  pomodoro_50: ['pomodoros', 50],
  skeleton_first: ['skeletons', 1],
  skeletons_all: ['skeletons', SKELETON_IDS.length],
  rift_first: ['riftRuns', 1],
  ancestral_first: ['ancestralKills', 1],
  weekly_full: ['fullWeeks', 1],
  research_5: ['researchSteps', 5],
  depth_25: ['deepest', 25],
  abyss_10: ['abyssKills', 10],
  migrant_5: ['migrantKills', 5],
  defeats_1000: ['kills', 1_000],
  streak_7: ['bestStreak', 7],
  streak_30: ['bestStreak', 30],
  focus_25h: ['focusSeconds', 25 * 3600],
  visitor_services: ['services', 3],
  morphs_10: ['morphsSeen', 10],
  crystal_first: ['crystals', 1],
  regional_5: ['regionals', 5],
  clade_first: ['clades', 1],
  clades_all: ['clades', CLADE_IDS.length],
  inclusions_all: ['inclusions', INCLUSION_IDS.length],
  // L4·92
  engineer_max: ['engineerMax', 1],
  biomes_10: ['islands', 10],
  species_108: ['speciesInPark', SPECIES_IDS.length],
  bossrush_clear: ['rushWins', 1],
  endless_25: ['endlessMax', 25],
  inspector_s: ['inspectionsS', 1],
  park_lv8: ['parkLevel', PARK.parkLevelCost.length],
  districts_3: ['districts', 3],
  mascot_bond: ['petBond', MAX_BOND],
  relics_all: ['relics', RELIC_IDS.length],
  rd_complete: ['techs', TECH_IDS.length],
  mine_deep: ['mineLevel', MINE.galleries],
  sky_top: ['skyLevel', SKY.levels],
  wonders_all: ['wonders', BIOME_IDS.length],
  epilogue: ['epilogue', 1],
}

/** Cuánto pide un logro; 1 = basta con que pase. */
export const achievementNeed = (id: AchievementId): number => GOAL[id][1]
/** Cuánto se lleva de un logro, sin pasar de lo que pide. */
export function achievementProgress(id: AchievementId, s: AchievementStats): number {
  const [stat, need] = GOAL[id]
  const v = Number(s[stat])
  return v > 0 ? Math.min(need, v) : 0
}

export function achievementName(id: AchievementId): string {
  return t(`ach.${id}.name`)
}
export function achievementText(id: AchievementId): string {
  return t(`ach.${id}.text`)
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
      if (this.unlocked.has(id) || !(Number(s[GOAL[id][0]]) >= GOAL[id][1])) continue
      this.unlocked.add(id)
      out.push(id)
    }
    return out
  }

  list(): AchievementId[] {
    return ACHIEVEMENT_IDS.filter((id) => this.unlocked.has(id))
  }
}
