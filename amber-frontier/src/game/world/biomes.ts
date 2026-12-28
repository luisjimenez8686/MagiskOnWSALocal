import { t } from '../../i18n'
import { EXPANSION } from '../config'

/**
 * Biomas de expedición: los 6 son jugables (F3·23). Los ids se conservan por compatibilidad con el
 * guardado; los nombres visibles son Valle de Helechos, Cañón de Ámbar, Pantano del Manglar
 * (`tar_marsh`), Bosque Boreal Cretácico (`frost_plateau`), Costa del Mar Interior (`coral_lagoon`,
 * submarina) y Caldera Volcánica (`ash_peaks`).
 * (L5·100) El sitio de cada isla en la lista es su número para siempre: las nuevas, solo al final (tramos en `EXPANSION`).
 */
export const BIOME_IDS = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks', 'geothermal_rift', 'ochre_dunes', 'primordial_canopy', 'magnolia_vale', 'permian_basin', 'mirror_salt', 'golden_grove', 'twilight_deep'] as const
export type BiomeId = (typeof BIOME_IDS)[number]
/**
 * (L3·27) Los 6 biomas del archipiélago (sin la Sima Geotérmica secreta): cartografía, Crónica,
 * sectores sembrados y migraciones solo usan estos.
 */
export const BASE_BIOMES = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks'] as const satisfies readonly BiomeId[]
export type BaseBiomeId = (typeof BASE_BIOMES)[number]
/** (L3·27) 7.º bioma secreto de endgame. */
export const RIFT: BiomeId = 'geothermal_rift'
/**
 * (L4·21–23) Las islas de la ampliación: Dunas de Ocre, Dosel Primordial, Valle de las Magnolias, Cuenca del Pérmico y Salar
 * Espejo; y las dos últimas en llegar, el Bosque Dorado y el Jardín Abisal (submarina, como la Laguna).
 */
export const OUTER_BIOMES = ['ochre_dunes', 'primordial_canopy', 'magnolia_vale', 'permian_basin', 'mirror_salt', 'golden_grove', 'twilight_deep'] as const satisfies readonly BiomeId[]
export type OuterBiomeId = (typeof OUTER_BIOMES)[number]
export function isOuterBiome(b: BiomeId): b is OuterBiomeId {
  return (OUTER_BIOMES as readonly BiomeId[]).includes(b)
}
/** Las islas que se exploran bajo el agua: equipo de buceo, submarino y reptiles marinos. */
export const SEA_BIOMES = ['coral_lagoon', 'twilight_deep'] as const satisfies readonly BiomeId[]
export type SeaBiomeId = (typeof SEA_BIOMES)[number]
export function isSea(b: string | null | undefined): b is SeaBiomeId {
  return b === 'coral_lagoon' || b === 'twilight_deep'
}
export const PLAYABLE_BIOMES = BIOME_IDS
export type PlayableBiomeId = (typeof PLAYABLE_BIOMES)[number]
/** (L5·100) Las islas del juego base: las únicas que caben en un código `RETO-`. */
export const V1_BIOMES: readonly PlayableBiomeId[] = BIOME_IDS.slice(0, EXPANSION.biomes.base)
/** (L5·100) Ampliación con la que llegó una isla (0 = el juego base). */
export function packOf(b: BiomeId): number {
  return Math.max(0, Math.floor((BIOME_IDS.indexOf(b) - EXPANSION.biomes.base) / EXPANSION.biomes.pack) + 1)
}

/**
 * (F3·26) Soleado, Lluvia Tropical, Tormenta Eléctrica, Niebla Densa, Ceniza Volcánica, Aurora Boreal.
 * (L4·25) Tormenta de Arena, Lluvia de Esporas Luminosas, Viento Mineral y Eclipse Breve (evento raro).
 */
export type WeatherKind = 'clear' | 'rain' | 'storm' | 'fog' | 'ash' | 'aurora' | 'sandstorm' | 'spores' | 'mineral' | 'eclipse'
export const WEATHER_KINDS: readonly WeatherKind[] = ['clear', 'rain', 'storm', 'fog', 'ash', 'aurora', 'sandstorm', 'spores', 'mineral', 'eclipse']
/** Color del aviso de cada clima. */
export const WEATHER_COLOR: Readonly<Record<WeatherKind, string>> = {
  clear: '#facc15', rain: '#38bdf8', storm: '#a78bfa', fog: '#cbd5e1', ash: '#a8a29e', aurora: '#34d399',
  sandstorm: '#e0a458', spores: '#5eead4', mineral: '#c084fc', eclipse: '#fbbf24',
}

export interface BiomeDef {
  readonly id: BiomeId
  readonly playable: boolean
  /** Expediciones completadas (en total) para desbloquearlo. */
  readonly unlockExpeditions: number
  /** Peso de cada tipo de evento del camino. */
  readonly events: { readonly track: number; readonly nest: number; readonly fossil: number; readonly encounter: number }
  readonly weathers: readonly WeatherKind[]
  readonly name: string
  readonly blurb: string
}

function biome(d: Omit<BiomeDef, 'name' | 'blurb'>): BiomeDef {
  const n = `biome.${d.id}.name` as const
  const b = `biome.${d.id}.blurb` as const
  return { ...d, get name() { return t(n) }, get blurb() { return t(b) } }
}

/** (Extra·3) Expediciones que pedía cada isla antes de espaciarlas: quien ya la tenía abierta la conserva. */
export const LEGACY_UNLOCK: Readonly<Partial<Record<BiomeId, number>>> = {
  amber_canyon: 1, coral_lagoon: 4, tar_marsh: 7, frost_plateau: 11, ash_peaks: 16,
  ochre_dunes: 20, primordial_canopy: 25, magnolia_vale: 28, permian_basin: 32, mirror_salt: 38,
}

