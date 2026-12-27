import type { StationKind } from '../game/ExpeditionSystem'
import type { TranslationKey } from '../i18n'
import type { IconId } from '../render/IconArt'

/** Icono y nombre de lo que hace el equipo en cada estación (HUD y Mapa). */
export const STATION_ICON: Readonly<Record<StationKind, IconId>> = {
  excavation: 'station_excavation', safari: 'station_safari', rescue: 'station_rescue', apex_milestone: 'station_apex', containment: 'station_arena',
}
export const STATION_NAME = {
  excavation: 'hud.station.excavation', safari: 'hud.station.safari', rescue: 'hud.station.rescue', apex_milestone: 'hud.station.apex', containment: 'hud.station.arena',
} as const satisfies Record<StationKind, TranslationKey>

/** «El Acecho»: el safari en el que se sigue el rastro de un depredador tiene su propio rótulo. */
export const STALK_ICON: IconId = 'station_stalk'
export const STALK_NAME = 'hud.station.stalk' as const satisfies TranslationKey

/** (L5·23) Rescate doble: la madre y su cría. */
export const PAIR_NAME = 'hud.station.pair' as const satisfies TranslationKey
