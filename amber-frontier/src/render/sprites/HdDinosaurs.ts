import { SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './hdDraw'
import { createCanvas, px, type Ctx2D } from './pixelArt'
import { refineSheet } from './refine'
import { bakeSheet, OUTLINE, type AnimRow, type BakedSheet } from './sheet'

/**
 * Las 43 especies del juego, dibujadas con 7 planes corporales paramétricos:
 * bípedo (terópodos, raptores, ornitomímidos, paquicefalosaurios), saurópodo, ceratopsio,
 * tireóforo (estegosaurios y anquilosaurios), hadrosaurio/iguanodonte, pterosaurio y marino
 * (plesiosaurios, pliosaurios, ictiosaurios, mosasaurios, tortuga gigante y pez acorazado).
 * Cada parte lleva su contorno; cuellos y colas son curvas con grosor decreciente; la piel tiene
 * contrasombreado, patrón propio (rayas, bandas, manchas, motas o silla) y los ojos llevan brillo.
 *
 * Se dibuja cada celda en un lienzo de trabajo con el suelo fijo, se recorta al rectángulo común de
 * todas las celdas y se refina x2. Las hojas se hornean al usarse por primera vez (una vez por
 * especie y variante) y nunca por frame. Miran a la izquierda; el render las voltea.
 */
export const DINO_ROWS: readonly AnimRow[] = [
  { name: 'idle', count: 4 },
  { name: 'walk', count: 4 },
  { name: 'roar', count: 3 },
  { name: 'eat', count: 4 },
]

interface Pal {
  body: string
  dark: string
  light: string
  belly: string
  accent: string
  accent2: string
  eye: string
  mark: string
}

type Pattern = 'none' | 'stripes' | 'bands' | 'spots' | 'speckle' | 'saddle'

interface DPose {
  stride: number
  oy: number
  /** Cabeza hacia abajo (comer); negativo = arriba (rugir). */
  head: number
  /** Apertura de la mandíbula 0..3. */
  jaw: number
  tail: number
  /** Fase de aleteo 0..3. */
  flap: number
}

const HORN = '#f1ead6'
const HORN_DARK = '#b8ad8f'
const TEETH = '#ffffff'
const MOUTH = '#7f1d1d'
const BEAK = '#57534e'
const SHINE = '#ffffff'

/** Lienzo de trabajo: el morro empieza en X0 y los pies tocan G. */
const SW = 150
const SH = 112
const X0 = 6
const G = 106

const r = Math.round

// ---------------------------------------------------------------- ayudantes de dibujo

/** Curva cuadrática con grosor que pasa de w0 a w1, con contorno (cuellos, colas). */
function taper(ctx: Ctx2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number, c: string): void {
  const n = Math.max(2, Math.ceil(Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)))
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? OUTLINE : c
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const a = (1 - t) * (1 - t)
      const b = 2 * (1 - t) * t
      const d = t * t
      const x = a * x0 + b * cx + d * x1
      const y = a * y0 + b * cy + d * y1
      const w = Math.max(1, r(w0 + (w1 - w0) * t)) + (pass === 0 ? 2 : 0)
      const h = Math.floor(w / 2)
      ctx.fillRect(r(x) - h, r(y) - h, w, w)
    }
  }
}

/** Polilínea con grosor decreciente, contorno primero y relleno después (sin líneas en las juntas). */
function limb(ctx: Ctx2D, pts: readonly number[], w0: number, w1: number, c: string): void {
  const segs = pts.length / 2 - 1
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? OUTLINE : c
    for (let s = 0; s < segs; s++) {
      const x0 = pts[s * 2] ?? 0
      const y0 = pts[s * 2 + 1] ?? 0
      const x1 = pts[s * 2 + 2] ?? 0
      const y1 = pts[s * 2 + 3] ?? 0
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
      for (let i = 0; i <= n; i++) {
        const t = (s + i / n) / segs
        const w = Math.max(1, r(w0 + (w1 - w0) * t)) + (pass === 0 ? 2 : 0)
        const h = Math.floor(w / 2)
        ctx.fillRect(r(x0 + ((x1 - x0) * i) / n) - h, r(y0 + ((y1 - y0) * i) / n) - h, w, w)
      }
    }
  }
}

/** Punto de una curva cuadrática. */
function bez(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, t: number): [number, number] {
  const a = (1 - t) * (1 - t)
  const b = 2 * (1 - t) * t
  const d = t * t
  return [r(a * x0 + b * cx + d * x1), r(a * y0 + b * cy + d * y1)]
}

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) % 1000
}

/** Patrón de piel dentro de un óvalo (solo la mitad superior: el vientre queda limpio). */
function markings(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, kind: Pattern, c: Pal, seed: number): void {
  if (kind === 'none') return
  for (let y = -ry + 1; y <= r(ry * 0.35); y++) {
    for (let x = -rx + 1; x <= rx - 1; x++) {
      const e = (x * x) / (rx * rx) + (y * y) / (ry * ry)
      if (e > 0.72) continue
      let on = false
      let col = c.mark
      switch (kind) {
        case 'stripes': on = (x + seed + Math.floor(y / 3)) % 5 === 0 && y < r(ry * 0.2); break
        case 'bands': on = (((x + seed) % 7) + 7) % 7 < 2 && y < 0; break
        case 'spots': {
          const h = hash(Math.floor((x + 40) / 2), Math.floor((y + 40) / 2), seed)
          on = h < 120
          break
        }
        case 'speckle': on = hash(x + 40, y + 40, seed) < 90; col = c.light; break
        case 'saddle': on = y < -r(ry * 0.35) && Math.abs(x) < rx * 0.75; break
      }
      if (on) {
        ctx.fillStyle = col
        ctx.fillRect(cx + x, cy + y, 1, 1)
      }
    }
  }
}

/** Ojo: grande (2x2 con pupila y brillo) o pequeño (pupila + iris). Mira hacia la izquierda. */
function eye(ctx: Ctx2D, x: number, y: number, c: Pal, big: boolean): void {
  if (big) {
    fill(ctx, x - 1, y - 1, 4, 4, OUTLINE)
    fill(ctx, x, y, 2, 2, c.eye)
    px(ctx, x, y + 1, OUTLINE)
    px(ctx, x + 1, y, SHINE)
  } else {
    px(ctx, x, y, OUTLINE)
    px(ctx, x + 1, y, c.eye)
    fill(ctx, x - 1, y - 1, 3, 1, c.dark)
  }
}

/**
 * Pata de bípedo doblada como la de un ave: muslo, rodilla adelantada, tobillo atrasado y pie con
 * garras. `fx` = punta del pie.
 */
function leg(ctx: Ctx2D, hx: number, hy: number, fx: number, w: number, thigh: number, col: string, foot: string, claws: boolean): void {
  const len = G - hy
  const kx = hx - 2
  const ky = hy + r(len * 0.42)
  const ax = fx + w + 1
  const ay = G - 2 - Math.max(2, r(len * 0.22))
  ooval(ctx, hx, hy + 1, thigh, thigh + 2, col)
  limb(ctx, [kx, ky, ax, ay, fx + 1, G - 2], w, Math.max(1, w - 1), col)
  fill(ctx, kx - Math.floor(w / 2), hy + thigh - 1, w, ky - hy - thigh + 2, col)
  orect(ctx, fx - 2, G - 1, w + 3, 2, foot)
  if (claws) {
    px(ctx, fx - 3, G, HORN)
    px(ctx, fx - 1, G, HORN)
  }
}

/** Pata columnar de cuadrúpedo: algo más ancha arriba, pie ancho con uñas. */
function pillar(ctx: Ctx2D, x: number, top: number, w: number, col: string, foot: string): void {
  limb(ctx, [x, top, x - 1, G - 3], w + 1, w, col)
  const fl = x - 1 - Math.floor(w / 2) - 1
  orect(ctx, fl, G - 1, w + 2, 2, foot)
  px(ctx, fl, G, HORN_DARK)
  px(ctx, fl + 2, G, HORN_DARK)
}

function belly(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: Pal): void {
  oval(ctx, cx - 1, cy + ry - 2, Math.max(2, r(rx * 0.72)), Math.max(1, r(ry * 0.3)), c.belly, cy + ry)
}

/** Mandíbula: superior fija y la inferior baja con `jaw`; dientes si `teeth`. */
function jaws(ctx: Ctx2D, x: number, y: number, len: number, jaw: number, col: string, teeth: boolean, beak: string | null): void {
  if (jaw > 0) {
    fill(ctx, x + 1, y, len - 1, jaw, MOUTH)
    if (teeth) for (let i = x + 1; i < x + len - 1; i += 2) {
      px(ctx, i, y, TEETH)
      px(ctx, i + 1, y + jaw - 1, TEETH)
    }
  } else if (teeth) {
    for (let i = x + 2; i < x + len - 2; i += 3) px(ctx, i, y, TEETH)
  }
  orect(ctx, x + 1, y + jaw, len - 1, 2, beak ?? col)
  if (beak) orect(ctx, x, y - 1, 2, 2, beak)
}

// ---------------------------------------------------------------- 1. bípedo

interface BipedOpts {
  rx: number
  ry: number
  /** Altura de cadera sobre el suelo. */
  leg: number
  /** Cuello: avance horizontal y subida. */
  nx: number
  ny: number
  nw: number
  hrx: number
  hry: number
  snout: number
  tail: number
  tailW: number
  arms: 'tiny' | 'short' | 'long' | 'wing'
  teeth: boolean
  beak?: boolean
  bigEye?: boolean
  sail?: number
  horns?: boolean
  crests?: boolean
  brow?: boolean
  dome?: boolean
  casque?: boolean
  feathers?: boolean
  sickle?: boolean
  spines?: boolean
  pattern: Pattern
  seed: number
}

