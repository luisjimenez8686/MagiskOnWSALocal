import { INCUBATOR, LAB, LINEAGE, MORPHS } from './config'
import { parsePair, type Pair } from './park/Lineage'
import { asRec, posInt } from './ExpeditionSystem'
import { MAX_EXTRA_EGGS } from './sanctuary/Boons'
import { isSpeciesId, perSpecies, SPECIES, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import type { Rng } from './types'

/**
 * Laboratorio de Incubación. El ADN reunido en expedición prepara huevos; los huevos (y los Huevos
 * de Ámbar hallados enteros) se incuban siempre: a ritmo completo con actividad reciente en el PC o un
 * Pomodoro en curso, y a la mitad sin nadie delante, también con el juego cerrado.
 * Completar un Pomodoro da un impulso fuerte y una probabilidad de variante de color rara.
 */
export interface Egg {
  species: SpeciesId
  /** Segundos acumulados, contados a ritmo completo. */
  progress: number
  /** Variante de color rara ya asegurada (Pomodoro). */
  rare: boolean
  /** Hallado entero en un nido o fósil (no gastó ADN). */
  amber: boolean
  /** (L3·11) Preparado con Catalizador de Morfo. */
  catalyst: boolean
  /** (L4·51) Nacerá con el morfo mítico (Pomodoro con mucha suerte o Catalizador Supremo). */
  crystal: boolean
  /** (L5·4) Cría dirigida: sus dos progenitores (null = huevo corriente). */
  pair: Pair | null
}

export interface IncubatorState {
  dna: Record<SpeciesId, number>
  /** El primero se incuba; el resto espera. */
  queue: Egg[]
  hatched: number
  rareHatched: number
  focusSeconds: number
}

export type IncubatorOutcome =
  | { type: 'hatched'; species: SpeciesId; rare: boolean; catalyst: boolean; crystal: boolean; pair: Pair | null }
  | { type: 'rareSecured'; species: SpeciesId }
  | { type: 'crystalSecured'; species: SpeciesId }

export function newIncubatorState(): IncubatorState {
  return {
    dna: perSpecies(() => 0),
    queue: [],
    hatched: 0,
    rareHatched: 0,
    focusSeconds: 0,
  }
}

export function eggSeconds(id: SpeciesId): number {
  return SPECIES[id].incubationMinutes * 60
}

export class IncubatorSystem {
  private readonly out: IncubatorOutcome[] = []
  private gained = 0
  /** ¿Avanzó en el último paso? (el render hace latir el huevo más deprisa). */
  focusing = false
  /** Segundos de incubación por segundo de reloj en el último paso (para decir cuánto falta). */
  rate = 1
  /** (L3·12/16/9) Multiplicador de velocidad: Cámara Climática, inclusiones y esqueleto (lo fija GameWorld). */
  speedMult = 1
  /** (L4·54) ¿Tiene esa especie el rasgo Incubación Rápida? (lo fija GameWorld). */
  quick: (id: SpeciesId) => boolean = () => false
  /** (L4·71 y 78) Huecos extra de la cola: Cápsulas Criogénicas e hitos de presupuesto (los fija GameWorld). */
  extraSlots = 0

  constructor(public state: IncubatorState, private readonly rng: Rng) {}

  get current(): Egg | null {
    return this.state.queue[0] ?? null
  }

  /** Segundos a ritmo completo que pide un huevo de esa especie, con su rasgo. El primero de la partida es corto. */
  eggTime(id: SpeciesId): number {
    const s = this.state.hatched === 0 ? Math.min(eggSeconds(id), INCUBATOR.firstEggMinutes * 60) : eggSeconds(id)
    return s * (this.quick(id) ? 1 - LAB.quickHatch : 1)
  }

  /** Fracción incubada del huevo actual (0..1). */
  get currentRatio(): number {
    const e = this.current
    return e ? Math.min(1, e.progress / this.eggTime(e.species)) : 0
  }

  addDna(id: SpeciesId, amount: number): void {
    const n = Math.max(0, Math.round(amount))
    this.state.dna[id] = Math.min(99999, this.state.dna[id] + n)
    this.gained += n
    if (n > 0) this.sampled?.(id, n)
  }

  /** Avisa de cada muestra que entra (quien lleva la cuenta de la salida). */
  sampled: ((id: SpeciesId, n: number) => void) | null = null

  /** Se pierden muestras por el camino. */
  spoil(id: SpeciesId, n: number): void {
    this.state.dna[id] = Math.max(0, this.state.dna[id] - Math.max(0, Math.floor(n)))
  }

  /** (L4·80) ADN recogido desde la última vez que se preguntó. */
  takeGained(): number {
    const n = this.gained
    this.gained = 0
    return n
  }

  /** Huevos que caben, contando el que se incuba. */
  get queueMax(): number {
    return INCUBATOR.queueMax + this.extraSlots
  }

  get queueFull(): boolean {
    return this.state.queue.length >= this.queueMax
  }

  canPrepare(id: SpeciesId): boolean {
    return !this.queueFull && this.state.dna[id] >= SPECIES[id].dnaForEgg
  }

  /** Prepara un huevo gastando ADN. */
  prepare(id: SpeciesId, catalyst = false): boolean {
    if (!this.canPrepare(id)) return false
    this.state.dna[id] -= SPECIES[id].dnaForEgg
    this.state.queue.push({ species: id, progress: 0, rare: false, amber: false, catalyst, crystal: false, pair: null })
    return true
  }

  /** (L5·4) ADN de un huevo de cría dirigida. */
  static breedDna(id: SpeciesId): number {
    return Math.ceil(SPECIES[id].dnaForEgg * LINEAGE.dna)
  }

  /** ¿Hay ya un huevo de cría dirigida de esa especie en la cola? */
  bredQueued(id: SpeciesId): boolean {
    return this.state.queue.some((e) => e.species === id && e.pair !== null)
  }

  /** (L5·4) Huevo de una pareja elegida: cuesta más ADN y solo hay uno por especie a la vez. */
  prepareBred(id: SpeciesId, pair: Pair): boolean {
    const dna = IncubatorSystem.breedDna(id)
    if (this.queueFull || this.bredQueued(id) || this.state.dna[id] < dna) return false
    this.state.dna[id] -= dna
    this.state.queue.push({ species: id, progress: 0, rare: false, amber: false, catalyst: false, crystal: false, pair })
    return true
  }

  /** Huevo de Ámbar hallado entero. Si la cola está llena, se convierte en ADN (nunca se pierde). */
  addAmberEgg(id: SpeciesId): boolean {
    if (this.queueFull) {
      this.addDna(id, Math.ceil(SPECIES[id].dnaForEgg / 2))
      return false
    }
    this.state.queue.push({ species: id, progress: 0, rare: false, amber: true, catalyst: false, crystal: false, pair: null })
    return true
  }

  /** (L2·38) Empujón al huevo actual (fracción de su tiempo total). */
  boost(fraction: number): readonly IncubatorOutcome[] {
    this.out.length = 0
    const e = this.current
    if (!e) return this.out
    e.progress += this.eggTime(e.species) * fraction
    this.checkHatch()
    return this.out
  }

  /** Pomodoro completado: +35 % al huevo actual ((L5·72) más en una serie) y 25 % de variante rara. */
  pomodoroCompleted(boost: number = INCUBATOR.pomodoroBoost): readonly IncubatorOutcome[] {
    this.out.length = 0
    const e = this.current
    if (!e) return this.out
    e.progress += this.eggTime(e.species) * boost
    if (!e.rare && this.rng() < INCUBATOR.pomodoroRareChance) {
      e.rare = true
      this.out.push({ type: 'rareSecured', species: e.species })
    }
    if (!e.crystal && this.rng() < MORPHS.crystalChance) {
      e.crystal = true
      this.out.push({ type: 'crystalSecured', species: e.species })
    }
    this.checkHatch()
    return this.out
  }

  /**
   * Avanza `dt` s. `focused`: hubo actividad reciente o hay un Pomodoro en curso (sin eso, a ritmo de reposo).
   * `paleoPower`: contribución del Paleontólogo (acelera la incubación).
   */
  update(dt: number, focused: boolean, paleoPower: number): readonly IncubatorOutcome[] {
    this.out.length = 0
    this.focusing = focused && this.current !== null
    this.rate = (focused ? INCUBATOR.focusRate : INCUBATOR.restRate) * (1 + (paleoPower - 1) * 0.5) * this.speedMult
    if (focused) this.state.focusSeconds += dt
    const e = this.current
    if (!e) return this.out
    e.progress += dt * this.rate
    this.checkHatch()
    return this.out
  }

  /** Los huevos no esperan a nadie: `seconds` de ausencia a ritmo de reposo. Nacen todos los que hayan llegado. */
  rest(seconds: number, paleoPower: number): readonly IncubatorOutcome[] {
    this.out.length = 0
    const e = this.current
    if (!e) return this.out
    e.progress += seconds * INCUBATOR.restRate * (1 + (paleoPower - 1) * 0.5) * this.speedMult
    while (this.checkHatch());
    return this.out
  }

  private checkHatch(): boolean {
    const e = this.current
    if (!e) return false
    const spare = e.progress - this.eggTime(e.species)
    if (spare < 0) return false
    this.state.queue.shift()
    const rare = e.rare || this.rng() < INCUBATOR.baseRareChance
    this.state.hatched++
    if (rare) this.state.rareHatched++
    this.out.push({ type: 'hatched', species: e.species, rare, catalyst: e.catalyst, crystal: e.crystal, pair: e.pair })
    // El sobrante pasa al siguiente huevo (un Pomodoro largo no se desperdicia).
    const next = this.current
    if (next) next.progress += spare
    return true
  }
}

/** `scale`: por cuánto se multiplica lo incubado en un guardado de cuando los huevos tardaban menos. */
export function parseIncubator(v: unknown, scale = 1): IncubatorState {
  const base = newIncubatorState()
  const o = asRec(v)
  const dna = asRec(o['dna'])
  for (const id of SPECIES_IDS) base.dna[id] = posInt(dna[id], 0, 0, 99999)
  if (Array.isArray(o['queue'])) {
    for (const raw of o['queue'].slice(0, INCUBATOR.queueMax + MAX_EXTRA_EGGS)) {
      const e = asRec(raw)
      const species = e['species']
      if (!isSpeciesId(species)) continue
      const progress = typeof e['progress'] === 'number' && Number.isFinite(e['progress']) ? Math.max(0, e['progress']) * scale : 0
      base.queue.push({ species, progress: Math.min(progress, eggSeconds(species)), rare: e['rare'] === true, amber: e['amber'] === true, catalyst: e['catalyst'] === true, crystal: e['crystal'] === true, pair: parsePair(e['pair']) })
    }
  }
  base.hatched = posInt(o['hatched'], 0, 0, 1e9)
  base.rareHatched = posInt(o['rareHatched'], 0, 0, 1e9)
  base.focusSeconds = typeof o['focusSeconds'] === 'number' && Number.isFinite(o['focusSeconds']) ? Math.max(0, o['focusSeconds']) : 0
  return base
}
