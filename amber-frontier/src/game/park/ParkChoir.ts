import { PARK_CHOIR } from '../config'
import type { ChoirPart } from '../events/FxEvents'
import type { ParkSystem, ParkWalker } from '../ParkSystem'
import { AMPHIBIOUS, SPECIES, vocalFamily, type SpeciesId } from '../speciesCatalog'
import { randRange, type Rng } from '../types'
import type { DayPhase } from '../world/DayNightSystem'

/** Un turno del coro: quién canta, qué y a qué lado de la pantalla se oye (−1 izquierda … 1 derecha). */
export interface ChoirNote {
  part: ChoirPart
  species: SpeciesId
  pan: number
}

/** Cada turno: segundos tras el anterior, quién (0 = el que llama, 1 = el que contesta) y qué canta. */
interface Turn { readonly after: number; readonly who: 0 | 1; readonly part: ChoirPart }
const DUET: readonly Turn[] = [
  { after: 0, who: 0, part: 'duskCall' },
  { after: 2.3, who: 1, part: 'duskAnswer' },
  // El dúo de verdad: la segunda vez cantan casi a la vez, una voz sobre la otra.
  { after: 3, who: 0, part: 'duskCall' },
  { after: 0.35, who: 1, part: 'duskAnswer' },
]
const RAIN: readonly Turn[] = [
  { after: 0, who: 0, part: 'rainCall' },
  { after: 1.5, who: 1, part: 'rainAnswer' },
]

/** Ocupado de verdad: no se le interrumpe para cantar. */
const BUSY: ReadonlySet<ParkWalker['act']> = new Set<ParkWalker['act']>(['sleep', 'butt', 'pack', 'leap', 'dive', 'shelter', 'chase', 'ride', 'perch', 'circle', 'greet', 'feast', 'lead', 'follow'])
export const canSing = (w: ParkWalker): boolean => !w.out && !w.crib && !w.baby && w.tucked === 0 && w.care === 'none' && !BUSY.has(w.act)

/** Hadrosaurios y parientes con cuerpo de trompa: los pequeños corredores no llegan a esas notas. */
export const trumpets = (id: SpeciesId): boolean => vocalFamily(id) === 'hadrosaur' && SPECIES[id].size !== 'small'

/**
 * (L5·84) Los coros del Parque. Al atardecer, dos hadrosaurios se llaman de recinto a recinto y acaban a dúo; con lluvia, los
 * anfibios y semiacuáticos se contestan un momento. Aquí se decide quién canta y cuándo: la voz la pone `SoundSystem`, siempre por
 * debajo del techo de oficina. Usa su propio azar: no mueve nada más del Parque.
 */
export class ParkChoir {
  private wait: number = PARK_CHOIR.first
  private turn = 0
  private left = 0
  private score: readonly Turn[] | null = null
  private readonly pair: (ParkWalker | null)[] = [null, null]
  private readonly note: ChoirNote = { part: 'duskCall', species: 'parasaurolophus', pan: 0 }

  constructor(private readonly rng: Rng) {}

  /** Hay un coro en marcha: las voces sueltas esperan. */
  get singing(): boolean {
    return this.score !== null
  }

  /** Lo que canta a esta hora, si es que canta alguien. La lluvia manda sobre el atardecer. */
  static scoreFor(phase: DayPhase, raining: boolean): 'dusk' | 'rain' | null {
    return raining ? 'rain' : phase === 'dusk' ? 'dusk' : null
  }

  stop(): void {
    this.score = null
    this.wait = Math.max(this.wait, PARK_CHOIR.first)
  }

  /** Devuelve el turno que toca en este paso (el objeto se reutiliza), o null. */
  update(dt: number, park: ParkSystem, phase: DayPhase, raining: boolean): ChoirNote | null {
    if (this.score !== null) return this.advance(dt, park)
    const kind = ParkChoir.scoreFor(phase, raining)
    if (kind === null) {
      // El primero de la tarde (o del chaparrón) no se hace esperar.
      this.wait = Math.min(this.wait, PARK_CHOIR.first)
      return null
    }
    this.wait -= dt
    if (this.wait > 0) return null
    if (!this.cast(park, kind)) {
      this.wait = PARK_CHOIR.retry
      return null
    }
    const [lo, hi] = kind === 'dusk' ? PARK_CHOIR.duskEvery : PARK_CHOIR.rainEvery
    this.wait = randRange(this.rng, lo, hi)
    this.score = kind === 'dusk' ? DUET : RAIN
    this.turn = 0
    this.left = 0
    return this.advance(0, park)
  }

  /** Dos voces: la más cercana al centro de la vista y, a poder ser, la contesta alguien de otro recinto. */
  private cast(park: ParkSystem, kind: 'dusk' | 'rain'): boolean {
    const mid = park.camera.x + park.width / 2
    let first: ParkWalker | null = null
    let other: ParkWalker | null = null
    const far = (w: ParkWalker): number => Math.abs(w.x - mid)
    const fits = (w: ParkWalker): boolean => canSing(w) && (kind === 'dusk' ? trumpets(w.species) : AMPHIBIOUS.has(w.species))
    for (const w of park.walkers) if (fits(w) && (first === null || far(w) < far(first))) first = w
    if (first === null) return false
    const lead: ParkWalker = first
    const cost = (w: ParkWalker): number => far(w) + (w.species === lead.species ? PARK_CHOIR.sameHome : 0)
    for (const w of park.walkers) if (w !== lead && fits(w) && (other === null || cost(w) < cost(other))) other = w
    // Un trompeteo a dúo necesita dos; bajo la lluvia, uno solo también canta.
    if (other === null && kind === 'dusk') return false
    this.pair[0] = lead
    this.pair[1] = other
    return true
  }

  private advance(dt: number, park: ParkSystem): ChoirNote | null {
    this.left -= dt
    const t = this.score?.[this.turn]
    if (!t) {
      if (this.left <= 0) this.score = null
      return null
    }
    if (this.left > 0) return null
    this.turn++
    const next = this.score?.[this.turn]
    this.left = next ? next.after : PARK_CHOIR.hush
    const w = this.pair[t.who]
    if (!w || !canSing(w)) return null
    // Levanta la cabeza y llama hacia el otro.
    const to = this.pair[1 - t.who]
    if (to && Math.abs(to.x - w.x) > 4) w.dir = to.x > w.x ? 1 : -1
    w.act = 'none'
    w.pose = 'roar'
    w.goal = NaN
    w.timer = PARK_CHOIR.pose
    if (this.turn <= 2) park.say(w, 'note', PARK_CHOIR.pose + 0.6)
    const { note } = this
    note.part = t.part
    note.species = w.species
    note.pan = Math.max(-PARK_CHOIR.pan, Math.min(PARK_CHOIR.pan, ((w.x - park.camera.x) / park.width) * 2 - 1))
    return note
  }
}
