import { MINE, STILL_CAMERA } from '../config'

const V = MINE.view
const S = STILL_CAMERA.dock

/**
 * La vista fuera de la superficie: en la mina y entre los pilares del cielo. `x` = borde izquierdo de lo que se ve, en px
 * de ese sitio. Sola, va detrás del trabajo con calma; con las flechas o arrastrando se aparta para mirar otro tramo y,
 * al rato de no tocarla, vuelve. Con la cámara quieta (`still`) no se desliza: cambia de encuadre con un fundido (`jumps`).
 */
export class MineView {
  x = 0
  /** Profundidad (o altura) que queda en la línea del suelo de la ventana. */
  y = 0
  /** Extremos de lo que se puede ver. */
  private lo = -(MINE.half + 1.5) * MINE.tile
  private hi = (MINE.half + 1.5) * MINE.tile
  away = false
  still = false
  jumps = 0
  drive: -1 | 0 | 1 = 0
  private speed = 0
  private to = 0
  private gliding = false
  private back = false
  private idle = 0

  get px(): number {
    return Math.round(this.x)
  }
  get py(): number {
    return Math.round(this.y)
  }

  place(x: number, y: number): void {
    this.x = x
    this.y = y
    this.home()
    this.back = false
    this.speed = 0
  }

  bound(lo: number, hi: number): void {
    this.lo = lo
    this.hi = hi
  }

  push(dir: -1 | 0 | 1): void {
    this.drive = dir
    if (dir !== 0) this.leave()
  }

  step(dir: 1 | -1, width: number): void {
    const from = this.away && this.gliding ? this.to : this.x
    this.leave()
    this.gliding = true
    this.to = from + dir * width * V.stride
  }

  /** Se va hasta un punto de la galería, sin saltos. */
  look(x: number, width: number): void {
    this.leave()
    this.gliding = true
    this.to = x - width / 2
  }

  drag(dx: number): void {
    this.leave()
    this.x += dx
  }

  /** Coloca el centro de la vista en un punto de la galería. */
  set(x: number, width: number): void {
    this.leave()
    this.x = x - width / 2
  }

  home(): void {
    this.back = this.away
    this.away = this.gliding = false
    this.drive = 0
    this.idle = 0
  }

  /** De viaje hasta la altura `to` en la jaula o el helicóptero, que van por `y`: ¿ya no se los ve y toca pasar al destino? */
  left(y: number, to: number): boolean {
    return (y - this.y) * Math.sign(to - this.y) > S.gone
  }

  /** Por dónde van al cambiar de encuadre: el tramo que nadie ve se salta y asoman enseguida por la orilla. */
  enter(y: number, to: number): number {
    return y < to ? Math.max(y, to - S.gone) : Math.min(y, to + S.gone)
  }

  /** Cambia de encuadre de una vez. */
  cut(x: number, y: number): void {
    this.x = x
    this.y = y
    this.speed = 0
    this.jumps++
  }

  /** `band`: px que puede irse lo que se mira sin que la cámara quieta cambie de encuadre. */
  update(dt: number, auto: number, width: number, band = width * S.band): void {
    const lo = this.lo
    // En una ventana más ancha que todo el sitio, el centro (x = 0) nunca se sale por la izquierda.
    const hi = Math.max(0, this.hi - width)
    if (this.still && this.drive === 0) {
      if (this.away && !this.gliding && (this.idle += dt) > V.idle) this.home()
      const goal = this.away ? (this.gliding ? this.to : this.x) : auto
      const asked = this.back || this.gliding
      const d = Math.max(lo, Math.min(hi, goal)) - this.x
      this.speed = 0
      this.back = this.gliding = false
      // Si se va yendo poco a poco hacia un lado, el encuadre nuevo le deja ya camino por delante.
      if (Math.abs(d) > (asked ? 1 : band)) this.cut(Math.max(lo, Math.min(hi, goal + (asked || Math.abs(d) > band * 1.5 ? 0 : Math.sign(d) * band * S.lead))), this.y)
      return
    }
    let want: number
    if (!this.away) {
      const goal = Math.max(lo, Math.min(hi, auto))
      const top = this.back ? V.run : V.speed
      want = Math.max(-top, Math.min(top, (goal - this.x) / V.settle))
      if (Math.abs(goal - this.x) < 2) this.back = false
    } else if (this.drive !== 0) {
      want = this.drive * V.run
      this.idle = 0
    } else if (this.gliding) {
      this.to = Math.max(lo, Math.min(hi, this.to))
      want = Math.max(-V.run, Math.min(V.run, (this.to - this.x) / 0.32))
      if (Math.abs(this.to - this.x) < 1) this.gliding = false
    } else {
      want = 0
      if ((this.idle += dt) > V.idle) this.home()
    }
    this.speed += (want - this.speed) * Math.min(1, dt / 0.22)
    this.x = Math.max(lo, Math.min(hi, this.x + this.speed * dt))
  }

  private leave(): void {
    this.away = true
    this.back = this.gliding = false
    this.idle = 0
  }
}
