import { STUDY_LAYERS, type StudyLayer, type StudyLevels } from '../game/audio/StudyMix'
import { BED_RMS, BEDS, type Bed } from './nature'
import { NatureLayer, type Beds, type Caller, type NatureStage } from './NatureLayer'

/**
 * (L5·9) Mesa de ambiente: suena por encima del lugar y no depende de su volumen. Cada capa son camas en bucle y sonidos sueltos,
 * todos horneados aquí (ningún archivo).
 */
interface Recipe { readonly beds: Beds; readonly callers: readonly Caller[] }

const RECIPES: Readonly<Record<StudyLayer, Recipe>> = {
  // Gotas sobre las hojas, con el follaje que se mueve debajo.
  rain: { beds: { rain: 1, leaves: 0.25 }, callers: [] },
  fire: { beds: { fire: 1 }, callers: [] },
  sea: { beds: { sea: 1 }, callers: [] },
  // Una gruta grande: el hilo de agua del fondo y, de cuando en cuando, una gota que rebota por las paredes.
  cave: { beds: { cavern: 1 }, callers: [{ call: 'echo', every: 5.5, gain: 1 }] },
  // Los animales están lejos: se oyen, no llaman la atención.
  breeze: {
    beds: { leaves: 0.7, wind: 0.4 },
    callers: [
      { call: 'whistle', every: 14, gain: 0.45, when: 'day' }, { call: 'dove', every: 19, gain: 0.5, when: 'day' }, { call: 'warble', every: 23, gain: 0.35, when: 'day' },
      { call: 'owl', every: 21, gain: 0.5, when: 'night' }, { call: 'frog', every: 12, gain: 0.3, when: 'night' },
    ],
  },
}
/** De noche la brisa trae grillos. */
const NIGHT_CRICKETS = 0.3
/** Tope de lo que suman las cinco a tope: se puede poner todo sin que atruene. */
const BUDGET = 0.075

/** Mandos → camas. El oído es logarítmico: a media carrera suena a la mitad, no a tope. */
export function studyBeds(levels: StudyLevels, night: boolean): Beds {
  const power: Beds = {}
  const add = (bed: Bed, v: number): void => {
    power[bed] = (power[bed] ?? 0) + v * v
  }
  STUDY_LAYERS.forEach((id, i) => {
    const k = (levels[i] ?? 0) ** 1.6
    if (k <= 0) return
    for (const bed of BEDS) {
      const v = RECIPES[id].beds[bed] ?? 0
      if (v > 0) add(bed, v * k)
    }
    if (id === 'breeze' && night) add('crickets', NIGHT_CRICKETS * k)
  })
  let sum = 0
  for (const bed of BEDS) sum += (power[bed] ?? 0) * BED_RMS[bed] ** 2
  const over = Math.max(1, Math.sqrt(sum) / BUDGET)
  const out: Beds = {}
  for (const bed of BEDS) {
    const p = power[bed]
    if (p !== undefined) out[bed] = Math.sqrt(p) / over
  }
  return out
}

export function studyCallers(levels: StudyLevels, night: boolean): Caller[] {
  return STUDY_LAYERS.flatMap((id, i) => {
    const k = (levels[i] ?? 0) ** 1.6
    return k <= 0 ? [] : RECIPES[id].callers.filter((c) => c.when === undefined || (c.when === 'night') === night).map((c) => ({ ...c, gain: c.gain * k }))
  })
}

export class StudyMixer {
  private readonly layer: NatureLayer
  private key = 'off'

  constructor(stage: NatureStage) {
    this.layer = new NatureLayer(stage, 0.6)
  }

  /** ~5 veces por segundo. `duck`: 1 o el nivel de la atenuación. Devuelve si se oye algo. */
  update(on: boolean, levels: StudyLevels, night: boolean, duck: number): boolean {
    const play = on && levels.some((v) => v > 0)
    const key = play ? `${levels.map((v) => v.toFixed(2)).join('|')}|${night ? 1 : 0}|${duck}` : 'off'
    if (key !== this.key) {
      this.key = key
      this.layer.set(play ? duck : 0, play ? studyBeds(levels, night) : {}, play ? studyCallers(levels, night) : [])
    }
    this.layer.tend()
    return play
  }

  clear(): void {
    this.layer.clear()
    this.key = 'off'
  }
}
