import { INCLUSION_IDS, SKELETON_PIECES, type InclusionId, type SkeletonId } from '../game/sanctuary/Lab'
import { fill, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'

/**
 * (L3·9/16) Arte del Laboratorio Vivo para la Tableta, horneado UNA vez por estado (nunca por frame):
 * - Placas de museo (240x96, se muestran a 120x48): cada esqueleto con su anatomía propia (cráneo
 *   con fenestras y dientes, vértebras con espinas neurales, costillas curvas, cinturas y patas
 *   articuladas) montado sobre varillas de acero. Las piezas halladas van en hueso con contorno y
 *   brillo; las que faltan, como hueco apagado con borde punteado. Placa dorada al completarlo.
 * - Gemas de inclusión (64x64, se muestran a 32x32): ámbar pulido con capas de luz, el organismo
 *   atrapado, burbujas de resina y brillo; o matriz de roca con un destello si aún no se halló.
 */
export const PLATE_W = 240
export const PLATE_H = 96
export const GEM = 64

type Pt = readonly [number, number]
type Pal = { readonly c: string; readonly s: string; readonly hole: string; readonly tooth: string }

const FOUND: Pal = { c: '#eee3c8', s: '#c4b597', hole: '#2a1f17', tooth: '#fffbeb' }
const MISSING: Pal = { c: '#3a3531', s: '#332e2a', hole: '#2b2724', tooth: '#3f3a35' }
const BASE_Y = 86

// ------------------------------------------------------------------ primitivas de hueso

function poly(g: Ctx2D, pts: readonly Pt[], c: string): void {
  const a = pts[0]
  if (!a) return
  for (let i = 1; i + 1 < pts.length; i++) {
    const b = pts[i]
    const d = pts[i + 1]
    if (b && d) tri(g, a[0], a[1], b[0], b[1], d[0], d[1], c)
  }
}

/** Punto a la fracción `t` (0–1) del recorrido de la polilínea. */
function along(pts: readonly Pt[], t: number): Pt {
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (a && b) total += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  let left = total * Math.min(1, Math.max(0, t))
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (!a || !b) continue
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (left <= len || i === pts.length - 1) {
      const k = len > 0 ? Math.min(1, left / len) : 0
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
    }
    left -= len
  }
  return pts[pts.length - 1] ?? [0, 0]
}

/** Hueso largo con cabezas articulares y sombra inferior. */
function bone(g: Ctx2D, x0: number, y0: number, x1: number, y1: number, w: number, p: Pal): void {
  stroke(g, x0, y0, x1, y1, w, p.c)
  const k = Math.max(1, Math.round(w * 0.75))
  oval(g, x0, y0, k, k, p.c)
  oval(g, x1, y1, k, k, p.c)
  if (w >= 3) stroke(g, x0 + 1, y0 + Math.floor(w / 2), x1 + 1, y1 + Math.floor(w / 2), 1, p.s)
}

type ChainOpts = { n: number; r0: number; r1: number; sp0: number; sp1: number; chev?: number; long?: boolean }

/** Columna: vértebras a lo largo de la curva, con espinas neurales arriba y chevrones abajo. */
function chain(g: Ctx2D, pts: readonly Pt[], o: ChainOpts, p: Pal): void {
  for (let i = 0; i < o.n; i++) {
    const a = along(pts, i / o.n)
    const b = along(pts, (i + 1) / o.n)
    stroke(g, a[0], a[1], b[0], b[1], Math.max(1, Math.round((o.r0 + (o.r1 - o.r0) * (i / o.n)) * 0.8)), p.s)
  }
  for (let i = 0; i <= o.n; i++) {
    const t = i / o.n
    const [x, y] = along(pts, t)
    const r = Math.max(1, o.r0 + (o.r1 - o.r0) * t)
    const h = o.sp0 + (o.sp1 - o.sp0) * t
    if (h >= 1) stroke(g, x, y - r + 1, x - 1, y - r - h, Math.max(1, Math.round(r * 0.55)), p.c)
    if (o.chev && o.chev * (1 - t) >= 1) stroke(g, x, y + r - 1, x - 2, y + r + o.chev * (1 - t * 0.7), 1, p.c)
    oval(g, x, y, o.long ? r + 1.5 : r, r * 0.85, p.c)
    px(g, x, y + Math.round(r * 0.6), p.s)
  }
}

/** Costilla curva: sale de la columna, baja y se curva hacia atrás. */
function rib(g: Ctx2D, x: number, y: number, len: number, bend: number, w: number, p: Pal): void {
  let px0 = x
  let py0 = y
  for (let i = 1; i <= 6; i++) {
    const t = i / 6
    const nx = x + bend * Math.sin(t * Math.PI * 0.9) - bend * 0.35 * t
    const ny = y + len * t
    stroke(g, px0, py0, nx, ny, w, p.c)
    px0 = nx
    py0 = ny
  }
  stroke(g, x + 1, y + 2, x + 1 + bend * 0.6, y + len * 0.6, 1, p.s)
}

/** Dientes cónicos hacia abajo (`dir` 1) o hacia arriba (`dir` -1). */
function teeth(g: Ctx2D, x0: number, x1: number, y: number, step: number, len: number, dir: 1 | -1, p: Pal): void {
  for (let x = x0; x <= x1; x += step) tri(g, x - 1, y, x + 1, y, x, y + len * dir, p.tooth)
}

// ------------------------------------------------------------------ cráneos

type SkullKind = 'rex' | 'yuty' | 'spino' | 'beak'

function skull(g: Ctx2D, kind: SkullKind, p: Pal): void {
  if (kind === 'rex') {
    // Cráneo alto y macizo, hocico romo; mandíbula profunda.
    poly(g, [[158, 30], [168, 20], [184, 17], [204, 21], [216, 27], [217, 34], [198, 38], [164, 41]], p.c)
    poly(g, [[162, 40], [198, 38], [214, 36], [212, 43], [194, 50], [168, 48]], p.c)
    stroke(g, 170, 19, 206, 22, 1, p.s)
    oval(g, 175, 27, 2, 3, p.hole)
    oval(g, 192, 29, 5, 2, p.hole)
    oval(g, 165, 31, 2, 4, p.hole)
    oval(g, 183, 45, 3, 1, p.hole)
    px(g, 209, 26, p.hole)
    oval(g, 174, 21, 3, 1, p.s)
    teeth(g, 182, 214, 37, 3, 4, 1, p)
    teeth(g, 186, 210, 39, 4, -3, -1, p)
    stroke(g, 165, 47, 196, 49, 1, p.s)
  } else if (kind === 'yuty') {
    // Más bajo y largo, con cresta nasal ondulada.
    poly(g, [[158, 32], [166, 24], [182, 22], [204, 26], [214, 32], [212, 36], [194, 38], [162, 40]], p.c)
    poly(g, [[162, 39], [194, 37], [210, 36], [207, 41], [190, 45], [166, 44]], p.c)
    for (let i = 0; i < 6; i++) oval(g, 178 + i * 4, 21 - (i % 2), 2, 2, p.c)
    stroke(g, 176, 22, 200, 23, 1, p.s)
    oval(g, 172, 29, 3, 3, p.hole)
    oval(g, 188, 30, 5, 3, p.hole)
    oval(g, 163, 32, 2, 4, p.hole)
    px(g, 207, 30, p.hole)
    teeth(g, 180, 210, 37, 3, 3, 1, p)
    teeth(g, 184, 206, 38, 4, -2, -1, p)
  } else if (kind === 'beak') {
    // Cráneo corto y alto de oviraptorosaurio: pico sin dientes, órbita enorme y ventanas grandes.
    poly(g, [[150, 14], [153, 6], [162, 2], [172, 3], [181, 9], [186, 16], [184, 21], [174, 20], [156, 21]], p.c)
    poly(g, [[156, 21], [174, 21], [183, 22], [180, 27], [168, 29], [158, 26]], p.c)
    oval(g, 162, 10, 4, 4, p.hole)
    oval(g, 172, 13, 3, 3, p.hole)
    oval(g, 154, 14, 1, 3, p.hole)
    oval(g, 180, 13, 2, 1, p.hole)
    oval(g, 169, 25, 4, 1, p.hole)
    stroke(g, 158, 4, 172, 4, 1, p.s)
    // Dos puntas del paladar en lugar de dientes.
    tri(g, 172, 20, 175, 20, 174, 24, p.tooth)
    stroke(g, 184, 20, 185, 24, 1, p.tooth)
  } else {
    // Hocico de cocodrilo, largo y estrecho, con roseta de dientes en la punta.
    poly(g, [[156, 34], [164, 27], [178, 26], [200, 30], [224, 34], [226, 38], [196, 38], [160, 40]], p.c)
    poly(g, [[160, 39], [196, 38], [222, 38], [222, 42], [196, 42], [166, 44]], p.c)
    oval(g, 222, 38, 4, 4, p.c)
    oval(g, 168, 31, 3, 3, p.hole)
    oval(g, 182, 31, 3, 1, p.hole)
    stroke(g, 166, 27, 196, 30, 1, p.s)
    teeth(g, 186, 224, 38, 3, 4, 1, p)
    teeth(g, 188, 222, 41, 4, -3, -1, p)
  }
}

