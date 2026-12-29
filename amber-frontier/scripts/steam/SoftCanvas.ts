/**
 * (L5·91) El trozo de Canvas 2D que usa el arte del juego, en memoria y sin navegador: así el kit de Steam sale igual en cualquier
 * ordenador y también dentro de las pruebas. Un método que no esté aquí hace fallar el dibujo en vez de dejarlo a medias.
 */
type Quad = [number, number, number, number]

export class SoftImage {
  readonly data: Uint8ClampedArray
  readonly width: number
  readonly height: number
  constructor(a: number | Uint8ClampedArray, w: number, h?: number) {
    if (typeof a === 'number') {
      this.data = new Uint8ClampedArray(a * w * 4)
      this.width = a
      this.height = w
    } else {
      this.data = a
      this.width = w
      this.height = h ?? a.length / 4 / w
    }
  }
}

const colours = new Map<string, Quad>()
/** `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()`, `rgba()` y `transparent`: lo que escribe el código del juego. */
function parse(c: string): Quad {
  const known = colours.get(c)
  if (known) return known
  let q: Quad | null = null
  const h = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(c)?.[1]
  if (h) {
    const f = h.length === 3 ? [...h].map((x) => x + x).join('') : h
    const n = (i: number): number => Number.parseInt(f.slice(i, i + 2), 16)
    q = [n(0), n(2), n(4), f.length === 8 ? n(6) / 255 : 1]
  } else {
    const v = /^rgba?\(([^)]*)\)$/i.exec(c.trim())?.[1]?.split(/[\s,/]+/).filter(Boolean).map(Number)
    if (v && v.length >= 3 && v.every(Number.isFinite)) q = [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0, v[3] ?? 1]
    if (c === 'transparent') q = [0, 0, 0, 0]
  }
  if (!q) throw new Error(`Color que no se entiende: ${c}`)
  colours.set(c, q)
  return q
}

/** Degradado recto entre dos puntos. */
export class SoftGradient {
  private readonly stops: (readonly [number, Quad])[] = []
  constructor(private readonly x0: number, private readonly y0: number, private readonly dx: number, private readonly dy: number) {}
  addColorStop(t: number, c: string): void {
    this.stops.push([t, parse(c)])
    this.stops.sort((a, b) => a[0] - b[0])
  }
  at(x: number, y: number): Quad {
    const len = this.dx * this.dx + this.dy * this.dy
    const t = len > 0 ? ((x - this.x0) * this.dx + (y - this.y0) * this.dy) / len : 0
    const i = this.stops.findIndex(([s]) => s >= t)
    const b = this.stops[i < 0 ? this.stops.length - 1 : i]
    const a = i > 0 ? this.stops[i - 1] : b
    if (!a || !b) return [0, 0, 0, 0]
    const k = b[0] > a[0] ? (t - a[0]) / (b[0] - a[0]) : 0
    // Como en el navegador: se mezcla con la opacidad ya aplicada, para que un extremo transparente no ensucie el color.
    const al = a[1][3] + (b[1][3] - a[1][3]) * k
    const ch = (n: 0 | 1 | 2): number => (al > 0 ? (a[1][n] * a[1][3] * (1 - k) + b[1][n] * b[1][3] * k) / al : 0)
    return [ch(0), ch(1), ch(2), al]
  }
}

interface State { fillStyle: string | SoftGradient; globalAlpha: number; globalCompositeOperation: string; tx: number; ty: number; sx: number; sy: number }

/** Lienzo y contexto a la vez. Las transformaciones son de mover y de escalar (también con signo negativo, para dar la vuelta). */
export class SoftCanvas {
  private image = new SoftImage(300, 150)
  private readonly stack: State[] = []
  fillStyle: string | SoftGradient = '#000000'
  globalAlpha = 1
  globalCompositeOperation = 'source-over'
  imageSmoothingEnabled = false
  private tx = 0
  private ty = 0
  private sx = 1
  private sy = 1

  get canvas(): this { return this }
  get width(): number { return this.image.width }
  set width(v: number) { this.image = new SoftImage(Math.max(0, Math.floor(v)), this.image.height) }
  get height(): number { return this.image.height }
  set height(v: number) { this.image = new SoftImage(this.image.width, Math.max(0, Math.floor(v))) }
  get pixels(): SoftImage { return this.image }

  getContext(): this { return this }

