import { SPECIES, SPECIES_IDS, type BodySize, type SpeciesId } from '../../game/speciesCatalog'
import { fill, ooval, orect, otri, oval } from './hdDraw'
import { createCanvas, px, type Ctx2D } from './pixelArt'
import { bakeSheet, type AnimRow, type BakedSheet } from './sheet'

/**
 * Las 45 especies en estilo «pixel tierno»: cabeza grande y redonda, ojos grandes con brillo,
 * mejillas sonrosadas, sonrisa, contorno oscuro del color de cada pieza (no negro), tres tonos por
 * color (luz, base, sombra) y vientre crema. Píxel grueso: se dibuja a resolución nativa y se amplía
 * x2 sin suavizar.
 *
 * Seis planos corporales paramétricos: bípedo (terópodos, raptores, ornitomímidos, hadrosaurios,
 * paquicefalosaurios), saurópodo, ceratopsio, tireóforo, pterosaurio y marino. El tamaño de la
 * especie escala el cuerpo; ojos, dientes y mejillas no se escalan (los pequeños quedan más tiernos).
 * Las paletas se derivan de 3 colores por especie (cuerpo, vientre, acento) y cada una tiene variante
 * rara. Se hornea perezosamente una vez por especie y variante; nunca por frame. Miran a la izquierda.
 */
export const DINO_ROWS: readonly AnimRow[] = [
  { name: 'idle', count: 4 },
  { name: 'walk', count: 4 },
  { name: 'roar', count: 3 },
  { name: 'eat', count: 4 },
  // (L3·34) Beber: el hocico baja al agua (los saurópodos doblan todo el cuello).
  { name: 'drink', count: 2 },
]

// ---------------------------------------------------------------- color

interface Pal {
  body: string
  dark: string
  light: string
  edge: string
  belly: string
  bellyDark: string
  accent: string
  accentDark: string
  accentEdge: string
  wing: string
}

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function hslHex(h: number, s: number, l: number): string {
  s = Math.max(0, Math.min(1, s))
  l = Math.max(0, Math.min(1, l))
  h = ((h % 1) + 1) % 1
  const f = (n: number): string => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(v * 255).toString(16).padStart(2, '0')
  }
  return `#${f(0)}${f(8)}${f(4)}`
}

/** Mismo tono con otra luminosidad (y algo más de saturación en las sombras, como en pixel art). */
function tone(c: string, dl: number, ds = 0): string {
  const [h, s, l] = rgbHsl(...hexRgb(c))
  return hslHex(h + (dl < 0 ? -0.01 : 0.01), s + ds, l + dl)
}

function edgeOf(c: string): string {
  const [h, s] = rgbHsl(...hexRgb(c))
  return hslHex(h, Math.min(0.7, s * 0.8 + 0.1), 0.15)
}

function makePal(body: string, belly: string, accent: string): Pal {
  return {
    body,
    dark: tone(body, -0.13, 0.06),
    light: tone(body, 0.13),
    edge: edgeOf(body),
    belly,
    bellyDark: tone(belly, -0.1),
    accent,
    accentDark: tone(accent, -0.14, 0.05),
    accentEdge: edgeOf(accent),
    wing: tone(body, 0.08, -0.05),
  }
}

const WHITE = '#ffffff'
const PUPIL = '#1b1b2a'
const MOUTH = '#7a1f3d'
const TONGUE = '#f47a8e'
const HORN = '#f3ead2'
const HORN_D = '#c9b98f'
const BEAK = '#e8b04a'
const LEAF = '#4ade80'
const LEAF_D = '#16a34a'

// ---------------------------------------------------------------- lienzo y pose

const SW = 120
const SH = 96
const G = 90

interface DPose {
  stride: number
  oy: number
  /** Cabeza hacia abajo (comer); negativo = arriba (rugir). */
  head: number
  /** Apertura de la boca 0..3. */
  jaw: number
  tail: number
  flap: number
  blink: boolean
  /** Cuello bajado hasta el suelo (0 = no, 1 = bebiendo). */
  low: number
}

const SIZE_K: Readonly<Record<BodySize, number>> = { small: 0.72, medium: 0.82, large: 0.92, huge: 1.04 }

/** Escala de la especie: s(v) redondea medidas de diseño al tamaño real. */
type Sc = (v: number) => number

/** Curva cuadrática con grosor decreciente y contorno propio (colas, cuellos). */
function taper(ctx: Ctx2D, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, w0: number, w1: number, c: string, edge: string): void {
  const n = Math.max(2, Math.ceil(Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) + 2)
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? edge : c
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const a = (1 - t) * (1 - t)
      const b = 2 * (1 - t) * t
      const d = t * t
      const x = a * x0 + b * cx + d * x1
      const y = a * y0 + b * cy + d * y1
      const w = Math.max(1, Math.round(w0 + (w1 - w0) * t)) + (pass === 0 ? 2 : 0)
      const h = Math.floor(w / 2)
      ctx.fillRect(Math.round(x) - h, Math.round(y) - h, w, w)
    }
  }
}

/** Ojo grande y expresivo: contorno, blanco, pupila hacia delante y brillo (línea al parpadear). */
function eye(ctx: Ctx2D, x: number, y: number, edge: string, big: boolean, blink: boolean): void {
  if (blink) {
    fill(ctx, x - 2, y, big ? 6 : 4, 2, edge)
    return
  }
  if (big) {
    fill(ctx, x - 2, y - 2, 6, 6, edge)
    fill(ctx, x - 1, y - 1, 4, 4, WHITE)
    fill(ctx, x - 1, y, 2, 3, PUPIL)
    px(ctx, x - 1, y, WHITE)
  } else {
    fill(ctx, x - 1, y - 1, 4, 4, edge)
    fill(ctx, x, y, 2, 2, WHITE)
    px(ctx, x, y + 1, PUPIL)
  }
}

/** Rayas del vientre (escamas ventrales): líneas horizontales recortadas a la elipse. */
function bands(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: string, yMax = Infinity): void {
  for (let y = cy - ry + 2; y <= Math.min(cy + ry - 1, yMax - 1); y += 2) {
    const t = (y - cy) / ry
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t))) - 1
    if (half > 0) fill(ctx, cx - half, y, half * 2 + 1, 1, c)
  }
}

/** Boca abierta y sonriente: interior oscuro, lengua y dientes opcionales. */
function mouth(ctx: Ctx2D, x: number, y: number, len: number, open: number, edge: string, teeth: boolean): void {
  fill(ctx, x, y, len, open + 1, edge)
  fill(ctx, x + 1, y, len - 2, open, MOUTH)
  fill(ctx, x + 2, y + open - 1, Math.max(1, len - 4), 1, TONGUE)
  if (teeth) for (let i = x + 1; i < x + len - 1; i += 2) px(ctx, i, y, WHITE)
}

/** Sonrisa cerrada: línea con la comisura hacia arriba. */
function smile(ctx: Ctx2D, x: number, y: number, len: number, edge: string): void {
  fill(ctx, x, y, len, 1, edge)
  px(ctx, x + len, y - 1, edge)
}

function spots(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, n: number, c: string, seed: number): void {
  for (let i = 0; i < n; i++) {
    const a = ((seed * 37 + i * 97) % 100) / 100
    const b = ((seed * 53 + i * 61) % 100) / 100
    const x = Math.round(cx - rx * 0.6 + a * rx * 1.2)
    const y = Math.round(cy - ry * 0.75 + b * ry * 0.7)
    oval(ctx, x, y, i % 3 === 0 ? 2 : 1, 1, c)
  }
}

function leaf(ctx: Ctx2D, x: number, y: number): void {
  fill(ctx, x, y, 3, 1, LEAF)
  px(ctx, x - 1, y + 1, LEAF_D)
}

// ---------------------------------------------------------------- 1. bípedo

type Crest = 'none' | 'tube' | 'double' | 'dome' | 'casque' | 'horns' | 'brow' | 'helmet'

interface BipedO {
  head: number
  snout: number
  slim: number
  /** Alto extra de patas y cuerpo. */
  tall: number
  /** Inclinación (0 erguido; raptores 1). */
  lean: number
  tail: number
  arms: 'tiny' | 'short' | 'long' | 'wing'
  crest: Crest
  teeth: boolean
  /** Boca abierta en reposo (carnívoros) o sonrisa cerrada (herbívoros). */
  open: boolean
  bill?: boolean
  sail?: boolean
  feathers?: boolean
  sickle?: boolean
  thumb?: boolean
  /** Cuello largo (ornitomímidos). */
  neck?: number
  spots?: number
  seed: number
}

