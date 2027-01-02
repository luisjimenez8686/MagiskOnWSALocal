import { ISLAND_VIEW as V, STILL_CAMERA as S } from '../config'
import { around } from './Island'

/** Lo que tiene que caber mientras se avanza: el grupo (px desde el borde izquierdo del equipo) y el suelo que queda. */
export interface Shot {
  left: number
  right: number
  /** Quien va delante hacia el este: pase lo que pase, se le ve. */
  lead: number
  /** Quien va delante hacia el oeste. */
  first: number
  /** Px que faltan para llegar. */
  ahead: number
  /** Se sigue de camino, aunque ahora mismo estén parados. */
  going: boolean
}

/**
 * La vista de la isla. Lo normal es que siga al equipo; con las flechas, arrastrando o eligiendo un sitio se aparta para
 * mirar cualquier otro tramo, y entonces se queda clavada en el terreno aunque el equipo siga andando. Al rato de no
 * tocarla vuelve sola. `off` = px que se ha apartado; 0 = en el equipo.
 *
 * Con la cámara quieta (`still`) el paisaje no corre nunca: la vista se queda clavada en el terreno, el equipo cruza la
 * pantalla andando y, cuando llega al borde o a su destino, se pasa al tramo siguiente con un fundido.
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
  /** Cámara quieta: si está puesta, si ahora sujeta la vista, hacia dónde se va, px hasta el próximo cambio y s parados. */
  still = false
  private held = false
  private way: 1 | -1 = 1
  private lap = 0
  private seg = Infinity
  private rest = 0
  private was = NaN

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
    if (this.still) {
      this.reset()
      this.jumps++
      return
    }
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
    this.on = this.back = this.held = false
    this.was = NaN
  }

  update(dt: number, distance: number, width: number, shot: Shot): void {
    if (!this.on) {
      this.hold(dt, distance, width, shot)
      return
    }
    this.held = false
    this.was = NaN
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

  /** Cámara quieta: la vista no se mueve con el equipo; cuando ya no cabe, o ha llegado, cambia de encuadre de una vez. */
  private hold(dt: number, distance: number, width: number, s: Shot): void {
    const step = distance - this.was
    this.was = distance
    if (!this.still) {
      // Al quitar la opción a medio camino, también con un fundido.
      if (this.held) this.frame(0, distance)
      this.held = false
      return
    }
    // Primer paso, o un salto que no es andar (otra isla, otro mundo): desde aquí.
    if (Number.isNaN(step) || Math.abs(step) > S.leap) {
      if (this.held) this.frame(0, distance)
      this.held = false
      return
    }
    if (step !== 0) {
      const way = step > 0 ? 1 : -1
      if (!this.held) {
        this.held = true
        this.x = distance - step
        this.split(way, 0, width, s)
      } else if (way !== this.way) this.split(way, this.x - distance, width, s)
      this.lap += Math.abs(step)
      this.rest = 0
    } else if (s.going) this.rest = 0
    else this.rest += dt
    if (!this.held) return
    this.off = this.x - distance
    if (!s.going && this.rest >= S.settle) {
      this.held = false
      if (this.off !== 0) this.frame(0, distance)
      return
    }
    if (step === 0 || this.lap < S.stay) return
    // Lo que se sale por delante. Si ya están llegando, se les deja acabar.
    const over = this.way > 0 ? s.right - this.off - width + S.margin : S.margin - s.left + this.off
    // Muy cerca del final, quien va delante no tiene que llegar a salirse: se pasa ya al encuadre de llegada.
    const ahead = this.way > 0 ? s.lead - this.off > width : s.first < this.off
    if (this.lap >= this.seg || over > (s.ahead > S.spare ? 0 : S.spare) || (ahead && s.ahead > S.spare && this.near(width, s))) this.cut(distance, width, s)
  }

  /** ¿Se ve ya a quien va delante desde el encuadre de llegada? */
  private near(width: number, s: Shot): boolean {
    return s.ahead > 0 && s.ahead <= (this.way > 0 ? s.lead - S.lead : width - S.lead - s.first)
  }

  /** Cambio de encuadre: el grupo aparece en el lado del que viene y le queda la pantalla por delante. */
  private cut(distance: number, width: number, s: Shot): void {
    const room = Math.min(S.room, width * S.roomShare)
    const end = width - S.margin
    let off: number
    if (this.way > 0) {
      // A la izquierda, que es donde va siempre; solo se arrima más si estaba muy metido en la pantalla o no le queda sitio.
      off = s.left - S.margin > width * S.inset ? s.left - S.margin : 0
      off = Math.min(Math.max(off, s.right + room - end), Math.max(0, s.lead - S.lead))
    } else {
      off = Math.min(s.right - end, s.left - S.margin - room)
      // El último tramo acaba justo en el encuadre de siempre.
      if (s.ahead > 0) off = Math.max(off, -s.ahead)
    }
    // Si ya se les vería en el encuadre de llegada, ese: un cambio, y no dos seguidos.
    if (this.near(width, s)) off = s.ahead * this.way
    off = Math.round(off)
    // No compensa: se quedaría casi igual.
    if ((off - this.off) * this.way < S.spare) return
    this.split(this.way, off, width, s)
    this.frame(off, distance)
  }

  /** Reparte lo que queda en tramos iguales, para no acabar con un cambio de encuadre por unos pocos pasos. */
  private split(way: 1 | -1, off: number, width: number, s: Shot): void {
    this.way = way
    this.lap = 0
    const room = way > 0 ? width - S.margin - (s.right - off) : s.left - off - S.margin
    this.seg = room > 0 && s.ahead > room + S.spare ? s.ahead / Math.ceil(s.ahead / room) : Infinity
  }

  private frame(off: number, distance: number): void {
    this.off = off
    this.x = distance + off
    this.jumps++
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
    if (this.still) {
      this.x = this.from = this.to = Math.round(x)
      this.off = this.x - distance
      this.jumps++
      return
    }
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
