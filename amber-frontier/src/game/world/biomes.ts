import { t, type TranslationKey } from '../../i18n'

/**
 * Biomas de expedición: los 6 son jugables (F3·23). Los ids se conservan por compatibilidad con el
 * guardado; los nombres visibles son Valle de Helechos, Cañón de Ámbar, Pantano del Manglar
 * (`tar_marsh`), Bosque Boreal Cretácico (`frost_plateau`), Costa del Mar Interior (`coral_lagoon`,
 * submarina) y Caldera Volcánica (`ash_peaks`).
 */
export const BIOME_IDS = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks', 'geothermal_rift'] as const
export type BiomeId = (typeof BIOME_IDS)[number]
/**
 * (L3·27) Los 6 biomas del archipiélago (sin la Sima Geotérmica secreta): cartografía, Crónica,
 * sectores sembrados y migraciones solo usan estos.
 */
export const BASE_BIOMES = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks'] as const satisfies readonly BiomeId[]
export type BaseBiomeId = (typeof BASE_BIOMES)[number]
/** (L3·27) 7.º bioma secreto de endgame. */
export const RIFT: BiomeId = 'geothermal_rift'
export const PLAYABLE_BIOMES = BIOME_IDS
export type PlayableBiomeId = (typeof PLAYABLE_BIOMES)[number]

/** (F3·26) Soleado, Lluvia Tropical, Tormenta Eléctrica, Niebla Densa, Ceniza Volcánica, Aurora Boreal. */
export type WeatherKind = 'clear' | 'rain' | 'storm' | 'fog' | 'ash' | 'aurora'
export const WEATHER_KINDS: readonly WeatherKind[] = ['clear', 'rain', 'storm', 'fog', 'ash', 'aurora']
/** Color del aviso de cada clima. */
export const WEATHER_COLOR: Readonly<Record<WeatherKind, string>> = {
  clear: '#facc15', rain: '#38bdf8', storm: '#a78bfa', fog: '#cbd5e1', ash: '#a8a29e', aurora: '#34d399',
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
  const n = `biome.${d.id}.name` as TranslationKey
  const b = `biome.${d.id}.blurb` as TranslationKey
  return { ...d, get name() { return t(n) }, get blurb() { return t(b) } }
}

export const BIOMES: Readonly<Record<BiomeId, BiomeDef>> = {
  fern_valley: biome({ id: 'fern_valley', playable: true, unlockExpeditions: 0, events: { track: 3, nest: 2, fossil: 1, encounter: 4 }, weathers: ['clear', 'clear', 'rain', 'rain', 'storm', 'fog'] }),
  amber_canyon: biome({ id: 'amber_canyon', playable: true, unlockExpeditions: 1, events: { track: 2, nest: 1, fossil: 4, encounter: 3 }, weathers: ['clear', 'clear', 'clear', 'ash', 'fog', 'storm'] }),
  // Manglar: mucha lluvia y niebla, nidos entre raíces.
  tar_marsh: biome({ id: 'tar_marsh', playable: true, unlockExpeditions: 7, events: { track: 3, nest: 3, fossil: 1, encounter: 4 }, weathers: ['clear', 'rain', 'rain', 'fog', 'fog', 'storm'] }),
  // Bosque boreal: frío, niebla y auroras de noche; huellas en la escarcha.
  frost_plateau: biome({ id: 'frost_plateau', playable: true, unlockExpeditions: 11, events: { track: 4, nest: 1, fossil: 2, encounter: 4 }, weathers: ['clear', 'clear', 'fog', 'aurora', 'aurora', 'storm'] }),
  // Submarino: sin lluvia ni ceniza; la «niebla» es agua turbia. Muchos encuentros y fósiles de amonites.
  coral_lagoon: biome({ id: 'coral_lagoon', playable: true, unlockExpeditions: 4, events: { track: 1, nest: 2, fossil: 3, encounter: 5 }, weathers: ['clear', 'clear', 'fog'] }),
  // Caldera: ceniza y tormentas eléctricas; muchos fósiles y ámbar en la roca.
  // (L3·27) Sima Geotérmica: caverna de hongos bioluminiscentes y ríos de magma; se abre con la Crónica
  // completa o tras 1 Nueva Reserva (no por expediciones). Sin lluvia: vapor (niebla) y ceniza.
  geothermal_rift: biome({ id: 'geothermal_rift', playable: true, unlockExpeditions: 1e9, events: { track: 2, nest: 1, fossil: 5, encounter: 5 }, weathers: ['clear', 'clear', 'fog', 'fog', 'ash'] }),
  ash_peaks: biome({ id: 'ash_peaks', playable: true, unlockExpeditions: 16, events: { track: 2, nest: 1, fossil: 4, encounter: 4 }, weathers: ['clear', 'ash', 'ash', 'storm', 'storm', 'fog'] }),
}

export function isPlayableBiome(v: unknown): v is PlayableBiomeId {
  return typeof v === 'string' && (PLAYABLE_BIOMES as readonly string[]).includes(v)
}