function biped(ctx: Ctx2D, p: Pal, d: DPose, o: BipedO, s: Sc): void {
  const hipX = 40 + s(16)
  // Bebiendo se agacha un poco y estira el cuello hasta el agua.
  const drink = d.low > 0
  const hipY = G - s(15 + o.tall) + d.oy + (drink ? s(3) : 0)
  const ln = o.lean
  // Cola: del lomo hacia el suelo (los inclinados la llevan alta y recta).
  const tEndY = ln > 0 ? hipY + s(2) + d.tail : G - s(6) + d.tail
  taper(ctx, hipX + s(2), hipY + 1, hipX + s(o.tail * 0.5), hipY + s(3) + d.tail, hipX + s(o.tail), tEndY, Math.max(3, s(7)), 1, p.body, p.edge)
  if (o.feathers) for (let i = 0; i < 3; i++) px(ctx, hipX + s(o.tail * (0.75 + i * 0.1)), Math.round(hipY + s(3) + (tEndY - hipY - s(3)) * (0.75 + i * 0.1)) - 2, p.accent)
  // Pierna lejana.
  const fw = Math.max(2, s(4))
  ooval(ctx, hipX + s(2), hipY + s(6), s(4), s(5), p.dark, Infinity, p.edge)
  orect(ctx, hipX + s(1) - d.stride, hipY + s(8), fw - 1, G - hipY - s(8) - 1, p.dark, p.edge)
  orect(ctx, hipX - s(2) - d.stride, G - 2, s(6), 2, p.dark, p.edge)
  // Vela dorsal (detrás del cuerpo).
  const bx = hipX - s(5 + ln)
  const by = hipY - s(3) + s(ln / 2)
  const brx = Math.max(3, s(7 * o.slim + ln))
  const bry = Math.max(3, s(9 + o.tall / 2 - ln))
  if (o.sail) {
    ooval(ctx, bx + s(6), by - bry + s(3), s(9), s(9), p.accent, by - bry + s(4), p.accentEdge)
    for (let i = -2; i <= 2; i++) fill(ctx, bx + s(6) + i * s(3), by - bry - s(4) + Math.abs(i) * s(2), 1, s(6) - Math.abs(i), p.accentDark)
  }
  // Cuerpo.
  ooval(ctx, bx, by, brx, bry, p.body, Infinity, p.edge)
  const bex = Math.max(2, s(4 * o.slim + ln))
  const bey = Math.max(2, s(6 + o.tall / 3 - ln))
  oval(ctx, bx - s(3), by + s(2), bex, bey, p.belly)
  bands(ctx, bx - s(3), by + s(2), bex, bey, p.bellyDark)
  if (o.spots) spots(ctx, bx + s(3), by, brx, bry, o.spots, p.dark, o.seed)
  // Pierna cercana: muslo grande, espinilla y pie.
  ooval(ctx, hipX - s(1), hipY + s(5), s(5), s(6), p.body, Infinity, p.edge)
  orect(ctx, hipX - s(3) + d.stride, hipY + s(8), fw, G - hipY - s(8) - 1, p.body, p.edge)
  orect(ctx, hipX - s(7) + d.stride, G - 2, s(8), 2, p.body, p.edge)
  px(ctx, hipX - s(7) + d.stride - 1, G - 1, HORN)
  px(ctx, hipX - s(4) + d.stride, G - 1, HORN)
  if (o.sickle) {
    px(ctx, hipX - s(3) + d.stride, G - 4, HORN)
    px(ctx, hipX - s(4) + d.stride, G - 5, HORN)
  }
  // Brazos.
  if (o.arms === 'tiny') {
    orect(ctx, bx - s(7), by + s(1), Math.max(2, s(3)), 2, p.body, p.edge)
    px(ctx, bx - s(7) - 1, by + s(1) + 2, HORN)
  } else {
    const len = o.arms === 'short' ? 4 : 6
    taper(ctx, bx - s(4), by - s(1), bx - s(8), by + s(2), bx - s(7), by + s(len), 2, 2, p.body, p.edge)
    if (o.thumb) otri(ctx, bx - s(8), by + s(len) - 1, bx - s(10), by + s(len) - 4, bx - s(7), by + s(len) - 2, HORN, p.edge)
    if (o.arms === 'wing' || o.feathers) {
      px(ctx, bx - s(5), by + s(len) - 1, p.accent)
      px(ctx, bx - s(6), by + s(len), p.accent)
      px(ctx, bx - s(4), by + s(len), p.accent)
    }
  }
  // Cuello y cabeza grande.
  const neck = o.neck ?? 0
  const hr = Math.max(3, s(o.head))
  const hx = bx - s(6 + ln) - s(neck * 0.4) - (drink ? s(4) : 0)
  const hy = drink ? G - hr - (d.low < 1 ? 5 : 4) : by - s(11 + o.tall / 2) + s(ln * 2) - s(neck) + d.head
  if (drink) taper(ctx, bx - s(1), by - s(4), hx + s(5), by - s(4), hx + 2, hy, Math.max(4, s(neck > 0 ? 6 : 9)), Math.max(3, s(neck > 0 ? 4 : 7)), p.body, p.edge)
  else if (neck > 0) taper(ctx, bx - s(3), by - s(5), hx + s(5), by - s(6), hx + 2, hy + 2, Math.max(3, s(5)), Math.max(3, s(4)), p.body, p.edge)
  else ooval(ctx, hx + s(4), hy + s(6) - d.head, s(5), s(6), p.body, Infinity, p.edge)
  // Crestas detrás de la cabeza.
  if (o.crest === 'tube') taper(ctx, hx + s(3), hy - s(3), hx + s(10), hy - s(8), hx + s(16), hy - s(9), Math.max(3, s(4)), Math.max(2, s(3)), p.accent, p.accentEdge)
  if (o.crest === 'double') {
    ooval(ctx, hx - 1, hy - hr, s(4), s(3), p.accent, hy - hr + 1, p.accentEdge)
    ooval(ctx, hx + s(4), hy - hr, s(4), s(3), p.accent, hy - hr + 1, p.accentEdge)
  }
  if (o.crest === 'helmet') ooval(ctx, hx + 1, hy - hr + 1, s(5), s(5), p.accent, hy - hr + 2, p.accentEdge)
  ooval(ctx, hx, hy, hr + 1, hr, p.body, Infinity, p.edge)
  if (o.crest === 'dome') {
    ooval(ctx, hx + 1, hy - hr + 2, hr + 1, Math.max(2, s(o.head * 0.75)), p.accent, Infinity, p.accentEdge)
    px(ctx, hx - hr, hy - 1, p.accentDark)
    px(ctx, hx + hr + 1, hy, p.accentDark)
  }
  if (o.crest === 'casque') ooval(ctx, hx - s(2), hy - hr, s(3), s(4), p.accent, hy - hr + 2, p.accentEdge)
  if (o.crest === 'horns') {
    otri(ctx, hx - 2, hy - hr + 1, hx - 4, hy - hr - 4, hx + 1, hy - hr + 1, HORN, p.edge)
    otri(ctx, hx + 3, hy - hr + 1, hx + 4, hy - hr - 3, hx + 5, hy - hr + 2, HORN_D, p.edge)
  }
  if (o.crest === 'brow') otri(ctx, hx - 3, hy - hr + 2, hx - 1, hy - hr - 2, hx + 2, hy - hr + 2, p.accent, p.accentEdge)
  if (o.feathers && o.crest === 'none') {
    for (let i = 0; i < 3; i++) otri(ctx, hx + 2 + i * 2, hy - hr + 1, hx + 4 + i * 3, hy - hr - 3 + i, hx + 5 + i * 2, hy - hr + 2, p.accent, p.accentEdge)
  }
  // Hocico redondeado (o pico de pato) y boca.
  const sr = Math.max(2, s(o.snout / 2))
  const sx = hx - hr - sr + 1
  const sry = Math.max(2, hr - 2)
  if (o.bill) {
    ooval(ctx, sx, hy + 1, sr + 1, sry, p.body, Infinity, p.edge)
    ooval(ctx, sx - 1, hy + sry, sr + 2, 2, BEAK, Infinity, p.edge)
    fill(ctx, sx - sr - 1, hy + sry, sr * 2 + 2, 1, p.edge)
    if (d.jaw > 0) fill(ctx, sx - sr, hy + sry + 1, sr * 2, d.jaw, MOUTH)
  } else {
    ooval(ctx, sx, hy + 2, sr + 2, sry, p.body, Infinity, p.edge)
    const open = o.open ? 2 + d.jaw : d.jaw
    const jy = hy + 2 + sry
    if (open > 0) {
      ooval(ctx, sx + 2, jy + open, sr + 1, 2, p.belly, Infinity, p.edge)
      mouth(ctx, sx - sr, jy - 1, sr * 2 + 3, open, p.edge, o.teeth)
    } else {
      smile(ctx, sx - sr + 1, jy - 1, sr * 2 + 1, p.edge)
    }
    px(ctx, sx - sr - 1, hy, p.edge)
  }
  oval(ctx, hx - 1, hy - hr + 2, Math.max(1, hr - 2), 1, p.light)
  eye(ctx, hx - 1, hy - 2, p.edge, true, d.blink)
  if (o.crest !== 'dome') fill(ctx, hx - 3, hy - hr + 1, 5, 1, p.dark)
  // Comer: hojas o carne en la boca.
  if (d.head > 2 && !drink) {
    const fx = sx - sr - 2
    if (o.teeth) fill(ctx, fx, hy + sry + 1, 3, 2, '#c2410c')
    else leaf(ctx, fx, hy + sry + 1)
  }
}

// ---------------------------------------------------------------- 2. cuadrúpedo base

interface QuadBase {
  rx: number
  ry: number
  leg: number
  tail: number
  spots?: number
  seed: number
}

