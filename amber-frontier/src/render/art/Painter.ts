import { createCanvas, ctx2d, type Ctx2D } from '../sprites/pixelArt'
import { hash } from '../sprites/dino/Raster'
import type { Motion } from '../Motion'

/**
 * Pintor por píxel para hornear escenarios, edificios y personajes (nunca se usa por frame).
 *
 * - Cada material es una rampa de 7 tonos con el matiz desplazado: sombras frías y luces cálidas.
 * - La luz viene de arriba a la izquierda; el volumen sale de la normal de cada forma más un relieve de ruido.
 * - Las piezas se pintan entre `begin()` y `end()`: al cerrarlas reciben un contorno del color propio
 *   oscurecido (no una línea negra uniforme) y dejan una sombra de contacto sobre lo que tienen detrás.
 * - Con `wrap`, lo que cruza el borde del lienzo sigue por el otro lado: los tiles no tienen costura.
 */
export type RGB = readonly [number, number, number]
export type Ramp = readonly [RGB, RGB, RGB, RGB, RGB, RGB, RGB]

export const LX = -0.48
export const LY = -0.7
export const LZ = 0.53

export function rgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

export function css(c: RGB): string {
  return `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
}

const COOL = rgb('#17163a')
const WARM = rgb('#fff3cf')

/** Rampa de 7 tonos a partir del tono medio. `k` = contraste; `cool`/`warm` tiñen sombras y luces. */
export function ramp(base: string, k = 1, cool: string | RGB = COOL, warm: string | RGB = WARM): Ramp {
  const b = rgb(base)
  const c = typeof cool === 'string' ? rgb(cool) : cool
  const w = typeof warm === 'string' ? rgb(warm) : warm
  const m = (t: RGB, a: number): RGB => mix(b, t, Math.min(0.92, a * k))
  return [m(c, 0.72), m(c, 0.5), m(c, 0.25), b, m(w, 0.2), m(w, 0.42), m(w, 0.68)]
}

/** Rampa entera desplazada hacia un color (bruma, tinte de plano lejano). */
export function haze(r: Ramp, to: string, t: number): Ramp {
  const c = rgb(to)
  return [mix(r[0], c, t), mix(r[1], c, t), mix(r[2], c, t), mix(r[3], c, t), mix(r[4], c, t), mix(r[5], c, t), mix(r[6], c, t)]
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const
export function bayer(x: number, y: number): number {
  return ((BAYER[((y & 3) << 2) | (x & 3)] ?? 0) + 0.5) / 16
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v
}

/** Tono de la rampa para una luz de −1 (sombra) a 1 (brillo). */
export function tone(r: Ramp, l: number): RGB {
  return r[clamp(Math.round(3 + l * 3), 0, 6)] ?? r[3]
}

/** Color en un solo número, para buscarlo en un conjunto. */
export const packed = (c: RGB): number => (Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2])

/** Color en hexadecimal (el de las piezas animadas). */
export function hex(c: RGB): string {
  const h = (v: number): string => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')
  return `#${h(c[0])}${h(c[1])}${h(c[2])}`
}

export interface EndO {
  /** Oscuridad del contorno (0 = sin contorno). */
  readonly ink?: number
  /** Sombra de contacto sobre lo que hay detrás (0–1). */
  readonly shadow?: number
  /** Opacidad de la pieza entera. */
  readonly alpha?: number
  /** Funde con lo que tiene al lado: solo lleva contorno y sombra entre estas dos columnas. */
  readonly only?: readonly [number, number]
}

export class Painter {
  readonly w: number
  readonly h: number
  readonly wrap: boolean
  /** Lo que se moverá por encima de este dibujo: agua, luces, humo… (cada pieza apunta lo suyo al pintarse). */
  life: Motion[] = []
  /** Origen horizontal: lo que se pinta en `x` cae en `x + ox` (construcciones por módulos). */
  ox = 0
  private readonly buf: Uint8ClampedArray
  private readonly piece: Uint8ClampedArray
  private open = false
  private x0 = 0
  private y0 = 0
  private x1 = 0
  private y1 = 0

  constructor(w: number, h: number, wrap = false) {
    this.w = w
    this.h = h
    this.wrap = wrap
    this.buf = new Uint8ClampedArray(w * h * 4)
    this.piece = new Uint8ClampedArray(w * h * 4)
  }

  private col(x: number): number {
    if (!this.wrap) return x
    const m = x % this.w
    return m < 0 ? m + this.w : m
  }

