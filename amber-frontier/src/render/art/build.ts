import { hash } from '../sprites/dino/Raster'
import { bayer, clamp, LX, LY, LZ, mix, ramp, rgb, tone, type EndO, type Painter, type Ramp, type RGB } from './Painter'

/**
 * Carpintería, obra y metal: las piezas con las que se levantan edificios, instalaciones y vehículos.
 * Todas siguen la misma luz (arriba a la izquierda), dejan sombra bajo aleros y repisas, y se cierran con el
 * contorno de color del pintor.
 */
export type Wall = 'plank' | 'siding' | 'log' | 'brick' | 'stone' | 'concrete' | 'panel' | 'sheet' | 'plaster'

export const PINE = ramp('#b98a55')
export const OAK = ramp('#8a6240')
export const STEEL = ramp('#93a0ad', 1, '#1c2440', '#ffffff')
export const DARK_STEEL = ramp('#59667a', 1, '#12172c', '#e6efff')
export const WHITE = ramp('#dfe3e4', 0.9, '#5a6a96', '#ffffff')
export const CONCRETE = ramp('#aaa79f', 0.95, '#2c2c48', '#fffaf0')
export const RUST = ramp('#a8623c')
export const AMBER = ramp('#f2a72c', 1, '#6a1f1c', '#fff6c0')
export const GLASS = ramp('#8cc6d8', 1, '#234a78', '#ffffff')
export const LIT = ramp('#ffcf6a', 0.9, '#a8541c', '#fffbe0')

const F = { tilt: 0, crack: false }

/** Textura de un muro: cuánto aclara u oscurece cada píxel el material. */
export function skin(p: Painter, kind: Wall, x: number, y: number, size: number, seed: number): number {
  switch (kind) {
    case 'plank': {
      const b = Math.floor(x / size)
      const j = x - b * size
      return (j === 0 ? -0.72 : j === 1 ? 0.24 : 0) + (hash(b, 1, seed) - 0.5) * 0.42 + (p.noise(x * 1.8, y * 0.22, 3, seed + b) - 0.5) * 0.45
    }
    case 'siding': {
      const row = Math.floor(y / size)
      const j = y - row * size
      const cut = (x + Math.floor(hash(row, 3, seed) * 60)) % 34 === 0
      return (j === 0 ? 0.36 : j === size - 1 ? -0.62 : 0) + (cut && j > 0 ? -0.5 : 0) + (hash(row, Math.floor((x + hash(row, 3, seed) * 60) / 34), seed) - 0.5) * 0.36 + (p.noise(x * 0.25, y * 2, 3, seed) - 0.5) * 0.35
    }
    case 'log': {
      const row = Math.floor(y / size)
      const v = ((y - row * size + 0.5) / size) * 2 - 1
      return v * LY * 1.05 + Math.sqrt(Math.max(0, 1 - v * v)) * 0.36 - 0.3 + (p.noise(x * 0.22, y * 1.6, 3, seed + row) - 0.5) * 0.6
    }
    case 'brick': {
      const h = Math.max(3, Math.round(size * 0.55))
      const row = Math.floor(y / h)
      const xx = x + (row & 1 ? Math.round(size / 2) : 0)
      const b = Math.floor(xx / size)
      if (y - row * h === h - 1 || xx - b * size === size - 1) return -0.6
      return (hash(b, row, seed) - 0.5) * 0.75 + (y - row * h === 0 ? 0.22 : 0)
    }
    case 'stone':
      p.facet(x, y * 1.25, size, seed, F)
      return F.tilt * 0.4 - (F.crack ? 0.62 : 0) + p.relief(x, y, 5, seed) * 0.4
    case 'concrete': {
      const joint = x % size === 0 || y % Math.round(size * 0.8) === 0
      return (joint ? -0.42 : 0) + (p.fbm(x, y, 12, seed) - 0.5) * 0.7 + (p.noise(x * 2, y * 0.18, 4, seed + 3) - 0.5) * 0.3
    }
    case 'panel': {
      const h = Math.max(4, Math.round(size * 0.8))
      const i = ((x % size) + size) % size
      const j = ((y % h) + h) % h
      const edge = i === 0 || j === 0 ? -0.55 : i === 1 || j === 1 ? 0.3 : i === size - 1 || j === h - 1 ? -0.2 : 0
      return edge + (hash(Math.floor(x / size), Math.floor(y / h), seed) - 0.5) * 0.24 + ((i === 2 || i === size - 2) && (j === 2 || j === h - 2) ? -0.3 : 0)
    }
    case 'sheet':
      return Math.sin((x / size) * Math.PI * 2) * 0.42 + (p.noise(x, y * 0.3, 5, seed) - 0.5) * 0.35
    default:
      return p.relief(x, y, 8, seed) * 0.7 + (p.noise(x, y, 14, seed + 2) - 0.5) * 0.35
  }
}

