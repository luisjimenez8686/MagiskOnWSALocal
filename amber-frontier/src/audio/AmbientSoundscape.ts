import { isSea, type BiomeId, type WeatherKind } from '../game/world/biomes'
import type { VocalFamily } from '../game/events/FxEvents'
import type { StudyLevels } from '../game/audio/StudyMix'
import { BED_RMS, BEDS, type Bed, type Call } from './nature'
import { FADE_TAU, NatureLayer, NatureStage, type Beds, type Caller } from './NatureLayer'
import { StudyMixer } from './StudyMixer'

/**
 * Paisaje sonoro: cada lugar suena a lo que tiene. Camas muy suaves (brisa, lluvia, brasas) y, encima,
 * sonidos sueltos en el estéreo: pájaros, ranas, olas, burbujas. Siempre por debajo de la música.
 *
 * AudioContext y volumen propios; se silencia con el mute global y en los descansos del Pomodoro. Los sonidos
 * se hornean al pedirlos por primera vez (uno por llamada) y en silencio el contexto se suspende.
 */
export interface AmbientTarget {
  /** Bioma de la expedición, 'park' en el Modo Parque, o (L5) dentro de la mina y entre los pilares del cielo. */
  biome: Setting
  weather: WeatherKind
  /** (F3·30) De noche callan los pájaros y salen los grillos. */
  night: boolean
  enabled: boolean
  muted: boolean
  volume: number
  /** Descanso del Pomodoro o juego oculto/en pausa: silencio. */
  quiet: boolean
  /** (L5·9) Mesa de ambiente: sus cinco capas y si toca que suenen (en cualquier lugar, también en los descansos). */
  study: StudyLevels
  studyOn: boolean
  /** (L5·9) 1, o el nivel de «Atenuar». */
  duck: number
  /** Solo la callan el silencio general, la pausa y el equipo descansando en la base. */
  still: boolean
  /** (L5·81) Solo Naturaleza: familias de dinosaurios del lugar que se oyen a lo lejos (ninguna si suena la música). */
  far: readonly VocalFamily[]
  /** (L5·80) Con batería: dos camas como mucho y la mitad de sonidos sueltos. */
  light: boolean
}

/** Dónde está el jugador, para el oído. */
export type Setting = BiomeId | 'park' | 'mine' | 'sky'

interface Place { readonly beds: Beds; readonly callers: readonly Caller[] }

const day = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain, when: 'day', fauna: true })
const night = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain, when: 'night', fauna: true })
const any = (call: Call, every: number, gain = 1): Caller => ({ call, every, gain })

