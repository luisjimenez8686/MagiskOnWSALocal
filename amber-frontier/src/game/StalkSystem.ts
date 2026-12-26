import { STALK } from './config'
import type { Rng } from './types'
import { SPECIES, TEMPERAMENT_OF, type SpeciesId } from './speciesCatalog'
import { mulberry } from './world/AtlasSystem'

/**
 * «El Acecho»: el estudio de un gran depredador en libertad. A un carnívoro no se le acompaña como a una manada: se le
 * sigue el rastro a pie, se llega agachado hasta un puesto camuflado y desde allí se le observa sin que se entere. Come,
 * se para, olfatea… y levanta la cabeza: mientras mira hacia el puesto, nadie puede moverse. Si todo va bien se
 * presencia algo que casi nadie ha visto (una caza, su rugido o a sus crías); si los descubre, carga y el equipo se
 * marcha en el vehículo con lo que haya anotado. Nadie sale herido, ni las personas ni el animal.
 *
 * Aquí solo están las reglas: relojes, alarma, viento y azar propio (no toca el de la expedición). Quién se mueve y por
 * dónde lo lleva `ExpeditionSystem`.
 */
export type StalkPhase =
  /** Nada que acechar. */
  | 'off'
  /** De camino al rastro; siguiéndolo a pie; y los últimos metros, agachados. */
  | 'way' | 'trail' | 'creep'
  /** En el puesto: observando, y presenciando lo que se vino a ver. */
  | 'watch' | 'study'
  /** Descubiertos: el animal carga, el equipo se marcha en el vehículo y recobra el aliento. */
  | 'charge' | 'flee' | 'rest'
export type StalkMood = 'feed' | 'sniff' | 'look'

/** Lo que se puede llegar a presenciar de cada depredador. */
export type StudyKind = 'hunt' | 'roar' | 'young'
export const STUDY_KINDS: readonly StudyKind[] = ['hunt', 'roar', 'young']
export const ALL_STUDIES = (1 << STUDY_KINDS.length) - 1

/** Lo que pasa en un paso de la observación. */
export type StalkBeat =
  | 'none'
  /** Se para y olfatea: aviso. Y levanta la cabeza hacia el puesto. */
  | 'sniff' | 'look'
  /** Nadie se ha movido, o se ha partido una rama. */
  | 'safe' | 'snap'
  /** Hay bastante anotado: empieza lo que se vino a ver. Los ha descubierto. */
  | 'study' | 'spotted'

/** Qué ha hecho un clic. */
export type StalkClick = 'still' | 'snapshot' | 'hush' | null

/** ¿Es un animal al que se acecha? Carnívoros y nadadores que cazan, salvo los más pequeños. */
export function isHunter(id: SpeciesId): boolean {
  const d = SPECIES[id]
  if (d.diet === 'carnivore') return d.size !== 'small'
  return d.diet === 'swimmer' && d.size !== 'small' && (TEMPERAMENT_OF[id] === 'territorial' || TEMPERAMENT_OF[id] === 'apex')
}

/** Un puesto camuflado con su rastro. Sigue en pie, clavado en la isla, hasta que se pierde de vista. */
export interface StalkCamp {
  on: boolean
  /** Cambia en cada acecho: de ella salen las huellas, las ramas partidas y los restos. */
  seed: number
  species: SpeciesId
  /** Dónde se agacha el primero del equipo (px de la escena), px de rastro que llevan hasta allí y los que quedan hasta el animal. */
  x: number
  trail: number
  gap: number
  /** Va apareciendo si ya se tenía delante (0–1). */
  fade: number
}
export function newCamp(): StalkCamp {
  return { on: false, seed: 0, species: 'allosaurus', x: 0, trail: 0, gap: 0, fade: 0 }
}

