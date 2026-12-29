import { COMMAND, CREW_STAGE as CS } from '../config'
import type { CrewMember } from './CrewStage'
import { act, turn } from './Hands'

/** Por dónde se puede mover quien va al mando, a qué paso y con qué salto. */
export interface HelmRoom {
  lo: number
  hi: number
  /** px/s, altura del salto y gravedad. */
  top: number
  jump: number
  gravity: number
}

/**
 * El cuerpo de quien va al mando: arranca y frena, se da la vuelta de verdad, salta con la gravedad a escala y dobla las
 * rodillas al caer. Vale para la mina y para la superficie; lo que hace con las manos lo decide cada sitio.
 */
export class Helm {
  private up = 0
  private launch = 1
  private air = false
  private landing = 0
  /** Acaba de tocar el suelo (para el ruido y el polvo). */
  landed = false

  /** Toma a alguien tal como está. */
  begin(m: CrewMember): void {
    this.up = this.landing = 0
    this.air = m.hop > 0
    this.landed = false
    m.lag = m.breather = m.glad = 0
  }

  get airborne(): boolean {
    return this.air
  }

  /** ¿Tiene el cuerpo libre para usar las manos? */
  get steady(): boolean {
    return !this.air && this.landing <= 0
  }

  /** Un paso. `dir`: hacia dónde se quiere ir; `jump`: si quiere saltar. Devuelve los px que se ha movido. */
  move(m: CrewMember, dt: number, dir: -1 | 0 | 1, jump: boolean, r: HelmRoom): number {
    this.landed = false
    if (this.landing > 0) this.landing -= dt
    // La vuelta, más viva que cuando van a su aire (del resto se encarga quien lleva el reloj de todos).
    if (m.spin > 0) m.spin = Math.max(0, m.spin - dt * (COMMAND.turn - 1))
    if (dir !== 0 && m.face !== dir) turn(m, dir)
    const goal = m.spin > CS.turn / 2 ? 0 : dir * r.top
    const pace = (goal === 0 || goal * m.speed < 0 ? COMMAND.brake : COMMAND.accel) * dt
    m.speed += Math.max(-pace, Math.min(pace, goal - m.speed))
    const from = m.x
    // (Si lo que se ha movido son los límites, vuelve por su pie: nadie aparece en otro sitio.)
    m.x = Math.max(Math.min(r.lo, from), Math.min(Math.max(r.hi, from), from + m.speed * dt))
    const step = m.x - from
    // Contra una pared no se sigue andando en el sitio.
    if (dt > 0 && Math.abs(step) < Math.abs(m.speed) * dt - 1e-6) m.speed = step / dt
    m.walked += Math.abs(step)
    if (jump && this.steady) {
      this.air = true
      this.up = this.launch = Math.sqrt(2 * r.gravity * r.jump)
    }
    if (this.air) {
      this.up -= r.gravity * dt
      m.hop += this.up * dt
      if (m.hop <= 0) {
        m.hop = this.up = 0
        this.air = false
        this.landing = COMMAND.land
        this.landed = true
      }
    }
    return step
  }

  /** La animación de las piernas: el salto, el paso o la que toque parado. */
  pose(m: CrewMember, still: CrewMember['move'], low: boolean): void {
    if (this.air || this.landing > 0) {
      act(m, 'jump')
      m.span = 1
      // Los fotogramas siguen al cuerpo: se estira, sube, encoge las piernas, busca el suelo y dobla las rodillas.
      const u = this.up / this.launch
      const i = this.air ? (u > 0.7 ? 0 : u > 0.25 ? 1 : u > -0.3 ? 2 : 3) : this.landing > COMMAND.land / 2 ? 4 : 5
      m.clock = (i + 0.5) / 6
      return
    }
    const v = Math.abs(m.speed)
    act(m, v > 5 ? (low ? 'sneak' : v > CS.hikeOn ? 'hike' : 'walk') : still)
  }
}

/** Quien ya no va al mando termina de caer, sin quedarse en el aire. */
export function drop(m: CrewMember, dt: number): void {
  if (m.hop > 0) m.hop = Math.max(0, m.hop - COMMAND.drop * dt)
}

/** Con qué se salta: a pie, bajo un techo o en el agua. */
export function spring(r: HelmRoom, where: 'land' | 'roof' | 'water'): void {
  r.gravity = where === 'water' ? COMMAND.water.gravity : COMMAND.gravity
  r.jump = where === 'water' ? COMMAND.water.jump : where === 'roof' ? COMMAND.low : COMMAND.jump
}
