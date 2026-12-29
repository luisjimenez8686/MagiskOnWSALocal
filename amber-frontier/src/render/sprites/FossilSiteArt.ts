import { siteOf, type FossilSiteKind } from '../../game/config'
import { FOSSIL_FINDS, fossilFind, SPECIES, type Diet, type FossilFind, type SpeciesId } from '../../game/speciesCatalog'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { ball, bar, cable, poly, STEEL } from '../art/build'
import { basalt, crystals } from '../art/geo'
import { limb, mass, rock, tuft } from '../art/nature'
import { clamp, hex, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { BONE, CORAL_O, DARK, longBone, MATS, PINK, PURPLE, skull, TIP, type Mats } from '../destinations/kit'
import { setGlow } from '../Emissive'
import { hash } from './dino/Raster'
import { around, column, find } from './fossilFinds'

/**
 * Yacimientos de la expedición de campo: el bloque que se excava en cada isla (roca estratificada, roca con vetas de
 * ámbar, arrecife fósil, brea, hielo o columnas de basalto) con el fósil dentro. Cada bloque tiene cuatro láminas: tal
 * como se encuentra, con la segunda capa a la vista, con la silueta del hallazgo asomando (L5·21: cráneo, garra,
 * amonita o vértebra, según la especie) y con el fósil a la luz. A escala: 35 px = 1 m (la vara de medir que acompaña a
 * cada tajo mide un metro justo).
 *
 * Todo se hornea por pasos mientras el equipo llega a la isla (`warm`, una lámina por fotograma); dibujar solo copia.
 */
export type SiteCrack = 0 | 1 | 2 | 3
type Cells = [HTMLCanvasElement | null, HTMLCanvasElement | null, HTMLCanvasElement | null, HTMLCanvasElement | null]
export interface VeinArt {
  readonly img: HTMLCanvasElement
  readonly w: number
  readonly h: number
  readonly n: number
}

/** Filas bajo el suelo: el bloque está clavado en la tierra. */
export const SITE_SINK = 3
const SMALL = { w: 124, h: 76, half: 43, tall: 57, open: 0.62 } as const
const LARGE = { w: 244, h: 98, half: 97, tall: 83, open: 0.78 } as const
/** Cuánto del hueco está abierto en cada lámina. */
const OPEN = [0.32, 0.6, 0.92, 1.08] as const
/** Cuánto se ha limpiado, en cada lámina, lo que acompaña al hallazgo y el hallazgo mismo (el resto es matriz pegada). */
const CLEAN = [[0.1, 0.12], [0.2, 0.24], [0.42, 1], [1, 1]] as const
/** Islas que se conservan horneadas a la vez. */
const KEEP = 3

const LIME = ramp('#d8cba6', 0.95, '#3f5a78', '#fffbe8')
const TAR = ramp('#352c36', 1.05, '#0b0810', '#c9b6d8')
const ICE = ramp('#8fc3e4', 0.9, '#28508f', '#ffffff')
const RESIN = ramp('#e8932a', 1, '#7a2a10', '#fff3b8')
const RESIN_CORE = rgb('#ffd86a')

interface Style {
  readonly kind: FossilSiteKind
  readonly m: Mats
  readonly rock: Ramp
  /** Interior del hueco y color de las grietas. */
  readonly inner: Ramp
  readonly crack: RGB
  readonly lip: RGB
}

function styleOf(biome: PlayableBiomeId): Style {
  const kind = siteOf(biome)
  const m = MATS[biome]
  switch (kind) {
    case 'reef':
      return { kind, m, rock: LIME, inner: ramp('#8f8a76', 0.9, '#20344e', '#efe6c4'), crack: tone(LIME, -1), lip: tone(LIME, 0.9) }
    case 'tar':
      return { kind, m, rock: TAR, inner: ramp('#4a3526', 1, '#120a08', '#c98a4a'), crack: rgb('#0a070d'), lip: rgb('#b98a5a') }
    case 'ice':
      return { kind, m, rock: ICE, inner: ramp('#4f8fc4', 0.9, '#163060', '#dff4ff'), crack: rgb('#f4fdff'), lip: rgb('#3f78b4') }
    case 'basalt': {
      const hot = biome === 'geothermal_rift'
      return { kind, m, rock: m.rock, inner: ramp(hot ? '#2f2840' : '#372c30', 0.9), crack: rgb(hot ? '#5ff0ff' : '#ffb03a'), lip: rgb(hot ? '#1a8fb4' : '#d2451a') }
    }
    default: {
      const r = m.strata?.[0] ?? mix(m.rock[3], m.soil[3], 0.5)
      const base = Array.isArray(r) && typeof r[0] === 'number' ? ramp(hex(r as unknown as RGB)) : (r as Ramp)
      return { kind, m, rock: base, inner: ramp(hex(mix(base[2], m.soil[2], 0.4)), 0.9), crack: tone(base, -1), lip: tone(base, 0.85) }
    }
  }
}


/** Alto del bloque en `u` (−1…1 a lo ancho): lomo irregular con escalones. */
function profile(kind: FossilSiteKind, u: number, seed: number): number {
  const a = Math.abs(u)
  if (a >= 1) return 0
  const wob = (hash(Math.floor((u + 1) * 5), seed) - 0.5) * 0.13
  switch (kind) {
    case 'sediment':
    case 'amber': {
      // Cornisas: bancos duros que hacen peldaño.
      const v = Math.pow(1 - Math.pow(a, 2.6), 0.62) * (1 + wob) * (u > 0 ? 0.9 + 0.1 * Math.cos(u * 5) : 1)
      return clamp(v * 0.72 + (Math.floor(v * 5.4) / 5.4) * 0.28, 0, 1)
    }
    case 'tar': {
      // Bultos redondos que se montan unos sobre otros, como la brea que mana y se enfría.
      const lump = (c: number, r: number, h: number): number => h * Math.sqrt(Math.max(0, 1 - Math.pow((u - c) / r, 2)))
      return Math.max(lump(-0.52, 0.48, 0.74), lump(0.02, 0.56, 0.95), lump(0.56, 0.44, 0.7))
    }
    case 'reef':
      return Math.pow(1 - Math.pow(a, 3), 0.55) * (0.9 + 0.08 * Math.sin(u * 6 + seed))
    case 'ice': {
      // Aristas rectas: un témpano de caras planas.
      const k = u < -0.55 ? 0.3 + ((u + 1) / 0.45) * 0.62 : u < 0.38 ? 0.92 + (u + 0.55) * 0.08 : 0.2 + ((1 - u) / 0.62) * 0.76
      return clamp(k, 0, 1)
    }
    case 'basalt':
      return Math.pow(1 - Math.pow(a, 3), 0.7)
  }
}

// ---------------------------------------------------------------- el bloque

/** Medidas de una lámina: el yacimiento va centrado en `cx` y apoyado en `base`. */
export interface SiteFrame {
  readonly w: number
  readonly h: number
  readonly cx: number
  readonly base: number
  readonly half: number
  readonly tall: number
  readonly big: boolean
  /** Dónde asoma la veta dorada, desde el centro y la base. */
  readonly veinX: number
  readonly veinY: number
}

function frame(big: boolean): SiteFrame {
  const s = big ? LARGE : SMALL
  return { w: s.w, h: s.h, cx: s.w / 2, base: s.h, half: s.half, tall: s.tall, big, veinX: big ? -78 : -38, veinY: big ? -66 : -50 }
}

/** Nódulo de resina: translúcido, con el corazón encendido. Apunta su luz en `lit`. */
function nodule(p: Painter, lit: Painter, x: number, y: number, rx: number, ry: number, seed: number): void {
  p.begin()
  p.area(x - rx - 1, y - ry - 1, x + rx + 2, y + ry + 2, (px, py) => {
    const dx = (px - x) / rx
    const dy = (py - y) / ry
    const d = Math.hypot(dx, dy) * (1 + (p.noise(px, py, 5, seed) - 0.5) * 0.5)
    if (d > 1) return null
    const l = 0.15 - dx * 0.35 - dy * 0.45 + (d < 0.5 ? 0.35 : 0) + (p.noise(px, py, 3, seed + 3) - 0.5) * 0.5
    const c = d < 0.38 && l > 0.2 ? RESIN_CORE : tone(RESIN, l)
    lit.put(px, py, c, 0.85 - d * 0.45)
    return c
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

function body(f: SiteFrame, s: Style, seed: number, lit: Painter): Painter {
  const p = new Painter(f.w, f.h)
  const { cx, base, half, tall } = f
  const { m } = s
  const top = (x: number): number => base - tall * profile(s.kind, (x - cx) / half, seed) + (p.noise(x, 0, 6, seed) - 0.5) * 2.4
  const none = { ink: 0, shadow: 0 } as const
  switch (s.kind) {
    case 'sediment':
    case 'amber': {
      const strata = m.strata ?? [s.rock, m.rock, ramp(hex(mix(m.soil[4], m.rock[4], 0.5))), m.soil]
      mass(p, cx - half, cx + half, top, base, s.rock, { strata, band: 7, dip: 0.06, relief: 8, facet: 11, gully: 0.28, seed, end: none, ...(m.strata ? {} : { cap: m.turf, capTo: 5 }) })
      if (s.kind === 'amber') {
        const n = f.big ? 9 : 4
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n - 0.5) * 1.72 + (hash(i, seed + 3) - 0.5) * 0.16
          const h = tall * profile(s.kind, u, seed)
          const y = base - h * (i % 2 === 0 ? 0.84 : 0.24 + hash(i, seed + 5) * 0.1)
          nodule(p, lit, cx + u * half, y, 4.4 + hash(i, seed + 7) * 3.6, 3.4 + hash(i, seed + 8) * 2.4, seed + i)
        }
      }
      break
    }
    case 'reef': {
      mass(p, cx - half, cx + half, top, base, LIME, { facet: 8, relief: 6, seed, end: none, moss: ramp('#7fa08a') })
      // Conchas y tallos fosilizados en la pared; coral vivo solo en lo alto.
      const n = f.big ? 12 : 6
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * 1.8
        const y = base - tall * profile(s.kind, u, seed) * (0.2 + hash(i, seed + 11) * 0.66)
        if (i % 3 === 0) shell(p, cx + u * half, y, 3.6 + hash(i, seed) * 2)
        else for (let k = 0; k < 5; k++) p.rect(cx + u * half + k * 2 - 4, y + (k & 1), 1, 2, tone(LIME, k & 1 ? 0.9 : -0.5))
      }
      break
    }
    case 'tar': {
      mass(p, cx - half, cx + half, top, base, TAR, { relief: 12, seed, end: none })
      // Brillo pegajoso: lenguas claras que bajan por la cara de la luz.
      for (let i = 0; i < (f.big ? 16 : 8); i++) {
        const u = ((i + 0.5) / (f.big ? 16 : 8) - 0.55) * 1.6
        const x0 = cx + u * half
        const y0 = base - tall * profile(s.kind, u, seed) + 2
        const len = 6 + hash(i, seed + 31) * 15
        for (let k = 0; k < len; k++) p.put(x0 + Math.sin(k * 0.3 + i) * 1.2, y0 + k, k < 3 ? rgb('#e9dcf4') : tone(TAR, 0.95 - k / len), 0.85 - (k / len) * 0.5)
      }
      break
    }
    case 'ice': {
      mass(p, cx - half, cx + half, top, base, ICE, { facet: f.big ? 19 : 15, relief: 5, seed, end: none, cap: ramp('#f2f8ff', 0.6, '#7f9ccc', '#ffffff'), capTo: 5 })
      for (let i = 0; i < (f.big ? 7 : 4); i++) {
        const u = ((i + 0.5) / (f.big ? 7 : 4) - 0.5) * 1.5
        const x0 = cx + u * half
        const y0 = base - tall * profile(s.kind, u, seed) * 0.92
        p.line(x0, y0, x0 + 6 + hash(i, seed) * 5, y0 + 12 + hash(i, seed + 4) * 12, 1, rgb('#ffffff'), 0.6)
      }
      break
    }
    case 'basalt': {
      const step = f.big ? 26 : 22
      // Fila de atrás, pareja; delante, los haces altos.
      for (let x = cx - half * 0.9 + 3; x < cx + half * 0.9; x += 6) basalt(p, x, base, 12, tall * (0.64 + hash(Math.round(x), seed) * 0.16) * profile('basalt', (x - cx) / half, seed), s.rock, seed + Math.round(x), { ink: 0.45, shadow: 0 })
      for (let x = cx - half + step / 2, i = 0; x < cx + half; x += step, i++) {
        const u = (x - cx) / half
        basalt(p, x, base, step + 7, tall * (0.78 + 0.22 * profile('basalt', u, seed)) * (1 - Math.abs(u) * 0.36), s.rock, seed + i * 3, { ink: 0.5, shadow: 0.3 })
      }
      break
    }
  }
  return p
}

/** Coral ramificado pequeño. */
function coral(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number): void {
  p.begin()
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 1.7
    const l = h * (1 - Math.abs(a) * 0.32) * (0.8 + hash(i, seed) * 0.3)
    const tipX = x + Math.sin(a) * l * 0.8
    limb(p, [[x, base], [x + Math.sin(a) * l * 0.35, base - l * 0.5], [tipX, base - l]], 3, 2, r, seed + i, { bark: 0.25, bare: true })
    p.rect(tipX - 1, base - l - 1, 2, 2, tone(TIP, 0.7))
  }
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Concha en espiral. */
function shell(p: Painter, x: number, y: number, r: number): void {
  ball(p, x, y, r, r, LIME, { tex: (px, py) => (Math.sin(Math.hypot(px - x, py - y) * 2.1 - Math.atan2(py - y, px - x)) > 0.45 ? -1 : 0.25), end: { ink: 0.5, shadow: 0.2 } })
}

// ---------------------------------------------------------------- el fósil

type V = readonly [number, number]
/** Curva suave (Catmull-Rom) por unos puntos. */
function along(pts: readonly V[], t: number): V {
  const g = clamp(t, 0, 0.9999) * (pts.length - 1)
  const i = Math.floor(g)
  const u = g - i
  const at = (k: number): V => pts[clamp(k, 0, pts.length - 1)] ?? [0, 0]
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
  const h = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)
  return [h(0), h(1)]
}