export interface WallO {
  readonly seed?: number
  /** Tamaño de tabla, ladrillo, panel… */
  readonly size?: number
  /** Px de sombra que echa el alero. */
  readonly eave?: number
  /** Suciedad y musgo en la base (0–1). */
  readonly dirt?: number
  readonly dirtRamp?: Ramp
  /** Luz general del paño (−1…1): los laterales en sombra van con valor negativo. */
  readonly l?: number
  readonly end?: EndO
  /** Recorte del paño (hastial, arco, brecha). */
  readonly cut?: (x: number, y: number) => boolean
  /** Desconchones: material que asoma y cuánto (0–1). */
  readonly wear?: Ramp
  readonly wearAmount?: number
}

export function wall(p: Painter, x0: number, y0: number, x1: number, y1: number, kind: Wall, r: Ramp, o: WallO = {}): void {
  const seed = o.seed ?? 1
  const size = o.size ?? (kind === 'plank' || kind === 'log' ? 4 : kind === 'siding' ? 4 : kind === 'brick' ? 6 : kind === 'sheet' ? 4 : kind === 'concrete' ? 26 : 9)
  p.begin()
  p.area(x0, y0, x1, y1, (x, y) => {
    if (o.cut && !o.cut(x, y)) return null
    const u = (x - x0) / Math.max(1, x1 - x0)
    let l = (o.l ?? 0) + 0.16 - u * 0.24 + skin(p, kind, x - Math.round(x0), y - Math.round(y0), size, seed)
    const d = y - y0
    if (o.eave && d < o.eave) l -= 0.75 * (1 - d / o.eave) + 0.12
    let ra = r
    if (o.wear && p.fbm(x, y, 12, seed + 50) > 1 - (o.wearAmount ?? 0.4)) {
      ra = o.wear
      l -= 0.12
    }
    if (o.dirt) {
      const q = (y1 - y) / 12
      if (q < 1 && p.noise(x, y, 5, seed + 60) > q * 0.9 + (1 - o.dirt) * 0.5) {
        l -= 0.25
        if (o.dirtRamp) ra = o.dirtRamp
      }
    }
    return tone(ra, l)
  })
  p.end(o.end)
}

export type Roofing = 'shingle' | 'thatch' | 'metal' | 'tile' | 'canvas'
export interface RoofO {
  readonly seed?: number
  readonly end?: EndO
  readonly l?: number
  /** Musgo o nieve en lo alto. */
  readonly cap?: Ramp
  readonly capAmount?: number
}