/** Cuerpo, patas y cola compartidos por saurópodos, ceratopsios y tireóforos. */
function quadBody(ctx: Ctx2D, p: Pal, d: DPose, o: QuadBase, s: Sc, cx: number, cy: number, back: (() => void) | null, frontLeg = 0): void {
  const rx = s(o.rx)
  const ry = s(o.ry)
  const lw = Math.max(3, s(5))
  taper(ctx, cx + rx - s(3), cy, cx + rx + s(o.tail * 0.5), cy + s(2) + d.tail, cx + rx + s(o.tail), G - s(7) + d.tail, Math.max(3, s(6)), 1, p.body, p.edge)
  const legs = (near: boolean): void => {
    const col = near ? p.body : p.dark
    const xs = near ? [cx - rx + s(3), cx + rx - s(9)] : [cx - rx + s(6), cx + rx - s(6)]
    xs.forEach((x, i) => {
      const st = (i === 0) === near ? d.stride : -d.stride
      const top = cy + s(3) - (i === 0 ? s(frontLeg) : 0)
      orect(ctx, x + st, top, lw, G - top - 1, col, p.edge)
      orect(ctx, x + st - 1, G - 2, lw + 2, 2, col, p.edge)
      if (near) {
        px(ctx, x + st - 1, G - 1, HORN)
        px(ctx, x + st + 1, G - 1, HORN)
      }
    })
  }
  legs(false)
  if (back) back()
  ooval(ctx, cx, cy, rx, ry, p.body, Infinity, p.edge)
  oval(ctx, cx - 1, cy + s(4), Math.max(2, rx - s(3)), Math.max(1, s(4)), p.belly, cy + ry)
  bands(ctx, cx - 1, cy + s(4), Math.max(2, rx - s(3)), Math.max(1, s(4)), p.bellyDark, cy + ry)
  oval(ctx, cx - s(2), cy - ry + 2, Math.max(2, rx - s(5)), 1, p.light)
  if (o.spots) spots(ctx, cx + s(2), cy, rx, ry, o.spots, p.dark, o.seed)
  legs(true)
}

// ---------------------------------------------------------------- 3. saurópodo

interface SauroO extends QuadBase {
  neck: number
  /** Patas delanteras más largas (braquiosaurio). */
  front: number
  neckW: number
}

function sauropod(ctx: Ctx2D, p: Pal, d: DPose, o: SauroO, s: Sc): void {
  const rx = s(o.rx)
  const cx = 30 + s(o.rx + 18)
  const cy = G - s(o.leg + o.ry) + d.oy - s(o.front / 2)
  quadBody(ctx, p, d, o, s, cx, cy, null, o.front)
  // Cuello largo hacia arriba y cabeza pequeña y redonda.
  const nx0 = cx - rx + s(4)
  const ny0 = cy - s(3)
  const hx = cx - rx - s(4 + o.neck * 0.5)
  const up = cy - s(o.neck) + d.head * 2
  const hy = d.low > 0 ? Math.round(up + (G - Math.max(4, s(5)) - 1 - up) * d.low) : up
  // Erguido, el cuello sube y cae hacia delante; bebiendo, se arquea hacia el agua.
  taper(ctx, nx0, ny0, d.low > 0 ? hx + s(5) : nx0 - s(o.neck * 0.15), d.low > 0 ? ny0 - s(3) : hy - s(1), hx + s(2), hy + s(3), Math.max(4, s(o.neckW)), Math.max(3, s(o.neckW - 2)), p.body, p.edge)
  const hr = Math.max(4, s(5))
  ooval(ctx, hx, hy, hr + 1, hr, p.body, Infinity, p.edge)
  ooval(ctx, hx - hr, hy + 1, Math.max(2, s(3)), Math.max(2, hr - 2), p.body, Infinity, p.edge)
  if (d.jaw > 0) mouth(ctx, hx - hr - s(3), hy + hr - 2, s(4) + 2, d.jaw, p.edge, false)
  else smile(ctx, hx - hr - s(2), hy + hr - 2, s(3) + 1, p.edge)
  oval(ctx, hx, hy - hr + 1, Math.max(1, hr - 2), 1, p.light)
  eye(ctx, hx, hy - 1, p.edge, true, d.blink)
  if (d.head > 2 && d.low === 0) leaf(ctx, hx - hr - s(4), hy + hr - 1)
}

// ---------------------------------------------------------------- 4. ceratopsio

interface CeraO extends QuadBase {
  frill: number
  /** Cuernos de la frente (0 = sin cuernos). */
  brow: number
  nose: number
  frillSpikes: 'none' | 'bumps' | 'long'
  boss?: boolean
}

function ceratopsian(ctx: Ctx2D, p: Pal, d: DPose, o: CeraO, s: Sc): void {
  const rx = s(o.rx)
  const cx = 30 + s(o.rx + 18)
  const cy = G - s(o.leg + o.ry) + d.oy
  quadBody(ctx, p, d, o, s, cx, cy, null)
  // Gola grande.
  const fx = cx - rx - s(1)
  const fy = cy - s(o.frill * 0.8) + d.head
  const fr = s(o.frill)
  if (o.frillSpikes === 'long') {
    for (let a = -2.4; a <= -0.2; a += 0.45) {
      const tx = Math.round(fx + Math.cos(a) * (fr + s(6)))
      const ty = Math.round(fy + Math.sin(a) * (fr + s(6)))
      otri(ctx, Math.round(fx + Math.cos(a - 0.2) * fr), Math.round(fy + Math.sin(a - 0.2) * fr), tx, ty, Math.round(fx + Math.cos(a + 0.2) * fr), Math.round(fy + Math.sin(a + 0.2) * fr), HORN, p.edge)
    }
  }
  ooval(ctx, fx, fy, fr, fr + 1, p.accent, Infinity, p.accentEdge)
  if (o.frillSpikes === 'bumps') {
    for (let a = -2.6; a <= 0.3; a += 0.55) ooval(ctx, Math.round(fx + Math.cos(a) * fr), Math.round(fy + Math.sin(a) * fr), Math.max(1, s(2)), Math.max(1, s(2)), p.accent, Infinity, p.accentEdge)
  }
  oval(ctx, fx, fy + 1, Math.max(2, fr - s(3)), Math.max(2, fr - s(2)), p.accentDark)
  // Cabeza.
  const hx = cx - rx - s(6)
  const hy = cy - s(2) + d.head
  const hr = Math.max(4, s(7))
  ooval(ctx, hx, hy, hr, hr - 1, p.body, Infinity, p.edge)
  oval(ctx, hx, hy - hr + 2, Math.max(1, hr - 3), 1, p.light)
  if (o.brow > 0) {
    taper(ctx, hx + 1, hy - hr + 1, hx - s(3), hy - hr - s(5 * o.brow), hx - s(6), hy - hr - s(9 * o.brow), Math.max(2, s(3)), 1, HORN, p.edge)
    taper(ctx, hx + s(4), hy - hr + 2, hx + s(2), hy - hr - s(4 * o.brow), hx, hy - hr - s(8 * o.brow), Math.max(2, s(2)), 1, HORN_D, p.edge)
  }
  if (o.boss) ooval(ctx, hx - hr + 1, hy - hr + 2, Math.max(2, s(4)), Math.max(2, s(3)), HORN_D, Infinity, p.edge)
  else if (o.nose > 0) otri(ctx, hx - hr - 1, hy - 1, hx - hr - s(2), hy - s(4 + o.nose * 3), hx - hr + s(3), hy - 1, HORN, p.edge)
  // Pico y sonrisa.
  otri(ctx, hx - hr - s(4), hy + 2, hx - hr + s(2), hy - 1, hx - hr + s(2), hy + s(4), BEAK, p.edge)
  if (d.jaw > 0) mouth(ctx, hx - hr, hy + s(3), s(5) + 1, d.jaw, p.edge, false)
  else smile(ctx, hx - hr + 1, hy + s(3), s(4), p.edge)
  eye(ctx, hx, hy - 1, p.edge, true, d.blink)
  if (d.head > 2 && d.low === 0) leaf(ctx, hx - hr - s(5), hy + 3)
}

// ---------------------------------------------------------------- 5. tireóforo

interface ThyO extends QuadBase {
  kind: 'plates' | 'spikes' | 'armor' | 'nodo'
  plate: number
  club?: boolean
}