function biped(ctx: Ctx2D, c: Pal, p: DPose, o: BipedOpts): void {
  const hy = G - o.leg
  const headX = X0 + o.snout + o.hrx
  const bx = headX + o.hrx + o.nx + o.rx
  const by = hy - r(o.ry * 0.35) + p.oy
  const hcx = headX + (p.head > 0 ? 1 : 0)
  const hcy = by - o.ry - o.ny + p.head * 2
  const hx = bx + r(o.rx * 0.3)
  const thigh = Math.max(2, r(o.leg * (o.feathers ? 0.17 : 0.22)))
  const lw = Math.max(2, r(o.leg * 0.14))

  // Vela dorsal (detrás de todo).
  if (o.sail) {
    ooval(ctx, bx + 1, by - o.ry + 1, r(o.rx * 0.95), o.sail, c.accent, by - o.ry + 2)
    for (let x = bx - r(o.rx * 0.7); x <= bx + r(o.rx * 0.8); x += 3) fill(ctx, x, by - o.ry - o.sail + 3 + r(Math.abs(x - bx) * 0.5), 1, o.sail - 2 - r(Math.abs(x - bx) * 0.5), c.accent2)
  }
  // Pata lejana y brazo lejano.
  leg(ctx, hx + 2, hy - 1 + p.oy, hx + 2 - p.stride, lw, thigh, c.dark, c.dark, true)
  // Cola.
  const tx0 = bx + r(o.rx * 0.6)
  const tipX = bx + o.rx + o.tail
  const tipY = by - r(o.ry * 0.5) + p.tail
  const tcx = (tx0 + tipX) / 2
  const tcy = by - r(o.ry * 0.25)
  if (o.feathers) {
    // Abanico de plumas en la mitad final de la cola (detrás de ella).
    for (let i = 10; i <= 20; i++) {
      const [x, y] = bez(tx0, by - 1, tcx, tcy, tipX, tipY, i / 20)
      const w = Math.floor((Math.max(1, r(o.tailW * (1 - i / 20))) + 2) / 2) + 1
      px(ctx, x, y - w, i % 2 === 0 ? c.accent : c.accent2)
      px(ctx, x + 1, y + w, i % 3 === 0 ? c.accent2 : c.accent)
    }
  }
  taper(ctx, tx0, by - 1, tcx, tcy, tipX, tipY, o.tailW, 1, c.body)
  // Cuerpo.
  ooval(ctx, bx, by, o.rx, o.ry, c.body)
  belly(ctx, bx, by, o.rx, o.ry, c)
  markings(ctx, bx, by, o.rx, o.ry, o.pattern, c, o.seed)
  if (o.spines) for (let x = bx - o.rx + 3; x < bx + o.rx; x += 3) px(ctx, x, by - o.ry - 1 + r(Math.abs(x - bx) / o.rx), c.dark)
  if (o.feathers) {
    for (let x = bx - o.rx + 2; x < bx + o.rx - 1; x += 2) px(ctx, x, by - o.ry, (x & 2) === 0 ? c.accent : c.accent2)
  }
  // Pata cercana.
  leg(ctx, hx, hy + p.oy, hx + p.stride, lw + 1, thigh + 1, c.body, c.dark, true)
  if (o.sickle) {
    px(ctx, hx + p.stride - lw - 1, G - 3, HORN)
    px(ctx, hx + p.stride - lw - 2, G - 2, HORN)
  }
  // Cuello.
  const sx = bx - o.rx + 2
  const sy = by - r(o.ry * 0.5)
  taper(ctx, sx, sy, sx - r(o.nx * 0.3), hcy + r((sy - hcy) * 0.45), hcx + 1, hcy + 1, o.nw, Math.max(2, o.nw - 1), c.body)
  if (o.feathers) for (let i = 0; i < 3; i++) px(ctx, sx - 2 - i * 2, sy - 3 - i * 2 + (p.head > 0 ? i : 0), c.accent)
  // Brazos.
  const ax = bx - o.rx + 2
  const ay = by + 1
  if (o.arms === 'tiny') {
    ostroke(ctx, ax, ay, ax - 2, ay + 2, 1, c.body)
    px(ctx, ax - 3, ay + 3, HORN)
  } else if (o.arms === 'short') {
    ostroke(ctx, ax, ay, ax - 3, ay + 3, 2, c.body)
    px(ctx, ax - 4, ay + 4, HORN)
  } else {
    const len = o.arms === 'wing' ? 5 : 6
    ostroke(ctx, ax, ay - 1, ax - 2, ay + len - 2, 2, c.body)
    ostroke(ctx, ax - 2, ay + len - 2, ax - 4, ay + len, 1, c.body)
    px(ctx, ax - 5, ay + len + 1, HORN)
    if (o.arms === 'wing') for (let i = 0; i < 3; i++) px(ctx, ax - i, ay + len + 1 - i, i === 0 ? c.accent2 : c.accent)
  }
  // Cabeza.
  if (o.dome) ooval(ctx, hcx + 1, hcy - o.hry + 1, o.hrx - 1, o.hry - 1, c.accent)
  ooval(ctx, hcx, hcy, o.hrx, o.hry, c.body)
  const top = hcy - o.hry
  if (o.dome) {
    oval(ctx, hcx + 1, top + 1, o.hrx - 2, o.hry - 2, c.accent, top + 2)
    for (let i = -o.hrx; i <= o.hrx; i += 2) px(ctx, hcx + i, hcy + o.hry - 1, HORN_DARK)
  }
  const mouthY = hcy + r(o.hry * 0.4)
  const snTop = hcy - o.hry + 1 + (o.beak ? 1 : 0)
  const snLen = o.snout + o.hrx
  // Morro: contorno, relleno y junta con el cráneo sin línea interior.
  fill(ctx, X0 - 1, snTop - 1, snLen + 1, mouthY - snTop + 3, OUTLINE)
  fill(ctx, X0, snTop, snLen, mouthY - snTop + 1, c.body)
  oval(ctx, hcx, hcy, o.hrx, o.hry, c.body)
  fill(ctx, X0 + 1, snTop, snLen - 2, 1, c.light)
  jaws(ctx, X0 + 1, mouthY + 1, snLen - 1, p.jaw, c.body, o.teeth, o.beak ? BEAK : null)
  px(ctx, X0 + 1, snTop + 1, OUTLINE)
  eye(ctx, hcx - 1, top + 2, c, !!o.bigEye)
  if (o.horns) {
    otri(ctx, hcx - 2, top + 1, hcx - 4, top - 3, hcx, top + 1, HORN)
  }
  if (o.brow) {
    px(ctx, hcx - 3, top, c.accent)
    px(ctx, hcx - 2, top, c.accent)
  }
  if (o.crests) {
    otri(ctx, X0 + 3, top + 2, hcx - 2, top - 5, hcx + 1, top + 1, c.accent)
    tri(ctx, X0 + 5, top + 1, hcx - 2, top - 3, hcx - 1, top + 1, c.accent2)
  }
  if (o.casque) {
    otri(ctx, X0 + 1, top + 2, X0 + 3, top - 4, hcx, top + 1, c.accent)
  }
  if (o.feathers) {
    px(ctx, hcx + o.hrx, top + 1, c.accent)
    px(ctx, hcx + o.hrx + 1, top, c.accent2)
  }
  if (p.head > 0 && !o.teeth) {
    px(ctx, X0, mouthY + 2, '#65a30d')
    px(ctx, X0 - 1, mouthY + 3, '#84cc16')
  }
}

// ---------------------------------------------------------------- 2. saurópodo

interface SauroOpts {
  rx: number
  ry: number
  legF: number
  legB: number
  legW: number
  /** Cabeza: avance desde el hombro y altura sobre el lomo. */
  nx: number
  ny: number
  nw: number
  tail: number
  hr: number
  pattern: Pattern
  seed: number
  crest?: boolean
}

function sauropod(ctx: Ctx2D, c: Pal, p: DPose, o: SauroOpts): void {
  const headX = X0 + o.hr + 2
  const bx = headX + o.nx + o.rx
  const by = G - Math.max(o.legF, o.legB) - r(o.ry * 0.2) + p.oy
  const fx = bx - r(o.rx * 0.55)
  const bkx = bx + r(o.rx * 0.5)
  const hy = by - o.ry - o.ny + p.head * 3
  // Patas lejanas.
  pillar(ctx, fx + 3 - p.stride, G - o.legF, o.legW, c.dark, c.dark)
  pillar(ctx, bkx + 3 + p.stride, G - o.legB, o.legW + 1, c.dark, c.dark)
  // Cola larga.
  const tipX = bx + o.rx + o.tail
  taper(ctx, bx + r(o.rx * 0.7), by - 1, bx + o.rx + r(o.tail * 0.45), by - r(o.ry * 0.1), tipX, by + r(o.ry * 0.4) + p.tail, r(o.ry * 0.9), 1, c.body)
  // Cuerpo.
  ooval(ctx, bx, by, o.rx, o.ry, c.body)
  belly(ctx, bx, by, o.rx, o.ry, c)
  markings(ctx, bx, by, o.rx, o.ry, o.pattern, c, o.seed)
  // Patas cercanas.
  pillar(ctx, fx + p.stride, G - o.legF, o.legW + 1, c.body, c.dark)
  pillar(ctx, bkx - p.stride, G - o.legB, o.legW + 2, c.body, c.dark)
  // Cuello largo.
  const sx = bx - o.rx + 3
  const sy = by - r(o.ry * 0.3)
  taper(ctx, sx, sy, headX + r(o.nx * 0.55), sy - r(o.ny * 0.25), headX + 1, hy + 1, o.nw, Math.max(2, r(o.nw * 0.55)), c.body)
  for (let i = 1; i < 6; i++) {
    const t = i / 6
    const x = r((1 - t) * (1 - t) * sx + 2 * (1 - t) * t * (headX + o.nx * 0.55) + t * t * headX)
    const y = r((1 - t) * (1 - t) * sy + 2 * (1 - t) * t * (sy - o.ny * 0.25) + t * t * hy)
    px(ctx, x + 1, y - Math.floor(o.nw * (1 - t * 0.45) / 2), c.light)
  }
  // Cabeza pequeña.
  ooval(ctx, headX, hy, o.hr, o.hr - 1, c.body)
  orect(ctx, X0, hy - 1, o.hr + 1, 3, c.body)
  if (o.crest) ooval(ctx, headX + 1, hy - o.hr, 2, 1, c.accent)
  eye(ctx, headX - 1, hy - 1, c, false)
  px(ctx, X0 + 1, hy - 1, OUTLINE)
  if (p.jaw > 0) fill(ctx, X0 + 1, hy + 2, o.hr, Math.min(2, p.jaw), MOUTH)
  if (p.head > 0) {
    px(ctx, X0, hy + 2, '#65a30d')
    px(ctx, X0 - 1, hy + 3, '#84cc16')
  }
}