/** Espina articulada con sus costillas. `rib` = tramo con costillas, `len` = la más larga. */
function spine(p: Painter, pts: readonly V[], r: number, rib: readonly [number, number], len: number, n: number): void {
  const ribs = Math.round((rib[1] - rib[0]) * n * 0.62)
  for (let i = ribs; i >= 0; i--) {
    const k = i / Math.max(1, ribs)
    const [x, y] = along(pts, rib[0] + (rib[1] - rib[0]) * k)
    const l = len * (0.55 + 0.45 * Math.sin((0.18 + k * 0.7) * Math.PI))
    limb(p, [[x, y + 1], [x + l * 0.15, y + l * 0.42], [x + l * 0.08, y + l * 0.8], [x - l * 0.08, y + l]], Math.max(1.5, r * 0.66), 1.1, BONE, i, { bark: 0.15, end: { ink: 0.55, shadow: 0.3 } })
  }
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const [x, y] = along(pts, t)
    const mid = (rib[0] + rib[1]) / 2
    const s = r * (t < mid ? 0.55 + 0.45 * (t / mid) : Math.max(0.24, 1 - Math.pow((t - mid) / (1 - mid), 1.2) * 0.85))
    if (i % 2 === 0) limb(p, [[x, y - s * 0.6], [x + s * 0.5, y - s * 1.8]], Math.max(1.1, s * 0.6), 1, BONE, i, { bark: 0.1, end: { ink: 0.5, shadow: 0.2 } })
    ball(p, x, y, Math.max(1, s), Math.max(1, s * 0.92), BONE, { end: { ink: 0.5, shadow: 0.2 } })
  }
}