function thyreophoran(ctx: Ctx2D, p: Pal, d: DPose, o: ThyO, s: Sc): void {
  const rx = s(o.rx)
  const ry = s(o.ry)
  const cx = 30 + s(o.rx + 18)
  const cy = G - s(o.leg + o.ry) + d.oy
  const plate = (x: number, h: number, c: string): void => {
    const hh = s(h)
    ooval(ctx, x, cy - ry + 2 - Math.round(hh / 2), Math.max(1, s(2)), Math.round(hh / 2) + 1, c, Infinity, p.accentEdge)
    otri(ctx, x - Math.max(1, s(2)), cy - ry + 2 - Math.round(hh * 0.7), x, cy - ry - hh, x + Math.max(1, s(2)), cy - ry + 2 - Math.round(hh * 0.7), c, p.accentEdge)
  }
  const back = (): void => {
    if (o.kind === 'plates') {
      for (const [dx, h] of [[-9, 5], [-3, 8], [3, 10], [9, 7], [14, 4]] as const) plate(cx + s(dx), o.plate * h / 9, p.accent)
    } else if (o.kind === 'spikes') {
      for (const [dx, h] of [[-8, 4], [-3, 5]] as const) plate(cx + s(dx), o.plate * h / 6, p.accent)
      for (const dx of [3, 8, 13] as const) otri(ctx, cx + s(dx) - 2, cy - ry + 3, cx + s(dx) + 2, cy - ry - s(o.plate), cx + s(dx) + 2, cy - ry + 3, HORN, p.edge)
    }
  }
  quadBody(ctx, p, d, o, s, cx, cy, back)
  if (o.kind === 'armor' || o.kind === 'nodo') {
    for (let row = 0; row < 2; row++) {
      for (let x = -rx + s(4); x < rx - s(2); x += Math.max(3, s(5))) {
        const y = cy - ry + s(3) + row * s(4)
        if ((x * x) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry) > 0.8) continue
        ooval(ctx, cx + x + (row ? s(2) : 0), y, 1, 1, p.accent, Infinity, p.accentEdge)
      }
    }
    for (let x = -rx + s(5); x < rx - s(3); x += Math.max(4, s(6))) otri(ctx, cx + x - 1, cy - ry + 2, cx + x + 1, cy - ry - Math.max(1, s(2)), cx + x + 2, cy - ry + 2, HORN, p.edge)
    if (o.kind === 'nodo') otri(ctx, cx - rx + s(2), cy - s(2), cx - rx - s(3), cy - s(7), cx - rx + s(5), cy - s(4), HORN, p.edge)
  }
  const tx = cx + rx + s(o.tail)
  if (o.club) ooval(ctx, tx, G - s(7) + d.tail, Math.max(2, s(4)), Math.max(2, s(3)), p.accent, Infinity, p.accentEdge)
  if (o.kind === 'plates') {
    for (const dy of [-2, 1] as const) otri(ctx, tx - s(2), G - s(7) + dy + d.tail, tx + s(2), G - s(12) + dy * 3 + d.tail, tx, G - s(6) + dy + d.tail, HORN, p.edge)
  }
  // Cabeza pequeña y baja.
  const hx = cx - rx - s(4)
  const hy = cy + s(2) + d.head
  const hr = Math.max(4, s(5))
  ooval(ctx, hx + s(4), hy - 1, Math.max(2, s(4)), Math.max(2, s(4)), p.body, Infinity, p.edge)
  ooval(ctx, hx, hy, hr, hr - 1, p.body, Infinity, p.edge)
  otri(ctx, hx - hr - s(3), hy + 1, hx - hr + 2, hy - 2, hx - hr + 2, hy + 3, p.body, p.edge)
  if (d.jaw > 0) mouth(ctx, hx - hr - s(2), hy + 2, s(4) + 1, d.jaw, p.edge, false)
  else smile(ctx, hx - hr - s(1), hy + 2, s(3), p.edge)
  eye(ctx, hx, hy - 1, p.edge, true, d.blink)
  if (d.head > 2 && d.low === 0) leaf(ctx, hx - hr - s(4), hy + 3)
}

// ---------------------------------------------------------------- 6. pterosaurio

interface PteroO {
  span: number
  body: number
  head: number
  beak: number
  crest: 'back' | 'tall' | 'none'
  tail: number
  teeth: boolean
  neck: number
}

function pterosaur(ctx: Ctx2D, p: Pal, d: DPose, o: PteroO, s: Sc): void {
  const br = Math.max(3, s(o.body))
  const hr = Math.max(4, s(o.head))
  const bl = s(o.beak)
  const cx = 8 + bl + hr * 2 + s(o.neck) + br
  const cy = G - Math.round(s(o.span) * 0.6) - 6 + d.oy
  // Alas: membrana ancha del hombro a la punta y de vuelta a la cadera; la punta sube y baja.
  const sp = s(o.span)
  const tipX = [0.45, 0.65, 0.55, 0.65][d.flap] ?? 0.65
  const tipYk = [-1, -0.55, 0.35, -0.55][d.flap] ?? 0
  const elbK = [-0.6, -0.35, 0.1, -0.35][d.flap] ?? 0
  const wing = (dx: number, dy: number, col: string): void => {
    const sx0 = cx - 2 + dx
    const sy0 = cy - 2 + dy
    const ex = cx - Math.round(sp * 0.08) + dx
    const ey = cy + Math.round(sp * elbK) + dy
    const wx = cx + Math.round(sp * tipX) + dx
    const wy = cy + Math.round(sp * tipYk) + dy
    otri(ctx, sx0, sy0, wx, wy, cx + br + Math.round(sp * 0.25) + dx, cy + 3 + dy, col, p.edge)
    otri(ctx, sx0, sy0, ex, ey, wx, wy, col, p.edge)
    otri(ctx, sx0, sy0, wx, wy, cx + br + Math.round(sp * 0.25) + dx, cy + 3 + dy, col, col)
  }
  wing(Math.round(sp * 0.15), -3, p.dark)
  if (o.tail > 0) {
    taper(ctx, cx + br, cy + 1, cx + br + s(o.tail * 0.5), cy + 2, cx + br + s(o.tail), cy + 4, 2, 1, p.body, p.edge)
    otri(ctx, cx + br + s(o.tail) - 1, cy + 3, cx + br + s(o.tail) + 3, cy + 1, cx + br + s(o.tail) + 2, cy + 6, p.accent, p.accentEdge)
  }
  ooval(ctx, cx, cy, br + 1, br, p.body, Infinity, p.edge)
  oval(ctx, cx - 1, cy + 2, Math.max(1, br - 1), Math.max(1, Math.round(br / 2)), p.belly)
  orect(ctx, cx + 1, cy + br, 1, 2, p.body, p.edge)
  orect(ctx, cx + 4, cy + br - 1, 1, 2, p.body, p.edge)
  wing(0, 0, p.wing)
  // Cuello y cabeza grande.
  const hx = cx - br - s(o.neck) - hr + 2
  const hy = cy - s(3) - s(o.neck * 0.6) + d.head
  if (o.neck > 2) taper(ctx, cx - br + 1, cy - 1, hx + hr, cy - 2, hx + 1, hy + 1, Math.max(2, s(3)), 2, p.body, p.edge)
  if (o.crest === 'back') otri(ctx, hx + 1, hy - hr + 1, hx + hr + s(8), hy - hr - s(3), hx + hr, hy, p.accent, p.accentEdge)
  if (o.crest === 'tall') ooval(ctx, hx + 1, hy - hr - s(3), Math.max(2, s(3)), Math.max(3, s(6)), p.accent, hy - hr + 1, p.accentEdge)
  ooval(ctx, hx, hy, hr + 1, hr, p.body, Infinity, p.edge)
  otri(ctx, hx - hr - bl, hy + 2, hx - hr + 2, hy - 2, hx - hr + 2, hy + 3, o.teeth ? p.body : BEAK, p.edge)
  if (o.teeth) for (let x = hx - hr - bl + 3; x < hx - hr; x += 2) px(ctx, x, hy + 3, WHITE)
  if (d.jaw > 0) fill(ctx, hx - hr - bl + 3, hy + 2, bl - 2, 1, MOUTH)
  oval(ctx, hx - 1, hy - hr + 2, Math.max(1, hr - 2), 1, p.light)
  eye(ctx, hx - 1, hy - 1, p.edge, true, d.blink)
  if (d.head > 2) { fill(ctx, hx - hr - bl, hy + 3, 3, 1, '#93c5fd'); px(ctx, hx - hr - bl - 1, hy + 4, '#60a5fa') }
}

// ---------------------------------------------------------------- 7. marino

interface MarineO {
  kind: 'plesio' | 'pliosaur' | 'ichthy' | 'mosa' | 'turtle' | 'fish'
  rx: number
  ry: number
  neck: number
  head: number
  snout: number
  tail: number
  fluke: 'none' | 'shark' | 'mosa' | 'fish'
  flipper: number
  dorsal: boolean
  teeth: boolean
  spots?: number
  seed: number
}