/** Tejado: del caballete (`inset` px más corto por lado) al alero. Con `inset` = mitad del ancho es un hastial. */
export function roof(p: Painter, x0: number, x1: number, ridge: number, eave: number, inset: number, kind: Roofing, r: Ramp, o: RoofO = {}): void {
  const seed = o.seed ?? 1
  const h = eave - ridge
  p.begin()
  p.area(x0, ridge, x1 + 1, eave, (x, y) => {
    const t = (y - ridge) / h
    const cut = inset * (1 - t)
    const rag = kind === 'thatch' ? (p.noise(x, 0, 2, seed) - 0.3) * 2.2 : 0
    if (x < x0 + cut || x > x1 - cut) return null
    if (rag > 1 && y > eave - rag) return null
    const u = (x - x0) / (x1 - x0)
    let l = (o.l ?? 0) + 0.34 - u * 0.5 - t * 0.12
    if (kind === 'shingle' || kind === 'tile') {
      const row = Math.floor((y - ridge) / 3)
      const j = (y - ridge) % 3
      const w = kind === 'tile' ? 4 : 5
      const xx = Math.round(x - x0) + (row & 1 ? w >> 1 : 0)
      l += (j === 2 ? -0.55 : j === 0 ? 0.2 : 0) + (hash(Math.floor(xx / w), row, seed) - 0.5) * 0.5 + (xx % w === 0 ? -0.4 : 0)
    } else if (kind === 'thatch') {
      l += (p.noise((x - x0 - cut * (u < 0.5 ? 1 : -1)) * 2, y * 0.3, 3, seed) - 0.5) * 1.1 + ((y - ridge) % 6 === 5 ? -0.5 : 0)
    } else if (kind === 'metal') {
      const i = Math.round(x - x0) % 7
      l += (i === 0 ? -0.5 : i === 1 ? 0.45 : 0) + (p.noise(x, y, 9, seed) - 0.5) * 0.3
    } else l += p.relief(x, y, 12, seed) + (p.noise(x * 0.6, y, 10, seed) - 0.5) * 0.3
    if (y - ridge < 1.5) l += 0.4
    if (o.cap && p.noise(x, y, 7, seed + 30) > 0.35 + t * 0.9 - (o.capAmount ?? 0.3)) return tone(o.cap, l * 0.6 + 0.15)
    return tone(r, l)
  })
  p.end(o.end)
  // Canto del alero.
  p.begin()
  p.rect(x0 - 1, eave, x1 - x0 + 3, 2, tone(r, -0.55))
  p.rect(x0 - 1, eave, Math.round((x1 - x0) * 0.7), 1, tone(r, 0.25))
  p.end(o.end)
}

export interface PaneO {
  readonly frame?: Ramp
  readonly lit?: boolean
  readonly glass?: Ramp
  readonly cols?: number
  readonly rows?: number
  readonly sill?: boolean
  readonly arched?: boolean
  readonly end?: EndO
  /** Cristal roto: huecos oscuros. */
  readonly broken?: number
}

/** Ventana con marco, parteluces, reflejo en diagonal y alféizar. Medidas del hueco de cristal. */
export function pane(p: Painter, x: number, y: number, w: number, h: number, o: PaneO = {}): void {
  const f = o.frame ?? WHITE
  const g = o.lit ? LIT : (o.glass ?? GLASS)
  x = Math.round(x)
  y = Math.round(y)
  const top = (i: number): number => (o.arched ? Math.round((1 - Math.sqrt(Math.max(0, 1 - Math.pow(((i + 0.5) / w) * 2 - 1, 2)))) * Math.min(h * 0.6, w / 2)) : 0)
  p.begin()
  for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) {
    const ti = top(clamp(i, 0, w - 1))
    if (j < ti - 1) continue
    const edge = i < 0 || i === w || j === h || j < ti
    const mull = !edge && ((o.cols && o.cols > 1 && i > 0 && i % Math.round(w / o.cols) === 0) || (o.rows && o.rows > 1 && j > 0 && j % Math.round(h / o.rows) === 0))
    if (edge || mull) p.put(x + i, y + j, tone(f, i < 0 || j < ti ? 0.35 : mull ? -0.05 : -0.35))
    else if (o.broken && p.noise(x + i, y + j, 4, x) < o.broken) p.put(x + i, y + j, [22, 20, 36])
    else {
      const d = (i + j * 0.8) / (w + h * 0.8)
      const shine = d > 0.26 && d < 0.4 ? 0.55 : d > 0.46 && d < 0.51 ? 0.4 : 0
      p.put(x + i, y + j, tone(g, o.lit ? 0.5 - (j / h) * 0.7 + (bayer(x + i, y + j) - 0.5) * 0.3 : -0.35 + (j / h) * 0.35 + shine))
    }
  }
  p.end(o.end ?? { ink: 0.5, shadow: 0.15 })
  if (o.sill) {
    p.begin()
    p.rect(x - 2, y + h + 1, w + 4, 1, tone(f, 0.5))
    p.rect(x - 2, y + h + 2, w + 4, 1, tone(f, -0.4))
    p.end({ ink: 0, shadow: 0.3 })
  }
}