/** Cráneo de pico (herbívoros) o de rostro largo (nadadores y voladores), mirando a la izquierda. */
function snout(p: Painter, x: number, y: number, len: number, h: number, teeth: boolean): void {
  poly(p, [[x + len * 0.28, y - h * 0.75], [x + len * 0.02, y - h], [x - len * 0.2, y - h * 0.5], [x - len * 0.72, y + h * 0.05], [x - len * 0.7, y + h * 0.3], [x - len * 0.05, y + h * 0.42], [x + len * 0.28, y + h * 0.3]], (px, py) => {
    if (Math.hypot(px - x - len * 0.05, (py - y + h * 0.42) * 1.1) < h * 0.3) return tone(DARK, 0)
    return tone(BONE, 0.45 - ((py - y + h) / h) * 0.4 + (p.noise(px, py, 4, 6) - 0.5) * 0.5)
  })
  if (teeth) for (let k = 0; k < len * 0.55; k += 3) p.rect(x - len * 0.66 + k, y + h * 0.34, 1, 2, tone(BONE, 0.9))
  limb(p, [[x + len * 0.24, y + h * 0.5], [x - len * 0.2, y + h * 0.72], [x - len * 0.62, y + h * 0.6]], Math.max(1.6, h * 0.24), 1.4, BONE, 4, { bark: 0.15, end: { ink: 0.5, shadow: 0.2 } })
}