  put(x: number, y: number, c: RGB, a = 1): void {
    x = Math.round(x) + this.ox
    y = Math.round(y)
    if (y < 0 || y >= this.h || a <= 0) return
    x = this.col(x)
    if (x < 0 || x >= this.w) return
    const i = (y * this.w + x) * 4
    const d = this.open ? this.piece : this.buf
    if (this.open) {
      if (x < this.x0) this.x0 = x
      if (x > this.x1) this.x1 = x
      if (y < this.y0) this.y0 = y
      if (y > this.y1) this.y1 = y
    }
    const da = (d[i + 3] ?? 0) / 255
    if (a >= 1 || da === 0) {
      d[i] = c[0]
      d[i + 1] = c[1]
      d[i + 2] = c[2]
      d[i + 3] = a >= 1 ? 255 : a * 255
      return
    }
    const o = a + da * (1 - a)
    d[i] = (c[0] * a + (d[i] ?? 0) * da * (1 - a)) / o
    d[i + 1] = (c[1] * a + (d[i + 1] ?? 0) * da * (1 - a)) / o
    d[i + 2] = (c[2] * a + (d[i + 2] ?? 0) * da * (1 - a)) / o
    d[i + 3] = o * 255
  }

  /** Color ya pintado (pieza abierta o fondo), o null si está vacío. */
  get(x: number, y: number): RGB | null {
    x = this.col(Math.round(x) + this.ox)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null
    const i = (y * this.w + x) * 4
    const d = this.open && (this.piece[i + 3] ?? 0) > 0 ? this.piece : this.buf
    return (d[i + 3] ?? 0) < 8 ? null : [d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0]
  }

  /** Opacidad (0–1) de lo ya pintado. */
  alpha(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0
    return (this.buf[(y * this.w + x) * 4 + 3] ?? 0) / 255
  }

  has(x: number, y: number): boolean {
    x = this.col(Math.round(x) + this.ox)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false
    return ((this.open ? this.piece : this.buf)[(y * this.w + x) * 4 + 3] ?? 0) > 100
  }

  /** Pinta un módulo con el origen desplazado `dx` px: su dibujo y sus piezas animadas. */
  at(dx: number, fn: () => void): void {
    const from = this.life.length
    this.ox += dx
    fn()
    this.ox -= dx
    this.carry(from, dx)
  }

  /** Desplaza las piezas animadas apuntadas desde la `from`-ésima. */
  carry(from: number, dx: number): void {
    if (dx !== 0) this.life = this.life.map((m, i) => (i < from ? m : { ...m, x: m.x + dx, ...(m.path && m.k === 'flow' ? { path: m.path.map((v, k) => (k % 2 ? v : v + dx)) } : {}) }))
  }

  begin(): void {
    this.open = true
    this.x0 = this.w
    this.y0 = this.h
    this.x1 = -1
    this.y1 = -1
  }

