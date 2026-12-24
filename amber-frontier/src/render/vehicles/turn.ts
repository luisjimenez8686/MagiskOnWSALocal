import { createCanvas, ctx2d } from '../sprites/pixelArt'

/**
 * Un vehículo dando la vuelta. Con sus tres vistas (de lado, de frente y por detrás) se reconstruye el volumen —lo que
 * cabe a la vez en las tres siluetas— y se proyecta en cada ángulo: el costado se acorta mientras el morro se abre, y
 * nunca queda más fino que su propio ancho. Cada ángulo se hornea una vez.
 */
export interface Views {
  /** Lámina de lado, mirando al este, y las dos caras, a la misma altura fila a fila. Las caras son simétricas. */
  readonly side: ImageData
  readonly front: ImageData
  readonly rear: ImageData
  /** Media anchura en un punto del costado para lo que es redondo o va más metido; −1 = la que diga la vista de frente. */
  half(x: number, y: number): number
  /** Cabina de burbuja: por dentro se ve siempre entera, y quien va dentro no se parte en dos al girar. */
  readonly globe?: { readonly x: number; readonly y: number; readonly r: number }
}

/** Ángulos horneados en cada cuarto de vuelta. */
export const TURN_STEPS = 15
/** Muestras por píxel y avance del rayo (px). */
const SUB = 2
const STEP = 0.8
/** Opacidad a partir de la que algo cuenta como sólido. */
const SOLID = 60
/** Seno del giro a partir del que quien pilota se ve de frente. */
const GLOBE_FACE = 0.62

export class TurnArt {
  private readonly frames: (HTMLCanvasElement | null)[] = new Array<HTMLCanvasElement | null>(TURN_STEPS * 2).fill(null)
  /** Media anchura en cada punto del costado (−2: vacío; −1: la de la vista de frente) y siluetas de las dos caras. */
  private readonly deep: Float32Array
  private readonly masks: readonly [Uint8Array, Uint8Array]

  constructor(private readonly v: Views) {
    const { side } = v
    this.deep = new Float32Array(side.width * side.height)
    for (let i = 0; i < this.deep.length; i++) this.deep[i] = (side.data[i * 4 + 3] ?? 0) < SOLID ? -2 : Math.max(-1, v.half(i % side.width, Math.floor(i / side.width)))
    const mask = (d: ImageData): Uint8Array => Uint8Array.from({ length: d.width * d.height }, (_, i) => ((d.data[i * 4 + 3] ?? 0) < SOLID ? 0 : 1))
    this.masks = [mask(v.front), mask(v.rear)]
  }

  /** Fotograma `k` (1 a `TURN_STEPS`, el último de cara); `rear`: de espaldas. Siempre con el morro hacia la derecha. */
  frame(k: number, rear: boolean): HTMLCanvasElement {
    const i = k - 1 + (rear ? TURN_STEPS : 0)
    return (this.frames[i] ??= this.project((k / TURN_STEPS) * (Math.PI / 2) * (rear ? -1 : 1)))
  }

  /** Adelanta uno de los que faltan; devuelve si ya están todos. */
  warm(): boolean {
    const i = this.frames.indexOf(null)
    if (i < 0) return true
    this.frame((i % TURN_STEPS) + 1, i >= TURN_STEPS)
    return false
  }