// ------------------------------------------------------------------ cuerpos

type TheroOpts = {
  hip: Pt
  tail: readonly Pt[]
  back: readonly Pt[]
  neck: readonly Pt[]
  sail: number
  ribLen: number
  leg: number
  arm: 'tiny' | 'long' | 'claw'
  skull: SkullKind
  tailFin: boolean
  feathers: boolean
}

const THERO: Readonly<Record<'trex' | 'yutyrannus' | 'spinosaurus' | 'gigantoraptor', TheroOpts>> = {
  trex: {
    hip: [96, 44], tail: [[92, 43], [62, 38], [32, 39], [6, 46]], back: [[96, 42], [120, 44], [144, 47]], neck: [[144, 47], [152, 41], [160, 34]],
    sail: 0, ribLen: 22, leg: 1, arm: 'tiny', skull: 'rex', tailFin: false, feathers: false,
  },
  yutyrannus: {
    hip: [96, 42], tail: [[92, 41], [62, 36], [32, 36], [4, 42]], back: [[96, 40], [120, 42], [142, 45]], neck: [[142, 45], [150, 40], [160, 35]],
    sail: 0, ribLen: 19, leg: 1.06, arm: 'long', skull: 'yuty', tailFin: false, feathers: true,
  },
  spinosaurus: {
    hip: [92, 52], tail: [[88, 51], [60, 50], [32, 54], [6, 58]], back: [[92, 50], [118, 48], [140, 49]], neck: [[140, 49], [148, 42], [158, 38]],
    sail: 1, ribLen: 20, leg: 0.78, arm: 'claw', skull: 'spino', tailFin: true, feathers: false,
  },
  // (L4·39) Cola corta que acaba en pigóstilo, patas de corredor, brazos largos y cuello en S.
  gigantoraptor: {
    hip: [90, 38], tail: [[86, 37], [66, 34], [48, 36], [38, 40]], back: [[90, 36], [108, 37], [126, 40]], neck: [[126, 40], [138, 36], [142, 25], [152, 16]],
    sail: 0, ribLen: 18, leg: 1.12, arm: 'long', skull: 'beak', tailFin: false, feathers: true,
  },
}

function theropod(g: Ctx2D, o: TheroOpts, piece: Piece, p: Pal): void {
  const [hx, hy] = o.hip
  if (piece === 'tail') {
    chain(g, o.tail, { n: 18, r0: 4, r1: 1, sp0: o.tailFin ? 10 : 4, sp1: o.tailFin ? 5 : 1, chev: o.tailFin ? 9 : 5 }, p)
    if (o.feathers) for (let i = 2; i < 16; i += 2) {
      const [x, y] = along(o.tail, i / 18)
      stroke(g, x, y - 4, x - 3, y - 8, 1, p.s)
    }
  } else if (piece === 'spine') {
    // Espinas dorsales: en el Spinosaurus forman la vela (más alta en el centro).
    chain(g, o.back, { n: 10, r0: 4, r1: 4, sp0: 6, sp1: 5 }, p)
    if (o.sail) for (let i = 0; i <= 10; i++) {
      const [x, y] = along(o.back, i / 10)
      const h = 14 + Math.sin((i / 10) * Math.PI) * 26
      stroke(g, x, y - 4, x - 2, y - 4 - h, 2, p.c)
      px(g, x - 1, y - 4 - h, p.s)
    }
    chain(g, o.neck, { n: 5, r0: 3, r1: 3, sp0: 2, sp1: 2 }, p)
  } else if (piece === 'ribs') {
    const [x0] = along(o.back, 0.1)
    const [x1] = along(o.back, 0.92)
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      const [x, y] = along(o.back, 0.1 + t * 0.82)
      rib(g, x, y + 2, o.ribLen * (0.62 + Math.sin(t * Math.PI) * 0.4), -4, 2, p)
    }
    // Gastralia (costillas ventrales).
    for (let x = x0 + 4; x < x1 - 2; x += 4) stroke(g, x, hy + o.ribLen + 2, x + 3, hy + o.ribLen, 1, p.s)
    // Escápula y coracoides.
    const [sx, sy] = along(o.back, 0.95)
    bone(g, sx - 6, sy - 2, sx + 4, sy + 10, 3, p)
  } else if (piece === 'limbs') {
    const L = o.leg
    // Cintura pélvica: ilion, pubis con «bota» e isquion.
    oval(g, hx, hy - 1, 10, 5, p.c)
    stroke(g, hx - 7, hy + 1, hx + 8, hy + 1, 1, p.s)
    bone(g, hx + 2, hy + 4, hx + 11, hy + 4 + 20 * L, 3, p)
    oval(g, hx + 12, hy + 5 + 20 * L, 6, 2, p.c)
    bone(g, hx - 4, hy + 4, hx - 10, hy + 18 * L, 2, p)
    // Pata lejana (en sombra) y pata cercana: fémur, tibia, metatarso y dedos.
    const knee: Pt = [hx + 12 * L, hy + 20 * L]
    const ankle: Pt = [hx + 2, BASE_Y - 7]
    bone(g, hx + 6, hy + 4, knee[0] + 6, knee[1], 4, { ...p, c: p.s })
    bone(g, knee[0] + 6, knee[1], ankle[0] + 7, ankle[1], 3, { ...p, c: p.s })
    stroke(g, ankle[0] + 7, ankle[1], ankle[0] + 12, BASE_Y, 2, p.s)
    stroke(g, ankle[0] + 12, BASE_Y, ankle[0] + 21, BASE_Y, 1, p.s)
    bone(g, hx, hy + 3, knee[0], knee[1], 6, p)
    bone(g, knee[0], knee[1], ankle[0], ankle[1], 5, p)
    stroke(g, knee[0] - 3, knee[1] + 2, ankle[0] - 3, ankle[1] - 2, 1, p.c)
    bone(g, ankle[0], ankle[1], ankle[0] + 5, BASE_Y - 1, 3, p)
    for (const d of [0, 3, 6]) stroke(g, ankle[0] + 5, BASE_Y - 1, ankle[0] + 12 + d, BASE_Y + 1 - (d === 3 ? 1 : 0), 2, p.c)
    // Brazos.
    const [sx, sy] = along(o.back, 0.97)
    if (o.arm === 'tiny') {
      bone(g, sx + 2, sy + 8, sx + 7, sy + 15, 2, p)
      bone(g, sx + 7, sy + 15, sx + 13, sy + 13, 2, p)
      px(g, sx + 14, sy + 12, p.c)
      px(g, sx + 14, sy + 14, p.c)
    } else {
      const reach = o.arm === 'claw' ? 1.25 : 1
      bone(g, sx + 2, sy + 8, sx + 8, sy + 8 + 12 * reach, 3, p)
      bone(g, sx + 8, sy + 8 + 12 * reach, sx + 18, sy + 6 + 18 * reach, 2, p)
      for (let k = 0; k < 3; k++) stroke(g, sx + 18, sy + 6 + 18 * reach, sx + 22 + k, sy + 8 + 18 * reach + k * 2, 1, p.c)
      if (o.arm === 'claw') tri(g, sx + 17, sy + 7 + 18 * reach, sx + 21, sy + 6 + 18 * reach, sx + 22, sy + 13 + 18 * reach, p.c)
    }
  } else {
    skull(g, o.skull, p)
  }
}

