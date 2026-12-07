/**
 * Mapa id interno del logro (`AchievementSystem`, se guarda en la partida y NO se renombra) →
 * API Name de Steamworks (Partner → Stats & Achievements). Los 20 primeros son los publicados en Steam;
 * el resto se reserva por si se añaden más adelante (Steam ignora un API Name que no exista).
 */
export const STEAM_ACHIEVEMENTS: Readonly<Record<string, string>> = {
  first_blood: 'ACH_FIRST_BLOOD',
  hunter_100: 'ACH_HUNTER_100',
  hunter_1000: 'ACH_SLAYER_1000',
  boss_1: 'ACH_BOSS_SLAYER',
  boss_25: 'ACH_BOSS_NIGHTMARE_25',
  wave_10: 'ACH_EXPLORER_LV2',
  wave_25: 'ACH_VETERAN_LV5',
  wave_50: 'ACH_LIVING_LEGEND_LV10',
  seals_4: 'ACH_CROWN_BEARER_4',
  seals_6: 'ACH_FIRMAMENT_GUARDIAN_6',
  chronicle: 'ACH_CHRONICLER_BOOK1',
  level_10: 'ACH_APPRENTICE_LV10',
  level_25: 'ACH_MASTER_LV25',
  gold_1k: 'ACH_FULL_POCKETS_1K',
  gold_100k: 'ACH_TYCOON_100K',
  crit_100: 'ACH_CRITICAL_100',
  pomodoro_1: 'ACH_FOCUSED_1',
  pomodoro_10: 'ACH_FOCUS_MONK_10',
  legendary: 'ACH_LEGENDARY_ITEM',
  ascend: 'ACH_REBORN_ASCENSION',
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