/** Puerta con marco, cuarterones o cristal y tirador. `x` = centro, `base` = suelo. */
export function door(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, o: { frame?: Ramp; glass?: number; lit?: boolean; double?: boolean; kind?: Wall; end?: EndO } = {}): void {
  const f = o.frame ?? r
  const x0 = Math.round(x - w / 2)
  const y0 = Math.round(base - h)
  p.begin()
  for (let j = -2; j < h; j++) for (let i = -2; i < w + 2; i++) {
    const edge = i < 0 || i >= w || j < 0
    if (edge) p.put(x0 + i, y0 + j, tone(f, i === -2 || j === -2 ? 0.45 : i === w + 1 ? -0.5 : -0.05))
    else {
      const mid = o.double && Math.abs(i - w / 2 + 0.5) < 1
      const gl = (o.glass ?? 0) * h
      const inGlass = j > 1 && j < gl && i > 0 && i < w - 1 && !mid
      if (inGlass) p.put(x0 + i, y0 + j, tone(o.lit ? LIT : GLASS, o.lit ? 0.5 - j / h : -0.3 + ((i + j) % 9 < 2 ? 0.7 : 0)))
      else p.put(x0 + i, y0 + j, tone(r, (mid ? -0.7 : 0) + 0.1 - (i / w) * 0.25 - (j < 2 ? 0.5 : 0) + skin(p, o.kind ?? 'plank', i, j, 4, 3) * 0.6))
    }
  }
  const hx = o.double ? x0 + (w >> 1) - 2 : x0 + w - 3
  p.rect(hx, y0 + Math.round(h * 0.52), 1, Math.max(2, Math.round(h * 0.1)), [250, 220, 140])
  p.end(o.end ?? { ink: 0.6, shadow: 0.15 })
}

/** Poste o columna: cilindro vertical. */
export function post(p: Painter, x: number, y0: number, y1: number, w: number, r: Ramp, o: { bands?: number; end?: EndO; kind?: 'metal' | 'wood'; cap?: boolean } = {}): void {
  const a = Math.round(x - w / 2)
  p.begin()
  for (let y = Math.round(y0); y < y1; y++) for (let i = 0; i < w; i++) {
    const u = w > 1 ? ((i + 0.5) / w) * 2 - 1 : 0
    let l = u * LX * 1.5 + Math.sqrt(Math.max(0, 1 - u * u)) * LZ * 0.8 - 0.24
    if (o.kind === 'wood') l += (p.noise((a + i) * 2, y * 0.2, 3, a) - 0.5) * 0.7
    if (o.bands && (y - Math.round(y0)) % o.bands === 0) l -= 0.5
    if (o.bands && (y - Math.round(y0)) % o.bands === 1) l += 0.25
    p.put(a + i, y, tone(r, l))
  }
  if (o.cap) p.rect(a - 1, y0 - 1, w + 2, 2, tone(r, 0.45))
  p.end(o.end ?? { ink: 0.6, shadow: 0.2 })
}

/** Viga recta entre dos puntos, con canto superior iluminado. */
export function bar(p: Painter, x0: number, y0: number, x1: number, y1: number, w: number, r: Ramp, end?: EndO, bare = false): void {
  const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0))
  const nx = -(y1 - y0) / len
  const ny = (x1 - x0) / len
  const s = nx * LX + ny * LY < 0 ? -1 : 1
  if (!bare) p.begin()
  const n = Math.ceil(len * 1.4)
  for (let k = 0; k <= n; k++) {
    const x = x0 + ((x1 - x0) * k) / n
    const y = y0 + ((y1 - y0) * k) / n
    if (w <= 1.2) p.put(x, y, tone(r, 0.1))
    else for (let j = -w / 2; j <= w / 2; j += 0.6) p.put(x + nx * j, y + ny * j, tone(r, (j / (w / 2)) * s * 0.6))
  }
  if (!bare) p.end(end ?? { ink: 0.6, shadow: 0.2 })
}

