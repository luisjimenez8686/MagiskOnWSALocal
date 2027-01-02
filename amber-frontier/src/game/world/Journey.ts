import { JOURNEY } from '../config'
import type { EnemyAffix } from '../combat/Combat'
import type { SpeciesId } from '../speciesCatalog'

/**
 * El viaje de una expedición: cuánto camino hay entre estación y estación, cómo se anda y qué se ve venir a lo lejos.
 * Todo lo que hay en la isla (yacimientos, animal atrapado, guarida, parajes, cartel) está clavado en el suelo: solo
 * cambia de sitio en pantalla porque el equipo camina. Lógica pura.
 */

/** Marcha de `ground` px: el equipo echa a andar, el encuadre lo sigue, coge el paso y afloja al llegar (s). */
export function marchSeconds(ground: number): number {
  const { pace, ramp, lead } = JOURNEY
  if (ground <= 0) return lead
  // Un tramo corto no llega a coger el paso: acelera la mitad y frena la otra mitad.
  return lead + (ground >= pace * ramp ? ramp + ground / pace : 2 * Math.sqrt((ground * ramp) / pace))
}

/** Fracción (0–1) del camino que ha pasado a los `t` s de una marcha de `total` s. */
export function marchAt(t: number, total: number): number {
  if (t >= total) return 1
  return eased(t - JOURNEY.lead, total - JOURNEY.lead, JOURNEY.ramp)
}

/**
 * Parte (0–1) de `span` s que se ha andado a los `t`, cogiendo y soltando velocidad en `ramp` s. La velocidad sube y baja en
 * curva, sin escalón ni al salir ni al llegar: los arranques secos son lo que más marea.
 */
function eased(t: number, span: number, ramp: number): number {
  if (t <= 0) return 0
  if (t >= span) return 1
  const r = Math.min(ramp, span / 2)
  const v = 1 / (span - r)
  if (t < r) return v * r * gather(t / r)
  if (t > span - r) return 1 - v * r * gather((span - t) / r)
  return v * (t - r / 2)
}

/** Lo andado (0–0,5 de lo que se andaría ya a toda velocidad) cuando va por la parte `u` del arranque. */
function gather(u: number): number {
  return u * u * u * (1 - u / 2)
}

/** s que se tarda en recorrer `px` a `v` px/s arrancando y frenando en `ramp` s. */
function spanOf(px: number, v: number, ramp: number): number {
  return px >= v * ramp ? ramp + px / v : 2 * Math.sqrt((px * ramp) / v)
}

/** s de un tramo de `ground` px, a pie o en vehículo (para la previsión rápida). */
export function wayTime(ground: number): number {
  const D = JOURNEY.drive
  if (ground <= D.from) return marchSeconds(ground)
  return D.board + spanOf(ground, D.pace, D.ramp) + D.settle
}

/** Salida a toda prisa: s que se tarda en salir con todos dentro, velocidad (px/s), y s en girar, en recoger a la gente y en coger velocidad. */
export interface LegRush {
  readonly board: number
  readonly pace: number
  readonly turn: number
  readonly pickup: number
  readonly ramp: number
}
const CALM: LegRush = { board: JOURNEY.drive.board, pace: JOURNEY.drive.pace, turn: JOURNEY.drive.turn, pickup: JOURNEY.drive.pickupSeconds, ramp: JOURNEY.drive.ramp }

/**
 * Un tramo del camino: a pie o en vehículo, hacia el este o de vuelta. A pie, el equipo echa a andar y el encuadre lo
 * sigue. En vehículo, el todoterreno (o el submarino) se adelanta a recoger a la gente, arranca y el encuadre va detrás;
 * al llegar se para él primero y el encuadre lo alcanza mientras bajan. Hacia el oeste es al revés: la vista va por
 * delante para que se vea el camino. Se puede cortar a medias: frena donde esté. Objeto reutilizado.
 */
export class Leg {
  on = false
  /** Se hace en vehículo. */
  ride = false
  dir: 1 | -1 = 1
  /** Camino (px), s transcurridos y s en total. */
  ground = 0
  t = 0
  total = 0
  /** Al parar, nadie se baja: enseguida se sale otra vez. */
  through = false
  /** Rumbo del vehículo: 0 mira al este, 1 al oeste; entre medias está dando la vuelta. Se conserva de un tramo al siguiente. */
  yaw = 0
  /** s en los que arranca el vehículo y en los que se para. */
  private board = 0
  private halt = 0
  /** s en los que ya no se espera a nadie. */
  private from = 0
  /** Encuadre: s en los que echa a andar, s que tarda y lo que tarda en coger velocidad. */
  private start = 0
  private span = 0
  private ramp = 1
  /** Px que el vehículo se adelanta a por la gente, su camino y su velocidad. */
  private pickup = 0
  private trip = 0
  private pace = 1
  /** Con qué prisa se hace. */
  private hurry: LegRush = CALM