// ---------------------------------------------------------------- 3. ceratopsio

interface CeraOpts {
  rx: number
  ry: number
  leg: number
  frill: number
  browHorn: number
  noseHorn: number
  frillSpikes: number
  boss?: boolean
  /** Radio de la cabeza (por defecto 6x5). */
  head?: number
  tail: number
  pattern: Pattern
  seed: number
}

function ceratopsian(ctx: Ctx2D, c: Pal, p: DPose, o: CeraOpts): void {
  const hd = p.head
  const headX = X0 + 6
  const bx = headX + o.frill + o.rx + 1
  const by = G - o.leg - r(o.ry * 0.45) + p.oy
  const hy = by + 1 + hd
  const lw = Math.max(3, r(o.leg * 0.55))
  pillar(ctx, bx + r(o.rx * 0.55) + 2 - p.stride, by + 2, lw, c.dark, c.dark)
  pillar(ctx, bx - r(o.rx * 0.5) + 2 + p.stride, by + 2, lw, c.dark, c.dark)
  taper(ctx, bx + o.rx - 2, by - 1, bx + o.rx + r(o.tail * 0.5), by, bx + o.rx + o.tail, by + 3 + p.tail, r(o.ry * 0.7), 1, c.body)
  ooval(ctx, bx, by, o.rx, o.ry, c.body)
  belly(ctx, bx, by, o.rx, o.ry, c)
  markings(ctx, bx, by, o.rx, o.ry, o.pattern, c, o.seed)
  pillar(ctx, bx + r(o.rx * 0.55) + p.stride, by + 3, lw + 1, c.body, c.dark)
  pillar(ctx, bx - r(o.rx * 0.5) - p.stride, by + 3, lw + 1, c.body, c.dark)
  // Gola con espinas y borde festoneado (detrás de la cabeza).
  const fcx = headX + 5
  const fcy = hy - r(o.frill * 0.35)
  for (let i = 0; i < o.frillSpikes; i++) {
    const a = -Math.PI * 0.95 + (i / Math.max(1, o.frillSpikes - 1)) * Math.PI * 0.8
    const sx = fcx + Math.cos(a) * o.frill
    const sy = fcy + Math.sin(a) * o.frill
    otri(ctx, sx - 1, sy, fcx + Math.cos(a) * (o.frill + 5), fcy + Math.sin(a) * (o.frill + 5), sx + 1, sy + 1, HORN)
  }
  ooval(ctx, fcx, fcy, o.frill, o.frill + 1, c.accent)
  oval(ctx, fcx + 1, fcy, o.frill - 2, o.frill - 1, c.accent2)
  for (let a = 0; a < 8; a++) {
    const ang = -Math.PI * 0.95 + a * 0.3
    px(ctx, r(fcx + Math.cos(ang) * o.frill), r(fcy + Math.sin(ang) * (o.frill + 1)), HORN_DARK)
  }
  // Cabeza grande y pico.
  const hr = o.head ?? 6
  ooval(ctx, headX + 1, hy + 2, hr, hr - 1, c.body)
  fill(ctx, headX - hr + 3, hy + 3 - hr, hr + 1, 1, c.light)
  otri(ctx, X0 - 4, hy + 4, X0 + 1, hy, X0 + 1, hy + 7, BEAK)
  fill(ctx, X0 - 2, hy + 3, 3, 1, '#78716c')
  if (o.noseHorn > 0) otri(ctx, X0, hy, X0 + 1 - r(o.noseHorn * 0.4), hy - o.noseHorn, X0 + 3, hy, HORN)
  if (o.boss) ooval(ctx, X0 + 2, hy - 1, 2, 1, HORN_DARK)
  if (o.browHorn > 0) {
    otri(ctx, headX + 2, hy - 2, headX + 2 - r(o.browHorn * 0.7), hy - 2 - o.browHorn, headX + 5, hy - 1, HORN_DARK)
    otri(ctx, headX - 1, hy - 1, headX - 1 - r(o.browHorn * 0.75), hy - 1 - o.browHorn, headX + 2, hy, HORN)
  }
  eye(ctx, headX, hy + 1, c, false)
  if (p.jaw > 0) {
    fill(ctx, X0 - 1, hy + 7, 5, p.jaw, MOUTH)
    fill(ctx, X0 - 2, hy + 7 + p.jaw, 6, 1, BEAK)
  }
  if (hd > 1) {
    px(ctx, X0 - 4, hy + 6, '#65a30d')
    px(ctx, X0 - 3, hy + 7, '#84cc16')
  }
}

// ---------------------------------------------------------------- 4. tireóforo

interface ThyOpts {
  rx: number
  ry: number
  leg: number
  kind: 'plates' | 'spikes' | 'armor' | 'nodo'
  plateH: number
  tail: number
  club?: boolean
  pattern: Pattern
  seed: number
}

function thyreophoran(ctx: Ctx2D, c: Pal, p: DPose, o: ThyOpts): void {
  const hd = p.head
  const headX = X0 + 4
  const bx = headX + 5 + o.rx
  const by = G - o.leg - r(o.ry * 0.4) + p.oy
  const hy = by + 2 + hd
  const lw = Math.max(3, r(o.leg * 0.6))
  const tailTipX = bx + o.rx + o.tail
  const tailTipY = (o.kind === 'plates' || o.kind === 'spikes' ? by - 2 : by + 2) + p.tail
  // Placas del lomo (detrás del cuerpo).
  if (o.kind === 'plates' || o.kind === 'spikes') {
    const n = 6
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const x = r(bx - o.rx * 0.65 + t * o.rx * 1.45)
      const h = r(o.plateH * Math.sin(0.35 + t * 2.4))
      const back = by - r(o.ry * Math.sqrt(Math.max(0, 1 - ((x - bx) / o.rx) ** 2))) + 1
      if (o.kind === 'spikes' && t > 0.45) ostroke(ctx, x, back, x + 3, back - h - 1, 1, HORN)
      else otri(ctx, x - r(h * 0.45) - 1, back, x, back - h, x + r(h * 0.45) + 1, back, i % 2 === 0 ? c.accent : c.accent2)
    }
  }
  pillar(ctx, bx + r(o.rx * 0.55) + 2 - p.stride, by + 2, lw, c.dark, c.dark)
  pillar(ctx, bx - r(o.rx * 0.5) + 2 + p.stride, by + 2, lw - 1, c.dark, c.dark)
  taper(ctx, bx + o.rx - 3, by, bx + o.rx + r(o.tail * 0.5), (by + tailTipY) / 2, tailTipX, tailTipY, r(o.ry * 0.75), 2, c.body)
  if (o.kind === 'plates' || o.kind === 'spikes') {
    ostroke(ctx, tailTipX - 2, tailTipY - 1, tailTipX - 1, tailTipY - 5, 1, HORN)
    ostroke(ctx, tailTipX - 5, tailTipY - 1, tailTipX - 5, tailTipY - 5, 1, HORN)
  }
  if (o.club) {
    ooval(ctx, tailTipX, tailTipY, 3, 2, c.accent)
    px(ctx, tailTipX - 1, tailTipY - 1, HORN_DARK)
  }
  ooval(ctx, bx, by, o.rx, o.ry, c.body)
  belly(ctx, bx, by, o.rx, o.ry, c)
  markings(ctx, bx, by, o.rx, o.ry, o.pattern, c, o.seed)
  if (o.kind === 'armor' || o.kind === 'nodo') {
    // Hileras de osteodermos y púas laterales.
    for (let row = 0; row < 3; row++) {
      const yy = by - o.ry + 2 + row * 3
      for (let x = bx - o.rx + 3 + (row & 1) * 2; x < bx + o.rx - 2; x += 4) {
        if ((((x - bx) / o.rx) ** 2 + ((yy - by) / o.ry) ** 2) > 0.85) continue
        fill(ctx, x, yy, 2, 1, c.accent2)
        px(ctx, x, yy + 1, c.dark)
      }
    }
    // Púas laterales en el flanco, hacia atrás.
    const spikes = o.kind === 'nodo' ? 4 : 5
    for (let i = 0; i < spikes; i++) {
      const x = r(bx - o.rx * 0.7 + (i / (spikes - 1)) * o.rx * 1.3)
      otri(ctx, x, by - 1, x + 4, by, x, by + 1, HORN_DARK)
    }
    if (o.kind === 'nodo') {
      otri(ctx, bx - o.rx + 2, by - o.ry + 3, bx - o.rx - 2, by - o.ry - 3, bx - o.rx + 5, by - o.ry + 2, HORN)
      otri(ctx, bx - o.rx + 6, by - o.ry + 2, bx - o.rx + 4, by - o.ry - 3, bx - o.rx + 9, by - o.ry + 1, HORN)
    }
  }
  pillar(ctx, bx + r(o.rx * 0.55) - p.stride, by + 3, lw + 1, c.body, c.dark)
  pillar(ctx, bx - r(o.rx * 0.5) + p.stride, by + 3, lw, c.body, c.dark)
  // Cabeza pequeña y baja.
  taper(ctx, bx - o.rx + 2, by + 1, headX + 6, hy - 1, headX + 2, hy, 4, 3, c.body)
  ooval(ctx, headX, hy, 4, 3, c.body)
  orect(ctx, X0 - 2, hy, 4, 2, o.kind === 'armor' || o.kind === 'nodo' ? c.body : c.body)
  if (o.kind === 'armor') {
    px(ctx, headX + 3, hy - 3, HORN)
    px(ctx, headX + 4, hy - 2, HORN)
  }
  eye(ctx, headX - 1, hy - 1, c, false)
  if (p.jaw > 0) fill(ctx, X0 - 1, hy + 2, 4, Math.min(2, p.jaw), MOUTH)
  if (hd > 1) {
    px(ctx, X0 - 3, hy + 2, '#65a30d')
    px(ctx, X0 - 2, hy + 3, '#84cc16')
  }
}