/** Celosía: dos cordones y diagonales en zigzag (torres, puentes, grúas). */
export function truss(p: Painter, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, r: Ramp, step = 8, end?: EndO): void {
  const len = Math.max(1, Math.hypot(x1 - x0, y1 - y0))
  const nx = -(y1 - y0) / len
  const ny = (x1 - x0) / len
  const at = (t: number, s: number): [number, number] => {
    const w = (w0 + (w1 - w0) * t) / 2
    return [x0 + (x1 - x0) * t + nx * w * s, y0 + (y1 - y0) * t + ny * w * s]
  }
  p.begin()
  const n = Math.max(1, Math.round(len / step))
  for (let k = 0; k < n; k++) {
    const a = at(k / n, 1)
    const b = at((k + 1) / n, -1)
    const c = at(k / n, -1)
    const d = at((k + 1) / n, 1)
    bar(p, a[0], a[1], b[0], b[1], 1, ramp1(r, -0.45), undefined, true)
    bar(p, c[0], c[1], d[0], d[1], 1, ramp1(r, -0.1), undefined, true)
    bar(p, b[0], b[1], d[0], d[1], 1, r, undefined, true)
  }
  for (const s of [-1, 1] as const) {
    const a = at(0, s)
    const b = at(1, s)
    bar(p, a[0], a[1], b[0], b[1], 1.8, r, undefined, true)
  }
  p.end(end ?? { ink: 0.55, shadow: 0.12 })
}

/** Rampa plana en un solo tono (barras de un píxel en sombra). */
function ramp1(r: Ramp, l: number): Ramp {
  const c = tone(r, l)
  return [c, c, c, c, c, c, c]
}

export interface BallO {
  readonly end?: EndO
  readonly bare?: boolean
  /** Solo la parte por encima de este y (cúpulas, bases enterradas). */
  readonly base?: number
  /** Luz extra. */
  readonly l?: number
  /** Brillo especular (0–1). */
  readonly gloss?: number
  /** Textura añadida. */
  readonly tex?: (x: number, y: number, dx: number, dy: number) => number
  readonly color?: (x: number, y: number, dx: number, dy: number) => Ramp | null
}

/** Elipsoide sombreado. */
export function ball(p: Painter, cx: number, cy: number, rx: number, ry: number, r: Ramp, o: BallO = {}): void {
  if (!o.bare) p.begin()
  p.area(cx - rx - 1, cy - ry - 1, cx + rx + 2, Math.min(cy + ry + 2, o.base ?? 1e9), (x, y) => {
    const dx = (x - cx) / (rx + 0.3)
    const dy = (y - cy) / (ry + 0.3)
    const d = dx * dx + dy * dy
    if (d > 1) return null
    const z = Math.sqrt(1 - d)
    const dot = dx * LX + dy * LY + z * LZ
    let l = dot * 1.25 - 0.42 + (o.l ?? 0)
    if (o.tex) l += o.tex(x, y, dx, dy)
    if (o.gloss && dot > 0.95 - o.gloss * 0.12) l = 1
    const c = o.color?.(x, y, dx, dy)
    return tone(c ?? r, l)
  })
  if (!o.bare) p.end(o.end)
}

/** Polígono relleno por barrido; `fn` da el color de cada píxel (null = hueco). */
export function poly(p: Painter, pts: readonly (readonly [number, number])[], fn: Ramp | ((x: number, y: number) => RGB | null), o: { end?: EndO; bare?: boolean; l?: number } = {}): void {
  let y0 = Infinity
  let y1 = -Infinity
  for (const [, y] of pts) {
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }
  if (!o.bare) p.begin()
  const xs: number[] = []
  for (let y = Math.round(y0); y <= Math.round(y1); y++) {
    xs.length = 0
    const yy = clamp(y, y0 + 0.01, y1 - 0.01)
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      if (!a || !b || a[1] === b[1]) continue
      if ((yy >= a[1] && yy < b[1]) || (yy >= b[1] && yy < a[1])) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]))
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i] ?? 0); x <= Math.round(xs[i + 1] ?? 0); x++) {
      const c = typeof fn === 'function' ? fn(x, y) : tone(fn, (o.l ?? 0.1) - ((y - y0) / Math.max(1, y1 - y0)) * 0.4)
      if (c) p.put(x, y, c)
    }
  }
  if (!o.bare) p.end(o.end)
}

export interface DomeO {
  readonly ribs?: number
  readonly rings?: number
  readonly lit?: boolean
  readonly frame?: Ramp
  readonly end?: EndO
  /** Lo que se ve dentro, tras el cristal. */
  readonly inside?: (x: number, y: number) => RGB | null
}