export const BIOMES: Readonly<Record<BiomeId, BiomeDef>> = {
  fern_valley: biome({ id: 'fern_valley', playable: true, unlockExpeditions: 0, events: { track: 3, nest: 2, fossil: 1, encounter: 4 }, weathers: ['clear', 'clear', 'rain', 'rain', 'storm', 'fog'] }),
  amber_canyon: biome({ id: 'amber_canyon', playable: true, unlockExpeditions: 2, events: { track: 2, nest: 1, fossil: 4, encounter: 3 }, weathers: ['clear', 'clear', 'clear', 'ash', 'fog', 'storm'] }),
  // Manglar: mucha lluvia y niebla, nidos entre raíces.
  tar_marsh: biome({ id: 'tar_marsh', playable: true, unlockExpeditions: 12, events: { track: 3, nest: 3, fossil: 1, encounter: 4 }, weathers: ['clear', 'rain', 'rain', 'fog', 'fog', 'storm'] }),
  // Bosque boreal: frío, niebla y auroras de noche; huellas en la escarcha.
  frost_plateau: biome({ id: 'frost_plateau', playable: true, unlockExpeditions: 20, events: { track: 4, nest: 1, fossil: 2, encounter: 4 }, weathers: ['clear', 'clear', 'fog', 'aurora', 'aurora', 'storm'] }),
  // Submarino: sin lluvia ni ceniza; la «niebla» es agua turbia. Muchos encuentros y fósiles de amonites.
  coral_lagoon: biome({ id: 'coral_lagoon', playable: true, unlockExpeditions: 6, events: { track: 1, nest: 2, fossil: 3, encounter: 5 }, weathers: ['clear', 'clear', 'fog'] }),
  // Caldera: ceniza y tormentas eléctricas; muchos fósiles y ámbar en la roca.
  // (L3·27) Sima Geotérmica: caverna de hongos bioluminiscentes y ríos de magma; se abre con la Crónica
  // completa o tras 1 Nueva Reserva (no por expediciones). Sin lluvia: vapor (niebla) y ceniza.
  geothermal_rift: biome({ id: 'geothermal_rift', playable: true, unlockExpeditions: 1e9, events: { track: 2, nest: 1, fossil: 5, encounter: 5 }, weathers: ['clear', 'clear', 'fog', 'fog', 'ash', 'spores'] }),
  ash_peaks: biome({ id: 'ash_peaks', playable: true, unlockExpeditions: 32, events: { track: 2, nest: 1, fossil: 4, encounter: 4 }, weathers: ['clear', 'ash', 'ash', 'storm', 'storm', 'fog'] }),
  // (L4·21) Dunas de Ocre: desierto cretácico de arcos de arenisca; fósiles por todas partes y tormentas de arena.
  ochre_dunes: biome({ id: 'ochre_dunes', playable: true, unlockExpeditions: 48, events: { track: 3, nest: 2, fossil: 5, encounter: 4 }, weathers: ['clear', 'clear', 'sandstorm', 'sandstorm', 'fog'] }),
  // (L4·22) Dosel Primordial: secuoyas gigantes entre la neblina; nidos en altura y esporas luminosas.
  primordial_canopy: biome({ id: 'primordial_canopy', playable: true, unlockExpeditions: 66, events: { track: 3, nest: 4, fossil: 1, encounter: 5 }, weathers: ['clear', 'fog', 'rain', 'spores', 'spores'] }),
  // (L4·ampliación) Valle de las Magnolias: las primeras flores del Cretácico; manadas tranquilas y lluvia suave.
  magnolia_vale: biome({ id: 'magnolia_vale', playable: true, unlockExpeditions: 88, events: { track: 4, nest: 4, fossil: 1, encounter: 4 }, weathers: ['clear', 'clear', 'rain', 'spores', 'aurora'] }),
  // (L4·23) Cuenca del Pérmico: tierras rojas anteriores a los dinosaurios; se abre con 32 expediciones o tras 1 Nueva Reserva.
  permian_basin: biome({ id: 'permian_basin', playable: true, unlockExpeditions: 115, events: { track: 2, nest: 1, fossil: 6, encounter: 5 }, weathers: ['clear', 'mineral', 'mineral', 'fog', 'storm'] }),
  // (L4·ampliación) Salar Espejo: una lámina de agua sobre sal blanca que refleja el cielo.
  mirror_salt: biome({ id: 'mirror_salt', playable: true, unlockExpeditions: 145, events: { track: 5, nest: 1, fossil: 3, encounter: 5 }, weathers: ['clear', 'clear', 'aurora', 'mineral', 'sandstorm'] }),
  // Bosque Dorado: otoño del Cretácico polar, con ginkgos de oro, secuoyas rojizas y lagos entre la bruma.
  golden_grove: biome({ id: 'golden_grove', playable: true, unlockExpeditions: 40, events: { track: 4, nest: 3, fossil: 2, encounter: 4 }, weathers: ['clear', 'clear', 'rain', 'fog', 'fog', 'aurora'] }),
  // Jardín Abisal: praderas de lirios de mar y arrecifes de esponjas de cristal donde apenas llega el sol. Agua clara o turbia.
  twilight_deep: biome({ id: 'twilight_deep', playable: true, unlockExpeditions: 76, events: { track: 1, nest: 1, fossil: 5, encounter: 5 }, weathers: ['clear', 'clear', 'fog'] }),
}

export function isPlayableBiome(v: unknown): v is PlayableBiomeId {
  return typeof v === 'string' && (PLAYABLE_BIOMES as readonly string[]).includes(v)
}
