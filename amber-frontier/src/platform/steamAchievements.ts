/**
 * Mapa id interno del logro (`AchievementSystem`, se guarda en la partida y NO se renombra) →
 * API Name de Steamworks (Partner → Stats & Achievements). Steam ignora un API Name que no exista.
 */
export const STEAM_ACHIEVEMENTS: Readonly<Record<string, string>> = {
  first_rescue: 'ACH_FIRST_RESCUE',
  rescues_25: 'ACH_RANGER_25',
  all_species: 'ACH_FULL_ALBUM_6',
  first_hatch: 'ACH_FIRST_HATCH',
  rare_variant: 'ACH_RARE_VARIANT',
  park_level_5: 'ACH_GRAND_SANCTUARY',
  funds_100k: 'ACH_PATRON_100K',
  pomodoro_10: 'ACH_FOCUSED_KEEPER_10',
  expedition_canyon: 'ACH_AMBER_CANYON',
  incident_10: 'ACH_STEADY_HANDS_10',
  album_complete: 'ACH_FULL_ALBUM_33',
  photos_100: 'ACH_PHOTOS_100',
  three_stars: 'ACH_THREE_STAR_SHOT',
  three_stars_10: 'ACH_THREE_STAR_10',
  hatch_10: 'ACH_HATCHERY_10',
  sectors_10: 'ACH_CARTOGRAPHER_10',
  camps_3: 'ACH_BASE_CAMPS_3',
  chronicle_done: 'ACH_CHRONICLE_DONE',
  ranger_20: 'ACH_RANGER_LEVEL_20',
  spec_full: 'ACH_FULL_SPECIALIZATION',
  synergy_max: 'ACH_PERFECT_PAIR',
  daily_10: 'ACH_DAILY_ROUTINE_10',
  flow_first: 'ACH_IN_THE_FLOW',
  prestige_1: 'ACH_NEW_RESERVE',
  onboarding: 'ACH_FIELD_TRAINING',
  lagoon_dive: 'ACH_CORAL_DIVE',
  frontier_biomes: 'ACH_FRONTIER_BIOMES',
  morph_first: 'ACH_FIRST_MORPH',
  stars_5: 'ACH_FIVE_STARS',
  pomodoro_50: 'ACH_FOCUSED_KEEPER_50',
  // (L3·48)
  skeleton_first: 'ACH_FIRST_SKELETON',
  skeletons_all: 'ACH_BONE_HALL',
  rift_first: 'ACH_GEOTHERMAL_RIFT',
  ancestral_first: 'ACH_ANCESTRAL',
  weekly_full: 'ACH_WEEKLY_CLEAR',
  research_5: 'ACH_FIELD_RESEARCH_5',
  depth_25: 'ACH_DEPTH_25',
  abyss_10: 'ACH_ABYSS_10',
  migrant_5: 'ACH_MIGRATION_5',
  defeats_1000: 'ACH_VETERAN_1000',
  streak_7: 'ACH_STREAK_7',
  streak_30: 'ACH_STREAK_30',
  focus_25h: 'ACH_FOCUS_25H',
  visitor_services: 'ACH_VISITOR_SERVICES',
  morphs_10: 'ACH_MORPHS_10',
  // (L4·51–59)
  crystal_first: 'ACH_CRYSTAL_AMBER',
  regional_5: 'ACH_REGIONAL_5',
  clade_first: 'ACH_FIRST_CLADE',
  clades_all: 'ACH_TREE_OF_LIFE',
  inclusions_all: 'ACH_AMBER_CABINET',
  // (L4·92)
  engineer_max: 'ACH_ENGINEER_MAX',
  biomes_10: 'ACH_BIOMES_10',
  species_108: 'ACH_SPECIES_108',
  bossrush_clear: 'ACH_BOSSRUSH_CLEAR',
  endless_25: 'ACH_ENDLESS_25',
  inspector_s: 'ACH_INSPECTOR_S',
  park_lv8: 'ACH_PARK_LV8',
  districts_3: 'ACH_DISTRICTS_3',
  mascot_bond: 'ACH_MASCOT_BOND',
  relics_all: 'ACH_RELICS_ALL',
  rd_complete: 'ACH_RD_COMPLETE',
  mine_deep: 'ACH_MINE_DEEP',
  sky_top: 'ACH_SKY_TOP',
  wonders_all: 'ACH_WONDERS_12',
  epilogue: 'ACH_EPILOGUE',
}

export function steamApiName(achievementId: string): string | null {
  return STEAM_ACHIEVEMENTS[achievementId] ?? null
}

/** API Names de una lista de logros desbloqueados (para la sincronización retroactiva al arrancar). */
export function steamApiNames(achievementIds: readonly string[]): string[] {
  const out: string[] = []
  for (const id of achievementIds) {
    const name = STEAM_ACHIEVEMENTS[id]
    if (name) out.push(name)
  }
  return out
}