function sauropod(g: Ctx2D, piece: Piece, p: Pal): void {
  const hip: Pt = [90, 36]
  const sh: Pt = [138, 33]
  if (piece === 'tail') {
    chain(g, [[86, 36], [58, 42], [30, 54], [4, 64]], { n: 20, r0: 5, r1: 1, sp0: 5, sp1: 1, chev: 5 }, p)
  } else if (piece === 'spine') {
    chain(g, [[88, 34], [114, 29], [138, 32]], { n: 9, r0: 5, r1: 5, sp0: 6, sp1: 4 }, p)
    // Cuello larguísimo con vértebras alargadas.
    chain(g, [[140, 31], [166, 24], [192, 16], [208, 13]], { n: 13, r0: 4, r1: 2, sp0: 2, sp1: 1, long: true }, p)
  } else if (piece === 'ribs') {
    for (let i = 0; i < 9; i++) {
      const t = i / 8
      rib(g, 96 + i * 5, 33 + Math.sin(t * Math.PI) * -2, 22 + Math.sin(t * Math.PI) * 9, -5, 2, p)
    }
    bone(g, sh[0] - 4, sh[1] - 2, sh[0] + 6, sh[1] + 14, 4, p)
  } else if (piece === 'limbs') {
    oval(g, hip[0], hip[1], 12, 6, p.c)
    stroke(g, hip[0] - 9, hip[1] + 2, hip[0] + 10, hip[1] + 2, 1, p.s)
    // Patas columnares: lejanas en sombra, cercanas en hueso; pies con dedos cortos.
    for (const [x, y, far] of [[hip[0] + 7, hip[1] + 3, 1], [sh[0] + 7, sh[1] + 6, 1], [hip[0], hip[1] + 3, 0], [sh[0], sh[1] + 6, 0]] as const) {
      const q = far ? { ...p, c: p.s } : p
      const kx = x + (far ? 1 : 2)
      const ky = y + (BASE_Y - y) * 0.48
      bone(g, x, y, kx, ky, far ? 5 : 7, q)
      bone(g, kx, ky, x - 1, BASE_Y - 4, far ? 4 : 6, q)
      fill(g, x - 6, BASE_Y - 3, 11, 3, q.c)
      for (let d = 0; d < 4; d++) px(g, x - 5 + d * 3, BASE_Y, q.s)
    }
  } else {
    // Cráneo pequeño y alto, con la abertura nasal sobre los ojos y dientes en lápiz.
    poly(g, [[206, 10], [214, 5], [224, 7], [232, 13], [231, 18], [212, 19], [206, 16]], p.c)
    oval(g, 216, 6, 3, 2, p.c)
    oval(g, 216, 7, 2, 1, p.hole)
    oval(g, 211, 12, 2, 2, p.hole)
    oval(g, 222, 13, 3, 1, p.hole)
    for (let x = 220; x <= 230; x += 2) stroke(g, x, 17, x, 20, 1, p.tooth)
  }
}

function pterosaur(g: Ctx2D, piece: Piece, p: Pal): void {
  // Montaje de museo en pie: alas plegadas, cuello de jirafa y pico descomunal.
  if (piece === 'tail') {
    chain(g, [[78, 50], [70, 54], [64, 56]], { n: 4, r0: 2, r1: 1, sp0: 1, sp1: 0 }, p)
    // Pelvis.
    oval(g, 82, 50, 6, 3, p.c)
    stroke(g, 77, 51, 87, 51, 1, p.s)
  } else if (piece === 'spine') {
    chain(g, [[78, 48], [92, 44], [102, 40]], { n: 5, r0: 3, r1: 3, sp0: 2, sp1: 2 }, p)
    chain(g, [[102, 40], [114, 30], [124, 21], [128, 17]], { n: 7, r0: 3, r1: 2, sp0: 0, sp1: 0, long: true }, p)
  } else if (piece === 'ribs') {
    for (let i = 0; i < 5; i++) rib(g, 82 + i * 4, 46 - i, 12 - Math.abs(i - 2), -3, 2, p)
    bone(g, 96, 41, 104, 50, 3, p)
  } else if (piece === 'limbs') {
    // Patas traseras (la lejana en sombra).
    bone(g, 86, 53, 92, 64, 3, { ...p, c: p.s })
    bone(g, 92, 64, 88, BASE_Y - 5, 2, { ...p, c: p.s })
    stroke(g, 88, BASE_Y - 5, 95, BASE_Y, 2, p.s)
    bone(g, 82, 52, 88, 65, 4, p)
    bone(g, 88, 65, 82, BASE_Y - 5, 3, p)
    stroke(g, 82, BASE_Y - 5, 90, BASE_Y, 2, p.c)
    // Ala plegada: húmero, cúbito, metacarpo y el larguísimo dedo alar apuntando hacia atrás.
    bone(g, 104, 46, 112, 60, 5, p)
    bone(g, 112, 60, 116, 76, 4, p)
    bone(g, 116, 76, 120, BASE_Y - 1, 3, p)
    stroke(g, 120, BASE_Y - 1, 128, BASE_Y, 2, p.c)
    stroke(g, 116, 76, 92, 36, 3, p.c)
    stroke(g, 92, 36, 56, 18, 2, p.c)
    stroke(g, 56, 18, 34, 12, 1, p.c)
    for (const [x, y] of [[92, 36], [56, 18]] as const) oval(g, x, y, 2, 2, p.c)
    stroke(g, 115, 77, 93, 39, 1, p.s)
  } else {
    // Cráneo con cresta y pico larguísimo.
    poly(g, [[124, 15], [132, 11], [140, 13], [210, 31], [140, 23], [128, 21]], p.c)
    poly(g, [[132, 22], [206, 31], [140, 26]], p.s)
    stroke(g, 128, 13, 118, 6, 2, p.c)
    stroke(g, 132, 12, 124, 5, 1, p.c)
    oval(g, 134, 16, 2, 2, p.hole)
    oval(g, 146, 18, 4, 1, p.hole)
  }
}

function marine(g: Ctx2D, piece: Piece, p: Pal): void {
  if (piece === 'skull') {
    poly(g, [[170, 38], [184, 31], [204, 31], [228, 37], [230, 42], [186, 45], [172, 44]], p.c)
    poly(g, [[174, 44], [228, 42], [224, 48], [196, 52], [178, 50]], p.c)
    oval(g, 188, 36, 4, 3, p.hole)
    oval(g, 206, 35, 7, 1, p.hole)
    oval(g, 176, 39, 2, 3, p.hole)
    oval(g, 194, 48, 5, 1, p.hole)
    teeth(g, 186, 226, 43, 3, 4, 1, p)
    teeth(g, 190, 222, 45, 4, -3, -1, p)
    // Dientes del paladar (pterigoideos), un rasgo propio del mosasaurio.
    teeth(g, 180, 188, 40, 3, 2, 1, p)
  } else if (piece === 'spine') {
    chain(g, [[170, 42], [140, 40], [110, 42], [92, 44]], { n: 16, r0: 4, r1: 4, sp0: 4, sp1: 4 }, p)
  } else if (piece === 'ribs') {
    for (let i = 0; i < 11; i++) {
      const t = i / 10
      rib(g, 98 + i * 6.5, 43 - Math.sin(t * Math.PI) * 1, 14 + Math.sin(t * Math.PI) * 8, -3, 2, p)
    }
  } else if (piece === 'limbs') {
    // Aletas: húmero corto y un abanico de falanges.
    for (const [x, y, sc, far] of [[158, 46, 1, 1], [104, 47, 0.8, 1], [152, 46, 1, 0], [98, 47, 0.8, 0]] as const) {
      const q = far ? { ...p, c: p.s } : p
      bone(g, x, y, x + 4 * sc, y + 7 * sc, 5, q)
      for (let d = 0; d < 4; d++) {
        const ex = x - 8 * sc + d * 5 * sc
        const ey = y + 26 * sc - Math.abs(d - 1.5) * 3
        for (let k = 1; k <= 4; k++) {
          const t = k / 4
          oval(g, x + 4 * sc + (ex - x - 4 * sc) * t, y + 7 * sc + (ey - y - 7 * sc) * t, 1.5, 1.5, q.c)
        }
      }
    }
  } else {
    chain(g, [[92, 44], [60, 46], [34, 50], [18, 60]], { n: 22, r0: 4, r1: 1, sp0: 4, sp1: 6, chev: 6 }, p)
    // Contorno de la aleta caudal en media luna (impresión en la roca).
    stroke(g, 34, 50, 10, 36, 1, p.s)
    stroke(g, 10, 36, 20, 50, 1, p.s)
    stroke(g, 18, 60, 8, 70, 1, p.s)
  }
}

type Piece = (typeof SKELETON_PIECES)[number]