  save(): void {
    const { fillStyle, globalAlpha, globalCompositeOperation, tx, ty, sx, sy } = this
    this.stack.push({ fillStyle, globalAlpha, globalCompositeOperation, tx, ty, sx, sy })
  }
  restore(): void {
    const s = this.stack.pop()
    if (s) Object.assign(this, s)
  }
  translate(x: number, y: number): void {
    this.tx += x * this.sx
    this.ty += y * this.sy
  }
  scale(x: number, y: number): void {
    this.sx *= x
    this.sy *= y
  }
  setTransform(a: number, _b: number, _c: number, d: number, e: number, f: number): void {
    this.sx = a
    this.sy = d
    this.tx = e
    this.ty = f
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number): SoftGradient { return new SoftGradient(x0, y0, x1 - x0, y1 - y0) }
  createImageData(w: number, h: number): SoftImage { return new SoftImage(w, h) }
  getImageData(x: number, y: number, w: number, h: number): SoftImage {
    const out = new SoftImage(w, h)
    const { data, width, height } = this.image
    for (let j = Math.max(0, -y); j < h && j + y < height; j++) for (let i = Math.max(0, -x); i < w && i + x < width; i++) {
      const s = ((j + y) * width + i + x) * 4
      out.data.set(data.subarray(s, s + 4), (j * w + i) * 4)
    }
    return out
  }
  putImageData(img: SoftImage, x: number, y: number): void {
    const { data, width, height } = this.image
    for (let j = Math.max(0, -y); j < img.height && j + y < height; j++) for (let i = Math.max(0, -x); i < img.width && i + x < width; i++) {
      const s = (j * img.width + i) * 4
      data.set(img.data.subarray(s, s + 4), ((j + y) * width + i + x) * 4)
    }
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    this.each(x, y, w, h, (o) => this.image.data.fill(0, o, o + 4))
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    const { fillStyle } = this
    if (typeof fillStyle === 'string') {
      const [r, g, b, a] = parse(fillStyle)
      this.each(x, y, w, h, (o) => this.blend(o, r, g, b, a * this.globalAlpha))
    } else this.each(x, y, w, h, (o, u, v) => {
      const [r, g, b, a] = fillStyle.at(x + u * w, y + v * h)
      this.blend(o, r, g, b, a * this.globalAlpha)
    })
  }
  drawImage(img: SoftCanvas, ...n: number[]): void {
    const [a = 0, b = 0, c = img.width, d = img.height] = n
    const [sx, sy, sw, sh, dx, dy, dw, dh] = n.length >= 8 ? [a, b, c, d, n[4] ?? 0, n[5] ?? 0, n[6] ?? 0, n[7] ?? 0] : [0, 0, img.width, img.height, a, b, c, d]
    if (sw <= 0 || sh <= 0) return
    const from = img.pixels
    this.each(dx, dy, dw, dh, (o, u, v) => {
      const i = Math.floor(sx + u * sw)
      const j = Math.floor(sy + v * sh)
      if (i < 0 || j < 0 || i >= from.width || j >= from.height) return
      const s = (j * from.width + i) * 4
      const al = (from.data[s + 3] ?? 0) / 255
      if (al > 0 || this.globalCompositeOperation !== 'source-over') this.blend(o, from.data[s] ?? 0, from.data[s + 1] ?? 0, from.data[s + 2] ?? 0, al * this.globalAlpha)
    })
  }

  /** Cada píxel de un rectángulo ya transformado, con su sitio (0–1) dentro de él. */
  private each(x: number, y: number, w: number, h: number, fn: (o: number, u: number, v: number) => void): void {
    const ax = this.tx + x * this.sx
    const bx = this.tx + (x + w) * this.sx
    const ay = this.ty + y * this.sy
    const by = this.ty + (y + h) * this.sy
    if (ax === bx || ay === by) return
    const { width, height } = this.image
    const x1 = Math.min(width, Math.round(Math.max(ax, bx)))
    const y1 = Math.min(height, Math.round(Math.max(ay, by)))
    for (let j = Math.max(0, Math.round(Math.min(ay, by))); j < y1; j++) for (let i = Math.max(0, Math.round(Math.min(ax, bx))); i < x1; i++) {
      fn((j * width + i) * 4, (i + 0.5 - ax) / (bx - ax), (j + 0.5 - ay) / (by - ay))
    }
  }

  private blend(o: number, r: number, g: number, b: number, a: number): void {
    const d = this.image.data
    const da = (d[o + 3] ?? 0) / 255
    // Cuánto pesa lo que llega, cuánto lo que había y qué opacidad queda.
    let ka = a
    let kb = da * (1 - a)
    switch (this.globalCompositeOperation) {
      case 'source-over': break
      case 'source-in': ka = a * da; kb = 0; break
      case 'source-atop': ka = a * da; break
      case 'destination-out': ka = 0; break
      case 'destination-in': ka = 0; kb = da * a; break
      case 'destination-over': ka = a * (1 - da); kb = da; break
      case 'lighter': {
        const t = Math.min(1, a + da)
        if (t > 0) for (let k = 0; k < 3; k++) d[o + k] = ((k === 0 ? r : k === 1 ? g : b) * a + (d[o + k] ?? 0) * da) / t
        d[o + 3] = t * 255
        return
      }
      default: throw new Error(`Mezcla que no se conoce: ${this.globalCompositeOperation}`)
    }
    const t = ka + kb
    if (t > 0) {
      d[o] = (r * ka + (d[o] ?? 0) * kb) / t
      d[o + 1] = (g * ka + (d[o + 1] ?? 0) * kb) / t
      d[o + 2] = (b * ka + (d[o + 2] ?? 0) * kb) / t
    }
    d[o + 3] = t * 255
  }
}

/** Ejecuta `fn` con el lienzo en memoria en lugar del del navegador, y deja todo como estaba. */
export function withSoftCanvas<T>(fn: () => T): T {
  const g = globalThis as unknown as Record<string, unknown>
  const kept = [g['document'], g['ImageData']]
  g['document'] = { createElement: () => new SoftCanvas() }
  g['ImageData'] = SoftImage
  try {
    return fn()
  } finally {
    ;[g['document'], g['ImageData']] = kept
  }
}

export const pixelsOf = (c: HTMLCanvasElement): SoftImage => (c as unknown as SoftCanvas).pixels