  end(o: EndO = {}): void {
    const ink = o.ink ?? 0.62
    const shadow = o.shadow ?? 0.24
    const alpha = o.alpha ?? 1
    const { w, h, piece, buf } = this
    this.open = false
    if (this.x1 < this.x0) return
    const on = (x: number, y: number): number => {
      if (y < 0 || y >= h) return -1
      x = this.col(x)
      if (x < 0 || x >= w) return -1
      const i = (y * w + x) * 4
      return (piece[i + 3] ?? 0) > 100 ? i : -1
    }
    const xa = this.wrap ? this.x0 - 3 : Math.max(0, this.x0 - 3)
    const xb = this.wrap ? this.x1 + 3 : Math.min(w - 1, this.x1 + 3)
    const ya = Math.max(0, this.y0 - 1)
    const yb = Math.min(h - 1, this.y1 + 3)
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const i = (y * w + this.col(x)) * 4
      if ((piece[i + 3] ?? 0) > 100 || (o.only && (x < o.only[0] + this.ox || x > o.only[1] + this.ox))) continue
      // Contorno: el color de la pieza vecina, oscurecido.
      if (ink > 0) {
        let n = on(x, y + 1)
        if (n < 0) n = on(x + 1, y)
        if (n < 0) n = on(x - 1, y)
        if (n < 0) n = on(x, y - 1)
        if (n >= 0) {
          const k = 1 - ink
          const r = (piece[n] ?? 0) * k * 0.8 + 12 * ink
          const gg = (piece[n + 1] ?? 0) * k * 0.78 + 11 * ink
          const b = (piece[n + 2] ?? 0) * k * 0.9 + 26 * ink
          buf[i] = r
          buf[i + 1] = gg
          buf[i + 2] = b
          buf[i + 3] = 255 * alpha
          continue
        }
      }
      if (shadow > 0 && (buf[i + 3] ?? 0) > 0) {
        const near = on(x - 1, y - 1) >= 0 || on(x, y - 1) >= 0 || on(x - 2, y) >= 0
        const far = !near && (on(x - 2, y - 2) >= 0 || on(x, y - 2) >= 0 || on(x - 3, y - 1) >= 0)
        if (near || far) {
          const k = 1 - shadow * (near ? 1 : 0.55)
          buf[i] = (buf[i] ?? 0) * k
          buf[i + 1] = (buf[i + 1] ?? 0) * k
          buf[i + 2] = Math.min(255, (buf[i + 2] ?? 0) * (k + 0.05))
        }
      }
    }
    for (let y = this.y0; y <= this.y1; y++) for (let x = this.x0; x <= this.x1; x++) {
      const i = (y * w + x) * 4
      const a = ((piece[i + 3] ?? 0) / 255) * alpha
      if (a <= 0) continue
      const da = (buf[i + 3] ?? 0) / 255
      const oa = a + da * (1 - a)
      for (let k = 0; k < 3; k++) buf[i + k] = ((piece[i + k] ?? 0) * a + (buf[i + k] ?? 0) * da * (1 - a)) / oa
      buf[i + 3] = oa * 255
      piece[i + 3] = 0
    }
  }

  /** Recorre un rectángulo; el píxel queda vacío si la función devuelve null. */
  area(x0: number, y0: number, x1: number, y1: number, fn: (x: number, y: number) => RGB | null): void {
    const a = Math.round(x0)
    const b = Math.round(x1)
    const yb = Math.min(this.h, Math.round(y1))
    for (let y = Math.max(0, Math.round(y0)); y < yb; y++) for (let x = a; x < b; x++) {
      const c = fn(x, y)
      if (c) this.put(x, y, c)
    }
  }

  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
    x = Math.round(x)
    y = Math.round(y)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.put(x + i, y + j, c, a)
  }

  /** Trazo de grosor `w` con extremos rectos. */
  line(x0: number, y0: number, x1: number, y1: number, w: number, c: RGB, a = 1): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    const h = Math.floor(w / 2)
    let lx = NaN
    let ly = NaN
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n)
      const y = Math.round(y0 + ((y1 - y0) * i) / n)
      if (x === lx && y === ly) continue
      lx = x
      ly = y
      for (let j = 0; j < w; j++) for (let k = 0; k < w; k++) this.put(x - h + k, y - h + j, c, a)
    }
  }

  /** Tiñe lo ya pintado dentro del rectángulo (sombra de alero, humedad, luz). */
  glaze(x: number, y: number, w: number, h: number, c: RGB, a: (x: number, y: number) => number): void {
    x = Math.round(x)
    y = Math.round(y)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const v = a(i, j)
      if (v > 0 && this.has(i, j)) this.put(i, j, c, Math.min(1, v))
    }
  }

  // -------------------------------------------------------------- ruido (periódico si el lienzo envuelve)

  noise(x: number, y: number, size: number, seed = 0): number {
    const n = this.wrap ? Math.max(1, Math.round(this.w / size)) : 0
    const s = n > 0 ? this.w / n : size
    const gx = x / s
    const gy = y / size
    const ix = Math.floor(gx)
    const iy = Math.floor(gy)
    const fx = gx - ix
    const fy = gy - iy
    const ux = fx * fx * (3 - 2 * fx)
    const uy = fy * fy * (3 - 2 * fy)
    const at = (cx: number, cy: number): number => hash(n > 0 ? ((cx % n) + n) % n : cx, cy, seed)
    const a = at(ix, iy) * (1 - ux) + at(ix + 1, iy) * ux
    const b = at(ix, iy + 1) * (1 - ux) + at(ix + 1, iy + 1) * ux
    return a * (1 - uy) + b * uy
  }

  fbm(x: number, y: number, size: number, seed = 0): number {
    return this.noise(x, y, size, seed) * 0.56 + this.noise(x, y, size / 2, seed + 7) * 0.28 + this.noise(x, y, size / 4, seed + 13) * 0.16
  }

  /** Luz de un relieve de ruido: positiva donde la superficie mira a la luz. */
  relief(x: number, y: number, size: number, seed = 0): number {
    return (this.fbm(x + 1.4, y + 1.8, size, seed) - this.fbm(x, y, size, seed)) * size * 0.42
  }

  /**
   * Facetas de roca partida (celdas irregulares): devuelve la inclinación de la faceta (−1…1) y si el
   * píxel cae en la grieta entre dos.
   */
  facet(x: number, y: number, size: number, seed: number, out: { tilt: number; crack: boolean }): void {
    const n = this.wrap ? Math.max(1, Math.round(this.w / size)) : 0
    const s = n > 0 ? this.w / n : size
    const cx = Math.floor(x / s)
    const cy = Math.floor(y / size)
    let d1 = 1e9
    let d2 = 1e9
    let id = 0
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i
      const gy = cy + j
      const hx = n > 0 ? ((gx % n) + n) % n : gx
      const px = (gx + 0.15 + hash(hx, gy, seed) * 0.7) * s
      const py = (gy + 0.15 + hash(hx, gy, seed + 31) * 0.7) * size
      const d = Math.hypot(x - px, (y - py) * 1.15)
      if (d < d1) {
        d2 = d1
        d1 = d
        id = hash(hx, gy, seed + 57)
      } else if (d < d2) d2 = d
    }
    out.tilt = id * 2 - 1
    out.crack = d2 - d1 < 1
  }

  /**
   * Recolorea todo lo pintado: `m` = [saturación, ×r, ×g, ×b, +r, +g, +b] y después bruma hacia `to`. Los
   * colores de `lights` (ventanas y faroles encendidos, ver `packed`) apenas cambian: siguen brillando.
   */
  grade(m: readonly number[], to: RGB, haze: number, lights?: ReadonlySet<number>): void {
    const [sat = 1, mr = 1, mg = 1, mb = 1, ar = 0, ag = 0, ab = 0] = m
    const d = this.buf
    const k = 1 - haze
    const dye = (c: string): string => {
      const [r, g, b] = rgb(c)
      const l = (r * 0.3 + g * 0.55 + b * 0.15) * (1 - sat)
      return hex([((r * sat + l) * mr + ar) * k + to[0] * haze, ((g * sat + l) * mg + ag) * k + to[1] * haze, ((b * sat + l) * mb + ab) * k + to[2] * haze])
    }
    this.life = this.life.map((m) => (m.k === 'glow' || m.k === 'ember' || m.k === 'spark' || m.k === 'moth' || m.k === 'eyes' || m.k === 'beacon' || m.k === 'zap' || m.k === 'helix' || m.k === 'scope' ? m : { ...m, c: dye(m.c), c2: dye(m.c2) }))
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue
      const r = d[i] ?? 0
      const g = d[i + 1] ?? 0
      const b = d[i + 2] ?? 0
      if (lights?.has((r << 16) | (g << 8) | b)) continue
      const l = (r * 0.3 + g * 0.55 + b * 0.15) * (1 - sat)
      d[i] = ((r * sat + l) * mr + ar) * k + to[0] * haze
      d[i + 1] = ((g * sat + l) * mg + ag) * k + to[1] * haze
      d[i + 2] = ((b * sat + l) * mb + ab) * k + to[2] * haze
    }
  }

  /** Borra los píxeles que cumplan la condición (huecos, recortes). */
  clear(fn: (x: number, y: number) => boolean): void {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (fn(x, y)) this.buf[(y * this.w + x) * 4 + 3] = 0
  }

  /** Pone otro lienzo del mismo tamaño encima de este, entero o a medio velar. */
  over(q: Painter, alpha = 1): void {
    if (q.life.length > 0) this.life = [...this.life, ...q.life]
    const a = this.buf
    const b = q.buf
    for (let i = 0; i < a.length; i += 4) {
      const t = ((b[i + 3] ?? 0) / 255) * alpha
      if (t <= 0) continue
      const u = ((a[i + 3] ?? 0) / 255) * (1 - t)
      const o = t + u
      for (let k = 0; k < 3; k++) a[i + k] = ((b[i + k] ?? 0) * t + (a[i + k] ?? 0) * u) / o
      a[i + 3] = o * 255
    }
  }

  /** Resplandor tramado de una luz: aclara lo que ya hay (y el aire si `air`). */
  glow(cx: number, cy: number, rx: number, ry: number, c: RGB, a: number, air = false): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry)
      if (d >= 1 || (!air && !this.has(x, y))) continue
      this.put(x, y, c, a * Math.ceil((1 - d) * 5 + bayer(x, y) - 0.5) * 0.2)
    }
  }

  /** Pega un canvas ya horneado (con su transparencia) dentro de este dibujo. */
  paste(src: HTMLCanvasElement, x: number, y: number): void {
    const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
    for (let j = 0; j < src.height; j++) for (let i = 0; i < src.width; i++) {
      const k = (j * src.width + i) * 4
      const a = d[k + 3] ?? 0
      if (a > 0) this.put(x + i, y + j, [d[k] ?? 0, d[k + 1] ?? 0, d[k + 2] ?? 0], a / 255)
    }
  }

  /** Vuelca el dibujo en un canvas nuevo. */
  canvas(): HTMLCanvasElement {
    const c = createCanvas(this.w, this.h)
    this.stamp(ctx2d(c), 0, 0, true)
    return c
  }

  /** Dibuja el resultado sobre un contexto (`raw` = escritura directa, sin mezclar con lo que hubiera). */
  stamp(ctx: Ctx2D, x: number, y: number, raw = false): void {
    const img = new ImageData(new Uint8ClampedArray(this.buf), this.w, this.h)
    if (raw) {
      ctx.putImageData(img, x, y)
      return
    }
    const c = createCanvas(this.w, this.h)
    ctx2d(c).putImageData(img, 0, 0)
    ctx.drawImage(c, x, y)
  }
}

/** Generador determinista: el mismo dibujo en cada horneado. */
export type Rand = () => number
