/**
 * (L5·6) Visitantes del campamento: tras un buen rato de descanso, un dinosaurio pequeño de la isla (o el Favorito del Parque,
 * del tamaño que sea) se asoma al claro. Olisquea las mochilas, mira a la mascota o se acurruca junto al catre. Cuando vuelve
 * alguien al ordenador, da media vuelta y se va tranquilo; queda la anécdota para la Tarjeta de Regreso. Lógica pura.
 */
import { CAMP, CAMP_VISIT } from './config'
import type { SpeciesId } from './speciesCatalog'

export type VisitAct = 'sniff' | 'pet' | 'curl' | 'look'

export interface CampAnecdote {
  readonly species: SpeciesId
  readonly act: VisitAct
  /** Foto espontánea de 3 estrellas o, si no, ADN hallado en sus huellas. */
  readonly photo: boolean
  readonly dna: number
}

/** A quién le toca venir. */
export interface Guest {
  readonly species: SpeciesId
  /** Demasiado grande para pasear entre las tiendas: se queda en el borde del claro. */
  readonly big: boolean
  /** Medio largo de su cuerpo (px). */
  readonly half: number
}

export class CampVisitor {
  /** Segundos de descanso seguidos. */
  rested = 0
  guest: Guest | null = null
  act: VisitAct = 'look'
  /** Centro del cuerpo (px de pantalla), hacia dónde mira y si anda. */
  x = 0
  dir: 1 | -1 = -1
  moving = false
  /** Segundos en lo que hace ahora. */
  t = 0
  /** Lo que le queda a la despedida (s): mientras tanto se sigue viendo el campamento. */
  leaving = 0
  /** Lo más recogido que ha hecho: es lo que se cuenta al volver. */
  private best: VisitAct = 'look'
  private turn = 0

  get here(): boolean {
    return this.guest !== null
  }

  reset(): void {
    this.rested = 0
    this.guest = null
    this.leaving = 0
  }

  /** Un paso de descanso. `pick` elige al invitado cuando llega la hora. */
  rest(dt: number, width: number, pet: boolean, pick: () => Guest | null): void {
    this.leaving = 0
    this.rested += dt
    if (!this.guest) {
      if (this.rested < CAMP_VISIT.after) return
      this.guest = pick()
      if (!this.guest) {
        this.rested = CAMP_VISIT.after - CAMP_VISIT.retry
        return
      }
      this.x = width + this.guest.half + 10
      this.turn = 0
      this.best = 'look'
      this.next(pet)
    }
    this.walk(dt, this.target(width), CAMP_VISIT.speed)
    if (this.moving) return
    this.dir = -1
    this.t += dt
    if (this.t >= CAMP_VISIT.stay[this.act] && !this.guest.big) this.next(pet)
  }

  /** Lo siguiente que le apetece: primero cotillea y al final se tumba. */
  private next(pet: boolean): void {
    this.t = 0
    if (this.guest?.big) {
      this.act = 'look'
      return
    }
    const order: readonly VisitAct[] = pet ? ['look', 'sniff', 'pet', 'curl'] : ['look', 'sniff', 'curl']
    // Después de la primera vuelta, alterna entre husmear y volver a acurrucarse.
    const i = this.turn < order.length ? this.turn : order.length - 1 - ((this.turn - order.length) % 2 === 0 ? 1 : 0)
    this.act = order[i] ?? 'curl'
    this.turn++
  }

  private target(width: number): number {
    const g = this.guest
    if (!g) return 0
    const left = Math.round((width - CAMP.width) / 2)
    const edge = width - g.half * (g.big ? 0.4 : 0.85)
    if (g.big) return Math.min(edge, left + CAMP.width + g.half * 0.3)
    return Math.min(edge, left + CAMP[this.act] + (this.act === 'sniff' ? g.half : 0))
  }

  private walk(dt: number, to: number, v: number): void {
    const d = to - this.x
    const step = v * dt
    this.moving = Math.abs(d) > step
    if (!this.moving) {
      this.x = to
      return
    }
    this.dir = d > 0 ? 1 : -1
    this.x += this.dir * step
    // Ha llegado a hacer algo de cerca: eso es lo que se contará.
    if (this.act !== 'look' && Math.abs(d) < 60) this.best = this.act
  }

  /** Alguien vuelve: empieza la despedida. Devuelve lo que ha hecho, o null si no había venido nadie. */
  leave(luck: number, seen3: boolean): CampAnecdote | null {
    this.rested = 0
    const g = this.guest
    if (!g) return null
    this.leaving = CAMP_VISIT.leave
    this.t = 0
    const photo = !seen3 || luck < 0.5
    return { species: g.species, act: this.best, photo, dna: photo ? 0 : CAMP_VISIT.dna }
  }

  /** La despedida: se levanta, da la vuelta y se va por donde vino. */
  bye(dt: number, width: number): void {
    if (this.leaving <= 0) return
    this.leaving -= dt
    this.t += dt
    if (this.leaving <= 0) {
      this.reset()
      return
    }
    this.act = 'look'
    if (this.t > CAMP_VISIT.pause && this.guest) this.walk(dt, width + this.guest.half + 60, CAMP_VISIT.bye)
  }
}