// ---------------------------------------------------------------- 5. hadrosaurio / iguanodonte

interface HadroOpts {
  rx: number
  ry: number
  leg: number
  crest: 'none' | 'tube' | 'helmet' | 'thumb'
  tail: number
  pattern: Pattern
  seed: number
}

function hadrosaur(ctx: Ctx2D, c: Pal, p: DPose, o: HadroOpts): void {
  const hd = p.head
  const headX = X0 + 7
  const bx = headX + 7 + o.rx
  const hy0 = G - o.leg
  const by = hy0 - r(o.ry * 0.4) + p.oy
  const hcy = by - r(o.ry * 0.6) + hd * 3
  const hx = bx + r(o.rx * 0.35)
  const thigh = Math.max(3, r(o.leg * 0.3))
  const lw = Math.max(3, r(o.leg * 0.2))
  leg(ctx, hx + 2, hy0 - 1 + p.oy, hx + 2 - p.stride, lw, thigh, c.dark, c.dark, false)
  // Brazo lejano apoyado.
  ostroke(ctx, bx - o.rx + 4, by + 2, bx - o.rx + 2 + p.stride, G - 1, 2, c.dark)
  taper(ctx, bx + r(o.rx * 0.6), by - 1, bx + o.rx + r(o.tail * 0.5), by - r(o.ry * 0.3), bx + o.rx + o.tail, by - 1 + p.tail, r(o.ry * 0.9), 1, c.body)
  ooval(ctx, bx, by, o.rx, o.ry, c.body)
  belly(ctx, bx, by, o.rx, o.ry, c)
  markings(ctx, bx, by, o.rx, o.ry, o.pattern, c, o.seed)
  leg(ctx, hx, hy0 + p.oy, hx + p.stride, lw + 1, thigh + 1, c.body, c.dark, false)
  ostroke(ctx, bx - o.rx + 3, by + 2, bx - o.rx + 1 - p.stride, G - 1, 2, c.body)
  orect(ctx, bx - o.rx - p.stride, G - 1, 3, 1, c.dark)
  if (o.crest === 'thumb') px(ctx, bx - o.rx - 1 - p.stride, G - 4, HORN)
  // Cuello curvo y cabeza con pico de pato.
  taper(ctx, bx - o.rx + 3, by - r(o.ry * 0.3), headX + 6, by - o.ry - 1, headX + 3, hcy + 1, 5, 4, c.body)
  if (o.crest === 'tube') taper(ctx, headX + 1, hcy - 2, headX + 8, hcy - 6, headX + 13, hcy - 5, 3, 2, c.accent)
  ooval(ctx, headX + 1, hcy, 4, 3, c.body)
  if (o.crest === 'helmet') {
    ooval(ctx, headX + 1, hcy - 4, 4, 3, c.accent, hcy - 2)
    oval(ctx, headX + 1, hcy - 4, 2, 1, c.accent2)
  }
  orect(ctx, X0 - 1, hcy - 1, 6, 3, c.body)
  orect(ctx, X0 - 2, hcy + 1, 3, 2, o.crest === 'thumb' ? c.body : '#d6c08f')
  eye(ctx, headX, hcy - 1, c, false)
  px(ctx, X0, hcy - 1, OUTLINE)
  if (p.jaw > 0) fill(ctx, X0, hcy + 3, 4, Math.min(2, p.jaw), MOUTH)
  if (hd > 1) {
    px(ctx, X0 - 3, hcy + 3, '#65a30d')
    px(ctx, X0 - 2, hcy + 4, '#84cc16')
  }
}

// ---------------------------------------------------------------- 6. pterosaurio

interface PteroOpts {
  span: number
  body: number
  neck: number
  beak: number
  crest: 'back' | 'tall' | 'none'
  tail: number
  teeth: boolean
  bigHead?: boolean
}

function pterosaur(ctx: Ctx2D, c: Pal, p: DPose, o: PteroOpts): void {
  // De perfil las alas suben y bajan: punta arriba, media, abajo, media.
  const tipYs = [-o.span, -o.span * 0.35, o.span * 0.55, -o.span * 0.35]
  const tipY = r(tipYs[p.flap] ?? 0)
  const cx = X0 + o.beak + o.neck + 4 + o.body
  const cy = G - 30 + p.oy
  const elbowY = cy - 1 + r(tipY * 0.45)
  // Ala lejana (detrás, más corta).
  const farTipX = cx + r(o.span * 0.35)
  const farTipY = cy + r(tipY * 0.75) - 2
  otri(ctx, cx + 1, cy - 2, farTipX, farTipY, cx + o.body + 3, cy + 1, c.dark)
  tri(ctx, cx + 2, cy - 1, farTipX, farTipY + (tipY < 0 ? 2 : -2), cx + o.body + 2, cy, c.accent)
  // Cola.
  if (o.tail > 0) {
    ostroke(ctx, cx + o.body, cy + 1, cx + o.body + o.tail, cy + 3, 1, c.body)
    otri(ctx, cx + o.body + o.tail - 1, cy + 2, cx + o.body + o.tail + 3, cy + 1, cx + o.body + o.tail + 2, cy + 5, c.accent)
  }
  ooval(ctx, cx + 1, cy, o.body, Math.max(2, r(o.body * 0.6)), c.body)
  oval(ctx, cx + 1, cy + 1, Math.max(1, o.body - 2), 1, c.belly)
  // Patas colgando.
  px(ctx, cx + 2, cy + r(o.body * 0.6) + 2, c.dark)
  px(ctx, cx + 4, cy + r(o.body * 0.6) + 2, c.dark)
  // Ala cercana: dedo largo (borde de ataque) y membrana ancha hasta la cadera.
  const tx = cx - r(o.span * 0.3)
  const ty = cy + tipY
  const ex = cx - r(o.span * 0.2)
  otri(ctx, cx - 1, cy - 2, tx, ty, cx + o.body + 1, cy + 3, c.accent)
  tri(ctx, cx, cy - 1, tx + (tipY < 0 ? 1 : 1), ty + (tipY < 0 ? 3 : -3), cx + o.body - 1, cy + 2, c.accent2)
  ostroke(ctx, cx - 1, cy - 2, ex, elbowY, 1, c.body)
  ostroke(ctx, ex, elbowY, tx, ty, 1, c.dark)
  // Cuello, cabeza, cresta y pico.
  const hx = cx - o.body - o.neck
  const hy = cy - 3 - r(o.neck * 0.4) + p.head
  taper(ctx, cx - o.body + 1, cy - 1, hx + 2, cy - 2, hx + 1, hy, 3, 2, c.body)
  const hr = o.bigHead ? 4 : 3
  if (o.crest === 'back') otri(ctx, hx + 1, hy - 2, hx + 9, hy - 6, hx + 2, hy + 1, c.light)
  if (o.crest === 'tall') otri(ctx, hx - 2, hy - 2, hx + 1, hy - 9, hx + 3, hy - 1, c.light)
  ooval(ctx, hx, hy, hr, hr - 1, c.body)
  otri(ctx, hx - hr - o.beak, hy + 1, hx - 1, hy - 2, hx - 1, hy + 2, o.teeth ? c.body : '#fde68a')
  if (o.teeth) for (let x = hx - hr - o.beak + 2; x < hx - 1; x += 2) px(ctx, x, hy + 2, TEETH)
  eye(ctx, hx - 1, hy - 1, c, !!o.bigHead)
  if (p.jaw > 0) fill(ctx, hx - hr - o.beak + 2, hy + 1, o.beak, 1, MOUTH)
  if (p.head > 0) {
    fill(ctx, hx - hr - o.beak + 1, hy + 2, 3, 1, '#93c5fd')
    px(ctx, hx - hr - o.beak, hy + 3, '#60a5fa')
  }
}


// ---------------------------------------------------------------- 7. marino (Laguna de Coral)

interface MarineOpts {
  /** plesio (cuello largo), pliosaur (cabeza enorme), ichthy (forma de delfín), mosa (lagarto marino),
   * turtle (tortuga gigante), fish (pez acorazado). */
  kind: 'plesio' | 'pliosaur' | 'ichthy' | 'mosa' | 'turtle' | 'fish'
  rx: number
  ry: number
  neck: number
  hrx: number
  hry: number
  snout: number
  tail: number
  fluke: 'none' | 'shark' | 'mosa' | 'fish'
  /** Largo de las aletas delanteras (las traseras miden 3/4). */
  flipper: number
  dorsal: boolean
  teeth: boolean
  pattern: Pattern
  seed: number
}

/** Aleta: hueso con grosor que se afina, inclinada hacia atrás y abajo, girada por el aleteo. */
function flipperAt(ctx: Ctx2D, x: number, y: number, len: number, ang: number, w: number, col: string, tip: string): void {
  const tx = x + r(Math.cos(ang) * len)
  const ty = y + r(Math.sin(ang) * len)
  const mx = x + r(Math.cos(ang - 0.25) * len * 0.55)
  const my = y + r(Math.sin(ang - 0.25) * len * 0.55)
  taper(ctx, x, y, mx, my, tx, ty, w, 1, col)
  taper(ctx, mx, my, r((mx + tx) / 2), r((my + ty) / 2) + 1, tx, ty, w, 1, col)
  px(ctx, tx, ty, tip)
}

