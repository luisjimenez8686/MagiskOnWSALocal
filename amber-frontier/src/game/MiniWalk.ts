import { MINI_STRIP } from './config'

/** Cómo se mueve quien pasea por la cinta: a pie, volando o nadando. */
export type MiniGait = 'land' | 'air' | 'sea'
/** Lo que hace: en marcha, parado, pastando u oteando con la cabeza en alto. */
export type MiniAct = 'walk' | 'idle' | 'eat' | 'look'

/**
 * (L5·76) El paseo del dinosaurio favorito por la cinta mínima. Va de un lado a otro sin prisa, se para a pastar o a mirar y
 * arranca y frena poco a poco: los pasos (`phase`) avanzan con lo que de verdad se mueve, así que las patas no patinan. En el
 * aire y en el agua no se para nunca. Todo en píxeles del lienzo de la cinta (dos por cada uno de la pantalla).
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
  /** Lo que queda de lo que esté haciendo (s o, andando, px). */
  private left = 0
  /** Tiempo que lleva dándose la vuelta: hasta que no acaba no anda. */
  private turning = 0
  private from = 0
  private to = 0

  constructor(private readonly rng: () => number) {}

  /** Sitio por el que puede pasear, de `from` a `to`. */
  room(from: number, to: number): void {
    this.from = from
    this.to = Math.max(from + 1, to)
    if (this.x >= 0) this.x = Math.min(this.to, Math.max(this.from, this.x))
  }

  /** `speed`: px por segundo de la especie. `alarm`: pasa algo en el Parque y se queda mirando. */
  step(dt: number, speed: number, gait: MiniGait, alarm = false): void {
    // Aún no se sabe cuánto sitio hay.
    if (this.to <= this.from) return
    if (this.x < 0) {
      this.x = this.from + (this.to - this.from) * (0.3 + 0.4 * this.rng())
      this.stroll()
    }
    const M = MINI_STRIP
    if (gait !== 'land') {
      this.act = 'walk'
      this.phase += dt
    } else if (alarm && this.act !== 'look') this.rest('look')
    if (this.turning > 0) this.turning = Math.max(0, this.turning - dt)
    const going = this.act === 'walk' && this.turning === 0
    const ease = dt / M.ease
    this.pace = going ? Math.min(1, this.pace + ease) : Math.max(0, this.pace - ease)
    const go = speed * this.scale * this.pace * dt
    if (gait === 'land') this.phase += dt * this.pace
    if (go > 0) {
      this.x += this.dir * go
      if (this.act === 'walk') this.left -= go
      if (this.x <= this.from || this.x >= this.to) {
        this.x = Math.min(this.to, Math.max(this.from, this.x))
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
      if (gait !== 'land') this.stroll()
      else this.rest(this.rng() < M.look ? 'look' : this.rng() < M.eat ? 'eat' : 'idle')
    }
  }

  private stroll(): void {
    const [a, b] = MINI_STRIP.walk
    this.act = 'walk'
    this.left = a + (b - a) * this.rng()
  }

  private rest(act: MiniAct): void {
    const [a, b] = MINI_STRIP.rest
    this.act = act
    this.since = 0
    this.left = act === 'look' ? MINI_STRIP.lookSeconds : a + (b - a) * this.rng()
  }
}
