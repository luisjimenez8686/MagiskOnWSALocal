import { M, TONE_COUNT, type Mat } from './palette'

/**
 * Lienzo indexado (material + tono por píxel) para hornear animales a resolución de 1 px. Un cuerpo es una
 * piel continua sobre una espina (`tube`): cada píxel conoce su lugar a lo largo y a lo ancho del cuerpo, y de
 * ahí salen el volumen, el vientre y los dibujos de la piel. Solo se usa al hornear, nunca por frame.
 */

export type PatternKind = 'stripes' | 'bands' | 'spots' | 'saddle' | 'mottle' | 'rosette' | 'dapple' | 'lateral'

/** Dibujo de la piel. `size` en píxeles; `reach` (-1 vientre … 1 lomo) hasta dónde baja; `amount` cantidad 0–1. */
export interface Pattern {
  readonly kind: PatternKind
  readonly size: number
  readonly reach?: number
  readonly amount?: number
}

export interface TubeO {
  /** Material del vientre y altura a la que empieza (0 = mitad del cuerpo). */
  readonly belly?: Mat | undefined
  readonly bellyAt?: number | undefined
  /** Tramo de la espina (0–1) que lleva vientre. */
  readonly bellyFrom?: number | undefined
  readonly bellyTo?: number | undefined
  readonly pat?: Pattern | undefined
  readonly patMat?: Mat | undefined
  /** Tramos sin línea interior (la pieza se funde con lo que tiene debajo). */
  readonly openTo?: number | undefined
  readonly openFrom?: number | undefined
  /** Tono añadido (negativo = más oscuro). */
  readonly shift?: number | undefined
  /** Piel con textura de escamas (0–1). */
  readonly scales?: number | undefined
  /** Desfase del patrón para que cada pieza no repita el mismo dibujo. */
  readonly seed?: number | undefined
}

export interface CommitO {
  /** Oscurece un poco lo que queda justo debajo de la pieza (sombra de contacto). */
  readonly ao?: boolean | undefined
  /** Sin contorno (detalles pintados encima). */
  readonly bare?: boolean | undefined
}

export const LX = -0.3
export const LY = -0.72
export const LZ = 0.626

/** Punto del animal: perfil (x, y) y fondo z (positivo, el costado de quien mira). */
export interface Spot { x: number; y: number; z: number }
export type Warp = (x: number, y: number, out: Spot) => void

/** Medida que cambia de un punto a otro del perfil (px). */
export type Across = (x: number, y: number) => number

