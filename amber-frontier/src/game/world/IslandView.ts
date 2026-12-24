import { ISLAND_VIEW as V } from '../config'
import { around } from './Island'

/**
 * La vista de la isla. Lo normal es que siga al equipo; con las flechas, arrastrando o eligiendo un sitio se aparta para
 * mirar cualquier otro tramo, y entonces se queda clavada en el terreno aunque el equipo siga andando. Al rato de no
 * tocarla vuelve sola. `off` = px que se ha apartado; 0 = en el equipo.
 */
export class IslandView {
  off = 0
  /** Sentido en el que se la lleva a mano (flecha mantenida). */
  drive: -1 | 0 | 1 = 0
  /** Saltos dados: cada uno funde con lo que se veía. */
  jumps = 0
  private on = false
  private back = false
  /** Borde izquierdo de lo que se mira (px del mundo) y viaje en curso. */
  private x = 0
  private from = 0
  private to = 0
  private t = 1
  private span = 1
  private speed = 0
  private idle = 0

  /** ¿Se está mirando otro sitio? */
  get away(): boolean {
    return this.on
  }

  /** Posición en px enteros: la que usan el dibujo y los clics. */
  get px(): number {
    return Math.round(this.off)
  }

  /** Flecha mantenida: la vista corre hacia ese lado hasta que se suelta (0). */
  push(dir: -1 | 0 | 1, distance: number): void {
    this.drive = dir
    if (dir !== 0) this.leave(distance)
  }

  /** Una zancada a un lado. */
  step(dir: 1 | -1, distance: number, width: number): void {
    const from = this.on && !this.back && this.t < 1 ? this.to : distance + this.off
    this.glide(from + dir * width * V.stride, distance, width)
  }

  /** Va a mirar un sitio (px del mundo), que queda en el centro. */
  look(at: number, distance: number, width: number): void {
    this.glide(distance + around(distance, at - width / 2), distance, width)
  }

  /** Se la lleva arrastrando `dx` px. */
  drag(dx: number, distance: number): void {
    this.leave(distance)
    this.x += dx
    this.off = this.x - distance
  }

  /** Coloca la vista al instante (el mando que se arrastra por la barra). */
  set(at: number, distance: number, width: number): void {
    this.leave(distance)
    this.x = distance + around(distance, at - width / 2)
    this.off = this.x - distance
  }

  /** Vuelve con el equipo. */
  home(width: number): void {
    if (!this.on || this.back) return
    this.drive = 0
    this.speed = 0
    this.back = true
    if (Math.abs(this.off) > width * V.jump) {
      this.off = Math.sign(this.off) * V.approach
      this.jumps++
    }
    this.start(this.off, 0)
  }

  /** Con el equipo desde ya, sin viaje (otra isla, una incursión, el Parque…). */
  reset(): void {
    this.off = this.speed = this.idle = 0
    this.drive = 0
    this.t = 1
    this.on = this.back = false
  }

  update(dt: number, distance: number, width: number): void {
    if (!this.on) return
    if (this.back) {
      this.off = this.along(dt)
      if (this.t >= 1) this.reset()
      return
    }
    if (this.drive !== 0 || Math.abs(this.speed) > 4) {
      this.speed += (this.drive * V.run - this.speed) * Math.min(1, dt / V.ease)
      this.x += this.speed * dt
      this.idle = 0
    } else if (this.t < 1) this.x = this.along(dt)
    else if ((this.idle += dt) > V.idle) {
      this.home(width)
      return
    }
    // Por el lado más corto: la isla se cierra sobre sí misma.
    this.off = around(distance, this.x)
  }

  private leave(distance: number): void {
    if (!this.on || this.back) this.x = distance + this.off
    this.on = true
    this.back = false
    this.t = 1
    this.idle = 0
  }

  private glide(x: number, distance: number, width: number): void {
    this.leave(distance)
    this.speed = 0
    if (Math.abs(x - this.x) > width * V.jump) {
      this.x = x + (x > this.x ? -1 : 1) * V.approach
      this.jumps++
    }
    this.start(this.x, x)
  }

  private start(from: number, to: number): void {
    this.from = from
    this.to = to
    this.t = 0
    this.span = Math.min(V.maxGlide, Math.max(V.minGlide, Math.abs(to - from) / V.speed))
  }

  private along(dt: number): number {
    this.t = Math.min(1, this.t + dt / this.span)
    return this.from + (this.to - this.from) * this.t * this.t * (3 - 2 * this.t)
  }
}