export class Stalk {
  phase: StalkPhase = 'off'
  species: SpeciesId = 'allosaurus'
  /** Lo que se va a presenciar si todo sale bien, y a quién persigue en la caza. */
  kind: StudyKind = 'roar'
  prey: SpeciesId | null = null
  /** Semilla del acecho. */
  seed = 0
  /** s en la fase en curso. */
  t = 0
  /** Px que faltan a pie hasta el puesto, y los que había al bajar del vehículo. */
  left = 0
  trail = 0
  /** Lo anotado (0–1) y lo que sospecha el animal (0–1: los descubre). */
  study = 0
  alarm = 0
  mood: StalkMood = 'feed'
  /** s que lleva así y s que dura. */
  moodT = 0
  moodFor = 0
  /** Aún no se sabe si en este vistazo alguien ha hecho ruido. */
  pending = false
  /** s que el equipo sigue clavado en el sitio, y s desde que crujió la última rama. */
  frozen = 0
  snapT = 99
  /** Veces que se han quedado quietos a la orden, ramas partidas y fotos furtivas. */
  stills = 0
  snaps = 0
  shots = 0
  private shotCd = 0
  /** De −1 (de cara: no los huele) a 1 (les da por la espalda: los delata). */
  wind = 0
  private windGoal = 0
  private windT = 0
  private rng: Rng = Math.random

  get on(): boolean {
    return this.phase !== 'off'
  }

  /** Ya se ha encontrado el rastro: la escena es suya (sin radar, avisos de parajes ni nada más que tocar). */
  get staged(): boolean {
    return this.phase !== 'off' && this.phase !== 'way'
  }

  /** En el puesto o a punto de llegar: hay que estar callados. */
  get quiet(): boolean {
    return this.phase === 'creep' || this.phase === 'watch' || this.phase === 'study'
  }

  /** Descubiertos: corriendo hacia el vehículo o ya en él. */
  get chased(): boolean {
    return this.phase === 'charge' || this.phase === 'flee'
  }

  /** El animal mira hacia el puesto (o está a punto). */
  get watched(): boolean {
    return this.phase === 'watch' && this.mood !== 'feed'
  }

  /** Ya se ha visto (y fotografiado) lo que se vino a ver. */
  shown = false
  /** El animal ha dejado de perseguirlos y se marcha por su cuenta: solo queda el equipo. */
  lost = false

  /** Lo que aprieta la escena, de 0 a 1: la siguen la música y los latidos. */
  get dread(): number {
    switch (this.phase) {
      case 'trail':
        return 0.34 + 0.12 * (1 - this.left / Math.max(1, this.trail))
      case 'creep':
        return 0.5
      case 'watch':
        return Math.min(0.9, (this.mood === 'feed' ? 0.44 : this.mood === 'sniff' ? 0.62 : 0.74) + 0.16 * this.alarm)
      case 'study':
        return 0.66
      case 'charge':
      case 'flee':
        return this.lost ? 0.45 : 1
      case 'rest':
        return 0.2
      default:
        return 0
    }
  }

  begin(species: SpeciesId, kind: StudyKind, prey: SpeciesId | null, seed: number): void {
    this.phase = 'way'
    this.species = species
    this.kind = kind
    this.prey = prey
    this.shown = this.lost = false
    this.seed = seed >>> 0
    this.rng = mulberry(this.seed)
    this.t = 0
    this.left = this.trail = 0
    this.study = this.alarm = 0
    this.frozen = 0
    this.snapT = 99
    this.stills = this.snaps = this.shots = 0
    this.shotCd = 0
    // Quien sigue rastros sabe llegar con el viento de cara.
    this.wind = this.windGoal = -(0.55 + 0.4 * this.rng())
    this.windT = this.between(STALK.wind.every)
    this.settle('feed', STALK.mood.first)
  }

  stop(): void {
    this.phase = 'off'
    this.frozen = 0
  }

  enter(phase: StalkPhase): void {
    this.phase = phase
    this.t = 0
  }

  private between(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng()
  }

  private settle(mood: StalkMood, range: readonly [number, number]): void {
    this.mood = mood
    this.moodT = 0
    this.moodFor = this.between(range)
    this.pending = mood === 'look'
  }