function marine(ctx: Ctx2D, c: Pal, p: DPose, o: MarineOpts): void {
  const headLen = o.hrx * 2 + o.snout
  const cx = X0 + headLen + o.neck + o.rx
  const cy = G - 26 + p.oy
  // Aleteo: el par lejano va a contrafase del cercano.
  // Ángulos bajos: aletas planas hacia atrás (que no parezcan patas).
  const strokeA = [0.1, 0.4, 0.75, 0.4][p.flap] ?? 0.4
  const strokeB = [0.75, 0.4, 0.1, 0.4][p.flap] ?? 0.4
  const fw = Math.max(2, r(o.flipper * 0.34))
  const back = Math.max(2, r(o.flipper * 0.75))
  const hasBack = o.kind !== 'fish'
  // Aletas lejanas (más oscuras, detrás del cuerpo).
  flipperAt(ctx, cx - r(o.rx * 0.45), cy + r(o.ry * 0.3), o.flipper, strokeB, fw, c.dark, c.dark)
  if (hasBack) flipperAt(ctx, cx + r(o.rx * 0.55), cy + r(o.ry * 0.35), back, strokeB + 0.2, Math.max(2, fw - 1), c.dark, c.dark)
  // Cola con ondulación vertical y su aleta caudal.
  const wave = p.tail * 2
  const tx = cx + o.rx + o.tail
  const ty = cy + (o.fluke === 'mosa' ? 2 : 0) + wave
  if (o.tail > 0) {
    taper(ctx, cx + o.rx - 2, cy, cx + o.rx + r(o.tail * 0.5), cy - wave, tx, ty, Math.max(3, r(o.ry * 1.1)), o.fluke === 'none' ? 1 : 2, c.body)
    if (o.fluke === 'shark') {
      otri(ctx, tx - 2, ty, tx + 4, ty - 8, tx + 1, ty, c.body)
      otri(ctx, tx - 2, ty, tx + 4, ty + 7, tx + 1, ty, c.body)
    } else if (o.fluke === 'mosa') {
      // Aleta caudal en forma de media luna con el lóbulo de abajo más grande.
      const f = Math.max(5, o.ry + 2)
      otri(ctx, tx - 7, ty, tx + 3, ty + f + 2, tx + 1, ty - 1, c.body)
      otri(ctx, tx - 5, ty, tx + 3, ty - f + 1, tx + 1, ty + 1, c.body)
    } else if (o.fluke === 'fish') {
      otri(ctx, tx - 1, ty, tx + 5, ty - 9, tx + 3, ty, c.accent)
      otri(ctx, tx - 1, ty, tx + 4, ty + 5, tx + 2, ty, c.accent)
    }
  }
  // Aleta dorsal.
  if (o.dorsal) otri(ctx, cx - 2, cy - o.ry + 1, cx + 2, cy - o.ry - r(o.ry * 0.9), cx + r(o.rx * 0.5), cy - o.ry + 2, c.accent)
  // Cuerpo.
  if (o.kind === 'turtle') {
    ooval(ctx, cx, cy + 1, o.rx, Math.max(2, r(o.ry * 0.6)), c.belly)
    ooval(ctx, cx, cy - 1, o.rx, o.ry, c.accent, cy + 2)
    for (let i = -2; i <= 2; i++) stroke(ctx, cx + i * r(o.rx / 3), cy - o.ry + 2, cx + i * r(o.rx / 2.4), cy + 1, 1, c.dark)
    oval(ctx, cx - 2, cy - o.ry + 2, r(o.rx * 0.5), 1, c.light)
  } else {
    ooval(ctx, cx, cy, o.rx, o.ry, c.body)
    // Vientre claro de animal marino (contrasombreado): toda la mitad inferior.
    oval(ctx, cx - 1, cy + r(o.ry * 0.45), Math.max(2, o.rx - 2), Math.max(1, r(o.ry * 0.5)), c.belly, cy + o.ry - 1)
    markings(ctx, cx, cy, o.rx, o.ry, o.pattern, c, o.seed)
    oval(ctx, cx - 1, cy - o.ry + 2, Math.max(2, r(o.rx * 0.55)), 1, c.light)
  }
  // Aletas cercanas.
  flipperAt(ctx, cx - r(o.rx * 0.35), cy + r(o.ry * 0.45), o.flipper, strokeA, fw, c.body, c.dark)
  if (hasBack) flipperAt(ctx, cx + r(o.rx * 0.6), cy + r(o.ry * 0.5), back, strokeA + 0.2, Math.max(2, fw - 1), c.body, c.dark)
  // Cuello y cabeza.
  const hx = X0 + o.snout + o.hrx
  let hy = cy - 1 + p.head
  if (o.neck > 4) {
    hy = cy - r(o.neck * 0.35) + p.head
    const nw = o.kind === 'plesio' ? Math.max(3, r(o.ry * 0.6)) : Math.max(3, o.hry * 2)
    taper(ctx, cx - o.rx + 2, cy - 1, hx + r(o.neck * 0.45), cy + 1, hx + 1, hy, nw, Math.max(2, nw - 2), c.body)
  } else {
    // Cuello corto: transición suave del cuerpo a la cabeza (sin bulto).
    const nw = Math.max(3, Math.min(o.ry * 2 - 2, o.hry * 2 + 1))
    taper(ctx, cx - o.rx + 3, cy, hx + o.hrx + r(o.neck / 2) + 2, cy, hx + 2, hy, nw, nw, c.body)
  }
  if (o.kind === 'fish') {
    // Placas óseas de la cabeza.
    ooval(ctx, hx, hy, o.hrx, o.hry, c.accent)
    stroke(ctx, hx + o.hrx - 2, hy - o.hry + 1, hx + o.hrx - 1, hy + o.hry - 1, 1, c.dark)
    stroke(ctx, hx - o.hrx + 2, hy, hx + 1, hy - 2, 1, c.dark)
  } else if (o.kind === 'turtle') {
    ooval(ctx, hx, hy, o.hrx, o.hry, c.body)
  } else {
    ooval(ctx, hx, hy, o.hrx, o.hry, c.body)
  }
  // Morro y mandíbula.
  const sy = hy + 1
  const snoutCol = o.kind === 'fish' ? c.accent : c.body
  if (o.kind === 'turtle') {
    otri(ctx, hx - o.hrx - o.snout - 1, sy, hx - 1, hy - 2, hx - 1, sy + 2, BEAK)
    if (p.jaw > 0) fill(ctx, hx - o.hrx - o.snout + 1, sy + 1, o.snout, 1, MOUTH)
  } else {
    orect(ctx, hx - o.hrx - o.snout, sy - 2, o.snout + 2, 2, snoutCol)
    jaws(ctx, hx - o.hrx - o.snout, sy, o.snout + o.hrx, p.jaw, snoutCol, o.teeth, null)
    if (o.kind === 'fish') {
      // Hojas óseas en lugar de dientes.
      px(ctx, hx - o.hrx - o.snout + 1, sy, HORN)
      px(ctx, hx - o.hrx - o.snout + 1, sy + 1 + p.jaw, HORN)
    }
  }
  eye(ctx, hx - 1, hy - 1, c, o.hrx >= 5 || o.kind === 'ichthy')
  // Comer: un pez plateado en la boca.
  if (p.head > 0) {
    const fx = hx - o.hrx - o.snout - 3
    oval(ctx, fx, sy + 1, 3, 1, '#cbd5e1')
    otri(ctx, fx + 2, sy + 1, fx + 5, sy - 1, fx + 5, sy + 3, '#94a3b8')
    px(ctx, fx - 2, sy, OUTLINE)
  }
}

// ---------------------------------------------------------------- catálogo de arte

type Art =
  | { plan: 'biped'; o: BipedOpts }
  | { plan: 'sauropod'; o: SauroOpts }
  | { plan: 'ceratopsian'; o: CeraOpts }
  | { plan: 'thyreophoran'; o: ThyOpts }
  | { plan: 'hadrosaur'; o: HadroOpts }
  | { plan: 'pterosaur'; o: PteroOpts }
  | { plan: 'marine'; o: MarineOpts }

interface DinoArt {
  art: Art
  normal: Pal
  rare: Pal
}

/** Paleta: cuerpo, oscuro, claro, vientre, acento, acento 2, ojo, marcas. */
function P(body: string, dark: string, light: string, belly: string, accent: string, accent2: string, eyeCol: string, mark: string): Pal {
  return { body, dark, light, belly, accent, accent2, eye: eyeCol, mark }
}

const Y = '#fde047'
const O = '#f59e0b'
const R = '#ef4444'

function bp(o: Partial<BipedOpts> & Pick<BipedOpts, 'rx' | 'ry' | 'leg'>): Art {
  return { plan: 'biped', o: { nx: 3, ny: 4, nw: 4, hrx: 4, hry: 3, snout: 4, tail: 16, tailW: 5, arms: 'short', teeth: true, pattern: 'none', seed: 1, ...o } }
}

function mar(o: MarineOpts): Art {
  return { plan: 'marine', o }
}