/** Pata de cuadrúpedo: dos huesos, tobillo y pie corto con dedos. `bend` lleva la rodilla hacia delante. */
function quadLeg(g: Ctx2D, x: number, y: number, bend: number, w: number, foot: number, far: boolean, p: Pal): void {
  const q = far ? { ...p, c: p.s } : p
  const ky = y + (BASE_Y - y) * 0.5
  bone(g, x, y, x + bend, ky, w, q)
  bone(g, x + bend, ky, x - 1, BASE_Y - 4, Math.max(2, w - 1), q)
  stroke(g, x + bend - 2, ky + 1, x - 3, BASE_Y - 5, 1, q.c)
  fill(g, x - Math.round(foot * 0.4), BASE_Y - 3, foot, 2, q.c)
  for (let d = 0; d < 4; d++) fill(g, x - Math.round(foot * 0.4) + 1 + Math.round((d * (foot - 1)) / 4), BASE_Y - 1, 2, 2, q.c)
}

/** (L4·39) Triceratops: gola maciza, tres cuernos, pico y tronco en barril sobre patas robustas. */
function ceratops(g: Ctx2D, piece: Piece, p: Pal): void {
  if (piece === 'tail') {
    chain(g, [[70, 40], [48, 44], [28, 54], [10, 66]], { n: 16, r0: 4, r1: 1, sp0: 6, sp1: 1, chev: 6 }, p)
  } else if (piece === 'spine') {
    chain(g, [[74, 38], [98, 32], [124, 34], [140, 42]], { n: 13, r0: 4, r1: 4, sp0: 9, sp1: 6 }, p)
    // Tendones osificados que tensan el lomo.
    for (const k of [0, 3]) stroke(g, 66, 34 + k, 116, 26 + k, 1, p.s)
    // Vértebras del cuello soldadas (sincervical).
    bone(g, 140, 42, 152, 46, 6, p)
  } else if (piece === 'ribs') {
    for (let i = 0; i < 10; i++) {
      const t = i / 9
      const [x, y] = along([[84, 36], [104, 33], [134, 38]], t)
      rib(g, x, y + 2, 21 + Math.sin(t * Math.PI) * 11, -5, 2, p)
    }
    bone(g, 134, 38, 146, 58, 4, p)
  } else if (piece === 'limbs') {
    oval(g, 76, 38, 14, 5, p.c)
    stroke(g, 64, 40, 88, 40, 1, p.s)
    bone(g, 74, 42, 64, 56, 2, p)
    quadLeg(g, 86, 42, 6, 5, 11, true, p)
    quadLeg(g, 148, 56, -4, 5, 10, true, p)
    quadLeg(g, 78, 42, 7, 7, 13, false, p)
    // Brazo delantero en semiflexión: húmero hacia atrás y antebrazo vertical.
    bone(g, 142, 56, 136, 68, 6, p)
    bone(g, 136, 68, 140, BASE_Y - 4, 5, p)
    fill(g, 135, BASE_Y - 3, 11, 2, p.c)
    for (let d = 0; d < 3; d++) fill(g, 136 + d * 4, BASE_Y - 1, 2, 2, p.c)
  } else {
    // Gola con reborde de huesecillos (epioccipitales).
    poly(g, [[166, 46], [150, 38], [140, 26], [142, 15], [154, 9], [168, 10], [178, 19], [180, 34], [174, 46]], p.c)
    for (const [x, y] of [[149, 38], [142, 32], [138, 25], [140, 17], [146, 11], [155, 8], [164, 8]] as const) tri(g, x - 2, y + 2, x + 2, y - 2, x - 4, y - 3, p.c)
    stroke(g, 148, 14, 164, 40, 1, p.s)
    stroke(g, 156, 9, 170, 38, 1, p.s)
    stroke(g, 146, 24, 160, 42, 1, p.s)
    // Cara, hocico y pico de loro.
    poly(g, [[164, 34], [176, 28], [190, 34], [208, 44], [216, 52], [213, 60], [206, 58], [184, 58], [168, 52]], p.c)
    poly(g, [[170, 54], [186, 58], [206, 60], [211, 63], [200, 66], [180, 64]], p.c)
    oval(g, 180, 38, 3, 3, p.hole)
    oval(g, 174, 47, 1, 3, p.hole)
    oval(g, 204, 48, 4, 3, p.hole)
    stroke(g, 184, 57, 204, 58, 1, p.s)
    for (let x = 184; x <= 198; x += 2) stroke(g, x, 57, x, 60, 1, p.tooth)
    // Cuernos: dos largos sobre los ojos y uno corto en la nariz.
    tri(g, 172, 30, 178, 28, 204, 8, p.s)
    tri(g, 176, 32, 184, 32, 214, 12, p.c)
    tri(g, 200, 41, 207, 44, 210, 32, p.c)
  }
}

/** (L4·39) Dimetrodon: vela de espinas altísimas, cráneo alto con colmillos y andar reptante. */
function sailback(g: Ctx2D, piece: Piece, p: Pal): void {
  const back: readonly Pt[] = [[92, 58], [112, 55], [134, 54], [156, 57]]
  if (piece === 'tail') {
    chain(g, [[90, 59], [64, 63], [36, 72], [8, 80]], { n: 24, r0: 3, r1: 1, sp0: 4, sp1: 1, chev: 4 }, p)
  } else if (piece === 'spine') {
    for (let i = 0; i <= 18; i++) {
      const t = i / 18
      const [x, y] = along(back, t)
      const h = 12 + Math.sin(Math.min(1, t * 1.06) * Math.PI) * 33
      const lean = (t - 0.5) * 16
      stroke(g, x, y - 3, x + lean * 0.5, y - 3 - h * 0.55, 2, p.c)
      stroke(g, x + lean * 0.5, y - 3 - h * 0.55, x + lean, y - 3 - h, 1, p.c)
      px(g, x + lean * 0.5, y - 3 - Math.round(h * 0.5), p.s)
    }
    chain(g, back, { n: 16, r0: 3, r1: 3, sp0: 0, sp1: 0 }, p)
    chain(g, [[156, 57], [166, 54], [172, 52]], { n: 3, r0: 3, r1: 3, sp0: 3, sp1: 2 }, p)
  } else if (piece === 'ribs') {
    for (let i = 0; i < 12; i++) {
      const t = i / 11
      const [x, y] = along(back, 0.04 + t * 0.9)
      rib(g, x, y + 2, 12 + Math.sin(t * Math.PI) * 7, -3, 1, p)
    }
    bone(g, 156, 58, 162, 69, 4, p)
  } else if (piece === 'limbs') {
    oval(g, 92, 60, 8, 4, p.c)
    bone(g, 92, 62, 84, 70, 3, p)
    // Patas abiertas a los lados: codo y rodilla altos, dedos largos.
    for (const [x, y, d, far] of [[100, 62, 1, true], [166, 64, 1, true], [92, 62, -1, false], [158, 64, -1, false]] as const) {
      const q = far ? { ...p, c: p.s } : p
      const ex = x + 11 * (d > 0 ? 0.7 : 1)
      bone(g, x, y, ex, y + 7, far ? 3 : 5, q)
      bone(g, ex, y + 7, ex - 5, BASE_Y - 3, far ? 3 : 4, q)
      for (let k = 0; k < 4; k++) stroke(g, ex - 5, BASE_Y - 2, ex - 2 + k * 3, BASE_Y - (k === 0 ? 1 : 0), 1, q.c)
    }
  } else {
    poly(g, [[170, 50], [176, 40], [186, 36], [200, 40], [214, 47], [218, 53], [214, 57], [196, 57], [174, 59]], p.c)
    poly(g, [[172, 59], [194, 60], [214, 60], [212, 65], [194, 68], [176, 66]], p.c)
    oval(g, 182, 43, 3, 3, p.hole)
    // Una sola ventana tras el ojo: la marca de los sinápsidos.
    oval(g, 176, 51, 2, 3, p.hole)
    oval(g, 212, 49, 2, 1, p.hole)
    stroke(g, 186, 41, 206, 46, 1, p.s)
    oval(g, 184, 63, 4, 1, p.s)
    // Dos medidas de dientes: colmillos delante y pequeños detrás.
    teeth(g, 188, 202, 57, 3, 3, 1, p)
    for (const x of [205, 209]) tri(g, x - 1, 57, x + 2, 57, x, 65, p.tooth)
    teeth(g, 213, 216, 57, 3, 4, 1, p)
    teeth(g, 188, 204, 60, 4, -3, -1, p)
    tri(g, 210, 60, 213, 60, 212, 54, p.tooth)
  }
}

