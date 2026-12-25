import { MINE } from '../config'

const V = MINE.view

/**
 * La vista bajo tierra: `x` = borde izquierdo de lo que se ve, en px de la mina. Sola, va detrás del frente con calma;
 * con las flechas o arrastrando se aparta para mirar otro tramo de la galería y, al rato de no tocarla, vuelve.
 */
export class MineView {
  x = 0
  /** Profundidad que queda en la línea del suelo de la ventana. */
  y = 0
  away = false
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

  update(dt: number, auto: number, width: number): void {
    const hi = Math.max(0, (MINE.half + 1.5) * MINE.tile - width)
    const lo = -(MINE.half + 1.5) * MINE.tile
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