const PLACES: Readonly<Record<Setting, Place>> = {
  // Bajo tierra: el aire de la caverna, gotas y algún eco. Arriba: viento abierto y pájaros lejanos.
  mine: { beds: { cavern: 0.9 }, callers: [any('drip', 6, 0.7), any('echo', 11, 0.7)] },
  sky: { beds: { wind: 0.7, leaves: 0.15 }, callers: [any('gust', 15, 0.6), day('whistle', 14, 0.5), day('trill', 24, 0.4), night('owl', 28, 0.4)] },
  park: { beds: { leaves: 0.5, wind: 0.2 }, callers: [day('whistle', 8), day('trill', 15, 0.7), day('dove', 19, 0.9), night('owl', 24, 0.8)] },
  fern_valley: { beds: { leaves: 0.7, wind: 0.2 }, callers: [day('whistle', 7), day('trill', 12, 0.7), day('dove', 17), night('owl', 20, 0.8), night('frog', 12, 0.7)] },
  primordial_canopy: { beds: { leaves: 0.8 }, callers: [day('warble', 7), day('trill', 10, 0.7), day('dove', 15), any('drip', 9, 0.6), night('owl', 16), night('frog', 10, 0.7)] },
  magnolia_vale: { beds: { leaves: 0.5, wind: 0.15 }, callers: [day('warble', 8), day('whistle', 8), day('dove', 14), night('owl', 24, 0.7)] },
  amber_canyon: { beds: { wind: 0.7 }, callers: [any('gust', 18, 0.8), day('whistle', 26, 0.5), night('owl', 24, 0.7)] },
  ochre_dunes: { beds: { wind: 0.75 }, callers: [any('gust', 12), day('whistle', 34, 0.4)] },
  tar_marsh: { beds: { leaves: 0.3, crickets: 0.25 }, callers: [any('bubbles', 9, 0.7), any('drip', 11, 0.6), day('dove', 20, 0.7), { call: 'frog', every: 6, gain: 0.8, fauna: true }, night('owl', 22, 0.8)] },
  golden_grove: { beds: { leaves: 0.75, wind: 0.3 }, callers: [any('gust', 21, 0.5), day('dove', 13), day('warble', 11, 0.8), day('trill', 19, 0.5), night('owl', 17, 0.9)] },
  twilight_deep: { beds: { deep: 1, cavern: 0.25 }, callers: [any('bubbles', 8, 0.6), any('crystal', 14, 0.35), { call: 'song', every: 18, gain: 0.8, fauna: true }] },
  coral_lagoon: { beds: { deep: 1 }, callers: [any('bubbles', 4.5, 0.8), { call: 'song', every: 26, gain: 0.7, fauna: true }] },
  frost_plateau: { beds: { wind: 0.85 }, callers: [any('ice', 15, 0.8), any('crystal', 19, 0.5), any('gust', 22, 0.6)] },
  mirror_salt: { beds: { wind: 0.5 }, callers: [any('crystal', 9, 0.6), any('wave', 13, 0.5)] },
  ash_peaks: { beds: { fire: 0.8, rumble: 0.8, wind: 0.3 }, callers: [any('gust', 20, 0.6)] },
  geothermal_rift: { beds: { rumble: 1, fire: 0.4 }, callers: [any('drip', 5, 0.8), any('bubbles', 8, 0.8)] },
  permian_basin: { beds: { rumble: 0.7, wind: 0.3 }, callers: [any('geyser', 13), any('bubbles', 7, 0.8), { call: 'frog', every: 22, gain: 0.5, fauna: true }] },
}
/** Llamadas que añade el clima. */
const WEATHER_CALLERS: Readonly<Partial<Record<WeatherKind, readonly Caller[]>>> = {
  storm: [any('gust', 9)],
  sandstorm: [any('gust', 5)],
  mineral: [any('gust', 9, 0.8), any('crystal', 14, 0.4)],
  aurora: [any('crystal', 9, 0.6)],
  spores: [any('crystal', 13, 0.4)],
}
/** Cuánto se espacian los animales con cada clima (Infinity = callan). */
const FAUNA: Readonly<Record<WeatherKind, number>> = { clear: 1, rain: 3.5, storm: Infinity, fog: 1.8, ash: 3, aurora: 1.4, sandstorm: Infinity, spores: 1, mineral: 2.5, eclipse: Infinity }

/** Tope de la mezcla (volumen eficaz): se junte lo que se junte, el paisaje no tapa la música. */
const BED_BUDGET = 0.05

export function bedsFor(biome: Setting, weather: WeatherKind, isNight: boolean): Record<Bed, number> {
  const m: Record<Bed, number> = { wind: 0, leaves: 0, rain: 0, rumble: 0, fire: 0, crickets: 0, deep: 0, sea: 0, cavern: 0, ...PLACES[biome].beds }
  // Bajo el agua la lluvia apenas se oye.
  if (biome === 'mine') return m
  const above = biome !== 'park' && biome !== 'sky' && isSea(biome) ? 0.2 : 1
  if (weather === 'rain') {
    m.rain = 0.8 * above
    m.leaves *= 0.4
    m.rumble *= 0.6
    m.fire *= 0.6
  }
  if (weather === 'storm') {
    m.rain = above
    m.wind = Math.max(m.wind, 0.8 * above)
    m.leaves *= 0.3
    // La tormenta tapa lo demás en lugar de sumarse.
    m.rumble *= 0.4
    m.fire *= 0.4
  }
  if (weather === 'ash') m.fire = Math.max(m.fire, 0.4)
  if (weather === 'fog') m.leaves *= 0.5
  if (weather === 'sandstorm') {
    m.wind = Math.max(0.6, above)
    m.deep *= 0.5
    m.rumble *= 0.5
  }
  if (weather === 'mineral') m.wind = Math.max(m.wind, 0.7)
  if (weather === 'eclipse') m.wind = Math.max(m.wind, 0.4)
  if (isNight) {
    m.leaves *= 0.6
    m.wind *= 0.8
    if (m.leaves > 0 && weather !== 'storm' && weather !== 'eclipse') m.crickets = Math.max(m.crickets, weather === 'rain' ? 0.15 : 0.5)
  }
  let power = 0
  for (const b of BEDS) power += (m[b] * BED_RMS[b]) ** 2
  const over = Math.sqrt(power) / BED_BUDGET
  if (over > 1) for (const b of BEDS) m[b] /= over
  return m
}