/** Ruido entero estable 0–1. */
export function hash(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/**
 * El mismo ruido en enteros de 30 bits: `GRAIN * grain(…)` es `hash(…)`. Para lo que se dibuja en cada fotograma: un entero así viaja
 * sin ocupar memoria, y un número con decimales que sale de una función, no siempre.
 */
export const GRAIN = 1 / 1073741824
export function grain(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return (h ^ (h >>> 16)) >>> 2
}

/** Ruido suave 0–1 en celdas de `size`. */
export function noise(x: number, y: number, size: number, seed = 0): number {
  const gx = x / size
  const gy = y / size
  const x0 = Math.floor(gx)
  const y0 = Math.floor(gy)
  const fx = gx - x0
  const fy = gy - y0
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash(x0, y0, seed) * (1 - ux) + hash(x0 + 1, y0, seed) * ux
  const b = hash(x0, y0 + 1, seed) * (1 - ux) + hash(x0 + 1, y0 + 1, seed) * ux
  return a * (1 - uy) + b * uy
}

export function toneOf(l: number): number {
  return l > 0.92 ? 4 : l > 0.7 ? 3 : l > 0.16 ? 2 : l > -0.3 ? 1 : 0
}

export class Raster {
  /** Dibuja al animal girado (`TurnRaster`); si no, de perfil. */
  readonly turned: boolean = false
  /**
   * Dónde cae a lo ancho lo que se dibuja ahora. De perfil no cambia nada: solo lo usa `TurnRaster`. `lane` = px del
   * plano central al eje de la pieza (positivo, el lado de quien mira); `lean`, cuánto se aparta además en cada punto;
   * `girth`, ancho respecto del alto; `thick`, medio grueso de las láminas; `pair`, si está a los dos lados; `over`, px
   * que se adelanta para que la pieza no se hunda en la que pisa.
   */
  lane = 0
  lean: Across | null = null
  girth = 1
  thick: number | Across = 1
  pair = false
  over = 0
  /** Ancho del cuerpo de este animal respecto de su alto. */
  build = 1
  /** Cuánto mira de frente: 0 de perfil, 1 de cara. */
  facing = 0
  /** Lleva lo que se dibuja a otro sitio (las alas se dibujan en planta y se despliegan a lo ancho). */
  warp: Warp | null = null
  readonly mat: Uint8Array
  readonly tone: Uint8Array
  // Pieza en curso: máscara (1 normal, 2 sin línea interior), material, tono y distancia al centro.
  protected readonly mark: Uint8Array
  protected readonly pm: Uint8Array
  protected readonly pt: Uint8Array
  private readonly best: Float32Array
  protected readonly bu: Float32Array
  protected readonly bn: Float32Array
  protected readonly bx: Float32Array
  private readonly by: Float32Array
  protected readonly ba: Float32Array
  protected readonly stampId: Int32Array
  private stamp = 0
  /** Última fila dibujable (suelo): nada asoma por debajo de los pies. */
  floor: number
  protected x0 = 0
  protected y0 = 0
  protected x1 = -1
  protected y1 = -1
  // Recorte del tubo en curso.
  private tx0 = 0
  private ty0 = 0
  private tx1 = -1
  private ty1 = -1

  constructor(readonly w: number, readonly h: number) {
    const n = w * h
    this.floor = h - 1
    this.mat = new Uint8Array(n)
    this.tone = new Uint8Array(n)
    this.mark = new Uint8Array(n)
    this.pm = new Uint8Array(n)
    this.pt = new Uint8Array(n)
    this.best = new Float32Array(n)
    this.bu = new Float32Array(n)
    this.bn = new Float32Array(n)
    this.bx = new Float32Array(n)
    this.by = new Float32Array(n)
    this.ba = new Float32Array(n)
    this.stampId = new Int32Array(n)
  }

  clear(): void {
    this.mat.fill(0)
    this.tone.fill(0)
    this.mark.fill(0)
    this.x0 = this.w
    this.y0 = this.h
    this.x1 = -1
    this.y1 = -1
    this.lane = this.over = 0
    this.lean = null
    this.warp = null
    this.girth = this.thick = this.build = 1
    this.pair = false
  }

  protected grow(x0: number, y0: number, x1: number, y1: number): void {
    if (x0 < this.x0) this.x0 = Math.max(0, x0)
    if (y0 < this.y0) this.y0 = Math.max(0, y0)
    if (x1 > this.x1) this.x1 = Math.min(this.w - 1, x1)
    if (y1 > this.y1) this.y1 = Math.min(this.h - 1, y1)
  }

  /**
   * Añade a la pieza en curso una piel sobre la espina `p` (tripletas x, y, radio). Se recorre de la cola a la
   * cabeza: el lomo queda a la derecha del avance. Catmull–Rom entre los puntos.
   */
  tube(p: readonly number[], m: Mat, o: TubeO = {}): void {
    const n = Math.floor(p.length / 3)
    if (n < 2) return
    const id = ++this.stamp
    this.tx0 = this.w
    this.ty0 = this.h
    this.tx1 = -1
    this.ty1 = -1
    let arc = 0
    let px = NaN
    let py = NaN
    const at = (i: number, k: number): number => p[Math.max(0, Math.min(n - 1, i)) * 3 + k] ?? 0
    for (let s = 0; s < n - 1; s++) {
      const ax = at(s - 1, 0), bx = at(s, 0), cx = at(s + 1, 0), dx = at(s + 2, 0)
      const ay = at(s - 1, 1), by = at(s, 1), cy = at(s + 1, 1), dy = at(s + 2, 1)
      const r0 = at(s, 2), r1 = at(s + 1, 2)
      // Los tramos gruesos no necesitan tanta densidad: el disco tapa el paso.
      const steps = Math.max(3, Math.ceil(Math.hypot(cx - bx, cy - by) * (Math.min(r0, r1) > 5 ? 0.75 : 1.4)))
      for (let k = s === 0 ? 0 : 1; k <= steps; k++) {
        const t = k / steps
        const t2 = t * t
        const t3 = t2 * t
        const x = 0.5 * (2 * bx + (cx - ax) * t + (2 * ax - 5 * bx + 4 * cx - dx) * t2 + (3 * bx - ax - 3 * cx + dx) * t3)
        const y = 0.5 * (2 * by + (cy - ay) * t + (2 * ay - 5 * by + 4 * cy - dy) * t2 + (3 * by - ay - 3 * cy + dy) * t3)
        const e = t2 * (3 - 2 * t)
        const r = Math.max(0.55, r0 + (r1 - r0) * e)
        let tx = 0.5 * (cx - ax + 2 * (2 * ax - 5 * bx + 4 * cx - dx) * t + 3 * (3 * bx - ax - 3 * cx + dx) * t2)
        let ty = 0.5 * (cy - ay + 2 * (2 * ay - 5 * by + 4 * cy - dy) * t + 3 * (3 * by - ay - 3 * cy + dy) * t2)
        const tl = Math.hypot(tx, ty) || 1
        tx /= tl
        ty /= tl
        if (!Number.isNaN(px)) arc += Math.hypot(x - px, y - py)
        px = x
        py = y
        this.ball(id, x, y, r, tx, ty, (s + t) / (n - 1), arc)
      }
    }
    this.skin(id, m, o)
  }

  /** Color de la piel que dejaron las rebanadas del tubo `id`. */
  protected skin(id: number, m: Mat, o: TubeO): void {
    if (this.tx1 < this.tx0) return
    this.grow(this.tx0, this.ty0, this.tx1, this.ty1)
    const openTo = o.openTo ?? -1
    const openFrom = o.openFrom ?? 2
    for (let yy = this.ty0; yy <= this.ty1; yy++) {
      for (let xx = this.tx0; xx <= this.tx1; xx++) {
        const i = yy * this.w + xx
        if (this.stampId[i] !== id) continue
        const u = this.bu[i] ?? 0
        const l = (this.bx[i] ?? 0) * LX + (this.by[i] ?? 0) * LY + Math.sqrt(Math.max(0, 1 - (this.best[i] ?? 0))) * LZ
        const k = skinAt(m, o, u, this.bn[i] ?? 0, this.ba[i] ?? 0, l, xx, yy)
        this.mark[i] = u <= openTo || u >= openFrom ? 2 : 1
        this.pm[i] = k >> 3
        this.pt[i] = k & 7
      }
    }
  }

  /** Una rebanada de la piel: disco de radio `r` en (x, y), con la espina hacia (tx, ty). */
  protected ball(id: number, x: number, y: number, r: number, tx: number, ty: number, u: number, arc: number): void {
    const ix0 = Math.max(0, Math.ceil(x - r))
    const ix1 = Math.min(this.w - 1, Math.floor(x + r))
    const iy0 = Math.max(0, Math.ceil(y - r))
    const iy1 = Math.min(this.floor, Math.floor(y + r))
    const inv = 1 / r
    for (let yy = iy0; yy <= iy1; yy++) {
      const ny = (yy - y) * inv
      for (let xx = ix0; xx <= ix1; xx++) {
        const nx = (xx - x) * inv
        const d = nx * nx + ny * ny
        if (d > 1) continue
        const i = yy * this.w + xx
        if (this.stampId[i] === id && (this.best[i] ?? 9) <= d) continue
        this.stampId[i] = id
        this.best[i] = d
        this.bu[i] = u
        this.bn[i] = nx * -ty + ny * tx
        this.bx[i] = nx
        this.by[i] = ny
        this.ba[i] = arc
      }
    }
    if (ix0 < this.tx0) this.tx0 = ix0
    if (iy0 < this.ty0) this.ty0 = iy0
    if (ix1 > this.tx1) this.tx1 = ix1
    if (iy1 > this.ty1) this.ty1 = iy1
  }

  /** Polígono relleno (par–impar). `tone` fijo o función de la posición. */
  poly(p: readonly number[], m: Mat, tone: number | ((x: number, y: number) => number) = 2, open = false, matAt?: (x: number, y: number) => Mat): void {
    const n = Math.floor(p.length / 2)
    let y0 = Infinity
    let y1 = -Infinity
    for (let i = 0; i < n; i++) {
      const y = p[i * 2 + 1] ?? 0
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
    const iy0 = Math.max(0, Math.floor(y0))
    const iy1 = Math.min(this.floor, Math.ceil(y1))
    const xs: number[] = []
    for (let yy = iy0; yy <= iy1; yy++) {
      xs.length = 0
      const yc = yy + 0.01
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        const ay = p[i * 2 + 1] ?? 0
        const by = p[j * 2 + 1] ?? 0
        if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) {
          const ax = p[i * 2] ?? 0
          const bx = p[j * 2] ?? 0
          xs.push(ax + ((yc - ay) / (by - ay)) * (bx - ax))
        }
      }
      xs.sort((a, b) => a - b)
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const a = Math.max(0, Math.round(xs[k] ?? 0))
        const b = Math.min(this.w - 1, Math.round(xs[k + 1] ?? 0))
        if (b < a) continue
        this.grow(a, yy, b, yy)
        for (let xx = a; xx <= b; xx++) {
          const t = typeof tone === 'number' ? tone : tone(xx, yy)
          this.cell(xx, yy, matAt ? matAt(xx, yy) : m, t < 0 ? 0 : t > 6 ? 6 : Math.round(t), open)
        }
      }
    }
  }

  /** Un píxel de una lámina de la pieza en curso. */
  protected cell(xx: number, yy: number, m: Mat, t: number, open: boolean): void {
    const i = yy * this.w + xx
    this.mark[i] = open ? 2 : 1
    this.pm[i] = m
    this.pt[i] = t
  }

  /** Punto de la pieza en curso. */
  dot(x: number, y: number, m: Mat, tone = 2): void {
    const xx = Math.round(x)
    const yy = Math.round(y)
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return
    this.cell(xx, yy, m, tone, false)
    this.grow(xx, yy, xx, yy)
  }

  /** Dibujito que siempre se ve de frente aunque el animal gire (los ojos): `at` da material × 8 + tono, o 0 si no hay nada. */
  decal(x0: number, y0: number, w: number, h: number, at: (x: number, y: number) => number): void {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = at(x, y)
      if (k !== 0) this.put(x0 + x, y0 + y, (k >> 3) as Mat, k & 7, false)
    }
  }

  /** Pinta directo sobre lo ya dibujado (`only`: solo si hay algo debajo). */
  put(x: number, y: number, m: Mat, tone = 2, only = false): void {
    const xx = Math.round(x)
    const yy = Math.round(y)
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return
    const i = yy * this.w + xx
    if (only && this.mat[i] === 0) return
    this.mat[i] = m
    this.tone[i] = tone
  }

  matAt(x: number, y: number): number {
    const xx = Math.round(x)
    const yy = Math.round(y)
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return 0
    return this.mat[yy * this.w + xx] ?? 0
  }

  /** Cambia el tono de un píxel ya dibujado (arrugas, pliegues, luces). */
  shade(x: number, y: number, d: number): void {
    const xx = Math.round(x)
    const yy = Math.round(y)
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return
    const i = yy * this.w + xx
    const t = this.tone[i] ?? 0
    if (this.mat[i] === 0 || t > 4) return
    this.tone[i] = Math.max(0, Math.min(4, t + d))
  }

  /** Línea de 1 px pintada encima. */
  line(xa: number, ya: number, xb: number, yb: number, m: Mat, tone = 2, only = true): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(xb - xa), Math.abs(yb - ya))))
    for (let i = 0; i <= n; i++) this.put(xa + ((xb - xa) * i) / n, ya + ((yb - ya) * i) / n, m, tone, only)
  }

  /** Cierra la pieza: contorno oscuro hacia fuera, línea suave donde pisa otra pieza y sombra de contacto. */
  commit(o: CommitO = {}): void {
    if (this.x1 < this.x0) return
    const w = this.w
    const x0 = Math.max(0, this.x0 - 2)
    const y0 = Math.max(0, this.y0 - 2)
    const x1 = Math.min(w - 1, this.x1 + 2)
    const y1 = Math.min(this.h - 1, this.y1 + 3)
    const mark = this.mark
    if (o.ao) {
      for (let y = y1; y > y0 + 1; y--) for (let x = x0; x <= x1; x++) {
        const i = y * w + x
        if (mark[i] !== 0 || this.mat[i] === 0) continue
        if (mark[i - 2 * w] === 1 || mark[i - w] === 1 && mark[i] === 0 || (y > y0 + 3 && mark[i - 3 * w] === 1)) {
          const t = this.tone[i] ?? 0
          if (t > 0 && t < 5) this.tone[i] = t - 1
        }
      }
    }
    if (!o.bare) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x
        if (mark[i] !== 0) continue
        let k = -1
        let closed = false
        if (y > 0 && mark[i - w] !== 0) { k = i - w; closed ||= mark[k] === 1 }
        if (y < this.h - 1 && mark[i + w] !== 0) { k = i + w; closed ||= mark[k] === 1 }
        if (x > 0 && mark[i - 1] !== 0) { k = i - 1; closed ||= mark[k] === 1 }
        if (x < w - 1 && mark[i + 1] !== 0) { k = i + 1; closed ||= mark[k] === 1 }
        if (k < 0) continue
        const m = this.pm[k] ?? 0
        if (this.mat[i] !== 0) {
          if (!closed) continue
          this.mat[i] = m
          this.tone[i] = 6
        } else {
          this.mat[i] = m
          this.tone[i] = 5
        }
      }
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x
      if (mark[i] === 0) continue
      this.mat[i] = this.pm[i] ?? 0
      this.tone[i] = this.pt[i] ?? 0
      mark[i] = 0
    }
    this.x0 = w
    this.y0 = this.h
    this.x1 = -1
    this.y1 = -1
  }

  /** Vuelca a RGBA con la tabla de color de una piel. */
  paint(table: Uint8Array, out: Uint8ClampedArray, ox: number, oy: number, ow: number, oh: number): void {
    for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
      const sx = x + ox
      const sy = y + oy
      const j = (y * ow + x) * 4
      if (sx < 0 || sy < 0 || sx >= this.w || sy >= this.h) continue
      const i = sy * this.w + sx
      const m = this.mat[i] ?? 0
      if (m === 0) continue
      const c = (m * TONE_COUNT + (this.tone[i] ?? 0)) * 3
      out[j] = table[c] ?? 0
      out[j + 1] = table[c + 1] ?? 0
      out[j + 2] = table[c + 2] ?? 0
      out[j + 3] = 255
    }
  }
}

