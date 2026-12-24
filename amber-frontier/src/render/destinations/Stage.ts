import { DESTINATION } from '../../game/config'
import { Painter, type RGB } from '../art/Painter'
import { sway, type Motion, type Sway } from '../Motion'

const H = DESTINATION.height
/** Margen a cada lado del destino: las copas de los árboles y los taludes asoman por fuera sin cortarse. */
export const BLEED = 40

/** Módulo de un destino: se pinta (y se ilumina, ya teñido) en sus propias coordenadas, a `x` px del borde. */
export interface Part {
  readonly x: number
  paint(p: Stage): void
  light?(p: Stage, night: boolean): void
}

interface Loose {
  readonly p: Painter
  /** Fila anclada; sin ella, cuelga de su primera fila pintada. */
  readonly base: number | null
  readonly amp: number
  readonly s: number
  readonly z: 0 | 1 | 2
}

/** Destino listo para dibujar: lo quieto, lo que mece el viento (o la corriente) y sus piezas animadas. */
export interface LiveDestination {
  readonly img: HTMLCanvasElement
  readonly sways: readonly Sway[]
  readonly life: readonly Motion[]
}

/**
 * Lienzo de un destino con sus partes móviles aparte: las plantas altas de detrás, lo que cuelga delante de
 * la fachada y las matas del primer término. Todo se tiñe junto con la hora del día.
 */
export class Stage extends Painter {
  private loose: Loose[] = []
  private readonly named = new Map<string, Painter>()

  /** `wet` = bajo el agua: el vaivén es más ancho. */
  constructor(readonly span: number, readonly wet = false) {
    super(span + BLEED * 2, H)
    this.ox = BLEED
  }

  /** Pieza suelta con su propio movimiento. */
  part(base: number | null, amp: number, s: number, z: 0 | 1 | 2 = 1): Painter {
    const p = new Painter(this.w, H)
    p.ox = this.ox
    this.loose.push({ p, base, amp, s, z })
    return p
  }

  private layer(id: string, base: number | null, amp: number, s: number, z: 0 | 1 | 2): Painter {
    let p = this.named.get(id)
    if (!p) {
      p = this.part(base, amp, s, z)
      this.named.set(id, p)
    }
    return p
  }

  /** Árboles y algas altas, por detrás de la construcción. */
  get back(): Painter {
    return this.layer('back', H - 1, this.wet ? 5 : 2.4, 1.3, 0)
  }

  /** Hiedras y lianas sobre la fachada. */
  get hang(): Painter {
    return this.layer('hang', null, this.wet ? 3 : 1.7, 3.1, 1)
  }

  /** Matas del primer término. */
  get front(): Painter {
    return this.layer('front', H - 1, this.wet ? 2.4 : 1.8, 0.4, 2)
  }

  override at(dx: number, fn: () => void): void {
    const from = this.loose.map((l) => l.p.life.length)
    for (const l of this.loose) l.p.ox += dx
    super.at(dx, fn)
    this.loose.forEach((l, i) => {
      l.p.ox = this.ox
      l.p.carry(from[i] ?? 0, dx)
    })
  }

  override grade(m: readonly number[], to: RGB, haze: number): void {
    super.grade(m, to, haze)
    for (const l of this.loose) l.p.grade(m, to, haze)
  }

  override over(q: Painter): void {
    super.over(q)
    if (q instanceof Stage) this.loose = [...this.loose, ...q.loose]
  }

  finish(): LiveDestination {
    const sways: Sway[] = []
    let life: readonly Motion[] = this.life
    for (const l of this.loose) {
      const img = l.p.canvas()
      const s = sway(img, -BLEED, l.base ?? 0, l.amp, l.s, l.z)
      sways.push(l.base === null ? { ...s, base: s.top } : s)
      life = [...life, ...l.p.life]
    }
    return { img: this.canvas(), sways, life }
  }
}