const ART: Readonly<Record<SpeciesId, DinoArt>> = {
  // ---- terópodos grandes
  trex: {
    art: bp({ rx: 10, ry: 8, leg: 14, nx: 2, ny: 2, nw: 7, hrx: 7, hry: 5, snout: 6, tail: 18, tailW: 8, arms: 'tiny', bigEye: true, spines: true, pattern: 'saddle', seed: 3 }),
    normal: P('#6b5b3e', '#4a3f2a', '#8c7a55', '#c2b280', '#6b5b3e', '#8c7a55', O, '#54462f'),
    rare: P('#334155', '#1e293b', '#64748b', '#94a3b8', '#ef4444', '#f87171', R, '#ef4444'),
  },
  giganotosaurus: {
    art: bp({ rx: 11, ry: 7, leg: 14, nx: 2, ny: 2, nw: 6, hrx: 7, hry: 4, snout: 8, tail: 22, tailW: 7, arms: 'short', brow: true, spines: true, pattern: 'stripes', seed: 5 }),
    normal: P('#8a5a3b', '#5c3a24', '#b07a52', '#d9b48c', '#b45309', '#d97706', O, '#5c3a24'),
    rare: P('#1f2937', '#111827', '#4b5563', '#9ca3af', '#a855f7', '#c084fc', '#c084fc', '#a855f7'),
  },
  spinosaurus: {
    art: bp({ rx: 11, ry: 6, leg: 12, nx: 3, ny: 3, nw: 5, hrx: 4, hry: 3, snout: 11, tail: 20, tailW: 6, arms: 'long', sail: 9, pattern: 'bands', seed: 2 }),
    normal: P('#5f7f6f', '#3f5a4c', '#86a897', '#d6d3b5', '#c2410c', '#f97316', Y, '#3f5a4c'),
    rare: P('#1e3a8a', '#172554', '#3b82f6', '#bfdbfe', '#22d3ee', '#a5f3fc', '#facc15', '#172554'),
  },
  allosaurus: {
    art: bp({ rx: 9, ry: 6, leg: 13, nx: 3, ny: 3, nw: 5, hrx: 5, hry: 4, snout: 6, tail: 18, tailW: 6, arms: 'short', brow: true, pattern: 'stripes', seed: 7 }),
    normal: P('#a16207', '#713f12', '#ca8a04', '#e7d3a3', '#b91c1c', '#ef4444', Y, '#713f12'),
    rare: P('#e5e7eb', '#9ca3af', '#f9fafb', '#ffffff', '#0ea5e9', '#7dd3fc', '#0ea5e9', '#6b7280'),
  },
  carnotaurus: {
    art: bp({ rx: 9, ry: 6, leg: 14, nx: 2, ny: 3, nw: 5, hrx: 5, hry: 4, snout: 3, tail: 18, tailW: 6, arms: 'tiny', horns: true, spines: true, pattern: 'spots', seed: 11 }),
    normal: P('#9f3b2c', '#6b2219', '#c25a47', '#e5c0a0', '#d6c08f', '#f5e6c8', Y, '#6b2219'),
    rare: P('#14532d', '#052e16', '#22c55e', '#bbf7d0', '#facc15', '#fef08a', '#facc15', '#052e16'),
  },
  dilophosaurus: {
    art: bp({ rx: 7, ry: 5, leg: 12, nx: 4, ny: 4, nw: 4, hrx: 4, hry: 3, snout: 5, tail: 16, tailW: 5, arms: 'long', crests: true, pattern: 'stripes', seed: 4 }),
    normal: P('#b08d3c', '#7a5f22', '#d4b05c', '#efe0b0', '#dc2626', '#f87171', Y, '#7a5f22'),
    rare: P('#4c1d95', '#2e1065', '#7c3aed', '#ddd6fe', '#facc15', '#fde68a', '#facc15', '#2e1065'),
  },
  // ---- raptores y pequeños
  velociraptor: {
    art: bp({ rx: 6, ry: 4, leg: 10, nx: 3, ny: 4, nw: 3, hrx: 3, hry: 2, snout: 5, tail: 15, tailW: 4, arms: 'wing', feathers: true, sickle: true, pattern: 'stripes', seed: 6 }),
    normal: P('#a0703c', '#5c3d1e', '#c79a63', '#e7cfa5', '#c2410c', '#f97316', Y, '#5c3d1e'),
    rare: P('#2563eb', '#1e3a8a', '#60a5fa', '#bfdbfe', '#22d3ee', '#67e8f9', '#facc15', '#1e3a8a'),
  },
  deinonychus: {
    art: bp({ rx: 7, ry: 5, leg: 11, nx: 3, ny: 4, nw: 4, hrx: 4, hry: 3, snout: 5, tail: 17, tailW: 4, arms: 'wing', feathers: true, sickle: true, pattern: 'bands', seed: 8 }),
    normal: P('#57534e', '#292524', '#78716c', '#d6d3d1', '#2563eb', '#60a5fa', O, '#292524'),
    rare: P('#7f1d1d', '#450a0a', '#b91c1c', '#fecaca', '#fbbf24', '#fde68a', '#fbbf24', '#450a0a'),
  },
  utahraptor: {
    art: bp({ rx: 8, ry: 6, leg: 12, nx: 3, ny: 4, nw: 5, hrx: 5, hry: 3, snout: 5, tail: 18, tailW: 5, arms: 'wing', feathers: true, sickle: true, pattern: 'spots', seed: 9 }),
    normal: P('#b45309', '#78350f', '#d97706', '#fde68a', '#f8fafc', '#cbd5e1', Y, '#78350f'),
    rare: P('#0f172a', '#020617', '#334155', '#94a3b8', '#22c55e', '#86efac', '#22c55e', '#22c55e'),
  },
  troodon: {
    art: bp({ rx: 5, ry: 4, leg: 10, nx: 3, ny: 4, nw: 3, hrx: 3, hry: 3, snout: 4, tail: 13, tailW: 3, arms: 'wing', feathers: true, sickle: true, bigEye: true, pattern: 'speckle', seed: 10 }),
    normal: P('#8b7355', '#5c4a36', '#b09572', '#e8dcc5', '#4b5563', '#9ca3af', '#facc15', '#5c4a36'),
    rare: P('#e2e8f0', '#94a3b8', '#f8fafc', '#ffffff', '#ec4899', '#f9a8d4', '#ec4899', '#94a3b8'),
  },
  compsognathus: {
    art: bp({ rx: 4, ry: 3, leg: 8, nx: 3, ny: 3, nw: 2, hrx: 3, hry: 2, snout: 3, tail: 12, tailW: 3, arms: 'short', bigEye: true, pattern: 'stripes', seed: 12 }),
    normal: P('#65a30d', '#3f6212', '#84cc16', '#ecfccb', '#facc15', '#fde68a', '#fbbf24', '#3f6212'),
    rare: P('#c2410c', '#7c2d12', '#f97316', '#ffedd5', '#1e293b', '#475569', '#22d3ee', '#7c2d12'),
  },
  oviraptor: {
    art: bp({ rx: 6, ry: 5, leg: 10, nx: 3, ny: 5, nw: 3, hrx: 3, hry: 3, snout: 2, tail: 12, tailW: 4, arms: 'wing', feathers: true, teeth: false, beak: true, casque: true, pattern: 'none', seed: 13 }),
    normal: P('#7c6a9b', '#4c3f66', '#a596c4', '#e9e3f5', '#ea580c', '#fb923c', Y, '#4c3f66'),
    rare: P('#0d9488', '#134e4a', '#2dd4bf', '#ccfbf1', '#f43f5e', '#fda4af', '#facc15', '#134e4a'),
  },
  gallimimus: {
    art: bp({ rx: 6, ry: 5, leg: 14, nx: 3, ny: 10, nw: 3, hrx: 3, hry: 2, snout: 3, tail: 14, tailW: 4, arms: 'long', teeth: false, beak: true, feathers: true, bigEye: true, pattern: 'saddle', seed: 14 }),
    normal: P('#c4a574', '#8a6f45', '#dcc49a', '#f5ecd8', '#92400e', '#b45309', Y, '#8a6f45'),
    rare: P('#be185d', '#831843', '#ec4899', '#fce7f3', '#f8fafc', '#fde68a', '#fde047', '#831843'),
  },
  pachycephalosaurus: {
    art: bp({ rx: 7, ry: 6, leg: 11, nx: 2, ny: 3, nw: 4, hrx: 4, hry: 4, snout: 2, tail: 14, tailW: 5, arms: 'short', teeth: false, beak: true, dome: true, pattern: 'bands', seed: 15 }),
    normal: P('#9a7b4f', '#6b5234', '#bfa072', '#e6d5b2', '#d6c3a0', '#efe3c9', Y, '#6b5234'),
    rare: P('#065f46', '#022c22', '#10b981', '#a7f3d0', '#f59e0b', '#fcd34d', '#fcd34d', '#022c22'),
  },
  // ---- saurópodos
  brachiosaurus: {
    art: { plan: 'sauropod', o: { rx: 14, ry: 8, legF: 17, legB: 13, legW: 4, nx: 4, ny: 24, nw: 6, tail: 14, hr: 4, pattern: 'none', seed: 16, crest: true } },
    normal: P('#7a8c9e', '#566576', '#a5b4c3', '#cbd5e1', '#64748b', '#94a3b8', Y, '#566576'),
    rare: P('#0f766e', '#134e4a', '#2dd4bf', '#99f6e4', '#f59e0b', '#fcd34d', Y, '#134e4a'),
  },
  diplodocus: {
    art: { plan: 'sauropod', o: { rx: 13, ry: 7, legF: 12, legB: 14, legW: 4, nx: 16, ny: 9, nw: 5, tail: 30, hr: 3, pattern: 'bands', seed: 17 } },
    normal: P('#8c8a6a', '#5f5e45', '#b3b18f', '#dcdac0', '#6b6a4f', '#a3a184', Y, '#6b6a4f'),
    rare: P('#7c2d12', '#431407', '#ea580c', '#fed7aa', '#fde68a', '#fef3c7', '#fde68a', '#431407'),
  },
  apatosaurus: {
    art: { plan: 'sauropod', o: { rx: 15, ry: 9, legF: 13, legB: 14, legW: 5, nx: 12, ny: 13, nw: 8, tail: 24, hr: 4, pattern: 'saddle', seed: 18 } },
    normal: P('#6d7a5a', '#4a553b', '#93a27c', '#cfd6bd', '#4a553b', '#93a27c', Y, '#4a553b'),
    rare: P('#4338ca', '#1e1b4b', '#818cf8', '#e0e7ff', '#f0abfc', '#fae8ff', '#f0abfc', '#1e1b4b'),
  },
  // ---- ceratopsios
  triceratops: {
    art: { plan: 'ceratopsian', o: { rx: 11, ry: 7, leg: 7, frill: 7, browHorn: 7, noseHorn: 2, frillSpikes: 0, tail: 9, pattern: 'saddle', seed: 19 } },
    normal: P('#7c9a5a', '#55703c', '#a3c27a', '#d9caa0', '#c2703d', '#e59a5c', Y, '#55703c'),
    rare: P('#d6d3d1', '#a8a29e', '#f5f5f4', '#fafaf9', '#7c3aed', '#a78bfa', '#f472b6', '#a8a29e'),
  },
  styracosaurus: {
    art: { plan: 'ceratopsian', o: { rx: 10, ry: 7, leg: 7, frill: 6, browHorn: 0, noseHorn: 7, frillSpikes: 5, tail: 9, pattern: 'spots', seed: 20 } },
    normal: P('#a0785a', '#6e5039', '#c49a78', '#e8d5bf', '#4d7c0f', '#84cc16', Y, '#6e5039'),
    rare: P('#1e40af', '#172554', '#3b82f6', '#dbeafe', '#f97316', '#fdba74', '#facc15', '#172554'),
  },
  protoceratops: {
    art: { plan: 'ceratopsian', o: { rx: 7, ry: 5, leg: 5, frill: 5, browHorn: 0, noseHorn: 0, frillSpikes: 0, head: 4, tail: 8, pattern: 'speckle', seed: 21 } },
    normal: P('#c9a66b', '#8f7244', '#e0c48f', '#f3e6c8', '#b45309', '#f59e0b', Y, '#8f7244'),
    rare: P('#9333ea', '#581c87', '#c084fc', '#f3e8ff', '#22d3ee', '#a5f3fc', '#22d3ee', '#581c87'),
  },
  pachyrhinosaurus: {
    art: { plan: 'ceratopsian', o: { rx: 10, ry: 7, leg: 7, frill: 6, browHorn: 0, noseHorn: 0, frillSpikes: 3, boss: true, tail: 9, pattern: 'bands', seed: 22 } },
    normal: P('#6b6250', '#47402f', '#8f8670', '#d4ccb6', '#a16207', '#ca8a04', Y, '#47402f'),
    rare: P('#be123c', '#4c0519', '#fb7185', '#ffe4e6', '#f8fafc', '#e2e8f0', '#fde047', '#4c0519'),
  },
  chasmosaurus: {
    art: { plan: 'ceratopsian', o: { rx: 10, ry: 7, leg: 7, frill: 8, browHorn: 3, noseHorn: 2, frillSpikes: 0, tail: 9, pattern: 'stripes', seed: 23 } },
    normal: P('#8a8f5a', '#5e633b', '#b0b57c', '#dfe0bf', '#be185d', '#f472b6', Y, '#5e633b'),
    rare: P('#0c4a6e', '#082f49', '#0ea5e9', '#e0f2fe', '#facc15', '#fef08a', '#facc15', '#082f49'),
  },
  // ---- tireóforos
  stegosaurus: {
    art: { plan: 'thyreophoran', o: { rx: 11, ry: 7, leg: 7, kind: 'plates', plateH: 8, tail: 12, pattern: 'saddle', seed: 24 } },
    normal: P('#8a9a4a', '#5f6b30', '#b5c46a', '#d9d3a0', '#c2410c', '#ea580c', Y, '#5f6b30'),
    rare: P('#57534e', '#292524', '#78716c', '#a8a29e', '#facc15', '#fde68a', '#22d3ee', '#292524'),
  },
  kentrosaurus: {
    art: { plan: 'thyreophoran', o: { rx: 9, ry: 6, leg: 6, kind: 'spikes', plateH: 6, tail: 11, pattern: 'stripes', seed: 25 } },
    normal: P('#9c8455', '#6b5935', '#c2a875', '#e6d9b8', '#7c2d12', '#b45309', Y, '#6b5935'),
    rare: P('#0e7490', '#164e63', '#22d3ee', '#cffafe', '#fde047', '#fef9c3', '#fde047', '#164e63'),
  },
  ankylosaurus: {
    art: { plan: 'thyreophoran', o: { rx: 12, ry: 6, leg: 5, kind: 'armor', plateH: 0, tail: 11, club: true, pattern: 'none', seed: 26 } },
    normal: P('#7d6a4f', '#54462f', '#a08b6b', '#d1c3a6', '#5b4b33', '#b8a27c', Y, '#54462f'),
    rare: P('#365314', '#1a2e05', '#65a30d', '#d9f99d', '#facc15', '#fef08a', '#facc15', '#1a2e05'),
  },
  nodosaurus: {
    art: { plan: 'thyreophoran', o: { rx: 10, ry: 6, leg: 5, kind: 'nodo', plateH: 0, tail: 10, pattern: 'none', seed: 27 } },
    normal: P('#8b5e3c', '#5c3d26', '#ad7d56', '#e0c3a3', '#5c3d26', '#c49a6c', Y, '#5c3d26'),
    rare: P('#334155', '#0f172a', '#64748b', '#cbd5e1', '#38bdf8', '#bae6fd', '#38bdf8', '#0f172a'),
  },
  // ---- ornitópodos
  parasaurolophus: {
    art: { plan: 'hadrosaur', o: { rx: 12, ry: 7, leg: 11, crest: 'tube', tail: 15, pattern: 'bands', seed: 28 } },
    normal: P('#6f8f8a', '#4a6460', '#93b3ae', '#d8e3d6', '#c2410c', '#fb923c', Y, '#4a6460'),
    rare: P('#7e22ce', '#3b0764', '#c084fc', '#f3e8ff', '#fde047', '#fef9c3', '#fde047', '#3b0764'),
  },
  corythosaurus: {
    art: { plan: 'hadrosaur', o: { rx: 12, ry: 7, leg: 11, crest: 'helmet', tail: 15, pattern: 'spots', seed: 29 } },
    normal: P('#8a7a5a', '#5c513b', '#ae9f7e', '#e2d9c3', '#1d4ed8', '#60a5fa', Y, '#5c513b'),
    rare: P('#b91c1c', '#7f1d1d', '#f87171', '#fee2e2', '#0f172a', '#334155', '#fde047', '#7f1d1d'),
  },
  edmontosaurus: {
    art: { plan: 'hadrosaur', o: { rx: 13, ry: 7, leg: 11, crest: 'none', tail: 16, pattern: 'stripes', seed: 30 } },
    normal: P('#7a8a6a', '#535f47', '#9fae8e', '#dde3cf', '#535f47', '#9fae8e', Y, '#535f47'),
    rare: P('#c2410c', '#7c2d12', '#fb923c', '#ffedd5', '#1e293b', '#475569', '#22d3ee', '#7c2d12'),
  },
  iguanodon: {
    art: { plan: 'hadrosaur', o: { rx: 12, ry: 8, leg: 11, crest: 'thumb', tail: 14, pattern: 'saddle', seed: 31 } },
    normal: P('#6a7f4f', '#475636', '#8ea372', '#d5ddc0', '#475636', '#8ea372', Y, '#475636'),
    rare: P('#1d4ed8', '#1e3a8a', '#60a5fa', '#dbeafe', '#f8fafc', '#e2e8f0', '#fde047', '#1e3a8a'),
  },
  // ---- pterosaurios
  pteranodon: {
    art: { plan: 'pterosaur', o: { span: 15, body: 4, neck: 2, beak: 9, crest: 'back', tail: 0, teeth: false } },
    normal: P('#b0603a', '#6b3a22', '#b91c1c', '#e7c6a5', '#d4a373', '#e9c49a', Y, '#6b3a22'),
    rare: P('#f8fafc', '#94a3b8', '#06b6d4', '#ffffff', '#bae6fd', '#e0f2fe', '#f43f5e', '#94a3b8'),
  },
  quetzalcoatlus: {
    art: { plan: 'pterosaur', o: { span: 20, body: 5, neck: 7, beak: 11, crest: 'tall', tail: 0, teeth: false } },
    normal: P('#9a8a7a', '#6b5f53', '#ea580c', '#e7ddd2', '#a8a29e', '#d6d3d1', Y, '#6b5f53'),
    rare: P('#18181b', '#09090b', '#facc15', '#a1a1aa', '#3f3f46', '#71717a', '#facc15', '#09090b'),
  },
  dimorphodon: {
    art: { plan: 'pterosaur', o: { span: 11, body: 3, neck: 1, beak: 4, crest: 'none', tail: 8, teeth: true, bigHead: true } },
    normal: P('#3f3f46', '#18181b', '#71717a', '#d4d4d8', '#eab308', '#fde047', '#facc15', '#18181b'),
    rare: P('#16a34a', '#14532d', '#4ade80', '#dcfce7', '#f97316', '#fdba74', '#fde047', '#14532d'),
  },
  // ---- Laguna de Coral: reptiles marinos, tortuga gigante y pez acorazado
  ichthyosaurus: {
    art: mar({ kind: 'ichthy', rx: 9, ry: 5, neck: 0, hrx: 4, hry: 3, snout: 7, tail: 7, fluke: 'shark', flipper: 6, dorsal: true, teeth: true, pattern: 'none', seed: 41 }),
    normal: P('#4b6a88', '#2f4560', '#7d9cbb', '#e2ecf3', '#3b5674', '#5b7d9e', '#fde047', '#2f4560'),
    rare: P('#f472b6', '#9d174d', '#fbcfe8', '#fdf2f8', '#db2777', '#f9a8d4', '#22d3ee', '#9d174d'),
  },
  nothosaurus: {
    art: mar({ kind: 'plesio', rx: 7, ry: 3, neck: 8, hrx: 3, hry: 2, snout: 5, tail: 13, fluke: 'none', flipper: 5, dorsal: false, teeth: true, pattern: 'stripes', seed: 42 }),
    normal: P('#5e7d4a', '#3d5530', '#86a56c', '#d9e2c0', '#4a6a3a', '#86a56c', Y, '#3d5530'),
    rare: P('#0ea5e9', '#075985', '#7dd3fc', '#e0f2fe', '#fbbf24', '#fde68a', '#fde047', '#075985'),
  },
  archelon: {
    art: mar({ kind: 'turtle', rx: 11, ry: 6, neck: 2, hrx: 3, hry: 3, snout: 2, tail: 2, fluke: 'none', flipper: 12, dorsal: false, teeth: false, pattern: 'none', seed: 43 }),
    normal: P('#7a8a6a', '#4b5640', '#a3b08f', '#e4dcb8', '#5f6f4c', '#8a9a72', '#1f2937', '#4b5640'),
    rare: P('#c4b5fd', '#5b21b6', '#ede9fe', '#f5f3ff', '#7c3aed', '#a78bfa', '#facc15', '#5b21b6'),
  },
  plesiosaurus: {
    art: mar({ kind: 'plesio', rx: 9, ry: 5, neck: 14, hrx: 3, hry: 2, snout: 4, tail: 6, fluke: 'none', flipper: 8, dorsal: false, teeth: true, pattern: 'spots', seed: 44 }),
    normal: P('#3f7a7a', '#265252', '#6aa6a6', '#d6ece6', '#2f6363', '#5a9191', Y, '#265252'),
    rare: P('#f97316', '#9a3412', '#fdba74', '#fff7ed', '#facc15', '#fde68a', '#22d3ee', '#9a3412'),
  },
  dunkleosteus: {
    art: mar({ kind: 'fish', rx: 12, ry: 6, neck: 0, hrx: 6, hry: 5, snout: 3, tail: 10, fluke: 'fish', flipper: 6, dorsal: true, teeth: false, pattern: 'speckle', seed: 45 }),
    normal: P('#5b6470', '#353b44', '#8a95a3', '#d8dde3', '#9a8f7a', '#c5b99f', '#ef4444', '#353b44'),
    rare: P('#0f172a', '#020617', '#334155', '#64748b', '#facc15', '#fde047', '#22d3ee', '#020617'),
  },
  elasmosaurus: {
    art: mar({ kind: 'plesio', rx: 10, ry: 5, neck: 24, hrx: 3, hry: 2, snout: 4, tail: 8, fluke: 'none', flipper: 9, dorsal: false, teeth: true, pattern: 'bands', seed: 46 }),
    normal: P('#6b7a4e', '#454f32', '#94a473', '#e6e2c2', '#545f3b', '#8a9a6a', Y, '#454f32'),
    rare: P('#e2e8f0', '#64748b', '#f8fafc', '#ffffff', '#38bdf8', '#7dd3fc', '#f43f5e', '#64748b'),
  },
  tylosaurus: {
    art: mar({ kind: 'mosa', rx: 12, ry: 5, neck: 2, hrx: 6, hry: 3, snout: 8, tail: 22, fluke: 'mosa', flipper: 6, dorsal: false, teeth: true, pattern: 'saddle', seed: 47 }),
    normal: P('#3d5a6b', '#24384a', '#6587a0', '#dbe6ec', '#2b4a5c', '#4f7590', O, '#24384a'),
    rare: P('#16a34a', '#14532d', '#86efac', '#f0fdf4', '#facc15', '#fef08a', R, '#14532d'),
  },
  liopleurodon: {
    art: mar({ kind: 'pliosaur', rx: 11, ry: 6, neck: 2, hrx: 6, hry: 4, snout: 7, tail: 6, fluke: 'none', flipper: 10, dorsal: false, teeth: true, pattern: 'spots', seed: 48 }),
    normal: P('#5a4f6e', '#3a3148', '#857aa0', '#e3dcef', '#463c58', '#6f6490', Y, '#3a3148'),
    rare: P('#dc2626', '#7f1d1d', '#fca5a5', '#fef2f2', '#fde047', '#fef9c3', '#fde047', '#7f1d1d'),
  },
  kronosaurus: {
    art: mar({ kind: 'pliosaur', rx: 14, ry: 7, neck: 2, hrx: 8, hry: 5, snout: 8, tail: 8, fluke: 'none', flipper: 12, dorsal: false, teeth: true, pattern: 'saddle', seed: 49 }),
    normal: P('#4a5a3c', '#2e3a25', '#76875f', '#dcd9b8', '#3a4a2e', '#627250', O, '#2e3a25'),
    rare: P('#1e1b4b', '#0f0a2e', '#4338ca', '#a5b4fc', '#22d3ee', '#67e8f9', '#22d3ee', '#0f0a2e'),
  },
  mosasaurus: {
    art: mar({ kind: 'mosa', rx: 14, ry: 6, neck: 3, hrx: 7, hry: 4, snout: 8, tail: 26, fluke: 'mosa', flipper: 8, dorsal: false, teeth: true, pattern: 'bands', seed: 50 }),
    normal: P('#2f4d63', '#1b2f40', '#56789a', '#e2e8ee', '#1f3b52', '#3f6585', Y, '#1b2f40'),
    rare: P('#fbbf24', '#92400e', '#fde68a', '#fffbeb', '#0ea5e9', '#7dd3fc', '#0ea5e9', '#92400e'),
  },
}

