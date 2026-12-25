import { COMBAT, RAID } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { t, type TranslationKey } from '../i18n'
import type { SteamRichPresence } from '../../shared/ipc'

/** Lo que alguien puede estar haciendo, visto desde la lista de amigos. */
export const PRESENCE_KINDS = ['rest', 'pomodoro', 'rush', 'endless', 'inspection', 'park', 'mine', 'sky', 'expedition'] as const
export type PresenceKind = (typeof PRESENCE_KINDS)[number]

/** Token de `docs/steam_rich_presence_loc.vdf`. */
export const PRESENCE_TOKEN: Readonly<Record<PresenceKind, string>> = {
  rest: '#Status_Rest', pomodoro: '#Status_Pomodoro', rush: '#Status_Rush', endless: '#Status_Endless', inspection: '#Status_Inspection',
  park: '#Status_Park', mine: '#Status_Mine', sky: '#Status_Sky', expedition: '#Status_Expedition',
}

/** De lo más propio del momento a lo más general. */
export function presenceKind(w: GameWorld): PresenceKind {
  if (w.resting) return 'rest'
  if (w.pomodoro.isFocus) return 'pomodoro'
  if (w.mode === 'park') return w.inspection.active ? 'inspection' : 'park'
  const raid = w.expedition.raid
  if (raid) return raid.kind
  if (w.mineVisit.on && w.mineVisit.level < 0) return 'mine'
  if (w.skyVisit.on && w.skyVisit.level > 0) return 'sky'
  return 'expedition'
}

/** (L4·93) Rich Presence: el texto en el idioma del juego y las variables con las que Steam lo escribe en el de cada amigo. */
export function steamPresence(w: GameWorld): SteamRichPresence {
  const kind = presenceKind(w)
  const ex = w.expedition
  const stage = ex.raid?.wave ?? ex.state.stage
  const max = kind === 'rush' ? RAID.rushBosses : COMBAT.waves
  const level = w.mode === 'park' ? w.park.state.level : ex.level
  const n = kind === 'mine' ? -w.mineVisit.level : kind === 'sky' ? w.skyVisit.level : 0
  return {
    statusText: t(`steam.presence.${kind}`, { biome: t(`biome.${ex.biome}.name` as TranslationKey), level, stage, max, n }),
    details: { steam_display: PRESENCE_TOKEN[kind], biome: ex.biome, stage: String(stage), max: String(max), level: String(level), floor: String(n) },
  }
}