/** Aleta: abanico de falanges. */
function paddle(p: Painter, x: number, y: number, l: number, a: number): void {
  for (let i = 0; i < 4; i++) {
    const b = a + (i - 1.5) * 0.16
    for (let k = 0; k < 5; k++) {
      const d = l * (0.2 + k * 0.17)
      ball(p, x + Math.cos(b) * d, y + Math.sin(b) * d, Math.max(0.9, l * 0.07), Math.max(0.8, l * 0.055), BONE, { end: { ink: 0.4, shadow: 0.1 } })
    }
  }
}

/** El fósil, centrado en (x, y): de `L` px de largo. */
function fossil(p: Painter, diet: Diet, x: number, y: number, L: number, big: boolean): void {
  const P = (pts: readonly V[]): V[] => pts.map(([a, b]) => [x + a * L, y + b * L])
  switch (diet) {
    case 'carnivore': {
      if (!big) {
        // Un cráneo de 1,3 m con las primeras vértebras del cuello.
        for (let i = 5; i >= 0; i--) ball(p, x + L * (0.3 + i * 0.075), y - L * (0.08 - i * 0.034), 3.4, 3.2, BONE, { end: { ink: 0.5, shadow: 0.25 } })
        skull(p, x - L * 0.08, y + L * 0.22, L * 0.62, -1)
        return
      }
      spine(p, P([[-0.3, -0.13], [-0.2, -0.09], [-0.06, -0.06], [0.08, -0.04], [0.2, 0.02], [0.34, 0.09], [0.5, 0.11]]), L * 0.021, [0.24, 0.52], L * 0.15, 34)
      longBone(p, x + L * 0.09, y - L * 0.01, x + L * 0.05, y + L * 0.11, L * 0.028)
      longBone(p, x + L * 0.05, y + L * 0.12, x + L * 0.11, y + L * 0.21, L * 0.022)
      longBone(p, x - L * 0.13, y + L * 0.01, x - L * 0.16, y + L * 0.06, L * 0.014)
      skull(p, x - L * 0.38, y + L * 0.05, L * 0.27, -1)
      return
    }
    case 'flyer': {
      // Impronta de la membrana y, encima, el dedo larguísimo que la tensaba.
      const wing = P([[-0.02, -0.02], [0.1, -0.24], [0.5, -0.3], [0.42, -0.08], [0.26, 0.08], [0.06, 0.16]])
      poly(p, wing, (px, py) => tone(BONE, -0.55 + (p.noise(px * 0.6, py, 5, 3) - 0.5) * 0.5 + (Math.round(px + py) % 5 === 0 ? 0.28 : 0)), { end: { ink: 0.2, shadow: 0.1 } })
      const w = Math.max(2, L * 0.03)
      longBone(p, x - L * 0.02, y, x + L * 0.09, y - L * 0.22, w)
      longBone(p, x + L * 0.1, y - L * 0.23, x + L * 0.3, y - L * 0.31, w * 0.85)
      longBone(p, x + L * 0.31, y - L * 0.3, x + L * 0.5, y - L * 0.26, w * 0.7)
      spine(p, P([[-0.16, -0.03], [-0.08, -0.02], [0, 0.02], [0.1, 0.1], [0.18, 0.18]]), Math.max(1.6, L * 0.022), [0.3, 0.8], L * 0.12, 14)
      snout(p, x - L * 0.22, y - L * 0.05, L * 0.36, L * 0.075, false)
      return
    }
    case 'swimmer': {
      spine(p, P([[-0.22, -0.04], [-0.1, -0.08], [0.06, -0.08], [0.22, -0.03], [0.36, 0.06], [0.48, 0.02]]), Math.max(1.8, L * 0.024), [0.12, 0.6], L * 0.15, big ? 40 : 20)
      paddle(p, x - L * 0.12, y + L * 0.07, L * 0.19, 1.9)
      paddle(p, x + L * 0.17, y + L * 0.05, L * 0.15, 1.3)
      for (const s of [-0.9, 0.9] as const) paddle(p, x + L * 0.47, y + L * 0.01, L * 0.1, s)
      snout(p, x - L * 0.27, y - L * 0.02, L * 0.3, L * 0.07, true)
      shell(p, x + L * 0.33, y - L * 0.16, big ? 9 : 6)
      return
    }
    default: {
      // Cuello largo echado hacia atrás, como quedan al secarse los tendones.
      const up = big ? 0.62 : 1
      const neck = P([[-0.32, -0.27 * up], [-0.4, -0.18 * up], [-0.36, -0.06 * up], [-0.22, -0.02], [-0.06, -0.05], [0.1, -0.04], [0.24, 0.04], [0.38, 0.12], [0.5, 0.08]])
      spine(p, neck, Math.max(2, L * 0.024), [0.36, 0.62], L * 0.17, big ? 48 : 26)
      const w = Math.max(2.4, L * 0.032)
      longBone(p, x - L * 0.15, y + L * 0.02, x - L * 0.19, y + L * 0.14, w)
      longBone(p, x + L * 0.13, y + L * 0.01, x + L * 0.1, y + L * 0.13, w * 1.15)
      longBone(p, x + L * 0.1, y + L * 0.14, x + L * 0.14, y + L * 0.23, w)
      snout(p, x - L * 0.26, y - L * 0.27 * up, L * 0.17, L * 0.055, false)
    }
  }
}