/** (L4·39) Sarcosuchus: hocico larguísimo con bulbo, coraza de osteodermos y cola poderosa. */
function crocodile(g: Ctx2D, piece: Piece, p: Pal): void {
  const back: readonly Pt[] = [[82, 62], [104, 58], [126, 58], [146, 61]]
  if (piece === 'tail') {
    chain(g, [[80, 63], [56, 66], [30, 72], [5, 80]], { n: 22, r0: 4, r1: 1, sp0: 5, sp1: 2, chev: 5 }, p)
    for (let i = 0; i < 9; i++) {
      const [x, y] = along([[78, 57], [54, 60], [30, 67], [12, 74]], i / 8)
      tri(g, x - 3, y + 1, x + 3, y + 1, x - 2, y - 3, p.c)
    }
  } else if (piece === 'spine') {
    chain(g, back, { n: 14, r0: 4, r1: 4, sp0: 2, sp1: 2 }, p)
    chain(g, [[146, 61], [156, 60]], { n: 2, r0: 4, r1: 3, sp0: 2, sp1: 2 }, p)
    // Coraza dorsal: tejas óseas imbricadas.
    for (let i = 0; i <= 13; i++) {
      const [x, y] = along([[80, 54], [104, 50], [126, 50], [150, 54]], i / 13)
      fill(g, x - 3, y, 6, 2, p.c)
      px(g, x - 3, y + 2, p.s)
      px(g, x + 1, y - 1, p.c)
    }
  } else if (piece === 'ribs') {
    for (let i = 0; i < 12; i++) {
      const t = i / 11
      const [x, y] = along(back, 0.06 + t * 0.88)
      rib(g, x, y + 2, 11 + Math.sin(t * Math.PI) * 6, -3, 2, p)
    }
    for (let x = 92; x < 140; x += 5) stroke(g, x, 78, x + 3, 77, 1, p.s)
    bone(g, 144, 60, 150, 71, 3, p)
  } else if (piece === 'limbs') {
    oval(g, 82, 63, 8, 4, p.c)
    for (const [x, y, far] of [[92, 66, true], [152, 68, true], [82, 66, false], [144, 68, false]] as const) {
      const q = far ? { ...p, c: p.s } : p
      bone(g, x, y, x + 9, y + 6, far ? 3 : 5, q)
      bone(g, x + 9, y + 6, x + 4, BASE_Y - 3, far ? 3 : 4, q)
      for (let k = 0; k < 4; k++) stroke(g, x + 4, BASE_Y - 2, x + 7 + k * 3, BASE_Y - (k === 0 ? 1 : 0), 1, q.c)
    }
  } else {
    poly(g, [[156, 58], [160, 49], [172, 46], [182, 51], [204, 57], [226, 57], [231, 62], [204, 65], [160, 66]], p.c)
    poly(g, [[156, 67], [180, 67], [228, 65], [227, 70], [196, 71], [166, 73]], p.c)
    // Bulbo del hocico.
    oval(g, 228, 57, 6, 5, p.c)
    oval(g, 227, 55, 2, 1, p.hole)
    oval(g, 171, 51, 3, 2, p.hole)
    oval(g, 162, 55, 3, 3, p.hole)
    stroke(g, 180, 54, 216, 60, 1, p.s)
    oval(g, 166, 69, 3, 1, p.hole)
    teeth(g, 182, 232, 64, 3, 4, 1, p)
    teeth(g, 184, 228, 66, 4, -3, -1, p)
  }
}

function drawPiece(g: Ctx2D, id: SkeletonId, piece: Piece, p: Pal): void {
  if (id === 'argentinosaurus') sauropod(g, piece, p)
  else if (id === 'quetzalcoatlus') pterosaur(g, piece, p)
  else if (id === 'mosasaurus') marine(g, piece, p)
  else if (id === 'triceratops') ceratops(g, piece, p)
  else if (id === 'dimetrodon') sailback(g, piece, p)
  else if (id === 'sarcosuchus') crocodile(g, piece, p)
  else theropod(g, THERO[id], piece, p)
}

/** Varillas del montaje: x y altura a la que sostienen el esqueleto. */
const RODS: Readonly<Record<SkeletonId, readonly Pt[]>> = {
  trex: [[88, 46], [140, 52], [40, 42]],
  yutyrannus: [[88, 44], [138, 50], [40, 40]],
  spinosaurus: [[84, 54], [134, 54], [40, 56]],
  argentinosaurus: [[118, 34], [178, 24], [44, 50]],
  quetzalcoatlus: [[96, 48], [116, 30]],
  mosasaurus: [[72, 46], [126, 44], [184, 50], [30, 52]],
  triceratops: [[104, 40], [160, 44], [36, 52]],
  dimetrodon: [[112, 58], [146, 58], [44, 70]],
  sarcosuchus: [[104, 62], [166, 66], [44, 70]],
  gigantoraptor: [[88, 44], [122, 44]],
}

// ------------------------------------------------------------------ pasadas de acabado

const INK: readonly [number, number, number] = [0x2a, 0x1d, 0x12]

/** Contorno de tinta + brillo superior a los huesos hallados. */
function finishBones(cv: HTMLCanvasElement): void {
  const g = ctx2d(cv)
  const { width: w, height: h } = cv
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  const a = new Uint8ClampedArray(w * h)
  for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] ?? 0
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (a[y * w + x] ?? 0) > 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (!solid(x, y)) {
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
          d[i] = INK[0]
          d[i + 1] = INK[1]
          d[i + 2] = INK[2]
          d[i + 3] = 255
        }
      } else if (!solid(x, y - 1) && (d[i] ?? 0) > 180) {
        d[i] = 255
        d[i + 1] = 250
        d[i + 2] = 236
      }
    }
  }
  g.putImageData(img, 0, 0)
}

/** Borde punteado alrededor de las piezas que faltan («hueco por rellenar»). */
function dotGhosts(cv: HTMLCanvasElement): void {
  const g = ctx2d(cv)
  const { width: w, height: h } = cv
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  const a = new Uint8ClampedArray(w * h)
  for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3] ?? 0
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (a[y * w + x] ?? 0) > 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y) || (x + y) % 3 !== 0) continue
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        const i = (y * w + x) * 4
        d[i] = 0x7a
        d[i + 1] = 0x6e
        d[i + 2] = 0x62
        d[i + 3] = 255
      }
    }
  }
  g.putImageData(img, 0, 0)
}

function backdrop(g: Ctx2D): void {
  // Marco de madera, fondo de vitrina con foco y pedestal.
  fill(g, 0, 0, PLATE_W, PLATE_H, '#3b2412')
  fill(g, 1, 1, PLATE_W - 2, PLATE_H - 2, '#5c3a1c')
  for (let y = 3; y < PLATE_H - 3; y++) {
    const t = (y - 3) / (PLATE_H - 6)
    const r = Math.round(0x22 - t * 10)
    const gg = Math.round(0x2c - t * 12)
    const b = Math.round(0x30 - t * 12)
    fill(g, 3, y, PLATE_W - 6, 1, `rgb(${r},${gg},${b})`)
  }
  for (const [rx, ry, c] of [[104, 34, '#26333a'], [80, 26, '#2a383f'], [52, 18, '#2e3e45']] as const) oval(g, PLATE_W / 2, 36, rx, ry, c)
  fill(g, 3, 3, PLATE_W - 6, 1, '#1a2226')
  fill(g, 6, BASE_Y + 1, PLATE_W - 12, 6, '#2b2522')
  fill(g, 6, BASE_Y + 1, PLATE_W - 12, 1, '#57504a')
  fill(g, 6, BASE_Y + 6, PLATE_W - 12, 1, '#1c1917')
}

function rods(g: Ctx2D, id: SkeletonId): void {
  for (const [x, y] of RODS[id]) {
    fill(g, x - 1, y, 2, BASE_Y + 1 - y, '#4b5563')
    fill(g, x - 1, y, 1, BASE_Y + 1 - y, '#94a3b8')
    fill(g, x - 4, y - 1, 8, 2, '#64748b')
    fill(g, x - 4, BASE_Y, 8, 2, '#374151')
  }
}

