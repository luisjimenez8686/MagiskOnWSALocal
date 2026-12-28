import { STRIP } from './config'
import { PHOTO_MOMENTS, type PhotoMoment } from './AlbumSystem'
import { asRec, posInt } from './ExpeditionSystem'
import { isSpeciesId, RARITIES, SPECIES, type SpeciesId } from './speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId, type WeatherKind } from './world/biomes'
import type { DayPhase } from './world/DayNightSystem'

/**
 * (L5·57) Tira de Safari: el Álbum recuerda cómo fueron los mejores retratos de tres estrellas (quién, dónde, con qué luz y qué tiempo)
 * para volver a dibujarlos en una tira de cuatro. No se guarda ninguna imagen. Lógica pura.
 */
export interface SafariShot {
  species: SpeciesId
  rare: boolean
  biome: PlayableBiomeId
  phase: DayPhase
  weather: WeatherKind
  moment: PhotoMoment
  /** Cuándo se hizo (ms). */
  at: number
}

const PHASES: readonly DayPhase[] = ['dawn', 'day', 'dusk', 'night']
const WEATHERS: readonly WeatherKind[] = ['clear', 'rain', 'storm', 'fog', 'ash', 'aurora', 'sandstorm', 'spores', 'mineral', 'eclipse']

/** Lo vistoso que es un retrato: la rareza del animal, lo que hacía, la luz y el tiempo. */
export function shotScore(s: SafariShot): number {
  const act = s.moment === 'idle' ? 0 : s.moment === 'eat' ? 1 : 2
  const light = s.phase === 'dawn' || s.phase === 'dusk' ? 1 : 0
  return RARITIES.indexOf(SPECIES[s.species].rarity) * 2 + (s.rare ? 3 : 0) + act + light + (s.weather === 'clear' ? 0 : 1)
}

/** Guarda un retrato si mejora lo que hay: uno por especie y, sin sitio, fuera el menos vistoso (a igualdad, el más antiguo). */
export function keepShot(list: SafariShot[], shot: SafariShot): boolean {
  const same = list.findIndex((s) => s.species === shot.species)
  const old = list[same]
  if (old) {
    if (shotScore(old) > shotScore(shot)) return false
    list.splice(same, 1)
  }
  list.push(shot)
  if (list.length <= STRIP.keep) return true
  let worst = 0
  list.forEach((s, i) => {
    const w = list[worst]
    if (w && shotScore(s) < shotScore(w)) worst = i
  })
  return list.splice(worst, 1)[0] !== shot
}

/** Los cuatro que entran en la tira: los elegidos y, si faltan, los más vistosos de los demás. En orden de fecha. */
export function stripShots(list: readonly SafariShot[], picked: readonly SpeciesId[]): SafariShot[] {
  const own = picked.map((id) => list.find((s) => s.species === id)).filter((s): s is SafariShot => s !== undefined)
  const rest = list.filter((s) => !own.includes(s)).sort((a, b) => shotScore(b) - shotScore(a) || b.at - a.at)
  return [...own, ...rest].slice(0, STRIP.pick).sort((a, b) => a.at - b.at)
}

export function parseShots(v: unknown): SafariShot[] {
  const out: SafariShot[] = []
  if (!Array.isArray(v)) return out
  for (const raw of v.slice(0, STRIP.keep * 2)) {
    const o = asRec(raw)
    const species = o['species']
    const biome = PLAYABLE_BIOMES.find((b) => b === o['biome'])
    const phase = PHASES.find((p) => p === o['phase'])
    const weather = WEATHERS.find((k) => k === o['weather'])
    const moment = PHOTO_MOMENTS.find((k) => k === o['moment'])
    if (!isSpeciesId(species) || !biome || !phase || !weather || !moment) continue
    if (out.length >= STRIP.keep || out.some((s) => s.species === species)) continue
    out.push({ species, rare: o['rare'] === true, biome, phase, weather, moment, at: posInt(o['at'], 0, 0, 8.64e15) })
  }
  return out
}