/** El fósil de un yacimiento colosal y dónde va, en él, la pieza que asoma primero: [x, y, tamaño] en largos del animal. */
const SPOT: Readonly<Record<FossilFind, readonly [number, number, number]>> = {
  skull: [-0.36, -0.02, 0.27],
  claw: [-0.2, 0.08, 0.24],
  ammonite: [0.3, -0.12, 0.27],
  vertebra: [0.03, -0.05, 0.27],
}

/** (L5·21) Encaja el fósil en la matriz del hueco, tan limpio como toca en esta lámina. */
function embed(core: Painter, diet: Diet, what: FossilFind, x: number, y: number, half: number, big: boolean, crack: SiteCrack, s: Style): void {
  const rest = new Painter(core.w, core.h)
  const main = new Painter(core.w, core.h)
  if (big) {
    const L = half * 1.62
    const [dx, dy, k] = SPOT[what]
    fossil(rest, diet, x, y, L, true)
    // Cada pieza va donde le toca en el esqueleto: el cráneo sobre el suyo, las vértebras de lado en la columna…
    if (what === 'vertebra') column(main, x + dx * L, y + dy * L, k * L)
    else find(main, what, diet, x + dx * L, y + dy * L, k * L)
  } else {
    around(rest, what, diet, x, y + 1, 40)
    find(main, what, diet, x, y + 1, 40)
  }
  const [a, b] = CLEAN[crack]
  const rim = crack === 2 ? s.lip : null
  for (let py = 0; py < core.h; py++) for (let px = 0; px < core.w; px++) {
    const under = rest.get(px, py)
    const over = main.get(px, py)
    if (!under && !over) {
      // El surco que deja el cincel alrededor de la pieza: luz por arriba y sombra por debajo.
      if (rim && main.has(px + 1, py + 1)) core.put(px, py, rim, 0.7)
      else if (rim && main.has(px - 1, py - 2)) core.put(px, py, [14, 10, 24], 0.6)
      continue
    }
    if (under) core.put(px, py, under, a)
    if (over) core.put(px, py, over, b)
  }
}