  /** Proyección con el morro girado `phi` radianes hacia quien mira (negativo: alejándose). */
  private project(phi: number): HTMLCanvasElement {
    const { side, front, rear, globe } = this.v
    const deep = this.deep
    const c = Math.cos(phi)
    const n = Math.sin(phi)
    const sw = side.width
    const L = sw / 2
    const D = front.width / 2
    const end = n > 0 ? front : rear
    const ew = end.width
    const mask = this.masks[n > 0 ? 0 : 1]
    const w = Math.ceil(Math.hypot(L, D) * 2) + 2
    const h = side.height
    const out = new ImageData(w, h)
    const inside = (a: number, b: number, y: number): boolean => {
      const x = Math.floor(a + L)
      if (x < 0 || x >= sw) return false
      const half = deep[y * sw + x] ?? -2
      if (half >= 0) return Math.abs(b) <= half
      if (half < -1) return false
      const e = Math.floor(b + D)
      return e >= 0 && e < ew && mask[y * ew + e] === 1
    }
    // Luz: el costado pierde un poco al apartarse; la cara que se abre la va ganando.
    const kSide = 1 - 0.12 * Math.abs(n)
    const kEnd = 0.8 + 0.2 * Math.abs(n)
    const far = Math.hypot(L, D)
    const flat = Math.abs(n) > Math.abs(c)
    const gx = globe ? (globe.x + 0.5 - L) * c : 0
    const data = out.data
    for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
      let r = 0
      let g = 0
      let b = 0
      let al = 0
      let hits = 0
      for (let k = 0; k < SUB; k++) {
        const X = px - w / 2 + (k + 0.5) / SUB
        // Tramo del rayo que pasa por la caja del vehículo.
        const m1 = (-X * c) / n
        const q1 = L / Math.abs(n)
        let hi = Math.min(far, m1 + q1)
        let lo = Math.max(-far, m1 - q1)
        if (c > 1e-6) {
          const m = (X * n) / c
          const q = D / c
          hi = Math.min(hi, m + q)
          lo = Math.max(lo, m - q)
        } else if (Math.abs(X * n) > D) continue
        for (let z = hi - 0.05; z > lo; z -= STEP) {
          const a = X * c + z * n
          const t = z * c - X * n
          if (!inside(a, t, y)) continue
          const x = Math.max(0, Math.min(sw - 1, Math.floor(a + L)))
          const row = y * sw
          const half = deep[row + x] ?? -2
          hits++
          if (globe && Math.hypot(x - globe.x, y - globe.y) <= (x > globe.x - globe.r * 0.4 ? globe.r + 2.8 : globe.r)) {
            // La burbuja se ve igual desde cualquier lado: dentro, quien pilota se va volviendo.
            const s = (row + Math.max(0, Math.min(sw - 1, Math.round(globe.x + X - gx)))) * 4
            const e = (y * ew + Math.max(0, Math.min(ew - 1, Math.round(D - 0.5 + X - gx)))) * 4
            const face = n > GLOBE_FACE && mask[e / 4] === 1
            const src = face ? end : side
            const i = face ? e : s
            r += src.data[i] ?? 0
            g += src.data[i + 1] ?? 0
            b += src.data[i + 2] ?? 0
            al += Math.max(SOLID, src.data[i + 3] ?? 0)
            break
          }
          let cap: boolean
          if (half >= 0) {
            // Superficie curva: manda la vista a la que más mira ese punto.
            const slope = (Math.max(0, x > 0 ? (deep[row + x - 1] ?? 0) : 0) - Math.max(0, x < sw - 1 ? (deep[row + x + 1] ?? 0) : 0)) / 2
            cap = Math.abs(t) < half - 1.5 || slope * n > c
          } else {
            const da = !inside(a + STEP * n, t, y)
            cap = da && (flat || inside(a, t + STEP * c, y))
          }
          let src = side
          let i = (row + x) * 4
          if (cap) {
            const e = y * ew + Math.max(0, Math.min(ew - 1, Math.floor(t + D)))
            if (mask[e] === 1) {
              src = end
              i = e * 4
            }
          }
          const lit = src === side ? kSide : kEnd
          r += (src.data[i] ?? 0) * lit
          g += (src.data[i + 1] ?? 0) * lit
          b += (src.data[i + 2] ?? 0) * lit
          al += src.data[i + 3] ?? 0
          break
        }
      }
      if (hits * 2 < SUB) continue
      const i = (y * w + px) * 4
      data[i] = r / hits
      data[i + 1] = g / hits
      data[i + 2] = b / hits
      data[i + 3] = al / hits
    }
    const canvas = createCanvas(w, h)
    ctx2d(canvas).putImageData(out, 0, 0)
    return canvas
  }
}