/** (L5·80) Con batería solo siguen las dos camas que más se oyen. */
export function lightBeds(m: Record<Bed, number>): Record<Bed, number> {
  const loud = [...BEDS].sort((a, b) => m[b] * BED_RMS[b] - m[a] * BED_RMS[a]).slice(0, 2)
  const out = { ...m }
  for (const b of BEDS) if (!loud.includes(b)) out[b] = 0
  return out
}

/** (L5·81) Cada cuánto se oye a alguno a lo lejos (s, entre todos) y con qué fuerza. */
export const FAR = { every: 34, gain: 0.85 } as const
/** Cuantas más familias haya, más espaciada va cada una: siempre se oye a uno y luego un buen rato de nada. */
export function farCallers(families: readonly VocalFamily[], weather: WeatherKind): Caller[] {
  const shy = Math.min(2.5, FAUNA[weather])
  return families.map((f) => ({ call: `far-${f}` as const, every: FAR.every * families.length * shy, gain: FAR.gain, fauna: true }))
}

/** Nivel general: con los ajustes de fábrica el paisaje queda claramente por debajo de la música. */
export const AMBIENT_LEVEL = 0.85
/** Animales y sonidos sueltos de un lugar: cada clima trae los suyos y espacia (o calla) a la fauna. */
function callersFor(biome: Setting, weather: WeatherKind, isNight: boolean): Caller[] {
  if (biome === 'mine') return [...PLACES.mine.callers]
  const shy = FAUNA[weather]
  return [...PLACES[biome].callers, ...(WEATHER_CALLERS[weather] ?? [])]
    .filter((c) => (c.when === undefined || (c.when === 'night') === isNight) && !(c.fauna && shy === Infinity))
    .map((c) => (c.fauna ? { ...c, every: c.every * shy } : c))
}

export class AmbientSoundscape {
  private readonly stage = new NatureStage()
  private readonly place = new NatureLayer(this.stage, FADE_TAU)
  /** (L5·9) La mesa de ambiente comparte el audio y los sonidos ya horneados. */
  private readonly study = new StudyMixer(this.stage)
  private key = 'off'

  /** Llamar a 5 Hz. */
  update(t: AmbientTarget): void {
    const audible = t.enabled && !t.muted && !t.quiet && t.volume > 0
    const key = audible ? `${t.biome}|${t.weather}|${t.night ? 1 : 0}|${t.volume.toFixed(2)}|${t.duck}|${t.light ? 1 : 0}|${t.far.join()}` : 'off'
    if (key !== this.key) {
      this.key = key
      const beds = audible ? bedsFor(t.biome, t.weather, t.night) : null
      const callers = audible ? [...callersFor(t.biome, t.weather, t.night), ...farCallers(t.far, t.weather)] : []
      this.place.set(audible ? t.volume * t.duck * AMBIENT_LEVEL : 0, beds && t.light ? lightBeds(beds) : beds, t.light ? callers.map((c) => ({ ...c, every: c.every * 2 })) : callers)
    }
    if (audible) this.place.tend()
    const mixed = this.study.update(t.studyOn && !t.muted && !t.still, t.study, t.night, t.duck)
    this.stage.rest(!audible && !mixed)
  }

  /** (L5·90) Hasta dónde puede llegar el paisaje, con la mesa de ambiente incluida. */
  set ceiling(v: number) {
    this.stage.ceiling = v
  }

  dispose(): void {
    this.place.clear()
    this.study.clear()
    this.stage.dispose()
  }
}