// ---------------------------------------------------------------- composición

/** Una lámina del yacimiento: bloque, hueco abierto hasta `crack`, grietas, escombro y útiles de medida. */
function paint(biome: PlayableBiomeId, diet: Diet, what: FossilFind, big: boolean, crack: SiteCrack): HTMLCanvasElement {
  const f = frame(big)
  const s = styleOf(biome)
  const seed = biome.length * 3 + (big ? 5 : 0) + 2
  const lit = new Painter(f.w, f.h)
  const block = body(f, s, seed, lit)
  const { cx, base, half, tall } = f
  const ox = cx + half * (big ? 0.02 : 0.06)
  const oy = base - tall * (big ? 0.45 : 0.46)
  const rx = half * (big ? LARGE.open : SMALL.open)
  const ry = tall * 0.4
  const open = OPEN[crack]
  // Interior del hueco: la matriz oscura con el fósil encajado.
  const core = new Painter(f.w, f.h)
  core.area(0, 0, f.w, f.h, (x, y) => tone(s.inner, -0.25 + (y - oy) * 0.012 + core.relief(x, y, 7, seed + 4) * 0.7 + (core.noise(x, y, 3, seed) - 0.5) * 0.3))
  embed(core, diet, what, ox, oy, half, big, crack, s)
  const F = { tilt: 0, crack: false }
  const depth = (x: number, y: number): number => {
    block.facet(x, y, big ? 9 : 7, seed + 77, F)
    return Math.hypot((x - ox) / rx, (y - oy) / ry) + F.tilt * 0.13 + (block.noise(x, y, 5, seed + 9) - 0.5) * 0.16 - open
  }
  // Esquinas que ya se han desprendido.
  const chips: V[] = []
  for (let i = 0; i < crack * (big ? 3 : 2); i++) {
    const u = (hash(i, seed + 51) - 0.5) * 1.7
    chips.push([cx + u * half, base - tall * profile(s.kind, u, seed)])
  }
  const out = new Painter(f.w, f.h)
  const cut = big ? 9 : 6.5
  out.begin()
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const b = block.get(x, y)
    if (!b) continue
    if (chips.some(([ax, ay], i) => y < ay + (cut - Math.abs(x - ax) * (0.8 + hash(i, seed) * 0.5)) * 0.8 + (block.noise(x, 0, 3, i) - 0.5) * 2 && Math.abs(x - ax) < cut)) continue
    const d = depth(x, y)
    if (d < 0) {
      const c = core.get(x, y) ?? b
      // Bajo el borde de arriba cae la sombra del hueco; abajo asoma el labio con luz.
      const over = depth(x - 1, y - 3) >= 0
      out.put(x, y, over ? mix(c, [12, 10, 26], 0.42) : c)
    } else if (depth(x + 1, y + 1) < 0) out.put(x, y, mix(b, [14, 12, 28], 0.45))
    else if (depth(x - 1, y - 2) < 0) out.put(x, y, s.lip)
    // En el hielo el fósil se adivina a través del bloque.
    else if (s.kind === 'ice' && d < 0.42) {
      const c = core.get(x, y)
      out.put(x, y, c ? mix(b, c, 0.4 - d * 0.7) : b)
    } else out.put(x, y, b)
  }
  out.end({ ink: 0.62, shadow: 0 })
  cracks(out, block, s, f, crack, seed, ox, oy, rx * open, ry * open, lit, depth)
  // Coral vivo en lo alto, salvo donde la roca ya se ha desprendido.
  if (s.kind === 'reef') for (let i = 0; i < (big ? 7 : 3); i++) {
    const u = -0.72 + (i / (big ? 6 : 2)) * 1.4 + (hash(i, seed + 21) - 0.5) * 0.1
    const x = cx + u * half
    if (chips.some(([ax]) => Math.abs(ax - x) < cut + 5)) continue
    coral(out, x, base - tall * profile(s.kind, u, seed) + 3, 9 + hash(i, seed + 23) * 5, [PINK, CORAL_O, PURPLE][i % 3] ?? PINK, seed + i)
  }
  dress(out, s, f, crack, seed)
  const img = out.canvas()
  if (s.kind === 'amber' || s.kind === 'basalt') {
    // La resina del hueco ya abierto no alumbra.
    lit.clear((x, y) => !out.has(x, y) || (s.kind === 'amber' && depth(x, y) < 0))
    setGlow(img, lit.canvas())
  }
  return img
}