function marine(ctx: Ctx2D, p: Pal, d: DPose, o: MarineO, s: Sc): void {
  const rx = s(o.rx)
  const ry = s(o.ry)
  const hr = Math.max(4, s(o.head))
  const sl = s(o.snout)
  const cx = 10 + sl + hr * 2 + s(o.neck * 0.6) + rx
  const cy = G - s(o.neck * 0.5) - ry - 8 + d.oy
  const fA = [-1, 0, 1, 0][d.flap] ?? 0
  const fl = Math.max(3, s(o.flipper))
  const flip = (x: number, y: number, len: number, off: number, col: string): void => {
    ooval(ctx, x + Math.round(len * 0.45), y + Math.round(len * 0.35) + off, Math.round(len * 0.6), Math.max(1, Math.round(len * 0.25)), col, Infinity, p.edge)
  }
  const hasBack = o.kind !== 'fish'
  flip(cx - Math.round(rx * 0.5), cy + Math.round(ry * 0.3), fl, -fA, p.dark)
  if (hasBack) flip(cx + Math.round(rx * 0.45), cy + Math.round(ry * 0.3), Math.round(fl * 0.75), -fA, p.dark)
  // Cola y aleta caudal.
  const tx = cx + rx + s(o.tail)
  const ty = cy + d.tail * 2
  if (o.tail > 0) {
    taper(ctx, cx + rx - 2, cy, cx + rx + s(o.tail * 0.5), cy - d.tail, tx, ty, Math.max(3, Math.round(ry * 1.1)), o.fluke === 'none' ? 1 : 2, p.body, p.edge)
    const f = Math.max(4, ry + 1)
    if (o.fluke === 'shark') {
      otri(ctx, tx - 2, ty, tx + 4, ty - f - 1, tx + 1, ty + 1, p.body, p.edge)
      otri(ctx, tx - 2, ty, tx + 4, ty + f, tx + 1, ty - 1, p.body, p.edge)
    } else if (o.fluke === 'mosa') {
      otri(ctx, tx - 5, ty, tx + 3, ty + f + 2, tx + 1, ty - 1, p.accent, p.accentEdge)
      otri(ctx, tx - 4, ty, tx + 3, ty - f + 1, tx + 1, ty + 1, p.accent, p.accentEdge)
    } else if (o.fluke === 'fish') {
      otri(ctx, tx - 1, ty, tx + 5, ty - f - 2, tx + 3, ty + 1, p.accent, p.accentEdge)
      otri(ctx, tx - 1, ty, tx + 4, ty + f - 1, tx + 2, ty - 1, p.accent, p.accentEdge)
    }
  }
  if (o.dorsal) otri(ctx, cx - 2, cy - ry + 1, cx + 2, cy - ry - Math.max(3, Math.round(ry * 0.9)), cx + Math.round(rx * 0.5), cy - ry + 2, p.accent, p.accentEdge)
  // Cuerpo (o caparazón).
  if (o.kind === 'turtle') {
    ooval(ctx, cx, cy + 2, rx, Math.max(2, Math.round(ry * 0.6)), p.belly, Infinity, p.edge)
    ooval(ctx, cx, cy - 1, rx, ry, p.accent, cy + 2, p.accentEdge)
    for (let i = -2; i <= 2; i++) ooval(ctx, cx + i * Math.round(rx / 3), cy - Math.round(ry * 0.4) + Math.abs(i), 1, 1, p.accentDark, Infinity, p.accentDark)
  } else {
    ooval(ctx, cx, cy, rx, ry, p.body, Infinity, p.edge)
    oval(ctx, cx - 1, cy + Math.round(ry * 0.45), Math.max(2, rx - 2), Math.max(1, Math.round(ry * 0.5)), p.belly, cy + ry - 1)
    oval(ctx, cx - 1, cy - ry + 2, Math.max(2, Math.round(rx * 0.55)), 1, p.light)
    if (o.spots) spots(ctx, cx + 2, cy, rx, ry, o.spots, p.dark, o.seed)
  }
  flip(cx - Math.round(rx * 0.4), cy + Math.round(ry * 0.45), fl, fA, p.body)
  if (hasBack) flip(cx + Math.round(rx * 0.5), cy + Math.round(ry * 0.5), Math.round(fl * 0.75), fA, p.body)
  // Cuello y cabeza grande.
  const hx = 10 + sl + hr
  let hy = cy - 1 + d.head
  if (o.neck > 4) {
    hy = cy - s(o.neck * 0.55) + d.head
    taper(ctx, cx - rx + 2, cy - 1, hx + s(o.neck * 0.5), cy, hx + 2, hy + 1, Math.max(3, s(4)), Math.max(3, s(3)), p.body, p.edge)
  } else {
    taper(ctx, cx - rx + 3, cy, hx + hr + 2, cy, hx + 2, hy, Math.max(3, hr), Math.max(3, hr), p.body, p.edge)
  }
  const fish = o.kind === 'fish'
  const hcol = fish ? p.accent : p.body
  const hedge = fish ? p.accentEdge : p.edge
  ooval(ctx, hx, hy, hr + 1, hr, hcol, Infinity, hedge)
  if (fish) fill(ctx, hx + hr - 2, hy - hr + 2, 1, hr * 2 - 3, p.accentDark)
  oval(ctx, hx - 1, hy - hr + 2, Math.max(1, hr - 2), 1, fish ? tone(p.accent, 0.12) : p.light)
  // Morro y boca.
  if (o.kind === 'turtle') {
    otri(ctx, hx - hr - sl - 1, hy + 1, hx - hr + 2, hy - 2, hx - hr + 2, hy + 3, BEAK, p.edge)
    if (d.jaw > 0) fill(ctx, hx - hr - sl + 1, hy + 2, sl, 1, MOUTH)
  } else if (sl > 0) {
    const sry = Math.max(2, Math.round(hr * 0.55))
    ooval(ctx, hx - hr - Math.round(sl / 2) + 1, hy + 1, Math.round(sl / 2) + 1, sry, hcol, Infinity, hedge)
    const open = (o.teeth ? 1 : 0) + d.jaw
    if (open > 0) mouth(ctx, hx - hr - sl, hy + sry, sl + 3, open, p.edge, o.teeth)
    else smile(ctx, hx - hr - sl + 1, hy + sry, sl + 1, p.edge)
  }
  eye(ctx, hx - 1, hy - 2, p.edge, true, d.blink)
  if (d.head > 2) {
    const fx = hx - hr - sl - 4
    oval(ctx, fx, hy + 2, 3, 1, '#cbd5e1')
    otri(ctx, fx + 2, hy + 2, fx + 5, hy, fx + 5, hy + 4, '#94a3b8', '#475569')
  }
}

// ---------------------------------------------------------------- catálogo

type Art =
  | { plan: 'biped'; o: BipedO }
  | { plan: 'sauropod'; o: SauroO }
  | { plan: 'ceratopsian'; o: CeraO }
  | { plan: 'thyreophoran'; o: ThyO }
  | { plan: 'pterosaur'; o: PteroO }
  | { plan: 'marine'; o: MarineO }

interface DinoArt {
  art: Art
  /** Cuerpo, vientre y acento (normal y raro); el resto de tonos se deriva. */
  n: readonly [string, string, string]
  r: readonly [string, string, string]
}

function bp(o: Partial<BipedO> & Pick<BipedO, 'head' | 'snout'>): Art {
  return { plan: 'biped', o: { slim: 1, tall: 1, lean: 0, tail: 22, arms: 'short', crest: 'none', teeth: false, open: false, seed: 1, ...o } }
}
function hadro(o: Partial<BipedO>): Art {
  return bp({ head: 5, snout: 6, slim: 1.1, tall: 3, tail: 22, arms: 'long', bill: true, ...o })
}
function raptor(o: Partial<BipedO>): Art {
  return bp({ head: 4, snout: 6, slim: 0.75, tall: 0, lean: 1, tail: 20, arms: 'wing', feathers: true, sickle: true, teeth: true, open: true, ...o })
}
function sau(o: Partial<SauroO>): Art {
  return { plan: 'sauropod', o: { rx: 14, ry: 9, leg: 10, tail: 22, neck: 30, front: 0, neckW: 6, seed: 1, ...o } }
}
function cera(o: Partial<CeraO>): Art {
  return { plan: 'ceratopsian', o: { rx: 13, ry: 9, leg: 8, tail: 12, frill: 9, brow: 1, nose: 1, frillSpikes: 'bumps', seed: 1, ...o } }
}
function thy(o: Partial<ThyO> & Pick<ThyO, 'kind'>): Art {
  return { plan: 'thyreophoran', o: { rx: 14, ry: 9, leg: 7, tail: 14, plate: 9, seed: 1, ...o } }
}
function ptero(o: PteroO): Art {
  return { plan: 'pterosaur', o }
}
function mar(o: MarineO): Art {
  return { plan: 'marine', o }
}

