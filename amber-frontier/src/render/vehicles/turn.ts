import { createCanvas, ctx2d } from '../sprites/pixelArt'

/**
 * Un vehículo dando la vuelta, con la gente de verdad dentro. Con sus tres vistas (de lado, de frente y por detrás) se
 * reconstruye el volumen de la carrocería vacía —lo que cabe a la vez en las tres siluetas— y se proyecta en cada ángulo.
 * Los muebles y quienes viajan van en su sitio, con su profundidad: los tapan las puertas, el salpicadero o los respaldos
 * que tengan delante, y se les ve a través del cristal. Cada ángulo se hornea una vez.
 */
export interface Views {
  /** Carrocería vacía de lado, mirando al este, y sus dos caras, a la misma altura fila a fila. Las caras son simétricas y los huecos, transparentes. */
  readonly side: ImageData
  readonly front: ImageData
  readonly rear: ImageData
  /** Media anchura en un punto del costado para lo que es redondo o va más metido; −1 = la que diga la vista de frente; −4 = solo en el costado cercano. */
  half(x: number, y: number): number
  /** Costado lejano visto por dentro. */
  readonly far?: ImageData
  readonly room: Room
  /** Parabrisas plano: lámina del tamaño de la cara y dónde cae en cada fila (x de la lámina de lado). */
  readonly shield?: { readonly art: ImageData; at(y: number): number }
  /** Cabina de burbuja: se ve igual desde cualquier lado; fondo y vidrio, del tamaño de la lámina de lado. */
  readonly globe?: { readonly x: number; readonly y: number; readonly r: number; readonly back: ImageData; readonly glass: ImageData }
}

/** Asientos, carga y mandos. */
export interface Room {
  readonly side: ImageData
  /** De dónde a dónde llega cada pieza a lo ancho (negativo, el costado lejano yendo al este), y hueco que deja en el centro. */
  span(x: number, y: number): readonly [from: number, to: number, gap: number]
}

/** Una plaza: dónde se sienta (x de la lámina de lado; `t`, hacia el costado cercano) y el dibujo de quien la ocupa. */
export interface Seat {
  readonly x: number
  readonly t: number
  /** Borde superior del dibujo, eje y hasta qué fila se ve. */
  readonly top: number
  readonly axis: number
  readonly cut: number
  /** Sube o baja un poco según hacia dónde se mire (px al este y al oeste). */
  readonly lift?: readonly [number, number]
  /** Se corre hacia el morro según hacia dónde se mire (px al este y al oeste). */
  readonly slip?: readonly [number, number]
  /** `turn`: 1 de cara, −1 de espaldas. */
  art(turn: number): HTMLCanvasElement
}

/** Ángulos horneados en cada cuarto de vuelta, y dibujos distintos de cada persona. */
export const TURN_STEPS = 15
export const SEAT_TURNS = 6
/** Muestras por píxel y avance del rayo (px). */
const SUB = 2
const STEP = 0.8
/** Opacidad a partir de la que algo cuenta como sólido. */
const SOLID = 60
/** Costado lejano: a qué distancia del borde está, y grueso. */
const WALL = { in: 5, thick: 4 } as const
/** Media anchura de una persona sentada, y lo que un respaldo ha de estar por delante de ella para taparla. */
const BODY = { half: 14, near: 5, side: 8 } as const
const NONE = -1e6

/** Un ángulo de la carrocería vacía: a qué profundidad está cada píxel y el cristal que va encima de la gente. */
interface Shell {
  readonly k: number
  readonly rear: boolean
  readonly w: number
  readonly out: ImageData
  readonly depth: Float32Array
  readonly over: Uint8ClampedArray
}

/** Camino de un rayo visto desde arriba: es el mismo en todas las filas. */
interface Path {
  n: number
  readonly z: Float32Array
  readonly t: Float32Array
  readonly x: Int16Array
  readonly e: Int16Array
}
const REACH = 320
const path = (): Path => ({ n: 0, z: new Float32Array(REACH), t: new Float32Array(REACH), x: new Int16Array(REACH), e: new Int16Array(REACH) })