/** Grietas que corren del hueco hacia los bordes: más y más anchas conforme cede el bloque. */
function cracks(p: Painter, block: Painter, s: Style, f: SiteFrame, crack: SiteCrack, seed: number, ox: number, oy: number, rx: number, ry: number, lit: Painter, depth: (x: number, y: number) => number): void {
  const n = [3, 7, 11, 9][crack] ?? 3
  const reach = [0.4, 0.75, 1, 1][crack] ?? 0.4
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + hash(i, seed + 61) * 0.8
    let x = ox + Math.cos(a) * rx * 0.96
    let y = oy + Math.sin(a) * ry * 0.96
    const len = (f.big ? 44 : 30) * reach * (0.6 + hash(i, seed + 63) * 0.6)
    for (let k = 0; k < len; k++) {
      if (k % 4 === 0) a += (hash(i * 31 + k, seed + 67) - 0.5) * 1.5
      x += Math.cos(a)
      y += Math.sin(a) * 0.9
      if (!block.has(x, y) || !p.has(x, y) || depth(x, y) < 0) continue
      const wide = crack > 0 && k < len * 0.34 * crack
      p.put(x, y, s.crack)
      if (wide) p.put(x, y + 1, s.crack)
      p.put(x + 1, y + (wide ? 2 : 1), s.lip, 0.6)
      if (s.kind === 'basalt') {
        lit.put(x, y, s.crack)
        if (wide) lit.put(x, y + 1, s.crack)
      }
    }
  }
}

/** Escombro al pie, matas del lugar, cuerda de cuadrícula y la vara de un metro. */
function dress(p: Painter, s: Style, f: SiteFrame, crack: SiteCrack, seed: number): void {
  const { cx, base, half } = f
  const n = [2, 5, 9, 12][crack] ?? 2
  for (let i = 0; i < (f.big ? n * 2 : n); i++) {
    const u = (hash(i, seed + 81) - 0.5) * 2.2
    const r = 2 + hash(i, seed + 83) * (f.big ? 5 : 3.6)
    if (s.kind === 'ice') crystals(p, cx + u * half, base, 4 + r * 1.3, ICE, seed + i, 3)
    else rock(p, cx + u * half, base, r * 1.35, r * 1.25, s.kind === 'reef' ? LIME : s.kind === 'tar' ? TAR : s.rock, seed + i, { end: { ink: 0.6, shadow: 0.2 } })
  }
  if (s.kind === 'tar') {
    // Charca de brea alrededor del bloque.
    p.begin()
    p.area(cx - half - 12, base - 6, cx + half + 12, base, (x, y) => {
      const d = Math.hypot((x - cx) / (half + 11), (y - base) / 5.4) + (p.noise(x, y, 7, seed) - 0.5) * 0.14
      if (d > 1) return null
      return y < base - 4 || (x * 3 + y * 7) % 41 < 3 ? tone(TAR, 0.75) : tone(TAR, -0.35 + p.relief(x, y, 9, seed) * 0.6)
    })
    p.end({ ink: 0.4, shadow: 0 })
  } else if (s.kind !== 'reef' && s.kind !== 'basalt' && s.kind !== 'ice') for (const [u, h] of [[-1.08, 8], [0.94, 6]] as const) tuft(p, cx + u * half, base, h, 7, s.m.leaf, seed + h)
  // Cuadrícula: estacas y cordel blanco delante del tajo.
  const wood = ramp('#c79a5a')
  const cord = rgb('#f4f0e4')
  const x0 = cx - half - 7
  const x1 = cx + half + 7
  const step = f.big ? 42 : (x1 - x0) / 2
  for (let x = x0; x <= x1 + 0.5; x += step) {
    if (x + step <= x1 + 0.5) cable(p, x + 1, base - 9, x + step + 1, base - 9, 1.4, cord)
    p.begin()
    p.rect(x, base - 12, 2, 12, tone(wood, 0.3))
    p.rect(x + 1, base - 11, 1, 11, tone(wood, -0.4))
    p.end({ ink: 0.6, shadow: 0 })
  }
  // Vara de medir: un metro en franjas de 20 cm, apoyada en la roca.
  const rx = cx + half * (f.big ? 0.93 : 0.86)
  p.begin()
  for (let k = 0; k < 35; k++) {
    const c = Math.floor(k / 7) % 2 === 0 ? rgb('#e2483a') : rgb('#fbf7ee')
    const x = rx - k * 0.12
    p.put(x, base - 1 - k, c)
    p.put(x + 1, base - 1 - k, mix(c, [30, 20, 50], 0.28))
  }
  p.end({ ink: 0.6, shadow: 0.2 })
  // Marcador de hallazgo: banderín en un alambre.
  const fx = cx - half * 0.98
  bar(p, fx, base - 17, fx, base, 1, STEEL, { ink: 0.4, shadow: 0 })
  p.begin()
  p.area(fx + 1, base - 18, fx + 9, base - 12, (x, y) => (Math.abs(y - base + 15.5) <= 3 - (x - fx - 1) * 0.36 ? tone(ramp('#ffb23a'), y < base - 15 ? 0.45 : -0.1) : null))
  p.end({ ink: 0.55, shadow: 0 })
}

// ---------------------------------------------------------------- veta dorada