  /** A toda prisa: la gente corre hasta el vehículo. */
  get rush(): boolean {
    return this.on && this.ride && this.hurry !== CALM
  }

  stop(): void {
    // Si se sale otra vez enseguida, sigue mirando a donde miraba.
    if (!this.through) this.yaw = 0
    this.on = this.ride = this.through = false
  }

  /** A pie, en `seconds` s como poco. */
  walk(ground: number, seconds: number): void {
    this.on = true
    this.ride = this.through = false
    this.hurry = CALM
    this.yaw = 0
    this.dir = 1
    this.ground = ground
    this.t = 0
    this.total = Math.max(seconds, marchSeconds(ground))
    this.from = this.start = JOURNEY.lead
    this.span = this.total - JOURNEY.lead
    this.ramp = JOURNEY.ramp
  }

  /** En vehículo. `look` = lo que se adelanta el encuadre hacia el oeste (px); `aboard`: ya van todos dentro; `rush`: a toda prisa. */
  drive(ground: number, dir: 1 | -1, pickup: number, look: number, aboard: boolean, rush: LegRush = CALM): void {
    const D = JOURNEY.drive
    this.hurry = rush
    this.on = this.ride = true
    this.through = false
    this.dir = dir
    this.ground = ground
    this.t = 0
    this.pickup = aboard ? 0 : dir > 0 ? Math.min(pickup, ground * 0.5) : pickup
    this.pace = rush.pace
    this.from = aboard ? D.settle : rush.board
    // Primero da la vuelta, si hace falta; hacia el oeste, además, la vista se adelanta y el vehículo arranca después.
    const turn = rush.turn * Math.abs((dir > 0 ? 0 : 1) - this.yaw)
    const lead = dir > 0 ? 0 : (rush === CALM ? Math.max(0, look - this.pickup) : look - this.pickup) / this.pace
    this.board = this.from + Math.max(turn, lead)
    // En una ventana estrecha la vuelta dura más que ese adelanto: el encuadre espera, y el vehículo no se sale de la vista.
    this.start = dir > 0 ? this.from : this.board - lead
    this.trip = dir > 0 ? ground - this.pickup : ground + this.pickup
    this.ramp = rush.ramp
    this.halt = this.board + spanOf(this.trip, this.pace, rush.ramp)
    this.span = spanOf(ground, this.pace, rush.ramp)
    this.total = Math.max(this.halt + this.back, this.start + this.span) + (aboard ? 0 : D.settle)
  }

  /** s que hacen falta al llegar para volver a mirar al este, antes de que baje nadie. */
  private get back(): number {
    return this.dir < 0 && !this.through ? this.hurry.turn : 0
  }

  /** Avanza y devuelve los px que ha pasado el suelo (negativos hacia el oeste). `wait`: aún falta gente por subir. */
  step(dt: number, wait: boolean): number {
    const was = this.passed
    let t = Math.min(this.total, this.t + dt)
    if (wait && this.waiting) t = Math.min(t, this.from)
    this.t = t
    if (this.ride) {
      // Mientras sube gente (t clavado en `from`) aún no gira.
      const west = this.dir < 0 && t > this.from && (this.through || t < this.halt) ? 1 : this.dir < 0 && t <= this.from ? this.yaw : 0
      const d = dt / this.hurry.turn
      this.yaw += Math.max(-d, Math.min(d, west - this.yaw))
    }
    return this.dir * this.ground * (this.passed - was)
  }

  /** Orden nueva a medio camino: frena y se para en cuanto puede, sin que baje nadie. */
  cut(): void {
    this.through = true
    const v = this.ground / Math.max(0.01, this.span - Math.min(this.ramp, this.span / 2))
    let ground = brake(this.t - this.start, this.span, this.ramp, v)
    if (!this.ride) {
      if (ground >= this.ground) return
      this.ground = ground
      this.span = ground <= 0 ? 0 : spanOf(ground, v, Math.min(this.ramp, this.span / 2))
      this.total = this.start + this.span
      return
    }
    // El vehículo y el encuadre terminan juntos: manda el que necesite más sitio.
    const p = this.pickup
    if (this.dir > 0) ground = brake(this.t - this.board, this.halt - this.board, this.ramp, this.pace) + p
    if (ground >= this.ground) {
      this.total = Math.max(this.t, this.halt, this.start + this.span)
      return
    }
    this.ground = ground
    this.trip = this.dir > 0 ? ground - p : ground + p
    this.halt = this.board + spanOf(this.trip, this.pace, this.ramp)
    this.span = spanOf(ground, this.pace, this.ramp)
    this.total = Math.max(this.halt, this.start + this.span)
  }

  get done(): boolean {
    return this.t >= this.total
  }

  /** Parte (0–1) del camino que ha pasado ya bajo el encuadre, y px que faltan. */
  get passed(): number {
    return this.done ? 1 : eased(this.t - this.start, this.span, this.ramp)
  }