export class TurnArt {
  /** Por ángulo: de cara y de espaldas; y, por cada uno, mirando al este y al oeste. */
  private readonly frames: (HTMLCanvasElement | null)[] = new Array<HTMLCanvasElement | null>(TURN_STEPS * 4).fill(null)
  private readonly people: (ImageData | null)[]
  /** Media anchura en cada punto del costado (−2: vacío; −1: la de la vista de frente; −3: solo el costado lejano; −4: solo el cercano). */
  private readonly deep: Float32Array
  private readonly masks: readonly [Uint8Array, Uint8Array]
  /** Columnas hasta la más cercana con algo, en cada punto del costado. */
  private readonly clear: Uint8Array
  /** Filas en las que hay algún mueble. */
  private readonly rows: Uint8Array
  private readonly ray = path()
  private last: Shell | null = null
  /** Muebles: de dónde a dónde llegan a lo ancho (vacío: del revés) y hueco en el centro. */
  private readonly from: Float32Array
  private readonly to: Float32Array
  private readonly gap: Float32Array

  constructor(private readonly v: Views, private readonly seats: readonly Seat[]) {
    const { side, far, room } = v
    const n = side.width * side.height
    const solid = (d: ImageData | undefined, i: number): boolean => (d?.data[i * 4 + 3] ?? 0) >= SOLID
    this.deep = new Float32Array(n)
    this.from = new Float32Array(n).fill(1)
    this.to = new Float32Array(n).fill(-1)
    this.gap = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const x = i % side.width
      const y = Math.floor(i / side.width)
      this.deep[i] = solid(side, i) ? v.half(x, y) : solid(far, i) ? -3 : -2
      if (solid(room.side, i)) [this.from[i], this.to[i], this.gap[i]] = room.span(x, y)
    }
    const mask = (d: ImageData): Uint8Array => Uint8Array.from({ length: d.width * d.height }, (_, i) => (solid(d, i) ? 1 : 0))
    this.masks = [mask(v.front), mask(v.rear)]
    this.clear = new Uint8Array(n)
    this.rows = new Uint8Array(side.height)
    for (let y = 0; y < side.height; y++) {
      const o = y * side.width
      for (let x = 0, d = 255; x < side.width; x++) this.clear[o + x] = d = this.deep[o + x] === -2 ? Math.min(255, d + 1) : 0
      for (let x = side.width - 1, d = 255; x >= 0; x--) {
        d = this.deep[o + x] === -2 ? Math.min(255, d + 1) : 0
        if (d < (this.clear[o + x] ?? 0)) this.clear[o + x] = d
        if ((this.to[o + x] ?? -1) >= (this.from[o + x] ?? 1)) this.rows[y] = 1
      }
    }
    this.people = new Array<ImageData | null>(seats.length * (SEAT_TURNS * 2 + 1)).fill(null)
  }

  /**
   * Fotograma `k` (1 a `TURN_STEPS`, el último de cara); `rear`: de espaldas. Siempre con el morro hacia la derecha; con
   * `west` se va a pintar en espejo, y cada cual sigue en su plaza: quien iba al fondo queda ahora del lado cercano.
   */
  frame(k: number, rear: boolean, west: boolean): HTMLCanvasElement {
    const i = (k - 1 + (rear ? TURN_STEPS : 0)) * 2 + (west ? 1 : 0)
    return (this.frames[i] ??= this.compose(k, rear, west))
  }

  /** Adelanta una pieza de las que faltan (alguien en un ángulo, o el vehículo en uno); devuelve si ya está todo. */
  warm(): boolean {
    for (let s = 0; s < this.seats.length; s++) for (let k = 1; k <= SEAT_TURNS; k++) for (const g of [k, -k]) {
      if (this.people[this.spot(s, g)]) continue
      this.person(s, g)
      return false
    }
    const i = this.frames.indexOf(null)
    if (i < 0) return true
    const a = i >> 1
    this.frame((a % TURN_STEPS) + 1, a >= TURN_STEPS, (i & 1) === 1)
    return false
  }

  private spot(s: number, g: number): number {
    return s * (SEAT_TURNS * 2 + 1) + g + SEAT_TURNS
  }

  private person(s: number, g: number): ImageData {
    const i = this.spot(s, g)
    let d = this.people[i]
    if (!d) {
      const c = (this.seats[s] as Seat).art(g / SEAT_TURNS)
      d = ctx2d(c).getImageData(0, 0, c.width, c.height)
      this.people[i] = d
    }
    return d
  }

  /** La carrocería, quienes van dentro (del más lejano al más cercano) y el cristal. */
  private compose(k: number, rear: boolean, west: boolean): HTMLCanvasElement {
    const phi = (k / TURN_STEPS) * (Math.PI / 2) * (rear ? -1 : 1)
    const flip = west ? -1 : 1
    if (this.last?.k !== k || this.last.rear !== rear) this.last = this.project(k, rear, phi)
    const { w, depth, over } = this.last
    const h = this.last.out.height
    const out = new ImageData(new Uint8ClampedArray(this.last.out.data), w, h)
    this.furnish(out.data, w, depth, phi, flip)
    const c = Math.cos(phi)
    const n = Math.sin(phi)
    const { side, globe } = this.v
    const L = side.width / 2
    const g = Math.max(1, Math.round((k / TURN_STEPS) * SEAT_TURNS)) * (rear ? -1 : 1)
    const yaw = west ? 1 - k / TURN_STEPS / 2 : k / TURN_STEPS / 2
    const gx = globe ? w / 2 + (globe.x + 0.5 - L) * c : 0
    const row = this.seats.map((s, i) => ({ s, i, a: s.x + 0.5 - L + (s.slip ? s.slip[0] + (s.slip[1] - s.slip[0]) * yaw : 0), t: s.t * flip })).sort((p, q) => p.a * n + p.t * c - q.a * n - q.t * c)
    for (const { s, i, a, t } of row) {
      const img = this.person(i, g)
      const z = a * n + t * c
      const left = Math.round(w / 2 + a * c - t * n - s.axis)
      const top = s.top - Math.round(s.lift ? s.lift[0] + (s.lift[1] - s.lift[0]) * yaw : 0)
      for (let y = Math.max(0, top); y < Math.min(h, s.cut, top + img.height); y++) for (let x = Math.max(0, left); x < Math.min(w, left + img.width); x++) {
        const f = ((y - top) * img.width + x - left) * 4
        const al = (img.data[f + 3] ?? 0) / 255
        if (al < 0.05 || (depth[y * w + x] ?? 0) > z) continue
        if (globe && Math.hypot(x + 0.5 - gx, y - globe.y) > globe.r - 0.5) continue
        if (this.rows[y] === 1 && this.behind(x + 0.5 - w / 2, y, z, a, t, c, n, flip)) continue
        blend(out.data, (y * w + x) * 4, img.data[f] ?? 0, img.data[f + 1] ?? 0, img.data[f + 2] ?? 0, al)
      }
    }
    for (let i = 0; i < over.length; i += 4) if ((over[i + 3] ?? 0) > 0) blend(out.data, i, over[i] ?? 0, over[i + 1] ?? 0, over[i + 2] ?? 0, (over[i + 3] ?? 0) / 255)
    const canvas = createCanvas(w, h)
    ctx2d(canvas).putImageData(out, 0, 0)
    return canvas
  }

  /** Lo que hay en un punto (`a` a lo largo, `t` a lo ancho; `flip` −1 en espejo) es un mueble. */
  private fitted(a: number, t: number, y: number, flip: number): boolean {
    const { side } = this.v
    const x = Math.floor(a + side.width / 2)
    if (x < 0 || x >= side.width) return false
    const i = y * side.width + x
    const u = t * flip
    return u >= (this.from[i] ?? 1) && u <= (this.to[i] ?? -1) && Math.abs(u) >= (this.gap[i] ?? 0)
  }

  /** Alguien sentado en (`a0`, `t0`) queda detrás de un mueble en esa columna: su respaldo, visto por detrás, o el salpicadero, de cara. */
  private behind(X: number, y: number, z0: number, a0: number, t0: number, c: number, n: number, flip: number): boolean {
    const room = BODY.near + BODY.side * (1 - Math.abs(n))
    for (let z = z0; z < z0 + 60; z += 1) {
      const a = X * c + z * n
      const t = z * c - X * n
      if (Math.abs(t - t0) <= BODY.half && Math.abs(a - a0) > room && this.fitted(a, t, y, flip)) return true
    }
    return false
  }

  /** Tramo del rayo de la columna `X` dentro de la caja del vehículo, de lo más cercano a lo más lejano. */
  private trace(X: number, c: number, n: number, step: number): Path {
    const p = this.ray
    const L = this.v.side.width / 2
    const D = this.v.front.width / 2
    p.n = 0
    const m1 = (-X * c) / n
    const q1 = L / Math.abs(n)
    let hi = m1 + q1
    let lo = m1 - q1
    if (c <= 1e-6) {
      if (Math.abs(X * n) > D) return p
    } else {
      const m = (X * n) / c
      hi = Math.min(hi, m + D / c)
      lo = Math.max(lo, m - D / c)
    }
    for (let z = hi - 0.05; z > lo && p.n < REACH; z -= step) {
      const t = z * c - X * n
      p.z[p.n] = z
      p.t[p.n] = t
      p.x[p.n] = Math.max(0, Math.min(L * 2 - 1, Math.floor(X * c + z * n + L)))
      p.e[p.n++] = Math.max(0, Math.min(D * 2 - 1, Math.floor(t + D)))
    }
    return p
  }

  /** La carrocería con el morro girado `phi` radianes hacia quien mira (negativo: alejándose). */
  private project(k: number, rear: boolean, phi: number): Shell {
    const { side, front, far } = this.v
    const { deep, clear } = this
    const c = Math.cos(phi)
    const n = Math.sin(phi)
    const sw = side.width
    const D = front.width / 2
    const end = n > 0 ? front : this.v.rear
    const ew = end.width
    const mask = this.masks[n > 0 ? 0 : 1]
    const w = Math.ceil(Math.hypot(sw / 2, D) * 2) + 2
    const h = side.height
    const out = new ImageData(w, h)
    const depth = new Float32Array(w * h).fill(NONE)
    const over = new Uint8ClampedArray(w * h * 4)
    const data = out.data
    /** Hay chapa en la columna `x` del costado, a `t` del centro (`e`, columna de la cara). */
    const solid = (line: number, face: number, x: number, t: number, e: number): boolean => {
      const half = deep[line + x] ?? -2
      if (half >= 0) return Math.abs(t) <= half
      if (half === -1) return mask[face + e] === 1
      if (half === -3) return t >= -D + WALL.in && t <= -D + WALL.in + WALL.thick
      return half === -4 && t >= D - WALL.in - WALL.thick && t <= D - WALL.in
    }
    // Luz: el costado pierde un poco al apartarse; la cara que se abre la va ganando.
    const kSide = 1 - 0.12 * Math.abs(n)
    const kEnd = 0.8 + 0.2 * Math.abs(n)
    const flat = Math.abs(n) > Math.abs(c)
    const ahead = n > 0 ? 1 : -1
    /** Pasos que se pueden saltar por columna vacía. */
    const leap = 1 / Math.max(0.02, Math.abs(n) * STEP)
    const sum = new Float32Array(h * 6)
    for (let px = 0; px < w; px++) {
      sum.fill(0)
      for (let s = 0; s < SUB; s++) {
        const p = this.trace(px - w / 2 + (s + 0.5) / SUB, c, n, STEP)
        if (p.n === 0) continue
        for (let y = 0; y < h; y++) {
          const line = y * sw
          const face = y * ew
          for (let i = 0; i < p.n; i++) {
            const x = p.x[i] ?? 0
            const gap = clear[line + x] ?? 0
            if (gap > 0) {
              i += Math.max(0, Math.floor((gap - 1) * leap) - 1)
              continue
            }
            const t = p.t[i] ?? 0
            const e = p.e[i] ?? 0
            if (!solid(line, face, x, t, e)) continue
            const half = deep[line + x] ?? -2
            const xn = Math.max(0, Math.min(sw - 1, x + (Math.abs(n) * STEP > 0.5 ? ahead : 0)))
            let cap: boolean
            if (half >= 0) {
              // Superficie curva: manda la vista a la que más mira ese punto.
              const slope = (Math.max(0, x > 0 ? (deep[line + x - 1] ?? 0) : 0) - Math.max(0, x < sw - 1 ? (deep[line + x + 1] ?? 0) : 0)) / 2
              cap = Math.abs(t) < half - 1.5 || slope * n > c
            } else {
              const front = xn === x ? i > 0 && !solid(line, face, p.x[i - 1] ?? 0, t, e) : !solid(line, face, xn, t, e)
              cap = (front || x + ahead < 0 || x + ahead >= sw) && (flat || solid(line, face, x, t + STEP * c, Math.min(ew - 1, Math.floor(t + STEP * c + D))))
            }
            let src = half === -3 && far ? far : side
            let q = (line + x) * 4
            if (cap && half >= -1) {
              if (mask[face + e] === 1) {
                src = end
                q = (face + e) * 4
              }
            } else if (cap && half === -4) {
              // Un tubo visto de canto: su color, no el contorno.
              for (let j = 1; j <= 2; j++) if ((deep[line + x - ahead * j] ?? -2) === -4) q = (line + x - ahead * j) * 4
            }
            const lit = src === end ? kEnd : kSide
            const o = y * 6
            sum[o] = (sum[o] ?? 0) + (src.data[q] ?? 0) * lit
            sum[o + 1] = (sum[o + 1] ?? 0) + (src.data[q + 1] ?? 0) * lit
            sum[o + 2] = (sum[o + 2] ?? 0) + (src.data[q + 2] ?? 0) * lit
            sum[o + 3] = (sum[o + 3] ?? 0) + (src.data[q + 3] ?? 0)
            sum[o + 5] = (sum[o + 4] ?? 0) > 0 ? Math.max(sum[o + 5] ?? 0, p.z[i] ?? 0) : (p.z[i] ?? 0)
            sum[o + 4] = (sum[o + 4] ?? 0) + 1
            break
          }
        }
      }
      for (let y = 0; y < h; y++) {
        const hits = sum[y * 6 + 4] ?? 0
        if (hits === 0 || hits * 2 < SUB) continue
        const i = (y * w + px) * 4
        for (let j = 0; j < 4; j++) data[i + j] = (sum[y * 6 + j] ?? 0) / hits
        depth[y * w + px] = sum[y * 6 + 5] ?? 0
      }
    }
    this.glaze(data, w, depth, over, c, n)
    return { k, rear, w, out, depth, over }
  }

  /** Lo de cristal: la burbuja del submarino y el parabrisas. */
  private glaze(data: Uint8ClampedArray, w: number, depth: Float32Array, over: Uint8ClampedArray, c: number, n: number): void {
    const { side, front, globe, shield } = this.v
    const sw = side.width
    const h = side.height
    const L = sw / 2
    const D = front.width / 2
    if (globe) {
      // Se ve igual desde cualquier lado: por delante o por detrás del casco según el ángulo.
      const ga = globe.x + 0.5 - L
      const r = globe.r + 2.4
      const x0 = w / 2 + ga * c
      for (let y = Math.max(0, Math.floor(globe.y - r)); y < Math.min(h, globe.y + r + 1); y++) for (let px = Math.max(0, Math.floor(x0 - r)); px < Math.min(w, x0 + r + 1); px++) {
        const o = y * w + px
        const dx = px + 0.5 - x0
        const e = (y * sw + Math.max(0, Math.min(sw - 1, Math.floor(globe.x + 0.5 + dx)))) * 4
        const rim = r * r - dx * dx - (y - globe.y) * (y - globe.y)
        if (rim <= 0 || (depth[o] ?? NONE) > ga * n + Math.sqrt(rim) + 1) continue
        if ((globe.glass.data[e + 3] ?? 0) > 0) for (let q = 0; q < 4; q++) over[o * 4 + q] = globe.glass.data[e + q] ?? 0
        if ((globe.back.data[e + 3] ?? 0) === 0) continue
        for (let q = 0; q < 4; q++) data[o * 4 + q] = globe.back.data[e + q] ?? 0
        depth[o] = NONE
      }
    }
    if (!shield || Math.abs(n) < 0.05) return
    // El parabrisas: por encima de todos si se ve de cara; si no, al fondo.
    const d = shield.art.data
    for (let y = 0; y < h; y++) for (let px = 0; px < w; px++) {
      const X = px + 0.5 - w / 2
      const z = (shield.at(y) + 0.5 - L - X * c) / n
      const t = z * c - X * n
      const o = y * w + px
      if (Math.abs(t) >= D || z <= (depth[o] ?? NONE)) continue
      const e = (y * front.width + Math.floor(t + D)) * 4
      const q = (d[e + 3] ?? 0) / 255
      if (q > 0 && n > 0) for (let j = 0; j < 4; j++) over[o * 4 + j] = d[e + j] ?? 0
      else if (q > 0) blend(data, o * 4, d[e] ?? 0, d[e + 1] ?? 0, d[e + 2] ?? 0, q)
    }
  }

  /** Muebles: por delante del fondo y por detrás de la carrocería. */
  private furnish(data: Uint8ClampedArray, w: number, depth: Float32Array, phi: number, flip: number): void {
    const { side, room } = this.v
    const { from, to } = this
    const c = Math.cos(phi)
    const n = Math.sin(phi)
    const sw = side.width
    const flat = Math.abs(n) > Math.abs(c)
    const s = n > 0 ? -1 : 1
    const img = room.side.data
    for (let px = 0; px < w; px++) {
      const X = px + 0.5 - w / 2
      const p = this.trace(X, c, n, 1)
      if (p.n > 0) for (let y = 0; y < side.height; y++) {
        if (this.rows[y] === 0) continue
        const o = y * w + px
        const line = y * sw
        const stop = depth[o] ?? NONE
        for (let k = 0; k < p.n; k++) {
          const z = p.z[k] ?? 0
          if (z <= stop) break
          const i = line + (p.x[k] ?? 0)
          const t = p.t[k] ?? 0
          const u = t * flip
          if (u < (from[i] ?? 1) || u > (to[i] ?? -1) || Math.abs(u) < (this.gap[i] ?? 0)) continue
          // La cara que mira a lo largo es lisa, con sus cantos en sombra; la otra es la de la lámina.
          const a = X * c + z * n
          const cap = !this.fitted(a + STEP * n * 1.3, t, y, flip) && (flat || this.fitted(a, t + STEP * c * 1.3, y, flip))
          let e = i
          let lit = 0.94
          if (cap) {
            for (let q = 1; q <= 3; q++) if ((to[i + s * q] ?? -1) > (from[i + s * q] ?? 1)) e = i + s * q
            if (u > (to[i] ?? 0) - 1.2 || u < (from[i] ?? 0) + 1.2) lit = 0.5
          }
          for (let q = 0; q < 3; q++) data[o * 4 + q] = (img[e * 4 + q] ?? 0) * lit
          data[o * 4 + 3] = 255
          break
        }
      }
    }
  }
}

/** Mezcla un color con opacidad `a` sobre el píxel `i`. */
function blend(d: Uint8ClampedArray, i: number, r: number, g: number, b: number, a: number): void {
  const u = ((d[i + 3] ?? 0) / 255) * (1 - a)
  const o = a + u
  d[i] = (r * a + (d[i] ?? 0) * u) / o
  d[i + 1] = (g * a + (d[i + 1] ?? 0) * u) / o
  d[i + 2] = (b * a + (d[i + 2] ?? 0) * u) / o
  d[i + 3] = o * 255
}
