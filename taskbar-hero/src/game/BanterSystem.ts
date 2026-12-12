import type { TranslationKey } from '../i18n'
import type { BiomeId } from './world/BiomeSystem'
import type { WeatherKind } from './world/WeatherSystem'

/**
 * Charlas del trío: cada 4–7 min (desactivable) un héroe del grupo suelta una frase de una línea
 * durante 4 s que reacciona al bioma, el clima, la hora real, una racha alta o a equipar un
 * Mítico/Celestial. Las frases salen de un catálogo fijo (claves i18n): nada se asigna por frame.
 * Lógica pura.
 */
export const BANTER = {
  minGap: 240,
  maxGap: 420,
  duration: 4,
  /** Racha (días) a partir de la que se comenta. */
  streakDays: 7,
} as const

export type BanterBiome = BiomeId | 'void'

const BIOME_LINES: Readonly<Record<BanterBiome, readonly TranslationKey[]>> = {
  forest: ['banter.forest.1', 'banter.forest.2'],
  catacombs: ['banter.catacombs.1', 'banter.catacombs.2'],
  volcano: ['banter.volcano.1', 'banter.volcano.2'],
  tundra: ['banter.tundra.1', 'banter.tundra.2'],
  coast: ['banter.coast.1', 'banter.coast.2'],
  astral: ['banter.astral.1', 'banter.astral.2'],
  void: ['banter.void.1', 'banter.void.2'],
}
const WEATHER_LINES: Readonly<Partial<Record<WeatherKind, TranslationKey>>> = {
  storm: 'banter.weather.storm',
  fog: 'banter.weather.fog',
  ash: 'banter.weather.ash',
  blizzard: 'banter.weather.blizzard',
}
const HOUR_LINES: readonly TranslationKey[] = ['banter.hour.morning', 'banter.hour.afternoon', 'banter.hour.night']
const STREAK_LINES: readonly TranslationKey[] = ['banter.streak.1', 'banter.streak.2']
const MYTHIC_LINES: readonly TranslationKey[] = ['banter.mythic.1', 'banter.mythic.2']

export interface BanterContext {
  biome: BanterBiome
  weather: WeatherKind
  hour: number
  streakDays: number
  /** Se acaba de equipar un Mítico/Celestial. */
  mythicEquipped: boolean
}

export interface BanterLine {
  key: TranslationKey
  /** 0 = líder; 1.. = acompañantes en fila. */
  speaker: number
  left: number
}

function pick<T>(list: readonly T[], rng: () => number): T | undefined {
  return list[Math.floor(rng() * list.length)]
}

export function nextBanterGap(rng: () => number): number {
  return BANTER.minGap + rng() * (BANTER.maxGap - BANTER.minGap)
}

/** Elige la frase según el contexto (el Mítico recién equipado tiene prioridad). */
export function pickBanter(c: BanterContext, partySize: number, rng: () => number): BanterLine | null {
  let key: TranslationKey | undefined
  if (c.mythicEquipped) key = pick(MYTHIC_LINES, rng)
  else {
    const pool: TranslationKey[] = []
    const biome = BIOME_LINES[c.biome]
    pool.push(...biome)
    const w = WEATHER_LINES[c.weather]
    if (w) pool.push(w, w)
    const hourKey = HOUR_LINES[c.hour < 12 ? 0 : c.hour < 19 ? 1 : 2]
    if (hourKey) pool.push(hourKey)
    if (c.streakDays >= BANTER.streakDays) pool.push(...STREAK_LINES)
    key = pick(pool, rng)
  }
  if (!key) return null
  return { key, speaker: Math.floor(rng() * Math.max(1, partySize)), left: BANTER.duration }
}