/** Cúpula de cristal con meridianos y paralelos en perspectiva. */
export function dome(p: Painter, cx: number, base: number, rx: number, ry: number, glass: Ramp, o: DomeO = {}): void {
  const n = o.ribs ?? 7
  const m = o.rings ?? 3
  const f = o.frame ?? WHITE
  p.begin()
  p.area(cx - rx - 1, base - ry - 1, cx + rx + 2, base, (x, y) => {
    const dy = (base - y) / ry
    const w = Math.sqrt(Math.max(0, 1 - dy * dy)) * rx
    const u = (x - cx) / Math.max(0.5, w)
    if (dy > 1 || Math.abs(u) > 1) return null
    const lon = (Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * n
    const lat = (Math.asin(clamp(dy, 0, 1)) / (Math.PI / 2)) * m
    const px = 1 / Math.max(2, (w * Math.PI) / n / 1.6)
    const rib = Math.abs(lon - Math.round(lon)) < px * Math.max(0.35, Math.sqrt(1 - u * u) * 0.5 + 0.2)
    const ring = Math.abs(lat - Math.round(lat)) < (0.55 * m) / ry
    if (Math.abs(u) > 1 - 1.4 / Math.max(2, w) || rib || ring || base - y < 2) return tone(f, 0.35 - u * 0.55)
    const z = Math.sqrt(Math.max(0, 1 - u * u * 0.8 - dy * dy * 0.2))
    let l = u * LX * 1.1 - dy * LY * 0.7 + z * 0.1 - 0.35 + (hash(Math.floor(lon), Math.floor(lat), 7) - 0.5) * 0.4
    if (Math.floor(lat) === 1 && Math.floor(lon) === 2) l += 0.6
    const inner = o.inside?.(x, y)
    const c = tone(o.lit ? LIT : glass, o.lit ? 0.45 - dy * 0.7 : l)
    return inner ? mix(inner, c, 0.38) : c
  })
  p.end(o.end)
}

/** Toldo de rayas con faldón festoneado. */
export function awning(p: Painter, x0: number, x1: number, y: number, h: number, a: Ramp, b: Ramp, o: { stripe?: number; flare?: number; end?: EndO } = {}): void {
  const s = o.stripe ?? 5
  const fl = o.flare ?? 3
  p.begin()
  p.area(x0 - fl, y, x1 + fl + 1, y + h + 3, (x, yy) => {
    const t = clamp((yy - y) / h, 0, 1)
    if (x < x0 - fl * t || x > x1 + fl * t) return null
    const cx = (x0 + x1) / 2
    const k = Math.floor((cx + (x - cx) / (1 + (fl * 2 * t) / (x1 - x0)) - x0) / s)
    const edge = yy >= y + h
    const j = (((x - x0) % s) + s) % s
    if (edge && yy - y - h > (j === 0 || j === s - 1 ? 0 : 2)) return null
    return tone(k & 1 ? b : a, edge ? -0.35 : 0.5 - t * 0.55 - ((x - x0) / (x1 - x0)) * 0.2)
  })
  p.end(o.end)
}

/** Barandilla: pasamanos, travesaño y montantes. */
export function rail(p: Painter, x0: number, x1: number, y: number, h: number, r: Ramp, step = 10, end?: EndO, bars = 1): void {
  p.begin()
  for (let x = Math.round(x0); x <= x1; x += step) {
    p.rect(x, y - h, 1, h, tone(r, 0.35))
    p.rect(x + 1, y - h, 1, h, tone(r, -0.45))
  }
  for (let b = 1; b <= bars; b++) p.rect(x0, y - h + (h * b) / (bars + 1), x1 - x0 + 2, 1, tone(r, -0.05))
  p.rect(x0 - 1, y - h, x1 - x0 + 4, 1, tone(r, 0.6))
  p.rect(x0 - 1, y - h + 1, x1 - x0 + 4, 1, tone(r, -0.3))
  p.end(end ?? { ink: 0.5, shadow: 0.15 })
}

/** Cajón de madera con refuerzos. */
export function crate(p: Painter, x: number, base: number, w: number, h: number, r: Ramp = PINE, seed = 1): void {
  p.begin()
  const x0 = Math.round(x - w / 2)
  const y0 = Math.round(base - h)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const fr = i < 2 || i >= w - 2 || j < 2 || j >= h - 2
    const diag = !fr && Math.abs(i / w - (1 - j / h)) < 1.2 / w + 0.05
    p.put(x0 + i, y0 + j, tone(r, fr ? 0.42 - (i >= w - 2 || j >= h - 2 ? 0.6 : 0) : diag ? 0.25 : -0.3 + skin(p, 'plank', i, j, 3, seed) * 0.5))
  }
  p.end()
}