/** Placa de exhibición del esqueleto con las piezas halladas (`mask`). */
export function skeletonPlate(id: SkeletonId, mask: number): HTMLCanvasElement {
  const cv = createCanvas(PLATE_W, PLATE_H)
  const g = ctx2d(cv)
  backdrop(g)
  rods(g, id)
  const ghosts = createCanvas(PLATE_W, PLATE_H)
  const bones = createCanvas(PLATE_W, PLATE_H)
  const gg = ctx2d(ghosts)
  const bg = ctx2d(bones)
  for (let i = 0; i < SKELETON_PIECES.length; i++) {
    const p = SKELETON_PIECES[i] ?? 'skull'
    if (mask & (1 << i)) drawPiece(bg, id, p, FOUND)
    else drawPiece(gg, id, p, MISSING)
  }
  dotGhosts(ghosts)
  finishBones(bones)
  g.drawImage(ghosts, 0, 0)
  g.drawImage(bones, 0, 0)
  if (mask === (1 << SKELETON_PIECES.length) - 1) {
    // Placa dorada grabada.
    const x = PLATE_W / 2 - 22
    fill(g, x - 1, BASE_Y + 1, 46, 8, '#78350f')
    fill(g, x, BASE_Y + 2, 44, 6, '#f59e0b')
    fill(g, x, BASE_Y + 2, 44, 1, '#fde68a')
    for (let k = 0; k < 9; k++) fill(g, x + 4 + k * 4, BASE_Y + 5, 3, 1, '#b45309')
  }
  return cv
}

/**
 * (L3·17) Esqueleto completo montado sin vitrina (fondo transparente), para el Museo del Parque:
 * con sus varillas de acero (`rods`) o solo los huesos (para las ventanas pequeñas).
 */
export function skeletonMount(id: SkeletonId, withRods: boolean): HTMLCanvasElement {
  const cv = createCanvas(PLATE_W, PLATE_H)
  const g = ctx2d(cv)
  if (withRods) rods(g, id)
  const bones = createCanvas(PLATE_W, PLATE_H)
  const bg = ctx2d(bones)
  for (const p of SKELETON_PIECES) drawPiece(bg, id, p, FOUND)
  finishBones(bones)
  g.drawImage(bones, 0, 0)
  return cv
}

// ------------------------------------------------------------------ inclusiones

const DARK = 'rgba(58,22,4,0.88)'
const MID = 'rgba(92,40,8,0.85)'

function legs(g: Ctx2D, x: number, y: number, pairs: readonly (readonly [number, number, number, number])[], c: string): void {
  // Cada pata: codo (dx1, dy1) y punta (dx2, dy2), reflejada a ambos lados.
  for (const [ex, ey, tx, ty] of pairs) {
    for (const s of [-1, 1]) {
      stroke(g, x, y, x + ex * s, y + ey, 1, c)
      stroke(g, x + ex * s, y + ey, x + tx * s, y + ty, 1, c)
    }
  }
}