const ART: Readonly<Record<SpeciesId, DinoArt>> = {
  // ---- terópodos
  trex: { art: bp({ head: 7, snout: 7, slim: 1.05, tall: 2, tail: 24, arms: 'tiny', teeth: true, open: true, spots: 4, seed: 3 }), n: ['#4caf3d', '#f2e6a6', '#2f7d2b'], r: ['#5b6b80', '#e2e8f0', '#ef4444'] },
  giganotosaurus: { art: bp({ head: 7, snout: 8, slim: 1.1, tall: 2, tail: 26, arms: 'short', crest: 'brow', teeth: true, open: true, spots: 5, seed: 4 }), n: ['#d0773f', '#f6dfb4', '#8a2d12'], r: ['#2b3442', '#a8b3c2', '#22d3ee'] },
  spinosaurus: { art: bp({ head: 5, snout: 10, tall: 2, tail: 26, arms: 'long', sail: true, teeth: true, open: true, seed: 5 }), n: ['#7c4dbc', '#efe0c0', '#f59e3b'], r: ['#0f8a7e', '#d6fbf3', '#facc15'] },
  allosaurus: { art: bp({ head: 6, snout: 7, tall: 1, tail: 24, arms: 'long', crest: 'brow', teeth: true, open: true, spots: 3, seed: 6 }), n: ['#c09356', '#f3e2c0', '#e0392b'], r: ['#e5e7eb', '#ffffff', '#2563eb'] },
  carnotaurus: { art: bp({ head: 6, snout: 5, tall: 1, tail: 24, arms: 'tiny', crest: 'horns', teeth: true, open: true, spots: 4, seed: 7 }), n: ['#cf4a3a', '#f6d7b0', '#8f2418'], r: ['#2f9e5a', '#dcfce7', '#facc15'] },
  dilophosaurus: { art: bp({ head: 5, snout: 6, slim: 0.85, tall: 1, tail: 22, arms: 'long', crest: 'double', teeth: true, open: true, spots: 3, seed: 8 }), n: ['#7fb83a', '#effcd2', '#f97316'], r: ['#2a8fd0', '#e0f2fe', '#f43f5e'] },
  velociraptor: { art: raptor({ seed: 9 }), n: ['#d9883a', '#f6e2b8', '#3b82f6'], r: ['#4b5a70', '#d5dce6', '#f43f5e'] },
  deinonychus: { art: raptor({ head: 5, slim: 0.8, seed: 10 }), n: ['#6b7686', '#e8ebf0', '#f59e0b'], r: ['#8b5cf6', '#ede9fe', '#22d3ee'] },
  utahraptor: { art: raptor({ head: 5, snout: 7, slim: 0.9, tail: 22, seed: 11 }), n: ['#a8642a', '#fde8b0', '#e0392b'], r: ['#e2e8f0', '#ffffff', '#0ea5e9'] },
  troodon: { art: raptor({ head: 5, snout: 5, slim: 0.7, seed: 12 }), n: ['#86ad62', '#eef5d6', '#eab308'], r: ['#d0457f', '#fce7f3', '#22d3ee'] },
  compsognathus: { art: raptor({ head: 4, snout: 5, slim: 0.7, feathers: false, sickle: false, arms: 'short', spots: 3, seed: 13 }), n: ['#8fd14f', '#f4fde0', '#3d6e1a'], r: ['#f08a3c', '#ffedd5', '#7c2d12'] },
  gallimimus: { art: bp({ head: 3, snout: 5, slim: 0.8, tall: 4, tail: 20, arms: 'long', bill: true, neck: 6, seed: 14 }), n: ['#d9ae66', '#fbf1d8', '#9a6b2f'], r: ['#1aa6c2', '#d6f8fd', '#f472b6'] },
  oviraptor: { art: bp({ head: 4, snout: 3, slim: 0.8, lean: 1, tail: 18, arms: 'wing', feathers: true, bill: true, crest: 'casque', seed: 15 }), n: ['#4a7cc4', '#e3edfa', '#f97316'], r: ['#f2c72e', '#fefce8', '#dc2626'] },
  pachycephalosaurus: { art: bp({ head: 5, snout: 4, tall: 1, tail: 20, arms: 'short', crest: 'dome', spots: 3, seed: 16 }), n: ['#b98d50', '#f3e6c8', '#efdcae'], r: ['#6d7b8e', '#e2e8f0', '#b07cf0'] },
  // ---- hadrosaurios e iguanodontes
  parasaurolophus: { art: hadro({ crest: 'tube', seed: 17 }), n: ['#e0a23a', '#f6ecc8', '#e2483a'], r: ['#8b3bd6', '#f3e8ff', '#fde047'] },
  corythosaurus: { art: hadro({ crest: 'helmet', seed: 18 }), n: ['#4f9a9b', '#e2f1eb', '#f97316'], r: ['#ea6a1c', '#fff7ed', '#2563eb'] },
  edmontosaurus: { art: hadro({ head: 6, snout: 7, spots: 4, seed: 19 }), n: ['#93a464', '#eef0d8', '#5f6b3a'], r: ['#1590a8', '#ecfeff', '#f59e0b'] },
  iguanodon: { art: hadro({ bill: false, thumb: true, snout: 6, seed: 20 }), n: ['#77a03a', '#eef5d0', '#d4d4d8'], r: ['#c43a3a', '#fee2e2', '#fde047'] },
  // ---- saurópodos
  brachiosaurus: { art: sau({ rx: 14, ry: 9, leg: 9, neck: 16, front: 2, neckW: 6, seed: 21 }), n: ['#5fa8a0', '#e6f4ef', '#3f7f78'], r: ['#ef7ab4', '#fdf2f8', '#be185d'] },
  diplodocus: { art: sau({ rx: 14, ry: 8, leg: 8, tail: 30, neck: 17, neckW: 5, spots: 5, seed: 22 }), n: ['#a69a72', '#f1ecd8', '#6d6346'], r: ['#3b7be8', '#dbeafe', '#f59e0b'] },
  apatosaurus: { art: sau({ rx: 15, ry: 10, leg: 8, tail: 26, neck: 15, neckW: 7, seed: 23 }), n: ['#8193a4', '#e8edf2', '#55636f'], r: ['#d4a017', '#fef9c3', '#7c2d12'] },
  // ---- ceratopsios
  triceratops: { art: cera({ seed: 24 }), n: ['#6f8fa8', '#e8e0c4', '#a3bccf'], r: ['#d6d3d1', '#fafaf9', '#b38cf2'] },
  styracosaurus: { art: cera({ frill: 8, brow: 0, nose: 3, frillSpikes: 'long', seed: 25 }), n: ['#c97a45', '#f5e2c4', '#f4c27a'], r: ['#2f9a52', '#dcfce7', '#facc15'] },
  protoceratops: { art: cera({ rx: 11, ry: 8, leg: 7, frill: 6, brow: 0, nose: 0, frillSpikes: 'none', seed: 26 }), n: ['#d8a878', '#f8ecd8', '#ecc99e'], r: ['#2ba3e0', '#e0f2fe', '#fb7185'] },
  chasmosaurus: { art: cera({ frill: 11, brow: 0.6, nose: 1, seed: 27 }), n: ['#a3955f', '#f0ead0', '#ec7a5c'], r: ['#5146d6', '#e0e7ff', '#fbbf24'] },
  pachyrhinosaurus: { art: cera({ frill: 8, brow: 0, nose: 0, boss: true, frillSpikes: 'long', seed: 28 }), n: ['#87756a', '#ede4da', '#d2c0a4'], r: ['#178a80', '#ccfbf1', '#fb923c'] },
  // ---- tireóforos
  stegosaurus: { art: thy({ kind: 'plates', spots: 4, seed: 29 }), n: ['#8a6fc2', '#efe4c0', '#f59e3b'], r: ['#2f9a52', '#dcfce7', '#f43f5e'] },
  kentrosaurus: { art: thy({ kind: 'spikes', rx: 12, ry: 8, plate: 6, seed: 30 }), n: ['#9aa548', '#f1f2d0', '#ea6a1c'], r: ['#56677d', '#e2e8f0', '#22d3ee'] },
  ankylosaurus: { art: thy({ kind: 'armor', rx: 15, ry: 8, leg: 6, club: true, seed: 31 }), n: ['#a3805a', '#efe2cc', '#dcc7a2'], r: ['#2d4ea8', '#dbeafe', '#facc15'] },
  nodosaurus: { art: thy({ kind: 'nodo', rx: 13, ry: 8, leg: 6, seed: 32 }), n: ['#748652', '#e5ead2', '#cfd8a0'], r: ['#b0294a', '#ffe4e6', '#fde68a'] },
  // ---- pterosaurios
  pteranodon: { art: ptero({ span: 18, body: 5, head: 5, beak: 9, crest: 'back', tail: 0, teeth: false, neck: 2 }), n: ['#e48f42', '#fde7c8', '#c2410c'], r: ['#2aa6e8', '#e0f2fe', '#1e3a8a'] },
  quetzalcoatlus: { art: ptero({ span: 22, body: 5, head: 5, beak: 11, crest: 'tall', tail: 0, teeth: false, neck: 6 }), n: ['#a3aab5', '#f3f4f6', '#ef4444'], r: ['#2b2b33', '#a1a1aa', '#facc15'] },
  dimorphodon: { art: ptero({ span: 14, body: 4, head: 5, beak: 4, crest: 'none', tail: 9, teeth: true, neck: 1 }), n: ['#5d6474', '#e5e7eb', '#facc15'], r: ['#2f9a52', '#dcfce7', '#f97316'] },
  // ---- Laguna de Coral
  ichthyosaurus: { art: mar({ kind: 'ichthy', rx: 10, ry: 6, neck: 0, head: 5, snout: 6, tail: 7, fluke: 'shark', flipper: 6, dorsal: true, teeth: false, seed: 41 }), n: ['#5b8bb5', '#eaf3fb', '#3d6a94'], r: ['#f07ab8', '#fdf2f8', '#be185d'] },
  nothosaurus: { art: mar({ kind: 'plesio', rx: 8, ry: 4, neck: 8, head: 4, snout: 5, tail: 14, fluke: 'none', flipper: 5, dorsal: false, teeth: true, spots: 3, seed: 42 }), n: ['#6aa35a', '#eef7e4', '#3f6f34'], r: ['#2aa6e8', '#e0f2fe', '#f59e0b'] },
  archelon: { art: mar({ kind: 'turtle', rx: 12, ry: 7, neck: 2, head: 4, snout: 2, tail: 2, fluke: 'none', flipper: 11, dorsal: false, teeth: false, seed: 43 }), n: ['#7fa8a0', '#efe6c4', '#6b9a5a'], r: ['#c4b5fd', '#f5f3ff', '#8b5cf6'] },
  plesiosaurus: { art: mar({ kind: 'plesio', rx: 10, ry: 6, neck: 14, head: 4, snout: 4, tail: 6, fluke: 'none', flipper: 8, dorsal: false, teeth: false, spots: 4, seed: 44 }), n: ['#3f9a96', '#e0f5f1', '#2a6b68'], r: ['#f58a3c', '#fff7ed', '#facc15'] },
  dunkleosteus: { art: mar({ kind: 'fish', rx: 12, ry: 7, neck: 0, head: 7, snout: 3, tail: 10, fluke: 'fish', flipper: 6, dorsal: true, teeth: false, seed: 45 }), n: ['#7a8190', '#e5e7eb', '#c2b28f'], r: ['#2b3a52', '#a7b4c6', '#facc15'] },
  elasmosaurus: { art: mar({ kind: 'plesio', rx: 11, ry: 6, neck: 24, head: 4, snout: 4, tail: 8, fluke: 'none', flipper: 9, dorsal: false, teeth: false, spots: 3, seed: 46 }), n: ['#83a462', '#f0f3dd', '#55703c'], r: ['#e2e8f0', '#ffffff', '#38bdf8'] },
  tylosaurus: { art: mar({ kind: 'mosa', rx: 13, ry: 6, neck: 2, head: 6, snout: 7, tail: 20, fluke: 'mosa', flipper: 6, dorsal: false, teeth: true, seed: 47 }), n: ['#4f80a2', '#e3edf3', '#2b4f69'], r: ['#2f9a52', '#f0fdf4', '#facc15'] },
  liopleurodon: { art: mar({ kind: 'pliosaur', rx: 12, ry: 7, neck: 2, head: 7, snout: 6, tail: 6, fluke: 'none', flipper: 10, dorsal: false, teeth: true, spots: 4, seed: 48 }), n: ['#7464a4', '#ebe6f5', '#45386a'], r: ['#d93a3a', '#fef2f2', '#fde047'] },
  kronosaurus: { art: mar({ kind: 'pliosaur', rx: 14, ry: 8, neck: 2, head: 8, snout: 7, tail: 8, fluke: 'none', flipper: 12, dorsal: false, teeth: true, seed: 49 }), n: ['#62794e', '#ecebd2', '#38492b'], r: ['#3b3896', '#c7d2fe', '#22d3ee'] },
  mosasaurus: { art: mar({ kind: 'mosa', rx: 15, ry: 7, neck: 3, head: 7, snout: 8, tail: 24, fluke: 'mosa', flipper: 8, dorsal: false, teeth: true, seed: 50 }), n: ['#3f7396', '#e5edf2', '#1f4562'], r: ['#f2a218', '#fffbeb', '#0ea5e9'] },
  // ---- Fase 2
  baryonyx: { art: bp({ head: 5, snout: 10, slim: 0.9, tall: 1, tail: 24, arms: 'long', thumb: true, teeth: true, open: true, spots: 3, seed: 46 }), n: ['#5f7d4e', '#eadfc4', '#c2703a'], r: ['#3b5ba8', '#e6eefc', '#f2c72e'] },
  therizinosaurus: { art: bp({ head: 3, snout: 3, slim: 1.15, tall: 5, tail: 14, arms: 'long', thumb: true, feathers: true, neck: 5, seed: 47 }), n: ['#9a7650', '#f0e4cc', '#d9a441'], r: ['#e9e4dc', '#ffffff', '#e05a6a'] },
  // ---- (L2·9) Marisma de Brea
  ouranosaurus: { art: hadro({ head: 5, snout: 7, sail: true, thumb: true, spots: 3, seed: 51 }), n: ['#8a7a4a', '#efe6c6', '#c8502e'], r: ['#3d6fa8', '#e2ecf8', '#f5c542'] },
  maiasaura: { art: hadro({ head: 6, snout: 6, crest: 'brow', spots: 4, seed: 52 }), n: ['#7d8a56', '#eef0d4', '#b0703a'], r: ['#b05ad0', '#f6e8fc', '#fde047'] },
  psittacosaurus: { art: cera({ rx: 10, ry: 7, leg: 7, tail: 14, frill: 3, brow: 0, nose: 0, frillSpikes: 'none', spots: 3, seed: 53 }), n: ['#a88a52', '#f5ead0', '#5c4a2a'], r: ['#2fb39a', '#dcfcf2', '#f472b6'] },
  irritator: { art: bp({ head: 4, snout: 9, slim: 0.85, tall: 1, tail: 22, arms: 'long', crest: 'brow', thumb: true, teeth: true, open: true, spots: 2, seed: 54 }), n: ['#6a6f3e', '#ebe5c2', '#d9883a'], r: ['#c23a5a', '#fde4ea', '#60e0f0'] },
  lambeosaurus: { art: hadro({ crest: 'casque', seed: 55 }), n: ['#4f7a5e', '#e4f0e6', '#e6a23a'], r: ['#d4683a', '#fff1e6', '#3b82f6'] },
  tupandactylus: { art: ptero({ span: 15, body: 4, head: 5, beak: 6, crest: 'tall', tail: 0, teeth: false, neck: 3 }), n: ['#6b8a4a', '#f1f5e4', '#e0472e'], r: ['#2a3f8f', '#dbe4fb', '#fbbf24'] },
  suchomimus: { art: bp({ head: 5, snout: 11, slim: 0.95, tall: 2, tail: 26, arms: 'long', thumb: true, teeth: true, open: true, spots: 4, seed: 56 }), n: ['#7a6a42', '#efe4c6', '#3f6a8a'], r: ['#e8e2d6', '#ffffff', '#16a3b8'] },
  postosuchus: { art: bp({ head: 6, snout: 8, slim: 1.05, tall: 0, lean: 1, tail: 24, arms: 'short', teeth: true, open: true, spots: 5, seed: 57 }), n: ['#6e4a36', '#e8d6be', '#a83a26'], r: ['#2f4f3a', '#cfe6d6', '#facc15'] },
  deinocheirus: { art: bp({ head: 4, snout: 5, slim: 1.2, tall: 5, tail: 18, arms: 'long', bill: true, sail: true, thumb: true, feathers: true, neck: 5, seed: 58 }), n: ['#8a5a3a', '#f2e2c8', '#e0a03a'], r: ['#3a3a52', '#d6d6e8', '#f43f5e'] },
  // ---- (L2·9) Meseta Helada
  leaellynasaura: { art: bp({ head: 4, snout: 4, slim: 0.7, tall: 1, tail: 30, arms: 'short', bill: true, seed: 59 }), n: ['#8c96a3', '#f1f4f7', '#5a8ac0'], r: ['#e8c07a', '#fffaf0', '#c2410c'] },
  ugrunaaluk: { art: hadro({ head: 6, snout: 7, spots: 3, seed: 60 }), n: ['#6f7e8a', '#eef2f5', '#3e5468'], r: ['#c8a46a', '#fbf4e4', '#b91c1c'] },
  ornithomimus: { art: bp({ head: 3, snout: 5, slim: 0.8, tall: 4, tail: 20, arms: 'wing', bill: true, feathers: true, neck: 6, seed: 61 }), n: ['#b3a38a', '#f8f3ea', '#5d6d7e'], r: ['#5a3aa8', '#ede4fb', '#22d3ee'] },
  alaskacephale: { art: bp({ head: 5, snout: 4, tall: 1, tail: 20, arms: 'short', crest: 'dome', spots: 2, seed: 62 }), n: ['#7c8a96', '#eef1f4', '#c9d6e2'], r: ['#a8452a', '#fde7dc', '#fde047'] },
  edmontonia: { art: thy({ kind: 'nodo', rx: 14, ry: 8, leg: 6, seed: 63 }), n: ['#6a7468', '#e6ebe4', '#d2dccb'], r: ['#2a6fa8', '#dbeafe', '#f59e0b'] },
  cryolophosaurus: { art: bp({ head: 5, snout: 6, slim: 0.9, tall: 1, tail: 22, arms: 'long', crest: 'helmet', teeth: true, open: true, spots: 2, seed: 64 }), n: ['#5f7896', '#e8eef5', '#e8a63a'], r: ['#d8d2c6', '#ffffff', '#e0392b'] },
  nanuqsaurus: { art: bp({ head: 6, snout: 6, slim: 0.95, tall: 1, tail: 22, arms: 'tiny', feathers: true, teeth: true, open: true, spots: 3, seed: 65 }), n: ['#a89c8c', '#f6f2ea', '#4a5668'], r: ['#2b2f3a', '#a8b0c0', '#38bdf8'] },
  muttaburrasaurus: { art: hadro({ head: 6, snout: 6, bill: false, thumb: true, crest: 'dome', seed: 66 }), n: ['#7a8f86', '#eaf2ee', '#b6553a'], r: ['#e0b050', '#fff8e6', '#7c3aed'] },
  yutyrannus: { art: bp({ head: 7, snout: 7, slim: 1.05, tall: 2, tail: 24, arms: 'short', crest: 'casque', feathers: true, teeth: true, open: true, spots: 3, seed: 67 }), n: ['#e6e0d4', '#ffffff', '#c2410c'], r: ['#3a2f52', '#cfc6e6', '#22d3ee'] },
  // ---- (L2·9) Picos de Ceniza
  amargasaurus: { art: sau({ rx: 12, ry: 8, leg: 8, tail: 22, neck: 11, neckW: 6, spots: 3, seed: 68 }), n: ['#8a6a5a', '#f0e2d8', '#3a2a24'], r: ['#2a8a7a', '#d6f8f0', '#f59e0b'] },
  majungasaurus: { art: bp({ head: 6, snout: 5, slim: 1, tall: 0, tail: 22, arms: 'tiny', crest: 'dome', teeth: true, open: true, spots: 3, seed: 69 }), n: ['#9a4a3a', '#f2d8c8', '#3a2a2a'], r: ['#e2e6ec', '#ffffff', '#f97316'] },
  torvosaurus: { art: bp({ head: 7, snout: 7, slim: 1.05, tall: 1, tail: 24, arms: 'short', teeth: true, open: true, spots: 4, seed: 70 }), n: ['#6a5a52', '#ebe0d6', '#d0402a'], r: ['#2f6a3a', '#dcf5e2', '#facc15'] },
  hatzegopteryx: { art: ptero({ span: 21, body: 6, head: 7, beak: 10, crest: 'back', tail: 0, teeth: false, neck: 4 }), n: ['#4a4650', '#ece8f0', '#e05a2a'], r: ['#e6dcc8', '#ffffff', '#7c3aed'] },
  mapusaurus: { art: bp({ head: 7, snout: 8, slim: 1.05, tall: 2, tail: 26, arms: 'short', crest: 'brow', teeth: true, open: true, spots: 3, seed: 71 }), n: ['#8a5236', '#f4dcc4', '#2a2420'], r: ['#5a6a7e', '#e2e8f0', '#fde047'] },
  saurophaganax: { art: bp({ head: 7, snout: 7, slim: 1.1, tall: 2, tail: 26, arms: 'long', crest: 'horns', teeth: true, open: true, spots: 4, seed: 72 }), n: ['#5a4a4a', '#e6dad6', '#f08a2a'], r: ['#b8c4d0', '#ffffff', '#dc2626'] },
  dreadnoughtus: { art: sau({ rx: 16, ry: 10, leg: 9, tail: 26, neck: 15, neckW: 7, spots: 4, seed: 73 }), n: ['#6e6a64', '#eceae6', '#a8502e'], r: ['#3a5aa8', '#dbe6fb', '#fbbf24'] },
  carcharodontosaurus: { art: bp({ head: 8, snout: 8, slim: 1.1, tall: 2, tail: 26, arms: 'short', crest: 'brow', teeth: true, open: true, spots: 5, seed: 74 }), n: ['#b0603a', '#f6dcc0', '#3a2a24'], r: ['#2a2a30', '#9a9aa8', '#ef4444'] },
  argentinosaurus: { art: sau({ rx: 16, ry: 10, leg: 10, tail: 26, neck: 17, front: 1, neckW: 7, spots: 3, seed: 75 }), n: ['#7a6450', '#efe4d6', '#4a3a2e'], r: ['#d8c27a', '#fffbe6', '#b91c1c'] },
}

