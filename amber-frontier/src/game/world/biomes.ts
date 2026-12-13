import { t, type TranslationKey } from '../../i18n'

/**
 * Biomas de expedición. Hay 3 jugables (Valle, Cañón y la Laguna de Coral, submarina); la tabla
 * admite 6 (los 3 restantes están declarados como "próximamente" para que el Mapa, el render y el guardado no cambien al añadirlos).
 */
export const BIOME_IDS = ['fern_valley', 'amber_canyon', 'tar_marsh', 'frost_plateau', 'coral_lagoon', 'ash_peaks'] as const
export type BiomeId = (typeof BIOME_IDS)[number]
export const PLAYABLE_BIOMES = ['fern_valley', 'amber_canyon', 'coral_lagoon'] as const
export type PlayableBiomeId = (typeof PLAYABLE_BIOMES)[number]

export type WeatherKind = 'clear' | 'rain' | 'fog' | 'ash'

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

const SOON = { track: 1, nest: 1, fossil: 1, encounter: 1 } as const

export const BIOMES: Readonly<Record<BiomeId, BiomeDef>> = {
  fern_valley: biome({ id: 'fern_valley', playable: true, unlockExpeditions: 0, events: { track: 3, nest: 2, fossil: 1, encounter: 4 }, weathers: ['clear', 'clear', 'rain', 'fog'] }),
  amber_canyon: biome({ id: 'amber_canyon', playable: true, unlockExpeditions: 1, events: { track: 2, nest: 1, fossil: 4, encounter: 3 }, weathers: ['clear', 'clear', 'ash', 'fog'] }),
  tar_marsh: biome({ id: 'tar_marsh', playable: false, unlockExpeditions: 999, events: SOON, weathers: ['clear'] }),
  frost_plateau: biome({ id: 'frost_plateau', playable: false, unlockExpeditions: 999, events: SOON, weathers: ['clear'] }),
  // Submarino: sin lluvia ni ceniza; la «niebla» es agua turbia. Muchos encuentros y fósiles de amonites.
  coral_lagoon: biome({ id: 'coral_lagoon', playable: true, unlockExpeditions: 4, events: { track: 1, nest: 2, fossil: 3, encounter: 5 }, weathers: ['clear', 'clear', 'fog'] }),
  ash_peaks: biome({ id: 'ash_peaks', playable: false, unlockExpeditions: 999, events: SOON, weathers: ['clear'] }),
}

export function isPlayableBiome(v: unknown): v is PlayableBiomeId {
  return typeof v === 'string' && (PLAYABLE_BIOMES as readonly string[]).includes(v)
}
