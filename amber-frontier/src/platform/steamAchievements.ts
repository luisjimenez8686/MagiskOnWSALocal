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
