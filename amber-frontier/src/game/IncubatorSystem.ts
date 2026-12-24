import { INCUBATOR, LAB, MORPHS } from './config'
import { asRec, posInt } from './ExpeditionSystem'
import { MAX_EXTRA_EGGS } from './sanctuary/Boons'
import { isSpeciesId, perSpecies, SPECIES, SPECIES_IDS, type SpeciesId } from './speciesCatalog'
import type { Rng } from './types'

/**
 * Laboratorio de Incubación. El ADN reunido en expedición prepara huevos; los huevos (y los Huevos
 * de Ámbar hallados enteros) se incuban SOLO con enfoque real: cada segundo con actividad reciente
 * en el PC o con un Pomodoro en curso. Sin enfoque, la incubadora espera (nunca retrocede).
 * Completar un Pomodoro da un impulso fuerte y una probabilidad de variante de color rara.
 */
export interface Egg {
  species: SpeciesId
  /** Segundos de enfoque acumulados. */
  progress: number
  /** Variante de color rara ya asegurada (Pomodoro). */
  rare: boolean
  /** Hallado entero en un nido o fósil (no gastó ADN). */
  amber: boolean
  /** (L3·11) Preparado con Catalizador de Morfo. */
  catalyst: boolean
  /** (L4·51) Nacerá con el morfo mítico (Pomodoro con mucha suerte o Catalizador Supremo). */
  crystal: boolean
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
  | { type: 'hatched'; species: SpeciesId; rare: boolean; catalyst: boolean; crystal: boolean }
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
  /** ¿Avanzó en el último paso? (el render hace latir el huevo más deprisa). */
  focusing = false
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

  /** Segundos de enfoque que pide un huevo de esa especie, con su rasgo. */
  eggTime(id: SpeciesId): number {
    return eggSeconds(id) * (this.quick(id) ? 1 - LAB.quickHatch : 1)
  }

  /** Fracción incubada del huevo actual (0..1). */
  get currentRatio(): number {
    const e = this.current
    return e ? Math.min(1, e.progress / this.eggTime(e.species)) : 0
  }

  addDna(id: SpeciesId, amount: number): void {
    this.state.dna[id] = Math.min(99999, this.state.dna[id] + Math.max(0, Math.round(amount)))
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
    this.state.queue.push({ species: id, progress: 0, rare: false, amber: false, catalyst, crystal: false })
    return true
  }

  /** Huevo de Ámbar hallado entero. Si la cola está llena, se convierte en ADN (nunca se pierde). */
  addAmberEgg(id: SpeciesId): boolean {
    if (this.queueFull) {
      this.addDna(id, Math.ceil(SPECIES[id].dnaForEgg / 2))
      return false
    }
    this.state.queue.push({ species: id, progress: 0, rare: false, amber: true, catalyst: false, crystal: false })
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

  /** Pomodoro completado: +35 % al huevo actual y 25 % de variante rara. */
  pomodoroCompleted(): readonly IncubatorOutcome[] {
    this.out.length = 0
    const e = this.current
    if (!e) return this.out
    e.progress += this.eggTime(e.species) * INCUBATOR.pomodoroBoost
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
   * Avanza `dt` s. `focused`: hubo actividad reciente o hay un Pomodoro en curso.
   * `paleoPower`: contribución del Paleontólogo (acelera la incubación).
   */
  update(dt: number, focused: boolean, paleoPower: number): readonly IncubatorOutcome[] {
    this.out.length = 0
    this.focusing = focused && this.current !== null
    if (!focused) return this.out
    this.state.focusSeconds += dt
    const e = this.current
    if (!e) return this.out
    e.progress += dt * INCUBATOR.focusRate * (1 + (paleoPower - 1) * 0.5) * this.speedMult
    this.checkHatch()
    return this.out
  }

  private checkHatch(): void {
    const e = this.current
    if (!e || e.progress < this.eggTime(e.species)) return
    this.state.queue.shift()
    const rare = e.rare || this.rng() < INCUBATOR.baseRareChance
    this.state.hatched++
    if (rare) this.state.rareHatched++
    this.out.push({ type: 'hatched', species: e.species, rare, catalyst: e.catalyst, crystal: e.crystal })
    // El sobrante pasa al siguiente huevo (un Pomodoro largo no se desperdicia).
    const next = this.current
    if (next) next.progress += Math.max(0, e.progress - this.eggTime(e.species))
  }
}

export function parseIncubator(v: unknown): IncubatorState {
  const base = newIncubatorState()
  const o = asRec(v)
  const dna = asRec(o['dna'])
  for (const id of SPECIES_IDS) base.dna[id] = posInt(dna[id], 0, 0, 99999)
  if (Array.isArray(o['queue'])) {
    for (const raw of o['queue'].slice(0, INCUBATOR.queueMax + MAX_EXTRA_EGGS)) {
      const e = asRec(raw)
      const species = e['species']
      if (!isSpeciesId(species)) continue
      const progress = typeof e['progress'] === 'number' && Number.isFinite(e['progress']) ? Math.max(0, e['progress']) : 0
      base.queue.push({ species, progress: Math.min(progress, eggSeconds(species)), rare: e['rare'] === true, amber: e['amber'] === true, catalyst: e['catalyst'] === true, crystal: e['crystal'] === true })
    }
  }
  base.hatched = posInt(o['hatched'], 0, 0, 1e9)
  base.rareHatched = posInt(o['rareHatched'], 0, 0, 1e9)
  base.focusSeconds = typeof o['focusSeconds'] === 'number' && Number.isFinite(o['focusSeconds']) ? Math.max(0, o['focusSeconds']) : 0
  return base
}
