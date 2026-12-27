import { ISLAND } from '../config'

/**
 * Las manadas mansas de la isla no se quedan pastando cuando les viene encima un animal a la carga: se apartan a la carrera
 * y, cuando todo ha pasado, vuelven paso a paso a su pradera. Es solo lo que se ve: no mueve ni guarda nada.
 */
export class Scatter {
  /** Lo que se ha apartado cada animal de su sitio y a qué velocidad va (px y px/s; negativo, hacia la izquierda). */
  private readonly off: Float32Array
  private readonly v: Float32Array

  constructor(n: number) {
    this.off = new Float32Array(n)
    this.v = new Float32Array(n)
  }

  reset(): void {
    this.off.fill(0)
    this.v.fill(0)
  }

  /** Velocidad del animal `i` (0 = está en su sitio). */
  speed(i: number): number {
    return this.v[i] ?? 0
  }

  /**
   * Un paso del animal `i`, que pasta en `home`. Devuelve lo que hay que sumarle. `from`…`to`: por donde anda el peligro
   * (`to < from`: no lo hay); a la izquierda de `split` se corre hacia allá, y a la derecha, hacia el otro lado.
   */
  step(i: number, home: number, dt: number, from: number, to: number, split: number, left: number, right: number): number {
    const s = ISLAND.shy
    const off = this.off[i] ?? 0
    let v = this.v[i] ?? 0
    const x = home + off
    let goal = 0
    if (to >= from && x > from - s.ahead && x < to + s.behind) goal = x < split ? -s.run : s.run
    // Pasado el susto, y sin nadie que mire, ya está de vuelta.
    else if (to < from && (x < left - s.out || x > right + s.out) && (home < left - s.out || home > right + s.out)) {
      this.v[i] = this.off[i] = 0
      return 0
    } else if (to < from && off !== 0) goal = off > 0 ? -s.walk : s.walk
    const a = s.accel * dt
    v += Math.max(-a, Math.min(a, goal - v))
    let next = off + v * dt
    // De regreso no se pasa de su sitio.
    if (Math.abs(v) <= s.walk && off !== 0 && next * off <= 0) next = v = 0
    next = Math.max(-s.far, Math.min(s.far, next))
    this.v[i] = v
    this.off[i] = next
    return next
  }
}