/** Material × 8 + tono de un punto de la piel: `u` y `a` = lugar en la espina (0–1 y px), `side` = −1 vientre … 1 lomo, `l` = luz. */
export function skinAt(m: Mat, o: TubeO, u: number, side: number, a: number, l: number, xx: number, yy: number): number {
  const belly = o.belly ?? 0
  const seed = o.seed ?? 0
  const scales = o.scales ?? 0
  let mm: number = m
  if (belly !== 0 && u >= (o.bellyFrom ?? 0) && u <= (o.bellyTo ?? 1) && side < -(o.bellyAt ?? 0.3) - (hash(a >> 1, 3, seed) - 0.5) * 0.12) {
    mm = belly
    l += 0.12
  } else if (o.pat && patterned(o.pat, a, side, xx, yy, seed)) {
    mm = o.patMat ?? M.pat
  }
  let t = toneOf(l) + (o.shift ?? 0)
  if (scales > 0 && mm !== belly && t > 0 && t < 4) {
    const q = hash(xx, yy, seed + 7)
    if (q < 0.05 * scales) t++
    else if (q > 1 - 0.06 * scales) t--
  }
  return mm * 8 + (t < 0 ? 0 : t > 4 ? 4 : t)
}

/** ¿Lleva dibujo este punto de la piel? `a` = longitud recorrida en px; `side` = -1 vientre … 1 lomo. */
function patterned(p: Pattern, a: number, side: number, x: number, y: number, seed: number): boolean {
  const reach = p.reach ?? -0.1
  const amt = p.amount ?? 0.5
  if (side < reach && p.kind !== 'bands') return false
  const z = p.size
  switch (p.kind) {
    case 'stripes': {
      // Rayas que nacen gruesas en el lomo y se afilan hacia el vientre.
      const wob = (noise(a, side * 9, z * 1.3, seed) - 0.5) * z * 0.7
      const f = (((a + side * z * 0.35 + wob) / z) % 1 + 1) % 1
      const k = (side - reach) / Math.max(0.2, 1 - reach)
      return f < amt * (0.25 + k * 0.85)
    }
    case 'bands': {
      const wob = (noise(a, side * 6, z, seed) - 0.5) * z * 0.4
      return (((a + wob) / z) % 1 + 1) % 1 < amt
    }
    case 'spots':
    case 'rosette':
    case 'dapple': {
      const gx = a / z
      const gy = (side * 1.4 * 9) / z
      const cx = Math.floor(gx)
      const cy = Math.floor(gy)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const h1 = hash(cx + i, cy + j, seed)
        if (h1 > amt + 0.25) continue
        const dx = gx - (cx + i + 0.2 + hash(cx + i, cy + j, seed + 1) * 0.6)
        const dy = gy - (cy + j + 0.2 + hash(cx + i, cy + j, seed + 2) * 0.6)
        const r = Math.hypot(dx, dy)
        const rad = 0.2 + hash(cx + i, cy + j, seed + 3) * 0.16
        if (p.kind === 'rosette' ? r < rad + 0.1 && r > rad - 0.13 : p.kind === 'dapple' ? r < rad * 0.62 : r < rad) return true
      }
      return false
    }
    case 'saddle':
      return side > reach + (noise(a, 2, z, seed) - 0.5) * 0.7
    case 'lateral': {
      const e = (noise(a, 5, z, seed) - 0.5) * 0.16
      return side > reach + e && side < reach + 0.18 + amt * 0.3 + e
    }
    case 'mottle':
      return noise(x, y, z, seed) * 0.7 + noise(x, y, z * 0.45, seed + 9) * 0.3 > 1 - amt * 0.62 - (side - reach) * 0.1
  }
}