// ---------------------------------------------------------------- horneado

function drawArt(ctx: Ctx2D, a: Art, c: Pal, p: DPose): void {
  switch (a.plan) {
    case 'biped': biped(ctx, c, p, a.o); break
    case 'sauropod': sauropod(ctx, c, p, a.o); break
    case 'ceratopsian': ceratopsian(ctx, c, p, a.o); break
    case 'thyreophoran': thyreophoran(ctx, c, p, a.o); break
    case 'hadrosaur': hadrosaur(ctx, c, p, a.o); break
    case 'pterosaur': pterosaur(ctx, c, p, a.o); break
    case 'marine': marine(ctx, c, p, a.o); break
  }
}

function poseOf(anim: string, i: number): DPose {
  switch (anim) {
    case 'walk':
      return { stride: [-2, 0, 2, 0][i] ?? 0, oy: [0, 1, 0, 1][i] ?? 0, head: 0, jaw: 0, tail: [0, 1, 0, -1][i] ?? 0, flap: i }
    case 'roar':
      return { stride: 0, oy: 0, head: -1, jaw: [1, 3, 3][i] ?? 1, tail: 1, flap: [1, 0, 0][i] ?? 0 }
    case 'eat':
      return { stride: 0, oy: 0, head: [2, 4, 4, 2][i] ?? 2, jaw: i === 2 ? 1 : 0, tail: 0, flap: 1 }
    default:
      return { stride: 0, oy: i === 1 || i === 2 ? 1 : 0, head: 0, jaw: 0, tail: i === 2 ? 1 : 0, flap: i === 2 ? 3 : 1 }
  }
}