  get left(): number {
    return this.on ? this.ground * (1 - this.passed) : 0
  }

  /** Px que habrá pasado el suelo de aquí a `s` segundos (como mucho: si falta gente por subir, serán menos). */
  soon(s: number): number {
    return this.on ? this.ground * (eased(this.t + s - this.start, this.span, this.ramp) - this.passed) : 0
  }

  /** Parte (0–1) del tiempo. */
  get u(): number {
    return this.total > 0 ? Math.min(1, this.t / this.total) : 1
  }

  /** Px que el vehículo está por delante de su sitio de siempre en la pantalla. */
  get shift(): number {
    if (!this.on || !this.ride) return 0
    const s = Math.min(1, this.t / this.hurry.pickup)
    const jeep = this.pickup * s * s * (3 - 2 * s) + this.dir * this.trip * eased(this.t - this.board, this.halt - this.board, this.ramp)
    return jeep - this.dir * this.ground * this.passed
  }

  /** La gente va dentro o está subiendo. */
  get loaded(): boolean {
    return this.on && this.ride && (this.through || this.t < this.halt + this.back)
  }

  /** Aún no ha salido: se puede cambiar de idea sin frenar. */
  get waiting(): boolean {
    return this.on && this.ride && this.t <= this.from
  }

  /** Ya ha arrancado (o está dando la vuelta): nadie más sube. */
  get away(): boolean {
    return this.on && this.ride && this.t > this.from
  }

  /** Las ruedas giran. */
  get rolling(): boolean {
    return this.on && this.ride && ((this.pickup > 0 && this.t < this.hurry.pickup) || (this.t > this.board && this.t < this.halt))
  }

  /** Hacia dónde mira el vehículo: 1 al este, −1 al oeste; entre medias, dando la vuelta. */
  get facing(): number {
    return 1 - 2 * this.turned
  }

  /** Parte (0–1) de la media vuelta, cogiendo y soltando el giro con suavidad. */
  get turned(): number {
    const y = this.yaw
    return y * y * (3 - 2 * y)
  }

  /** Está volviéndose hacia el este (de espaldas a quien mira); si no, hacia el oeste, de cara. */
  get homing(): boolean {
    return this.dir > 0 || (!this.through && this.t >= this.halt)
  }

  /** Px que se abre mientras da la vuelta: sigue un poco adelante antes de cruzarse. */
  get swing(): number {
    return Math.sin(this.turned * Math.PI) * JOURNEY.drive.swing * (this.homing ? -1 : 1)
  }

  /** Hoy le toca darse la vuelta: conviene tener lista la maniobra. */
  get turning(): boolean {
    return this.on && this.ride && (this.dir < 0 || this.yaw > 0)
  }
}

/** Px que recorre como poco quien frena en el instante `t` de un tramo de `span` s a `v` px/s. */
function brake(t: number, span: number, ramp: number, v: number): number {
  const r = Math.min(ramp, span / 2)
  if (t <= 0) return 0
  if (t < r) return 2 * v * r * gather(t / r)
  if (t > span - r) return Infinity
  return v * t
}

/** Camino (px) que queda después de la estación `stage` (1–6), sin contar lo que falte de la marcha en curso. */
export function trailAfter(stage: number): number {
  let px = 0
  for (let s = stage + 1; s <= JOURNEY.march.length; s++) px += (JOURNEY.march[s - 1] ?? 0) + (JOURNEY.roams[s - 1] ? JOURNEY.herd.ground : 0)
  return px
}

/** Camino entero de una expedición (px), desde la guarida anterior hasta la siguiente: una región de la isla. */
export const TRAIL_LENGTH = JOURNEY.explore.ground + trailAfter(0)

/** Lo que espera en la estación siguiente: se ve venir de lejos y no se mueve del sitio. */
export interface AheadStation {
  on: boolean
  /** Estación a la que pertenece (1–6). */
  stage: number
  /** De la estación en la que ya no se va a parar: se queda atrás. */
  stale: boolean
  /** Yacimientos (o uno colosal); si no, un animal atrapado. */
  site: boolean
  boss: boolean
  /** Dónde está el primero (px de la pantalla) y su opacidad (solo sube si no cabía fuera de la vista). */
  x: number
  fade: number
  n: number
  readonly species: SpeciesId[]
  readonly elite: boolean[]
  readonly affix: EnemyAffix[]
  /** (L5·23) El animal atrapado tiene a su cría al lado. */
  pair: boolean
}

export function newAhead(): AheadStation {
  return {
    on: false, stage: 0, stale: false, site: false, boss: false, x: 0, fade: 0, n: 0, pair: false,
    species: ['triceratops', 'triceratops', 'triceratops', 'triceratops'], elite: [false, false, false, false], affix: ['none', 'none', 'none', 'none'],
  }
}