function organism(g: Ctx2D, id: InclusionId): void {
  switch (id) {
    case 'scorpion': {
      legs(g, 28, 38, [[6, -5, 9, -2], [7, -2, 10, 2], [7, 1, 9, 6], [6, 4, 7, 9]], DARK)
      oval(g, 26, 38, 5, 4, DARK)
      for (let i = 0; i < 3; i++) oval(g, 32 + i * 3, 38 - i, 3, 3, DARK)
      for (const [x, y] of [[41, 33], [43, 28], [42, 23], [39, 19]] as const) oval(g, x, y, 2, 2, DARK)
      tri(g, 36, 18, 39, 15, 35, 22, DARK)
      bone(g, 22, 36, 15, 31, 2, { c: DARK, s: DARK, hole: DARK, tooth: DARK })
      bone(g, 22, 40, 15, 45, 2, { c: DARK, s: DARK, hole: DARK, tooth: DARK })
      for (const [x, y] of [[12, 30], [12, 46]] as const) {
        oval(g, x, y, 3, 2, DARK)
        px(g, x - 3, y + (y < 38 ? -1 : 1), DARK)
      }
      break
    }
    case 'dragonfly': {
      for (const [x, y, r] of [[21, 26, 11], [43, 26, 11], [22, 33, 10], [42, 33, 10]] as const) {
        oval(g, x, y, r, 3, 'rgba(255,246,214,0.38)')
        stroke(g, x - r + 2, y, x + r - 2, y, 1, 'rgba(120,60,10,0.6)')
        for (let k = -r + 4; k < r - 2; k += 3) stroke(g, x + k, y - 2, x + k + 1, y + 2, 1, 'rgba(120,60,10,0.35)')
      }
      stroke(g, 32, 22, 32, 54, 2, DARK)
      for (let y = 34; y < 54; y += 3) px(g, 33, y, MID)
      oval(g, 32, 24, 3, 3, DARK)
      oval(g, 29, 18, 3, 3, MID)
      oval(g, 35, 18, 3, 3, MID)
      break
    }
    case 'feather': {
      stroke(g, 20, 54, 44, 12, 2, DARK)
      for (let i = 0; i < 12; i++) {
        const t = i / 12
        const x = 22 + 21 * t
        const y = 50 - 37 * t
        const w = 9 * Math.sin(t * Math.PI * 0.9 + 0.3)
        stroke(g, x, y, x - w, y - w * 0.4, 1, MID)
        stroke(g, x, y, x + w * 0.5, y + w * 0.9, 1, MID)
      }
      for (let k = 0; k < 4; k++) stroke(g, 21, 52 - k * 2, 16 - k, 50 - k * 3, 1, 'rgba(92,40,8,0.5)')
      break
    }
    case 'fern': {
      const stem = '#3f6212'
      stroke(g, 32, 56, 31, 12, 2, stem)
      for (let i = 0; i < 8; i++) {
        const y = 50 - i * 5
        const w = 11 - i * 1.1
        for (const s of [-1, 1]) {
          stroke(g, 32, y, 32 + w * s, y - 3, 2, '#4d7c0f')
          px(g, Math.round(32 + w * s), y - 4, '#a3e635')
        }
      }
      for (const [x, y] of [[24, 24], [41, 40], [36, 18], [22, 44]] as const) px(g, x, y, '#ffffff')
      break
    }
    case 'ammonite': {
      oval(g, 32, 34, 16, 16, '#facc15')
      oval(g, 31, 33, 14, 14, '#fde047')
      let x0 = 32
      let y0 = 34
      for (let i = 1; i <= 60; i++) {
        const a = i * 0.21
        const r = 1 + i * 0.24
        const x = 32 + Math.cos(a) * r
        const y = 34 + Math.sin(a) * r
        stroke(g, x0, y0, x, y, 1, '#a16207')
        if (i % 5 === 0) stroke(g, x, y, 32 + Math.cos(a) * (r - 3), 34 + Math.sin(a) * (r - 3), 1, '#ca8a04')
        x0 = x
        y0 = y
      }
      oval(g, 26, 27, 4, 2, '#fef9c3')
      break
    }
    case 'spider': {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2
        stroke(g, 32, 34, 32 + Math.cos(a) * 24, 34 + Math.sin(a) * 22, 1, 'rgba(255,248,225,0.35)')
      }
      for (const r of [8, 14, 20]) for (let k = 0; k < 8; k++) {
        const a0 = (k / 8) * Math.PI * 2
        const a1 = ((k + 1) / 8) * Math.PI * 2
        stroke(g, 32 + Math.cos(a0) * r, 34 + Math.sin(a0) * r * 0.9, 32 + Math.cos(a1) * r, 34 + Math.sin(a1) * r * 0.9, 1, 'rgba(255,248,225,0.3)')
      }
      legs(g, 32, 31, [[8, -7, 13, -2], [10, -2, 15, 2], [9, 2, 14, 8], [7, 6, 10, 13]], DARK)
      oval(g, 32, 30, 4, 4, DARK)
      oval(g, 32, 39, 6, 7, DARK)
      px(g, 31, 36, '#b45309')
      px(g, 33, 40, '#b45309')
      break
    }
    case 'beetle': {
      legs(g, 32, 34, [[8, -4, 11, -9], [9, 0, 13, 2], [8, 5, 11, 12]], DARK)
      stroke(g, 30, 18, 24, 11, 1, DARK)
      stroke(g, 34, 18, 40, 11, 1, DARK)
      oval(g, 32, 20, 3, 2, DARK)
      oval(g, 32, 25, 6, 3, '#14532d')
      oval(g, 29, 36, 5, 10, '#166534')
      oval(g, 35, 36, 5, 10, '#166534')
      stroke(g, 32, 27, 32, 46, 1, '#052e16')
      stroke(g, 28, 30, 28, 40, 1, '#4ade80')
      stroke(g, 34, 30, 34, 38, 1, '#22c55e')
      break
    }
    case 'gecko': {
      const c = 'rgba(77,124,15,0.92)'
      oval(g, 32, 34, 4, 9, c)
      oval(g, 32, 22, 4, 4, c)
      let x0 = 32
      let y0 = 42
      for (let i = 1; i <= 10; i++) {
        const a = i * 0.45
        const x = 32 + Math.sin(a) * (9 - i * 0.4)
        const y = 42 + i * 1.3 - Math.max(0, i - 6) * 2
        stroke(g, x0, y0, x, y, Math.max(1, 3 - Math.floor(i / 4)), c)
        x0 = x
        y0 = y
      }
      legs(g, 32, 29, [[6, -2, 9, -6]], c)
      legs(g, 32, 39, [[6, 2, 9, 6]], c)
      for (const [x, y] of [[23, 23], [41, 23], [23, 45], [41, 45]] as const) oval(g, x, y, 2, 1, c)
      px(g, 30, 21, '#fde047')
      px(g, 34, 21, '#fde047')
      for (const [x, y] of [[31, 31], [33, 35], [31, 38]] as const) px(g, x, y, '#a3e635')
      break
    }
    case 'orchid': {
      stroke(g, 32, 56, 31, 42, 2, '#3f6212')
      oval(g, 25, 50, 6, 2, '#4d7c0f')
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * Math.PI * 2
        oval(g, 32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9, 5, 5, '#be185d')
        oval(g, 32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9, 2, 2, '#f472b6')
      }
      oval(g, 32, 37, 4, 3, '#9d174d')
      oval(g, 32, 31, 2, 3, '#fde68a')
      break
    }
    case 'seedpod': {
      stroke(g, 34, 14, 31, 22, 2, '#4d7c0f')
      oval(g, 32, 36, 9, 15, '#7c2d12')
      oval(g, 32, 36, 5, 12, '#451a03')
      for (let k = 0; k < 6; k++) oval(g, 32 + (k % 2 ? 2 : -2), 27 + k * 3.6, 2, 2, '#fde68a')
      stroke(g, 24, 26, 24, 46, 1, '#9a3412')
      break
    }
    case 'millipede': {
      stroke(g, 10, 22, 6, 16, 1, DARK)
      stroke(g, 10, 22, 8, 15, 1, DARK)
      for (let i = 0; i < 15; i++) {
        const x = 10 + i * 3
        const y = 24 + Math.sin(i * 0.5) * 6 + i * 0.8
        stroke(g, x, y - 3, x - 1, y - 6, 1, MID)
        stroke(g, x, y + 3, x - 1, y + 6, 1, MID)
        oval(g, x, y, 2, 3, DARK)
      }
      break
    }
    case 'cricket': {
      stroke(g, 20, 26, 6, 10, 1, DARK)
      stroke(g, 20, 27, 8, 8, 1, DARK)
      oval(g, 22, 30, 4, 4, DARK)
      oval(g, 32, 33, 9, 5, DARK)
      for (let k = 0; k < 4; k++) stroke(g, 27 + k * 3, 30, 29 + k * 3, 36, 1, '#b45309')
      bone(g, 38, 33, 48, 22, 3, { c: DARK, s: DARK, hole: DARK, tooth: DARK })
      stroke(g, 48, 22, 52, 44, 1, DARK)
      legs(g, 28, 36, [[2, 6, 5, 11]], DARK)
      break
    }
    // ------------------------------------------------------------ (L4·59) ocho inclusiones más
    case 'queen_ant': {
      // Alas largas plegadas en V, cintura fina y abdomen hinchado con bandas.
      for (const s of [-1, 1] as const) for (let k = 0; k < 5; k++) {
        stroke(g, 32, 29, 32 + s * (10 + k * 2.4), 49 - k * 3.4, 2, 'rgba(255,246,214,0.3)')
        if (k % 2 === 0) stroke(g, 32, 29, 32 + s * (10 + k * 2.4), 49 - k * 3.4, 1, 'rgba(120,60,10,0.45)')
      }
      legs(g, 32, 28, [[8, -7, 13, -4], [10, 0, 16, 5], [8, 6, 13, 15]], DARK)
      oval(g, 32, 43, 7, 10, DARK)
      for (let k = 0; k < 4; k++) stroke(g, 27, 38 + k * 4, 37, 38 + k * 4, 1, '#9a4a10')
      oval(g, 32, 31, 2, 2, DARK)
      oval(g, 32, 27, 4, 4, DARK)
      oval(g, 32, 19, 5, 4, DARK)
      for (const s of [-1, 1] as const) {
        stroke(g, 32 + s * 3, 16, 32 + s * 8, 11, 1, DARK)
        stroke(g, 32 + s * 8, 11, 32 + s * 13, 14, 1, DARK)
        stroke(g, 32 + s * 2, 22, 32 + s * 1, 25, 1, DARK)
        px(g, 32 + s * 3, 18, '#fbbf24')
      }
      break
    }
    case 'butterfly': {
      for (const s of [-1, 1] as const) {
        // Alas delanteras anchas y traseras redondeadas, con su banda y su ocelo.
        for (let k = 0; k < 9; k++) stroke(g, 32 + s * 2, 27, 32 + s * (20 - k * 0.7), 14 + k * 2.4, 2, k < 2 ? '#7c2d12' : k < 6 ? '#ea580c' : '#c2410c')
        oval(g, 32 + s * 11, 42, 8, 8, '#9a3412')
        oval(g, 32 + s * 11, 42, 6, 6, '#f97316')
        oval(g, 32 + s * 13, 44, 2.5, 2.5, '#1e1b4b')
        px(g, 32 + s * 13, 43, '#e0e7ff')
        oval(g, 32 + s * 16, 20, 3, 2.5, '#431407')
        px(g, 32 + s * 16, 19, '#fef3c7')
        for (let k = 0; k < 4; k++) px(g, Math.round(32 + s * (20 - k * 1.3)), 17 + k * 5, '#fef3c7')
        stroke(g, 32 + s * 1, 20, 32 + s * 7, 9, 1, DARK)
        oval(g, 32 + s * 7, 9, 1, 1, DARK)
      }
      stroke(g, 32, 22, 32, 46, 3, DARK)
      oval(g, 32, 21, 2, 2, DARK)
      break
    }
    case 'iridescent_scale': {
      // Una escama en abanico con anillos de crecimiento que viran de verde a violeta.
      const hue = ['#4c1d95', '#6d28d9', '#7c3aed', '#2563eb', '#0891b2', '#0d9488', '#16a34a', '#84cc16'] as const
      hue.forEach((c, k) => oval(g, 32, 33 + k * 1.2, 17 - k * 2, 18 - k * 2.1, c))
      for (let k = -4; k <= 4; k++) stroke(g, 32, 52, 32 + k * 4, 17 + Math.abs(k) * 2.2, 1, 'rgba(255,255,255,0.16)')
      stroke(g, 20, 27, 27, 18, 2, 'rgba(236,254,255,0.75)')
      stroke(g, 22, 31, 25, 26, 1, 'rgba(236,254,255,0.6)')
      oval(g, 32, 51, 4, 2, '#3b0764')
      for (const [x, y] of [[41, 24], [43, 36], [27, 42]] as const) px(g, x, y, '#fdf4ff')
      break
    }
    case 'cretaceous_flower': {
      stroke(g, 32, 57, 32, 40, 2, '#4d7c0f')
      stroke(g, 32, 50, 24, 45, 1, '#4d7c0f')
      oval(g, 22, 44, 4, 2, '#65a30d')
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * Math.PI * 2
        const x = 32 + Math.cos(a) * 11
        const y = 29 + Math.sin(a) * 11
        oval(g, x, y, 6, 6, '#a8a29e')
        oval(g, x, y, 5, 5, '#fafaf9')
        stroke(g, 32, 29, x + Math.cos(a) * 3, y + Math.sin(a) * 3, 1, '#fbcfe8')
      }
      oval(g, 32, 29, 5, 5, '#ca8a04')
      oval(g, 32, 29, 3, 3, '#fde047')
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2
        stroke(g, 32 + Math.cos(a) * 4, 29 + Math.sin(a) * 4, 32 + Math.cos(a) * 8, 29 + Math.sin(a) * 8, 1, '#a16207')
        px(g, Math.round(32 + Math.cos(a) * 8), Math.round(29 + Math.sin(a) * 8), '#facc15')
      }
      break
    }
    case 'mite': {
      // Diminuto: se ve con la lupa y su regla, y al lado su tamaño real.
      oval(g, 31, 31, 17, 17, 'rgba(255,251,235,0.35)')
      for (let k = 0; k < 44; k++) {
        const a = (k / 44) * Math.PI * 2
        px(g, Math.round(31 + Math.cos(a) * 17), Math.round(31 + Math.sin(a) * 17), 'rgba(92,40,8,0.8)')
      }
      legs(g, 31, 30, [[7, -7, 10, -11], [9, -2, 14, -3], [9, 4, 14, 6], [6, 8, 9, 13]], DARK)
      oval(g, 31, 33, 8, 9, DARK)
      oval(g, 31, 34, 5, 6, '#9a3412')
      oval(g, 31, 24, 4, 3, DARK)
      for (const [x, y] of [[27, 30], [35, 30], [28, 38], [34, 38]] as const) stroke(g, x, y, x + (x < 31 ? -3 : 3), y - 3, 1, 'rgba(58,22,4,0.6)')
      px(g, 29, 23, '#fde68a')
      px(g, 33, 23, '#fde68a')
      stroke(g, 44, 45, 50, 51, 2, 'rgba(92,40,8,0.85)')
      px(g, 24, 52, DARK)
      px(g, 25, 52, DARK)
      break
    }
    case 'moth': {
      for (const s of [-1, 1] as const) {
        // Alas en tejado, grises y velludas, con dos franjas en zigzag.
        for (let k = 0; k < 12; k++) stroke(g, 32 + s * 1, 24 + k * 0.6, 32 + s * (7 + k * 1.5), 48 - k * 0.6, 2, k % 4 === 3 ? '#78716c' : k > 8 ? '#a8a29e' : '#d6d3d1')
        for (let k = 0; k < 6; k++) px(g, Math.round(32 + s * (5 + k * 3)), 38 + (k % 2) * 2, '#44403c')
        for (let k = 0; k < 5; k++) px(g, Math.round(32 + s * (4 + k * 3)), 32 + (k % 2) * 2, '#57534e')
        // Antenas de pluma.
        stroke(g, 32 + s * 2, 18, 32 + s * 10, 10, 1, DARK)
        for (let k = 1; k < 5; k++) stroke(g, 32 + s * (2 + k * 2), 18 - k * 2, 32 + s * (4 + k * 2), 19 - k * 2, 1, MID)
      }
      oval(g, 32, 24, 4, 5, '#a8a29e')
      oval(g, 32, 19, 3, 3, '#78716c')
      stroke(g, 32, 28, 32, 46, 3, '#8a817a')
      for (let y = 31; y < 46; y += 3) px(g, 32, y, '#57534e')
      px(g, 30, 19, '#fbbf24')
      px(g, 34, 19, '#fbbf24')
      for (const [x, y] of [[13, 30], [17, 24], [49, 27], [51, 35], [45, 20], [15, 47], [47, 50]] as const) px(g, x, y, 'rgba(231,229,228,0.85)')
      break
    }
    case 'hatchling_tooth': {
      // Curvo, con la corona esmaltada, la raíz mate y el filo aserrado.
      for (let k = 0; k <= 30; k++) {
        const t = k / 30
        const x = 26 + 15 * t * t
        const y = 16 + 36 * t
        const r = 8.5 * Math.pow(1 - t, 0.75) + 0.6
        oval(g, x, y, r + 1, 2, DARK)
      }
      for (let k = 0; k <= 30; k++) {
        const t = k / 30
        const x = 26 + 15 * t * t
        const y = 16 + 36 * t
        const r = 8.5 * Math.pow(1 - t, 0.75) + 0.6
        oval(g, x, y, r, 1.5, t < 0.24 ? '#b8a07a' : '#f5efe0')
        if (t >= 0.24) stroke(g, x - r * 0.6, y, x - r * 0.2, y, 1, '#ffffff')
        if (t >= 0.24 && k % 3 === 0) px(g, Math.round(x + r + 1), Math.round(y), '#f5efe0')
      }
      stroke(g, 18, 25, 34, 25, 1, '#8a6d45')
      stroke(g, 24, 13, 23, 20, 1, '#8a7350')
      break
    }
    case 'quartz': {
      // Tres prismas hexagonales con su punta y sus caras.
      const shard = (x: number, top: number, base: number, r: number, lean: number): void => {
        for (let y = top; y <= base; y++) {
          const t = Math.min(1, (y - top) / (r * 1.5))
          const cx = x + ((base - y) / (base - top)) * lean
          const w = r * t
          stroke(g, cx - w - 1, y, cx + w + 1, y, 1, 'rgba(70,40,60,0.75)')
          stroke(g, cx - w, y, cx - w * 0.3, y, 1, '#f5f3ff')
          stroke(g, cx - w * 0.3, y, cx + w * 0.45, y, 1, '#ddd6fe')
          stroke(g, cx + w * 0.45, y, cx + w, y, 1, '#a78bfa')
        }
      }
      shard(20, 26, 50, 5, -5)
      shard(45, 30, 50, 5, 5)
      shard(32, 11, 52, 8, 1)
      for (const [x, y] of [[29, 26], [31, 38], [19, 38], [46, 42]] as const) {
        stroke(g, x - 1, y, x + 1, y, 1, '#ffffff')
        stroke(g, x, y - 1, x, y + 1, 1, '#ffffff')
      }
      break
    }
  }
}