interface Crop {
  x: number
  y: number
  w: number
  h: number
}

const crops = new Map<SpeciesId, Crop>()

function scratch(art: DinoArt, pal: Pal, anim: string, i: number): HTMLCanvasElement {
  const c = createCanvas(SW, SH)
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  ctx.imageSmoothingEnabled = false
  drawArt(ctx, art.art, pal, poseOf(anim, i))
  return c
}

/** Rectángulo común a todas las celdas (una vez por especie): los pies quedan en la última fila. */
function cropOf(id: SpeciesId): Crop {
  const known = crops.get(id)
  if (known) return known
  const art = ART[id]
  let x0 = SW
  let y0 = SH
  let x1 = 0
  let y1 = 0
  for (const row of DINO_ROWS) {
    for (let i = 0; i < row.count; i++) {
      const c = scratch(art, art.normal, row.name, i)
      const ctx = c.getContext('2d')
      if (!ctx) continue
      const d = ctx.getImageData(0, 0, SW, SH).data
      for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
        if ((d[(y * SW + x) * 4 + 3] ?? 0) < 8) continue
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
    }
  }
  const crop = { x: Math.max(0, x0 - 1), y: Math.max(0, y0 - 1), w: Math.min(SW, x1 + 2) - Math.max(0, x0 - 1), h: Math.min(SH, y1 + 1) - Math.max(0, y0 - 1) }
  crops.set(id, crop)
  return crop
}

export interface DinoSheets {
  normal: BakedSheet
  rare: BakedSheet
}

function bake(id: SpeciesId, pal: Pal): BakedSheet {
  const art = ART[id]
  const cr = cropOf(id)
  const raw = bakeSheet(cr.w, cr.h, DINO_ROWS, (anim, i) => {
    const src = scratch(art, pal, anim, i)
    return (ctx) => ctx.drawImage(src, -cr.x, -cr.y)
  }, createCanvas)
  return { ...refineSheet(raw, 2), rows: raw.rows }
}

const sheets = new Map<SpeciesId, DinoSheets>()

/** Hojas de una especie (se hornean la primera vez que aparece; después es una búsqueda en un Map). */
export function dinoSheets(id: SpeciesId): DinoSheets {
  let s = sheets.get(id)
  if (!s) {
    const art = ART[id]
    s = { normal: bake(id, art.normal), rare: bake(id, art.rare) }
    sheets.set(id, s)
  }
  return s
}

/** Hornea todas las especies de golpe (pruebas y hoja de contacto). */
export function bakeAllDinosaurs(): void {
  for (const id of SPECIES_IDS) dinoSheets(id)
}

/** Retrato del Álbum (primera celda de idle, recortada y sin refinar). */
export function dinoPortrait(id: SpeciesId, rare = false): HTMLCanvasElement {
  const art = ART[id]
  const cr = cropOf(id)
  const c = createCanvas(cr.w, cr.h)
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(scratch(art, rare ? art.rare : art.normal, 'idle', 0), -cr.x, -cr.y)
  }
  return c
}

/** Color de la cáscara del huevo de cada especie (incubadora). */
export function dinoEggColor(id: SpeciesId): string {
  return ART[id].normal.belly
}