/** Bidón o barril: cilindro con aros. */
export function barrel(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, o: { hoops?: Ramp; wood?: boolean; end?: EndO } = {}): void {
  p.begin()
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1)
    const hw = (w / 2) * (o.wood ? 0.86 + Math.sin(t * Math.PI) * 0.16 : 1)
    const hoop = j === Math.round(h * 0.22) || j === Math.round(h * 0.75) || j === 0
    for (let i = -hw; i <= hw; i++) {
      const u = i / hw
      p.put(x + i, base - h + j, tone(hoop ? (o.hoops ?? r) : r, u * LX * 1.4 + Math.sqrt(Math.max(0, 1 - u * u)) * 0.45 - 0.26 + (hoop ? 0.2 : 0) + (o.wood ? (Math.round(i) % 3 === 0 ? -0.25 : 0) : 0)))
    }
  }
  p.end(o.end)
}

/** Cable o cuerda que cuelga entre dos puntos. */
export function cable(p: Painter, x0: number, y0: number, x1: number, y1: number, sag: number, c: RGB, a = 1): void {
  const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) * 1.2 + Math.abs(y1 - y0)))
  for (let k = 0; k <= n; k++) {
    const t = k / n
    p.put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag, c, a)
  }
}

/** Tienda de campaña de lona con puerta recogida y vientos. */
export function tent(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, o: { lit?: boolean; seed?: number } = {}): void {
  const s = o.seed ?? 1
  for (const k of [-1, 1] as const) cable(p, x + k * w * 0.36, base - h * 0.5, x + k * w * 0.68, base, 0, [120, 104, 84])
  p.begin()
  p.area(x - w / 2, base - h, x + w / 2 + 1, base, (px, py) => {
    const t = (py - (base - h)) / h
    const hw = (w / 2) * Math.pow(t, 0.86)
    const dx = px - x
    if (Math.abs(dx) > hw + 0.5) return null
    const open = Math.abs(dx) < Math.max(0, t - 0.3) * w * 0.24
    if (open) return o.lit ? tone(LIT, 0.4 - t * 0.5) : tone(r, -1)
    return tone(r, (dx < 0 ? 0.35 : -0.35) - t * 0.18 + p.relief(px, py, 9, s) * 0.8 + (Math.abs(Math.abs(dx) - Math.max(0, t - 0.3) * w * 0.24) < 1.2 ? 0.4 : 0))
  })
  p.end()
}

/** Farol: poste con brazo y pantalla; la luz se añade aparte con `glow`. */
export function lamp(p: Painter, x: number, base: number, h: number, r: Ramp, o: { lit?: boolean; arm?: number } = {}): void {
  const a = o.arm ?? 0
  post(p, x, base - h, base, 2, r)
  p.begin()
  if (a) bar(p, x, base - h + 1, x + a, base - h, 1, r, undefined, true)
  p.rect(x + a - 2, base - h, 5, 1, tone(r, 0.4))
  p.rect(x + a - 1, base - h + 1, 3, 2, o.lit ? [255, 240, 176] : tone(GLASS, 0.3))
  p.end({ ink: 0.55, shadow: 0 })
}

/** Cartel de tablero con borde. */
export function board(p: Painter, x: number, y: number, w: number, h: number, r: Ramp, edge: Ramp, end?: EndO): void {
  p.begin()
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const e = i === 0 || j === 0 || i === w - 1 || j === h - 1
    p.put(x + i, y + j, tone(e ? edge : r, e ? (j === 0 || i === 0 ? 0.4 : -0.3) : 0.12 - (j / h) * 0.3))
  }
  p.end(end)
}

export { rgb }
