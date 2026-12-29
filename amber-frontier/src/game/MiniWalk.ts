import { MINI_STRIP, MINI_STUNT } from './config'
import { AMPHIBIOUS, SPECIES, type SpeciesId } from './speciesCatalog'

/** Cómo se mueve quien pasea por la cinta: a pie, vadeando un río, volando o nadando en el mar. */
export type MiniGait = 'land' | 'river' | 'air' | 'sea'

/** Cada animal, en su medio: los marinos nadan, los voladores vuelan y los semiacuáticos van por el río. */
export function miniGait(id: SpeciesId): MiniGait {
  const { diet } = SPECIES[id]
  return diet === 'swimmer' ? 'sea' : diet === 'flyer' ? 'air' : AMPHIBIOUS.has(id) ? 'river' : 'land'
}

/** Altura de un salto en su momento `p` (0 a 1): se hunde un poco para tomar impulso, sube hasta 1 y al caer vuelve a hundirse. */
export function stuntRise(p: number): number {
  const a = Math.sin(p * Math.PI)
  const b = Math.sin(p * Math.PI * 2)
  return a * a - 0.75 * b * b
}

/** Lo que crece `stuntRise` por cada unidad de `p`: la inclinación del cuerpo. */
export const stuntSlope = (p: number): number => Math.PI * (Math.sin(p * Math.PI * 2) - 1.5 * Math.sin(p * Math.PI * 4))
/** Lo que hace: en marcha, parado, pastando u oteando con la cabeza en alto. */
export type MiniAct = 'walk' | 'idle' | 'eat' | 'look'

const CROSSINGS = [[0, MINI_STUNT.out], [1, MINI_STUNT.in]] as const

/**
 * (L5·76) El paseo del dinosaurio favorito por la cinta mínima. Va de un lado a otro sin prisa, se para a pastar o a mirar y
 * arranca y frena poco a poco: los pasos (`phase`) avanzan con lo que de verdad se mueve, así que las patas no patinan. En el
 * aire y en el mar no se para nunca, y de vez en cuando salta fuera del agua o baja en picado. Todo en píxeles del lienzo de la cinta (dos por cada uno de la pantalla).
 */
export class MiniWalk {
  x = -1
  dir: 1 | -1 = 1
  act: MiniAct = 'walk'
  /** Reloj de pasos, aletazos o brazadas (s). */
  phase = 0
  /** Marcha actual, de 0 a 1. */
  pace = 0
  /** Segundos que lleva parado en lo que hace (0 mientras frena). */
  since = 0
  /** Tamaño al que se ve respecto del del Parque: más grande, pasos más largos. */
  scale = 1
  /** Salto (en el mar) o picado (en el aire): avance de 0 a 1; −1 si no hay ninguno. */
  stunt = -1
  /** Velocidad de ahora mismo (px/s). */
  speed = 0
  /** Las salpicaduras de salir y de caer: dónde, hacia dónde iba y segundos que hace. */
  readonly splashes = [{ x: 0, dir: 1, t: 99 }, { x: 0, dir: 1, t: 99 }]
  /** Segundos hasta el próximo salto. */
  private until = 0
  /** Lo que queda de lo que esté haciendo (s o, andando, px). */
  private left = 0
  /** Tiempo que lleva dándose la vuelta: hasta que no acaba no anda. */
  private turning = 0
  private from = 0
  private to = 0

  constructor(private readonly rng: () => number) {
    this.until = this.between(MINI_STUNT.first)
  }

  /** Sitio por el que puede pasear, de `from` a `to`. */
  room(from: number, to: number): void {
    this.from = from
    this.to = Math.max(from + 1, to)
    if (this.x >= 0) this.x = Math.min(this.to, Math.max(this.from, this.x))
  }

  /** `speed`: px por segundo de la especie. `alarm`: pasa algo en el Parque y se queda mirando. `calm`: con menos movimiento, sin saltos. */
  step(dt: number, speed: number, gait: MiniGait, alarm = false, calm = false): void {
    // Aún no se sabe cuánto sitio hay.
    if (this.to <= this.from) return
    if (this.x < 0) {
      this.x = this.from + (this.to - this.from) * (0.3 + 0.4 * this.rng())
      this.stroll()
    }
    const M = MINI_STRIP
    const afoot = gait === 'land' || gait === 'river'
    for (const s of this.splashes) if (s.t < 99) s.t += dt
    if (!afoot) {
      this.act = 'walk'
      this.phase += dt
    } else if (alarm && this.act !== 'look') this.rest('look')
    if (this.turning > 0) this.turning = Math.max(0, this.turning - dt)
    const going = this.act === 'walk' && this.turning === 0
    const ease = dt / M.ease
    this.pace = going ? Math.min(1, this.pace + ease) : Math.max(0, this.pace - ease)
    this.speed = speed * this.scale * this.pace + this.leap(dt, gait, calm || alarm)
    const go = this.speed * dt
    if (afoot) this.phase += dt * this.pace
    if (go > 0) {
      this.x += this.dir * go
      if (this.act === 'walk') this.left -= go
      if (this.x <= this.from || this.x >= this.to) {
        this.x = Math.min(this.to, Math.max(this.from, this.x))
        // La ventana ha encogido a mitad de un salto: lo acaba en el sitio y luego se da la vuelta.
        if (this.stunt >= 0) return
        this.dir = this.x <= this.from ? 1 : -1
        this.turning = M.turn
        this.left = Math.max(this.left, M.walk[0])
      }
    }
    if (this.act !== 'walk') {
      if (this.pace > 0) return
      this.since += dt
      this.left -= dt
      if (this.left > 0 || alarm) return
      this.stroll()
      // A veces vuelve por donde ha venido.
      if (this.rng() < M.back) {
        this.dir = this.dir === 1 ? -1 : 1
        this.turning = M.turn
      }
    } else if (this.left <= 0) {
      if (!afoot) this.stroll()
      else this.rest(this.rng() < M.look ? 'look' : this.rng() < M.eat ? 'eat' : 'idle')
    }
  }

  /** El salto o el picado, si toca: devuelve el impulso que lleva (px/s). Solo empieza con sitio de sobra por delante. */
  private leap(dt: number, gait: MiniGait, still: boolean): number {
    const S = MINI_STUNT
    if (gait !== 'sea' && gait !== 'air') {
      this.stunt = -1
      return 0
    }
    if (this.stunt < 0) {
      this.until -= dt
      const ahead = this.dir === 1 ? this.to - this.x : this.x - this.from
      if (still || this.until > 0 || this.turning > 0 || this.pace < 1 || ahead < S.seconds * S.boost) return 0
      this.stunt = 0
    }
    const was = this.stunt
    this.stunt += dt / S.seconds
    if (gait === 'sea') for (const [i, at] of CROSSINGS) if (was < at && this.stunt >= at) {
      const s = this.splashes[i]
      if (s) {
        s.x = this.x
        s.dir = this.dir
        s.t = 0
      }
    }
    if (this.stunt >= 1) {
      this.stunt = -1
      this.until = this.between(S.every)
      return 0
    }
    const push = Math.sin(this.stunt * Math.PI)
    return S.boost * push * push
  }

  private between([a, b]: readonly [number, number]): number {
    return a + (b - a) * this.rng()
  }

  private stroll(): void {
    this.act = 'walk'
    this.left = this.between(MINI_STRIP.walk)
  }

  private rest(act: MiniAct): void {
    this.act = act
    this.since = 0
    this.left = act === 'look' ? MINI_STRIP.lookSeconds : this.between(MINI_STRIP.rest)
  }
}
