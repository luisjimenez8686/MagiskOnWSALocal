import { DESTINATION } from '../../game/config'
import { Painter, type RGB } from '../art/Painter'
import { sway, type Motion, type Sway } from '../Motion'

const W = DESTINATION.width
const H = DESTINATION.height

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
  constructor(readonly wet = false) {
    super(W, H)
  }

  /** Pieza suelta con su propio movimiento. */
  part(base: number | null, amp: number, s: number, z: 0 | 1 | 2 = 1): Painter {
    const p = new Painter(W, H)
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
      const s = sway(img, 0, l.base ?? 0, l.amp, l.s, l.z)
      sways.push(l.base === null ? { ...s, base: s.top } : s)
      life = [...life, ...l.p.life]
    }
    return { img: this.canvas(), sways, life }
  }
}