// ---------------------------------------------------------------- horneado

function drawArt(ctx: Ctx2D, a: Art, c: Pal, p: DPose, s: Sc): void {
  switch (a.plan) {
    case 'biped': biped(ctx, c, p, a.o, s); break
    case 'sauropod': sauropod(ctx, c, p, a.o, s); break
    case 'ceratopsian': ceratopsian(ctx, c, p, a.o, s); break
    case 'thyreophoran': thyreophoran(ctx, c, p, a.o, s); break
    case 'pterosaur': pterosaur(ctx, c, p, a.o, s); break
    case 'marine': marine(ctx, c, p, a.o, s); break
  }
}

function poseOf(anim: string, i: number): DPose {
  switch (anim) {
    case 'walk':
      return { stride: [-2, 0, 2, 0][i] ?? 0, oy: [0, -1, 0, -1][i] ?? 0, head: 0, jaw: 0, tail: [0, 1, 0, -1][i] ?? 0, flap: i, low: 0, blink: false }
    case 'roar':
      return { stride: 0, oy: 0, head: -2, jaw: [1, 3, 3][i] ?? 1, tail: 1, flap: [1, 0, 0][i] ?? 0, low: 0, blink: false }
    case 'drink':
      return { stride: 0, oy: 0, head: 5, jaw: i, tail: i, flap: 1, low: i === 0 ? 1 : 0.94, blink: false }
    case 'eat':
      return { stride: 0, oy: 0, head: [2, 4, 4, 2][i] ?? 2, jaw: i === 2 ? 1 : 0, tail: 0, flap: 1, low: 0, blink: i === 2 }
    default:
      return { stride: 0, oy: i === 1 || i === 2 ? 1 : 0, head: 0, jaw: 0, tail: i === 2 ? 1 : 0, flap: i === 2 ? 3 : 1, low: 0, blink: i === 3 }
  }
}