  /** El viento va cambiando despacio: puede acabar delatándolos. */
  private blow(dt: number): void {
    const w = STALK.wind
    this.windT -= dt
    if (this.windT <= 0) {
      this.windT = this.between(w.every)
      this.windGoal = -1 + 2 * this.rng()
    }
    const d = this.windGoal - this.wind
    const step = w.turn * dt
    this.wind += Math.max(-step, Math.min(step, d))
  }

  /** Probabilidad de que nadie haga ruido mientras mira. `hidden` (0–1): la noche y la niebla ayudan; `skill`, la experiencia. */
  chance(hidden: number, skill: number): number {
    const c = STALK.check
    return Math.max(c.min, Math.min(c.max, c.base + c.hidden * hidden + c.skill * skill - c.wind * Math.max(0, this.wind) - c.alarm * this.alarm))
  }

  /** Un paso de la observación. */
  watch(dt: number, hidden: number, skill: number): StalkBeat {
    this.blow(dt)
    if (this.shotCd > 0) this.shotCd -= dt
    if (this.frozen > 0) this.frozen -= dt
    this.snapT += dt
    this.moodT += dt
    if (this.mood === 'feed') {
      this.study = Math.min(1, this.study + dt / STALK.studySeconds)
      this.alarm = Math.max(0, this.alarm + dt * (this.wind > 0 ? STALK.alarm.wind * this.wind : -STALK.alarm.fade))
      if (this.alarm >= 1) return 'spotted'
      if (this.study >= 1) return 'study'
      if (this.moodT < this.moodFor) return 'none'
      this.settle('sniff', STALK.mood.sniff)
      return 'sniff'
    }
    if (this.mood === 'sniff') {
      if (this.moodT < this.moodFor) return 'none'
      this.settle('look', STALK.mood.look)
      // Ya estaban quietos cuando levantó la cabeza.
      if (this.frozen > 0) this.pending = false
      return 'look'
    }
    // Mira: pasado un momento se sabe si alguien se ha movido.
    if (this.pending && this.moodT >= STALK.reflex) {
      this.pending = false
      if (this.rng() >= this.chance(hidden, skill)) {
        this.snaps++
        this.snapT = 0
        this.alarm += this.between(STALK.alarm.snap)
        if (this.alarm >= 1) {
          this.alarm = 1
          return 'spotted'
        }
        // Sospecha: se queda mirando un rato más.
        this.moodFor += STALK.mood.doubt
        return 'snap'
      }
      this.frozen = Math.max(this.frozen, this.moodFor - this.moodT)
      return 'safe'
    }
    if (this.moodT >= this.moodFor) this.settle('feed', STALK.mood.feed)
    return 'none'
  }

  /**
   * Un clic en el puesto. En cuanto olfatea (y hasta un instante después de levantar la cabeza) es la orden de quedarse
   * quietos, y no falla; mientras come, una foto a escondidas: se anota algo más, pero el obturador se oye.
   */
  click(): StalkClick {
    if (this.phase !== 'watch') return null
    if (this.mood !== 'feed') {
      if (this.frozen > 0 || (this.mood === 'look' && !this.pending)) return 'hush'
      this.pending = false
      this.stills++
      this.frozen = this.mood === 'sniff' ? this.moodFor - this.moodT + STALK.mood.look[1] : this.moodFor - this.moodT
      this.study = Math.min(1, this.study + STALK.still.study)
      this.alarm = Math.max(0, this.alarm - STALK.still.alarm)
      return 'still'
    }
    if (this.shotCd > 0 || this.shots >= STALK.shot.max) return 'hush'
    this.shotCd = STALK.shot.cooldown
    this.shots++
    this.study = Math.min(1, this.study + STALK.shot.study)
    this.alarm = Math.min(0.99, this.alarm + STALK.shot.alarm * (1 + Math.max(0, this.wind)))
    return 'snapshot'
  }
}
