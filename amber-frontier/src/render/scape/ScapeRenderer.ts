import type { Island } from '../../game/world/Island'
import { ISLAND_LENGTH, mod } from '../../game/world/Island'
import { SCAPE } from '../../game/config'
import { planeLength, scapeOf } from '../../game/world/Scape'
import { drawPlane } from '../backgrounds/drawPlane'
import { drawMotion, motionAlpha, wind } from '../Motion'
import { soft } from '../softLight'
import type { BakedLayer, PlaneId, Sprite } from './scapeKit'

/** Lo que el viento tarda en recorrer el paisaje: desfase (rad) por px, en el aire y bajo el agua. */
const GUST = 0.011
const SWELL = 0.018
/** Aire (px) que se da a lo que asoma por los lados. */
const EDGE = 8

/** Lo plantado en una hilera, ya en su orden de dibujo. */
interface Row {
  readonly n: number
  readonly kind: Uint8Array
  readonly x: Int32Array
  readonly pick: Float32Array
}
interface Bed {
  readonly length: number
  readonly rows: readonly Row[]
  /** En qué orden se pintan las hileras, de atrás adelante. */
  readonly order: readonly number[]
}

/** Una planta: el pie queda quieto y la punta se mece; lo que cuelga, al revés. Sin asignar memoria. */
function drawSprite(ctx: CanvasRenderingContext2D, q: Sprite, x: number, px: number, time: number, still: boolean): void {
  const { img, top, bottom } = q
  const left = x + q.dx
  if (still || soft.still || q.move === 'still') {
    ctx.drawImage(img, left, top)
    return
  }
  const w = img.width
  const sea = q.move === 'sea'
  // El viento le llega según dónde está plantada.
  const s = q.s - px * (sea ? SWELL : GUST)
  const v = sea ? 0 : wind(time, s) * q.amp
  const span = q.tip - q.root
  let from = top
  let off = 9999
  for (let y = top; y <= bottom; y++) {
    const t = Math.max(0, Math.min(1, (y - q.root) / span))
    const o = y === bottom
      ? 9998
      : Math.round(sea ? (Math.sin(time * 1.05 + s + y * 0.055) + Math.sin(time * 1.9 + s * 2 + y * 0.12) * 0.32) * q.amp * t : v * t * Math.sqrt(t) + Math.sin(time * 2.6 + y * 0.09 + s * 3) * q.amp * 0.16 * t)
    if (o === off) continue
    if (y > from) ctx.drawImage(img, 0, from - top, w, y - from, left + off, from, w, y - from)
    from = y
    off = o
  }
}

/** Lo que se mueve por encima de una planta: luces, humo, brasas, agua. */
function motions(ctx: CanvasRenderingContext2D, q: Sprite, x: number, time: number, alpha: number): void {
  motionAlpha(alpha)
  for (let m = 0; m < q.life.length; m++) {
    const f = q.life[m]
    if (f) drawMotion(ctx, f, x, time)
  }
}

/**
 * Dibuja el paisaje de la isla plano a plano: su lámina de terreno, lo plantado en ella y lo que va por encima. El viento
 * llega en ráfagas que recorren el bosque, así que cada árbol se mece a su tiempo. Solo lee; no asigna memoria por fotograma.
 */
export class ScapeRenderer {
  private isle: Island | null = null
  private of: readonly BakedLayer[] | null = null
  private beds: readonly Bed[] = []

  /** El plano de la isla: se calcula al llegar a ella (o a otro mundo) y vale para todas las horas del día. */
  private plan(isle: Island, layers: readonly BakedLayer[]): void {
    if (this.isle === isle && this.of?.length === layers.length) {
      this.of = layers
      return
    }
    this.isle = isle
    this.of = layers
    const scape = scapeOf(isle)
    this.beds = layers.map(({ layer }, i) => {
      const length = planeLength(layer.plane)
      return {
        length,
        order: layer.tiers.map((t, j) => [t.under === undefined ? j : t.under - 0.5, j] as const).sort((a, b) => a[0] - b[0]).map(([, j]) => j),
        rows: layer.tiers.map((t, j) => {
          const list = scape.plant(length, i * 8 + j, t.of, t.gap).sort((a, b) => a.z - b.z)
          return { n: list.length, kind: Uint8Array.from(list, (q) => q.kind), x: Int32Array.from(list, (q) => q.x), pick: Float32Array.from(list, (q) => q.pick) }
        }),
      }
    })
  }

  /**
   * `distance` = px del mundo en el borde izquierdo de lo que se ve. Dibuja solo los planos de `only`. `next` es el mismo paisaje a la
   * hora que llega: cada cosa se pinta con su luz de antes y, encima, con la nueva a `k`, así que el cambio no transparenta nada.
   */
  draw(ctx: CanvasRenderingContext2D, layers: readonly BakedLayer[], only: PlaneId, isle: Island, distance: number, width: number, time: number, still: boolean, alpha: number, next: readonly BakedLayer[] | null = null, k = 0): void {
    this.plan(isle, layers)
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i]
      const bed = this.beds[i]
      if (!l || !bed || l.layer.plane !== only) continue
      const m = next?.[i]
      const at = mod(distance, ISLAND_LENGTH) * SCAPE.plane[only]
      drawPlane(ctx, l.base, at, width, time, still, alpha, alpha * (1 - k))
      if (m) drawPlane(ctx, m.base, at, width, time, still, alpha * k)
      const off = Math.floor(at)
      ctx.globalAlpha = alpha
      for (let o = 0; o < bed.order.length; o++) {
        const j = bed.order[o] ?? 0
        const row = bed.rows[j]
        const kinds = l.tiers[j]
        if (row && kinds) this.row(ctx, row, kinds, m?.tiers[j] ?? null, bed.length, off, width, time, still, alpha, k)
      }
      motionAlpha(1)
      ctx.globalAlpha = 1
      drawPlane(ctx, l.over, at, width, time, still, alpha * (1 - k))
      if (m) drawPlane(ctx, m.over, at, width, time, still, alpha * k)
    }
  }

  private row(ctx: CanvasRenderingContext2D, row: Row, kinds: readonly (readonly Sprite[])[], later: readonly (readonly Sprite[])[] | null, length: number, off: number, width: number, time: number, still: boolean, alpha: number, k: number): void {
    for (let n = 0; n < row.n; n++) {
      const sorts = kinds[row.kind[n] ?? 0]
      const q = sorts?.[Math.floor((row.pick[n] ?? 0) * sorts.length)]
      if (!q) continue
      const dusk = later?.[row.kind[n] ?? 0]
      const q2 = dusk?.[Math.floor((row.pick[n] ?? 0) * dusk.length)]
      const px = row.x[n] ?? 0
      const r = q.reach + EDGE
      // La primera copia que puede asomar por la izquierda; en ventanas más anchas que el plano hay más de una.
      let x = px - off
      if (x < -r) x += length
      for (; x < width + r; x += length) {
        drawSprite(ctx, q, x, px, time, still)
        if (q2) {
          ctx.globalAlpha = alpha * k
          drawSprite(ctx, q2, x, px, time, still)
        }
        if (!still) {
          if (q.life.length > 0) motions(ctx, q, x, time + (px % 97) * 1.7, alpha * (1 - k))
          if (q2 && q2.life.length > 0) motions(ctx, q2, x, time + (px % 97) * 1.7, alpha * k)
        }
        ctx.globalAlpha = alpha
      }
    }
  }
}