/**
 * Sombreado de 3 tonos por pieza: en cada tramo vertical entre contornos, el tercio inferior pasa al
 * tono oscuro y el primer píxel bajo el contorno superior al claro. Así cada pieza tiene volumen propio.
 */
function cel(c: HTMLCanvasElement, p: Pal): void {
  const ctx = c.getContext('2d')
  if (!ctx) return
  const w = c.width
  const h = c.height
  const im = ctx.getImageData(0, 0, w, h)
  const d = im.data
  const key = (r: number, g: number, b: number): number => (r << 16) | (g << 8) | b
  const toKey = (hex: string): number => { const [r, g, b] = hexRgb(hex); return key(r, g, b) }
  const dark = new Map<number, [number, number, number]>([
    [toKey(p.body), hexRgb(p.dark)],
    [toKey(p.belly), hexRgb(p.bellyDark)],
    [toKey(p.accent), hexRgb(p.accentDark)],
    [toKey(p.wing), hexRgb(p.dark)],
  ])
  const edges = new Set([toKey(p.edge), toKey(p.accentEdge)])
  const isEdge = (i: number): boolean => (d[i + 3] ?? 0) < 128 || edges.has(key(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0))
  for (let x = 0; x < w; x++) {
    let y = 0
    while (y < h) {
      while (y < h && isEdge((y * w + x) * 4)) y++
      const a = y
      while (y < h && !isEdge((y * w + x) * 4)) y++
      const b = y - 1
      const len = b - a + 1
      if (len < 3) continue
      for (let yy = a; yy <= b; yy++) {
        const i = (yy * w + x) * 4
        const k = key(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0)
        const t = (yy - a) / (len - 1)
        const dk = dark.get(k)
        if (dk && t > 0.68) {
          d[i] = dk[0]; d[i + 1] = dk[1]; d[i + 2] = dk[2]
        }
      }
    }
  }
  ctx.putImageData(im, 0, 0)
}

interface Crop {
  x: number
  y: number
  w: number
  h: number
}

const crops = new Map<SpeciesId, Crop>()
const pals = new Map<string, Pal>()

function palOf(id: SpeciesId, rare: boolean): Pal {
  const k = `${id}:${rare ? 1 : 0}`
  let p = pals.get(k)
  if (!p) {
    const c = rare ? ART[id].r : ART[id].n
    p = makePal(c[0], c[1], c[2])
    pals.set(k, p)
  }
  return p
}

function scaleOf(id: SpeciesId): Sc {
  const k = SIZE_K[SPECIES[id].size]
  return (v: number) => Math.round(v * k)
}

function scratch(id: SpeciesId, rare: boolean, anim: string, i: number): HTMLCanvasElement {
  const c = createCanvas(SW, SH)
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  ctx.imageSmoothingEnabled = false
  const pal = palOf(id, rare)
  drawArt(ctx, ART[id].art, pal, poseOf(anim, i), scaleOf(id))
  cel(c, pal)
  return c
}

/** Rectángulo común a todas las celdas (una vez por especie): los pies quedan en la última fila. */
function cropOf(id: SpeciesId): Crop {
  const known = crops.get(id)
  if (known) return known
  let x0 = SW
  let y0 = SH
  let x1 = 0
  let y1 = 0
  for (const row of DINO_ROWS) {
    for (let i = 0; i < row.count; i++) {
      const ctx = scratch(id, false, row.name, i).getContext('2d')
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
  const cx0 = Math.max(0, x0 - 1)
  const cy0 = Math.max(0, y0 - 1)
  const crop = { x: cx0, y: cy0, w: Math.min(SW, x1 + 2) - cx0, h: Math.min(SH, y1 + 1) - cy0 }
  crops.set(id, crop)
  return crop
}

export interface DinoSheets {
  normal: BakedSheet
  rare: BakedSheet
}

/** Hoja nativa ampliada x2 sin suavizar (píxel grueso). */
function bake(id: SpeciesId, rare: boolean): BakedSheet {
  const cr = cropOf(id)
  const raw = bakeSheet(cr.w, cr.h, DINO_ROWS, (anim, i) => {
    const src = scratch(id, rare, anim, i)
    return (ctx) => ctx.drawImage(src, -cr.x, -cr.y)
  }, createCanvas)
  const big = createCanvas(raw.canvas.width * 2, raw.canvas.height * 2)
  const bctx = big.getContext('2d')
  if (bctx) {
    bctx.imageSmoothingEnabled = false
    bctx.drawImage(raw.canvas, 0, 0, big.width, big.height)
  }
  return { ...raw, canvas: big, frameWidth: raw.frameWidth * 2, frameHeight: raw.frameHeight * 2 }
}

const sheets = new Map<SpeciesId, DinoSheets>()

/** Hojas de una especie (se hornean la primera vez que aparece; después es una búsqueda en un Map). */
export function dinoSheets(id: SpeciesId): DinoSheets {
  let s = sheets.get(id)
  if (!s) {
    s = { normal: bake(id, false), rare: bake(id, true) }
    sheets.set(id, s)
  }
  return s
}

/** Hornea todas las especies de golpe (pruebas y hoja de contacto). */
export function bakeAllDinosaurs(): void {
  for (const id of SPECIES_IDS) dinoSheets(id)
}

/** Retrato del Álbum (primera celda de idle, recortada, a resolución nativa). */
export function dinoPortrait(id: SpeciesId, rare = false): HTMLCanvasElement {
  const cr = cropOf(id)
  const c = createCanvas(cr.w, cr.h)
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(scratch(id, rare, 'idle', 0), -cr.x, -cr.y)
  }
  return c
}

/** Color de la cáscara del huevo de cada especie (incubadora). */
export function dinoEggColor(id: SpeciesId): string {
  return ART[id].n[1]
}