const VEIN_N = 8
/** Veta que se puede tocar: un filón quebrado de oro ámbar recorrido por un reflejo. */
function vein(k: number): VeinArt {
  const w = Math.round(46 * k)
  const h = Math.round(36 * k)
  const pts: readonly V[] = [[5, 26], [12, 19], [18, 21], [25, 12], [32, 14], [41, 7]]
  const all = new Painter(w * VEIN_N, h)
  for (let f = 0; f < VEIN_N; f++) {
    const p = new Painter(w, h)
    const beat = 0.5 + 0.5 * Math.sin((f / VEIN_N) * Math.PI * 2)
    for (let i = 0; i <= 10; i++) {
      const [x, y] = along(pts, i / 10)
      p.glow(x * k, y * k, 9 * k, 8 * k, rgb('#ffcf4a'), 0.16 + beat * 0.12, true)
    }
    p.begin()
    const n = Math.round(60 * k)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const [x, y] = along(pts, t)
      const r = (1.4 + Math.sin(t * Math.PI) * 1.7) * k
      const gleam = Math.max(0, 1 - Math.abs(t - ((f + 0.5) / VEIN_N) * 1.3) * 7)
      for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) {
        if (dx * dx + dy * dy > r * r) continue
        p.put(x * k + dx, y * k + dy, gleam > 0.45 ? rgb('#fffbe0') : tone(RESIN, 0.5 - (dy + dx * 0.4) / r * 0.55 + gleam * 0.6))
      }
    }
    for (const [t, sx, sy] of [[0.3, 4, -5], [0.62, -4, 5], [0.8, 3, 5]] as const) {
      const [x, y] = along(pts, t)
      p.line(x * k, y * k, (x + sx) * k, (y + sy) * k, 1, tone(RESIN, 0.7))
    }
    p.end({ ink: 0.7, shadow: 0 })
    const at = along(pts, clamp(((f + 0.5) / VEIN_N) * 1.3, 0, 1))
    const q = Math.round((f % 2 === 0 ? 4 : 2.6) * k)
    for (let i = -q; i <= q; i++) {
      p.put(at[0] * k + i, at[1] * k, rgb('#ffffff'), 1 - Math.abs(i) / (q + 1))
      p.put(at[0] * k, at[1] * k + i, rgb('#ffffff'), 1 - Math.abs(i) / (q + 1))
    }
    all.paste(p.canvas(), f * w, 0)
  }
  return { img: all.canvas(), w, h, n: VEIN_N }
}

// ---------------------------------------------------------------- caché

const DIET_AT: Readonly<Record<Diet, number>> = { herbivore: 0, carnivore: 1, flyer: 2, swimmer: 3 }

export class FossilSiteArt {
  /** Láminas de cada isla, una casilla por dieta, hallazgo y tamaño: se busca en cada fotograma y sin componer textos. */
  private readonly slots = new Map<PlayableBiomeId, Cells[]>()
  private readonly recent: PlayableBiomeId[] = []
  private readonly veins: [VeinArt | null, VeinArt | null] = [null, null]

  /** Lámina de un yacimiento (si aún no estaba, se hornea en el acto). */
  cell(biome: PlayableBiomeId, id: SpeciesId, big: boolean, crack: SiteCrack): HTMLCanvasElement {
    const diet = SPECIES[id].diet
    const what = fossilFind(id)
    const s = this.slot(biome, diet, what, big)
    return (s[crack] ??= paint(biome, diet, what, big, crack))
  }

  size(big: boolean): SiteFrame {
    return big ? FRAME_L : FRAME_S
  }

  vein(big: boolean): VeinArt {
    return (this.veins[big ? 1 : 0] ??= vein(big ? 1.4 : 1))
  }

  /**
   * Adelanta trabajo: como mucho una lámina por llamada, solo de lo que hay en la cola de esta estación. Primero todos
   * los bloques intactos (se ven a la vez) y después los abiertos. Devuelve `true` si ya no falta nada.
   */
  warm(biome: PlayableBiomeId, queue: readonly SpeciesId[], count: number, big: boolean): boolean {
    if (!this.recent.includes(biome)) {
      this.recent.push(biome)
      if (this.recent.length > KEEP) this.forget(this.recent.shift())
    }
    for (let crack = 0; crack < 4; crack++) for (let i = 0; i < count; i++) {
      const id = queue[i]
      if (id === undefined) continue
      const diet = SPECIES[id].diet
      const what = fossilFind(id)
      const s = this.slot(biome, diet, what, big)
      if (s[crack as SiteCrack]) continue
      s[crack as SiteCrack] = paint(biome, diet, what, big, crack as SiteCrack)
      return false
    }
    this.vein(big)
    return true
  }

  private slot(biome: PlayableBiomeId, diet: Diet, what: FossilFind, big: boolean): Cells {
    let isle = this.slots.get(biome)
    if (!isle) this.slots.set(biome, (isle = []))
    return (isle[(DIET_AT[diet] * FOSSIL_FINDS.length + FOSSIL_FINDS.indexOf(what)) * 2 + (big ? 1 : 0)] ??= [null, null, null, null])
  }

  private forget(biome: PlayableBiomeId | undefined): void {
    if (biome !== undefined) this.slots.delete(biome)
  }
}

const FRAME_S = frame(false)
const FRAME_L = frame(true)