/** Gema de ámbar con la inclusión `i` (o matriz de roca si no se halló). */
export function inclusionGem(i: number, found: boolean): HTMLCanvasElement {
  const cv = createCanvas(GEM, GEM)
  const g = ctx2d(cv)
  if (!found) {
    // Matriz de roca rugosa con un destello de ámbar asomando.
    oval(g, 32, 36, 25, 21, '#1c1917')
    oval(g, 27, 26, 15, 12, '#1c1917')
    oval(g, 32, 36, 24, 20, '#57534e')
    oval(g, 27, 26, 14, 11, '#57534e')
    oval(g, 28, 30, 15, 12, '#6b6560')
    oval(g, 24, 24, 6, 4, '#78716c')
    for (const [x, y, r] of [[40, 44, 4], [20, 42, 3], [44, 30, 3]] as const) oval(g, x, y, r, r - 1, '#44403c')
    stroke(g, 30, 22, 36, 34, 1, '#292524')
    stroke(g, 36, 34, 33, 46, 1, '#292524')
    stroke(g, 36, 34, 44, 38, 1, '#292524')
    oval(g, 38, 38, 2, 1, '#d97706')
    px(g, 39, 37, '#fde68a')
    return cv
  }
  // Ámbar pulido: contorno, capas de color de fuera a dentro y núcleo luminoso.
  for (const [x, y, rx, ry] of [[32, 37, 25, 22], [28, 26, 16, 13]] as const) oval(g, x, y, rx + 1, ry + 1, '#4a1d03')
  for (const [x, y, rx, ry] of [[32, 37, 25, 22], [28, 26, 16, 13]] as const) oval(g, x, y, rx, ry, '#8a3b07')
  oval(g, 31, 35, 22, 19, '#b45309')
  oval(g, 29, 31, 18, 16, '#d97706')
  oval(g, 29, 31, 13, 12, '#f59e0b')
  oval(g, 30, 32, 7, 6, '#fbbf24')
  organism(g, INCLUSION_IDS[i] ?? 'fern')
  // Burbujas, motas de resina, reflejo inferior y brillo superior.
  for (const [x, y] of [[44, 26], [18, 40], [41, 48], [24, 50]] as const) {
    oval(g, x, y, 1.5, 1.5, 'rgba(255,240,200,0.55)')
    px(g, x - 1, y - 1, '#fffbeb')
  }
  for (const [x, y] of [[36, 20], [16, 32], [48, 40]] as const) px(g, x, y, 'rgba(60,20,0,0.7)')
  for (let k = 0; k < 14; k++) {
    const a = 0.25 + k * 0.1
    px(g, Math.round(32 + Math.cos(a) * 23), Math.round(37 + Math.sin(a) * 20), '#fcd34d')
  }
  oval(g, 21, 21, 6, 3, 'rgba(255,251,235,0.85)')
  oval(g, 19, 20, 3, 1, '#ffffff')
  px(g, 30, 16, '#fffbeb')
  return cv
}
