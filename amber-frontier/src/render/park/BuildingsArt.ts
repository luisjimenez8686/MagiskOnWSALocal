import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { StallId } from '../../game/park/Sanctuary'
import type { SkeletonId } from '../../game/sanctuary/Lab'
import type { Diet } from '../../game/speciesCatalog'
import type { DayPhase } from '../../game/world/DayNightSystem'
import {
  AMBER, awning, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, lamp, LIT, OAK, pane, PINE, poly, post, rail, roof, STEEL, truss, wall, WHITE,
} from '../art/build'
import { cycad, fernBush, treeFern } from '../art/flora'
import { clump, limb, rock } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone } from '../art/Painter'
import { gradePhase } from '../backgrounds/biomeKit'
import { skeletonMount } from '../LabArt'
import { hash } from '../sprites/dino/Raster'

/**
 * Edificios del Parque. En primer plano (62 px = 1,75 m), el Laboratorio de Incubación; en el paseo del
 * público (16 px por persona), el Centro de Visitantes, la torre, el helipuerto, el Museo y los puestos.
 * Todo comparte materiales —madera, piedra de la isla, vidrio y ámbar— y se hornea por fase del día.
 */
const SHINGLE = ramp('#b8603c', 1, '#4a1c30', '#ffd9a8')
const TEAL = ramp('#2f9f96', 1, '#123a5a', '#d8fff0')
const STONE = ramp('#b3a690', 1, '#38304e', '#fff6e0')
const CREAM = ramp('#efe4cc', 0.8, '#7a6a80', '#fffdf2')
const LEAF = ramp('#5a9a3e')
const LEAF_D = ramp('#3f7f3c')
const FERN = ramp('#6fae3e')
const BARK = ramp('#8a6846')
const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
const RED = ramp('#d8483c', 0.9)
const GREEN = ramp('#3f9a5a', 0.9)
const EGG = ramp('#f2e6cc', 0.8, '#8a7a90', '#ffffff')
const BONE = ramp('#eadfc2', 0.9, '#5a4a5e', '#fffdf0')
const HOT = rgb('#ffd98a')

const isLit = (phase: DayPhase): boolean => phase === 'night' || phase === 'dusk'

/** Hoja de ámbar con la gota: emblema propio del parque. */
export function emblem(p: Painter, cx: number, cy: number, r: number): void {
  p.begin()
  p.area(cx - r, cy - r * 1.4, cx + r + 1, cy + r + 1, (x, y) => {
    const dy = y - cy
    const half = dy > 0 ? Math.sqrt(Math.max(0, r * r - dy * dy)) : r * Math.pow(clamp(1 + dy / (r * 1.4), 0, 1), 0.7)
    if (Math.abs(x - cx) > half) return null
    return tone(AMBER, 0.5 - (x - cx + dy) / (r * 2.4))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  p.put(cx - r * 0.4, cy - r * 0.2, AMBER[6])
}

// ------------------------------------------------------------------ laboratorio (primer plano)

export const LAB_ART_W = 150

/** Laboratorio de Incubación: sala acristalada con el huevo a la vista, invernadero en la cubierta y puerta de 1,9 m. */
export function labArt(phase: DayPhase): HTMLCanvasElement {
  const lit = isLit(phase)
  const p = new Painter(LAB_ART_W, GAME_HEIGHT)
  const G = GROUND_Y + 4
  const top = GROUND_Y - 78
  // Invernadero de la cubierta, con helechos arborescentes dentro.
  const q = new Painter(LAB_ART_W, GAME_HEIGHT)
  treeFern(q, 47, top, 25, FERN, BARK, 3)
  cycad(q, 66, top, 16, LEAF, BARK, 5)
  clump(q, 34, top - 2, 9, 7, LEAF_D, 7, { leaf: 3 })
  dome(p, 50, top, 35, 30, GLASS, { ribs: 6, rings: 3, lit, inside: (x, y) => q.get(x, y) })
  // Cuerpo: zócalo de piedra, tablazón clara y pilares de madera.
  wall(p, 6, top, 142, G - 12, 'siding', CREAM, { size: 5, eave: 5, seed: 4 })
  wall(p, 4, G - 14, 144, G, 'stone', STONE, { size: 7, seed: 9, dirt: 0.4, dirtRamp: LEAF_D })
  // Gran ventanal: dentro, la sala de incubación.
  const wx = 13
  const wy = GROUND_Y - 65
  const ww = 86
  const wh = 53
  p.begin()
  p.rect(wx - 3, wy - 3, ww + 6, wh + 6, tone(OAK, 0))
  p.rect(wx - 3, wy - 3, ww + 6, 1, tone(OAK, 0.6))
  p.rect(wx - 3, wy - 3, 1, wh + 6, tone(OAK, 0.4))
  p.end()
  p.area(wx, wy, wx + ww, wy + wh, (x, y) => {
    const v = (y - wy) / wh
    if (v > 0.84) return tone(ramp('#6a7f94'), 0.35 - (v - 0.84) * 3 + ((x + y) % 11 === 0 ? 0.2 : 0))
    const panel = (x - wx) % 22 === 0 ? -0.35 : 0
    return tone(lit ? ramp('#e8c890') : ramp('#a8c8cc'), 0.35 - v * 0.7 + panel + (y - wy < 3 ? 0.5 : 0))
  })
  // Luminarias, balda de huevos, armario de muestras y pantallas.
  for (const x of [26, 58, 84]) {
    p.begin()
    p.rect(x - 7, wy + 1, 15, 2, rgb('#fffbe0'))
    p.end({ ink: 0.45, shadow: 0 })
  }
  for (const y of [GROUND_Y - 43, GROUND_Y - 27]) {
    p.begin()
    p.rect(15, y, 46, 2, tone(PINE, 0.4))
    p.rect(15, y + 2, 46, 1, tone(PINE, -0.5))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 7
    p.begin()
    p.rect(x, GROUND_Y - 34, 4, 7, tone([TEAL, AMBER, PINK, GREEN][i % 4] ?? TEAL, 0.1))
    p.rect(x, GROUND_Y - 34, 1, 7, tone(GLASS, 0.9))
    p.rect(x + 1, GROUND_Y - 36, 2, 2, tone(WHITE, 0))
    p.end({ ink: 0.5, shadow: 0 })
  }
  p.begin()
  p.rect(16, GROUND_Y - 24, 44, 13, tone(WHITE, -0.05))
  p.rect(16, GROUND_Y - 24, 44, 1, tone(WHITE, 0.7))
  for (const x of [30, 45]) p.rect(x, GROUND_Y - 23, 1, 12, tone(WHITE, -0.6))
  for (const x of [27, 42, 57]) p.rect(x, GROUND_Y - 18, 1, 3, tone(DARK_STEEL, 0))
  p.end({ ink: 0.55, shadow: 0.25 })
  // Pedestal de la incubadora con anillo de calor (el huevo se pinta por frame encima).
  p.begin()
  p.area(62, GROUND_Y - 21, 91, GROUND_Y - 11, (x, y) => {
    const u = (x - 76.5) / 14.5
    const k = y - GROUND_Y + 21
    if (Math.abs(u) > (k < 3 ? 0.92 : 0.72 + k * 0.03)) return null
    if (k === 0) return tone(STEEL, 0.9)
    if (k === 2) return tone(AMBER, 0.5)
    return tone(DARK_STEEL, 0.4 - u * 0.7)
  })
  for (const [x, c] of [[70, '#4adeb0'], [73, '#ffcf5a'], [80, '#ff7a5a']] as const) p.rect(x, GROUND_Y - 16, 2, 2, rgb(c))
  p.end()
  p.glow(76, GROUND_Y - 31, 17, 17, rgb('#ffcf7a'), 0.55)
  // Montantes del ventanal y reflejos.
  for (const x of [wx + 28, wx + 57]) {
    p.rect(x, wy, 2, wh, tone(OAK, 0.2))
    p.rect(x + 1, wy, 1, wh, tone(OAK, -0.4))
  }
  for (let j = 0; j < wh; j++) for (const [o, w] of [[6, 6], [15, 2], [64, 4]] as const) {
    const x = wx + o + Math.round((wh - j) * 0.3)
    for (let i = 0; i < w; i++) if (x + i < wx + ww) p.put(x + i, wy + j, rgb('#ffffff'), 0.16)
  }
  // Jardinera bajo el ventanal.
  p.begin()
  p.rect(9, G - 13, 94, 6, tone(OAK, 0.05))
  p.rect(9, G - 13, 94, 1, tone(OAK, 0.6))
  p.end()
  for (let i = 0; i < 8; i++) clump(p, 15 + i * 12, G - 14, 7, 4, i % 2 ? LEAF : FERN, i + 30, { leaf: 3, ragged: 0.7, dots: i % 3 ? PINK : AMBER, dotAmount: 0.18 })
  // Portal: marquesina de madera, puerta doble con ojos de buey y rótulo con el huevo.
  const dx = 121
  p.begin()
  p.rect(101, GROUND_Y - 78, 41, 78 + 4, tone(PINE, -0.1))
  for (let y = GROUND_Y - 78; y < G; y++) for (let x = 101; x < 142; x++) p.put(x, y, tone(PINE, 0.15 + ((x - 101) % 7 === 0 ? -0.7 : 0) + (p.noise(x * 3, y * 0.3, 5, 3) - 0.5) * 0.7 - (y < GROUND_Y - 72 ? 0.5 : 0)))
  p.end()
  door(p, dx, G, 32, 69, TEAL, { frame: OAK, double: true, kind: 'panel' })
  for (const x of [dx - 8, dx + 8]) {
    p.begin()
    p.area(x - 5, GROUND_Y - 56, x + 6, GROUND_Y - 44, (px, py) => {
      const d = Math.hypot(px - x, py - GROUND_Y + 50)
      return d > 5 ? null : d > 3.7 ? tone(WHITE, (x - px + GROUND_Y - 50 - py) * 0.12) : tone(lit ? LIT : GLASS, 0.3 + (px + py) % 5 * 0.1)
    })
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  for (const x of [dx - 4, dx + 2]) p.rect(x, GROUND_Y - 34, 2, 9, tone(AMBER, x < dx ? 0.5 : 0.1))
  p.begin()
  p.rect(101, GROUND_Y - 1, 40, 5, tone(CONCRETE, 0))
  p.rect(101, GROUND_Y - 1, 40, 1, tone(CONCRETE, 0.7))
  p.end({ ink: 0.5, shadow: 0 })
  // Alero corrido y rótulo.
  roof(p, 0, 148, top - 8, top + 4, 5, 'shingle', SHINGLE, { seed: 7 })
  board(p, dx - 15, top + 6, 31, 11, OAK, AMBER)
  p.begin()
  p.area(dx - 5, top + 7, dx + 6, top + 16, (x, y) => {
    const v = (y - top - 11.5) / 4.6
    const u = (x - dx) / (3.4 + v * 0.7)
    return u * u + v * v > 1 ? null : tone(EGG, 0.4 - u * 0.5 - v * 0.3 - ((x * 3 + y * 5) % 7 === 0 ? 0.5 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  // Enredadera, faroles, antena y helechos al pie.
  clump(p, 8, top + 8, 10, 7, LEAF, 61, { leaf: 3, ragged: 0.8 })
  clump(p, 5, top + 22, 6, 13, LEAF_D, 62, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.12 })
  clump(p, 139, top + 7, 8, 6, LEAF, 63, { leaf: 3, ragged: 0.8 })
  for (const x of [103, 139]) {
    p.begin()
    p.rect(x - 1, GROUND_Y - 52, 4, 6, lit ? rgb('#fff0b0') : tone(GLASS, 0.6))
    p.rect(x - 2, GROUND_Y - 54, 6, 2, tone(DARK_STEEL, 0.3))
    p.rect(x - 2, GROUND_Y - 46, 6, 1, tone(DARK_STEEL, 0))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  post(p, 98, top - 24, top - 7, 1, STEEL)
  p.begin()
  p.area(90, top - 26, 103, top - 16, (x, y) => (Math.hypot((x - 96) / 6, (y - top + 21) / 4.5) < 1 && x - 96 < (y - top + 21) * 0.9 + 3 ? tone(WHITE, 0.6 - (x - 90) * 0.1) : null))
  p.end({ ink: 0.55, shadow: 0 })
  fernBush(p, 6, G + 4, 13, FERN, 71)
  fernBush(p, 146, G + 4, 12, FERN, 72)
  rock(p, 100, G + 4, 8, 7, STONE, 73, { facet: 5, cap: LEAF })
  gradePhase(p, phase)
  if (lit) {
    // Luz interior que sale por el ventanal y los faroles.
    p.glow(wx + ww / 2, wy + wh * 0.55, 52, 34, rgb('#ffd890'), 0.42)
    p.glow(50, top - 10, 32, 24, rgb('#d8ffb0'), 0.3)
    for (const x of [104, 140]) p.glow(x, GROUND_Y - 49, 15, 17, HOT, 0.6)
    p.glow(dx, top + 11, 24, 9, HOT, 0.4)
  }
  return p.canvas()
}

// ------------------------------------------------------------------ paseo del público (16 px)

/** Centro de Visitantes: nave acristalada a dos aguas, alas de madera con tejado y terraza con sombrillas. */
export function visitorCenter(p: Painter, x: number, B: number, lit: boolean): void {
  for (const s of [-1, 1] as const) {
    const a = s < 0 ? x - 62 : x + 20
    wall(p, a, B - 24, a + 42, B, 'plank', PINE, { size: 4, eave: 4, seed: 3 + s })
    wall(p, a, B - 7, a + 42, B, 'stone', STONE, { size: 5, seed: 6 + s })
    for (let i = 0; i < 3; i++) pane(p, a + 5 + i * 12, B - 19, 8, 9, { lit, cols: 2, sill: true, frame: OAK })
    roof(p, a - 4, a + 46, B - 37, B - 22, 7, 'shingle', SHINGLE, { seed: 9 + s })
  }
  // Chimenea de piedra.
  wall(p, x + 34, B - 48, x + 42, B - 33, 'stone', STONE, { size: 4, seed: 12 })
  // Nave central: gran hastial de vidrio con cerchas de madera.
  const apex = B - 58
  poly(p, [[x - 27, B], [x - 27, B - 24], [x, apex + 4], [x + 27, B - 24], [x + 27, B]], (px, y) => {
    const shine = (px + y * 0.7 + 400) % 26
    return tone(lit ? LIT : GLASS, lit ? 0.55 - (y - apex) * 0.012 : -0.2 + (y - apex) * 0.008 + (shine < 5 ? 0.5 : shine > 8 && shine < 10 ? 0.35 : 0))
  })
  // Esqueleto en el vestíbulo, a contraluz.
  for (const [a, b, c, d] of [[x - 17, B - 20, x + 6, B - 23], [x + 6, B - 23, x + 13, B - 31], [x + 13, B - 31, x + 19, B - 31]] as const) p.line(a, b, c, d, 1, tone(BONE, 0.3))
  for (let i = 0; i < 6; i++) p.line(x - 11 + i * 3, B - 21, x - 12 + i * 3, B - 16 + (i % 2), 1, tone(BONE, 0))
  for (const u of [-18, -9, 9, 18]) bar(p, x + u, B, x + u, B - 24 - (27 - Math.abs(u)) * 1.1, 1.4, OAK, { ink: 0, shadow: 0 })
  bar(p, x - 27, B - 24, x + 27, B - 24, 2, OAK, { ink: 0.4, shadow: 0 })
  bar(p, x - 14, B - 39, x + 14, B - 39, 1.4, OAK, { ink: 0, shadow: 0 })
  bar(p, x, apex + 2, x, B - 24, 1.6, OAK, { ink: 0, shadow: 0 })
  bar(p, x - 34, B - 18, x + 2, apex - 2, 3.4, PINE)
  bar(p, x + 34, B - 18, x - 2, apex - 2, 3.4, PINE)
  emblem(p, x, B - 32, 4)
  door(p, x, B, 15, 20, OAK, { frame: PINE, double: true, glass: 0.7, lit })
  awning(p, x - 12, x + 13, B - 25, 5, TEAL, CREAM, { stripe: 4, flare: 2 })
  for (const [sx, r] of [[x - 50, RED], [x + 52, TEAL]] as const) {
    post(p, sx, B - 16, B + 2, 1, WHITE)
    awning(p, sx - 7, sx + 8, B - 19, 4, r, CREAM, { stripe: 3, flare: 1 })
    p.begin()
    p.rect(sx - 4, B - 5, 9, 1, tone(PINE, 0.6))
    p.rect(sx, B - 4, 1, 5, tone(PINE, -0.3))
    p.end({ ink: 0.5, shadow: 0 })
  }
  clump(p, x - 33, B, 7, 5, LEAF, 21, { leaf: 3, dots: PINK, dotAmount: 0.15 })
  clump(p, x + 32, B, 7, 5, LEAF, 22, { leaf: 3, dots: PINK, dotAmount: 0.15 })
  post(p, x - 36, B - 62, B - 34, 1, WHITE)
  awning(p, x - 35, x - 22, B - 62, 7, AMBER, TEAL, { stripe: 13, flare: 0, end: { ink: 0.45, shadow: 0 } })
}

/** Torre de observación: celosía de acero, mirador acristalado de 2,3 m y tejadillo. */
export function tower(p: Painter, x: number, B: number, lit: boolean): void {
  truss(p, x - 9, B - 58, x - 13, B, 4, 5, STEEL, 9)
  truss(p, x + 9, B - 58, x + 13, B, 4, 5, STEEL, 9)
  for (let y = B - 8; y > B - 56; y -= 13) {
    bar(p, x - 11, y, x + 10, y - 12, 1.2, STEEL, { ink: 0.4, shadow: 0 })
    bar(p, x + 11, y, x - 10, y - 12, 1.2, STEEL, { ink: 0.4, shadow: 0 })
  }
  // Ascensor central.
  p.begin()
  p.rect(x - 2, B - 58, 5, 58, tone(GLASS, -0.3))
  p.rect(x - 2, B - 58, 1, 58, tone(GLASS, 0.7))
  p.rect(x - 1, B - 34, 3, 7, tone(AMBER, 0.2))
  p.end({ ink: 0.5, shadow: 0 })
  poly(p, [[x - 13, B - 57], [x + 13, B - 57], [x + 19, B - 64], [x - 19, B - 64]], CONCRETE)
  p.begin()
  p.area(x - 18, B - 78, x + 19, B - 64, (px, y) => {
    if ((px - x + 18) % 7 === 0) return tone(DARK_STEEL, 0.2)
    if (y === B - 65) return tone(DARK_STEEL, 0)
    return tone(lit ? LIT : GLASS, lit ? 0.6 - (y - B + 78) * 0.06 : -0.2 + ((px + y) % 13 < 4 ? 0.6 : 0))
  })
  p.end()
  // Guarda con prismáticos.
  p.rect(x + 4, B - 73, 3, 3, tone(ramp('#c68a56'), 0.2))
  p.rect(x + 3, B - 74, 5, 1, tone(OAK, 0))
  p.rect(x + 3, B - 70, 5, 5, tone(GREEN, 0))
  p.rect(x + 7, B - 72, 2, 1, tone(DARK_STEEL, -0.6))
  rail(p, x - 20, x + 20, B - 68, 4, WHITE, 5, { ink: 0.35, shadow: 0 })
  roof(p, x - 21, x + 21, B - 87, B - 77, 14, 'metal', TEAL, { seed: 3 })
  post(p, x, B - 95, B - 87, 1, STEEL)
  p.rect(x - 1, B - 96, 3, 2, rgb(lit ? '#ff6a4a' : '#c8402c'))
  clump(p, x - 13, B, 7, 5, LEAF, 31, { leaf: 3 })
  clump(p, x + 13, B, 7, 5, LEAF_D, 32, { leaf: 3 })
}

/** Helipuerto elevado con el helicóptero ligero del parque (9 m ≈ 82 px con palas). */
export function heliport(p: Painter, x: number, B: number, lit: boolean): void {
  for (const dx of [-40, -14, 14, 40]) truss(p, x + dx, B - 13, x + dx, B, 4, 4, DARK_STEEL, 6)
  p.begin()
  p.area(x - 50, B - 18, x + 51, B - 12, (px, y) => {
    const k = y - B + 18
    if (k === 0) return tone(CONCRETE, 0.7)
    if (k < 3) return Math.abs(px - x) > 36 ? tone(AMBER, (px + y) % 6 < 3 ? 0.3 : -0.9) : tone(CONCRETE, 0.1)
    return tone(DARK_STEEL, (px - x + 50) % 9 === 0 ? -0.6 : 0)
  })
  p.end()
  for (const dx of [-49, 49]) p.rect(x + dx - 1, B - 21, 3, 3, rgb(lit ? '#6affc8' : '#3f9a7a'))
  const y = B - 34
  // Patines y crucetas.
  bar(p, x - 27, y + 14, x + 10, y + 14, 1.4, DARK_STEEL)
  for (const dx of [-17, 0]) bar(p, x + dx, y + 13, x + dx + 2, y + 6, 1.2, DARK_STEEL, { ink: 0.4, shadow: 0 })
  // Botalón, deriva y rotor de cola.
  poly(p, [[x + 2, y - 6], [x + 40, y - 6], [x + 42, y - 3], [x + 2, y + 4]], (px, yy) => tone(AMBER, 0.3 - (yy - y + 6) * 0.13 - (px > x + 22 && px < x + 26 ? 0.8 : 0)))
  poly(p, [[x + 34, y - 6], [x + 41, y - 17], [x + 46, y - 17], [x + 42, y - 4]], TEAL)
  poly(p, [[x + 26, y - 4], [x + 35, y - 4], [x + 33, y - 1], [x + 24, y - 1]], TEAL)
  p.begin()
  p.rect(x + 42, y - 17, 1, 14, tone(WHITE, 0.4))
  p.end({ ink: 0.4, shadow: 0 })
  // Cabina: burbuja delantera, puerta de altura de visitante y franja turquesa.
  ball(p, x - 11, y - 1, 18, 11, AMBER, { gloss: 0.5 })
  p.begin()
  p.area(x - 30, y - 11, x - 9, y + 5, (px, yy) => {
    const u = (px - x + 12) / 18
    const v = (yy - y + 1) / 10.4
    if (u * u + v * v > 1 || px > x - 15 + (yy - y) * 0.3) return null
    return tone(lit ? LIT : GLASS, 0.1 - v * 0.3 + (Math.abs(px - x + 25 - (yy - y) * 0.4) < 1.6 ? 0.8 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.rect(x - 12, y - 8, 9, 8, tone(lit ? LIT : GLASS, 0.2))
  p.rect(x - 12, y - 8, 3, 3, tone(GLASS, 0.9))
  p.end({ ink: 0.5, shadow: 0 })
  for (let i = -26; i < 6; i++) if (p.has(x + i, y + 4)) p.rect(x + i, y + 3, 1, 2, tone(TEAL, 0.1 - i * 0.012))
  emblem(p, x + 1, y - 2, 2)
  // Mástil, cabeza del rotor y palas.
  post(p, x - 9, y - 18, y - 10, 3, STEEL)
  ball(p, x - 9, y - 18, 4, 2, DARK_STEEL)
  bar(p, x - 50, y - 18, x + 32, y - 20, 1.4, DARK_STEEL)
  p.rect(x - 50, y - 19, 4, 2, tone(AMBER, 0.3))
  p.rect(x + 29, y - 21, 4, 2, tone(AMBER, 0.3))
  // Manga de viento.
  post(p, x + 52, B - 40, B, 1, WHITE)
  awning(p, x + 53, x + 64, B - 40, 4, RED, WHITE, { stripe: 3, flare: 0, end: { ink: 0.45, shadow: 0 } })
}

export const STALL_W = 74
export const STALL_H = 44

/** Puesto de visitantes por nivel (1–5): quiosco de madera que crece con mesas, luces, pizarra y mascota. */
export function stallArt(kind: StallId, level: number): HTMLCanvasElement {
  const p = new Painter(STALL_W, STALL_H)
  const B = STALL_H - 1
  const cafe = kind === 'cafe'
  const main = cafe ? RED : GREEN
  const x0 = 16
  const x1 = 56
  // Trasera en sombra con estantes y dependiente.
  wall(p, x0 + 1, B - 27, x1 - 1, B, 'plank', OAK, { size: 4, l: -0.45, seed: cafe ? 3 : 5 })
  for (const y of [B - 21, B - 16]) for (let x = x0 + 4; x < x1 - 4; x += 4) {
    if (Math.abs(x - 31) < 6) continue
    p.rect(x, y - 2, 2, 3, tone([AMBER, TEAL, CREAM, PINK][(x + y) % 4] ?? AMBER, 0.2))
  }
  p.begin()
  p.rect(29, B - 22, 4, 4, tone(ramp(cafe ? '#c68a56' : '#e0ac7c'), 0.3))
  p.rect(28, B - 24, 6, 2, tone(cafe ? WHITE : OAK, 0.4))
  p.rect(27, B - 18, 8, 6, tone(main, 0.1))
  p.rect(29, B - 17, 4, 5, tone(CREAM, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  for (const x of [x0 + 1, x1 - 2]) post(p, x, B - 30, B, 2, PINE, { kind: 'wood' })
  // Mostrador.
  wall(p, x0 - 1, B - 12, x1 + 1, B, 'plank', PINE, { size: 5, seed: 8 })
  p.begin()
  p.rect(x0 - 3, B - 14, x1 - x0 + 6, 2, tone(PINE, 0.7))
  p.end({ ink: 0.55, shadow: 0.3 })
  if (cafe) {
    // Cafetera, tazas y bollos.
    p.begin()
    p.rect(x1 - 14, B - 22, 9, 8, tone(STEEL, 0.2))
    p.rect(x1 - 14, B - 22, 9, 2, tone(RED, 0.2))
    p.rect(x1 - 12, B - 18, 5, 2, tone(DARK_STEEL, -0.4))
    p.end({ ink: 0.5, shadow: 0.2 })
    for (const x of [20, 25, 38]) {
      p.begin()
      p.rect(x, B - 17, 3, 3, tone(WHITE, 0.5))
      p.end({ ink: 0.45, shadow: 0 })
    }
  } else {
    // Ámbares, un amonites y un cráneo pequeño.
    for (const x of [20, 24, 41]) ball(p, x, B - 16, 1.8, 2, AMBER, { gloss: 0.8, end: { ink: 0.5, shadow: 0 } })
    ball(p, 37, B - 17, 3, 3, BONE, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 2 + Math.hypot(dx, dy) * 3) % 2 ? -0.35 : 0.2), end: { ink: 0.5, shadow: 0 } })
    poly(p, [[46, B - 14], [46, B - 19], [51, B - 20], [55, B - 16], [55, B - 14]], BONE)
    p.rect(48, B - 18, 2, 2, [40, 28, 40])
  }
  awning(p, x0 - 4, x1 + 5, B - 35, 9, main, CREAM, { stripe: 5, flare: 2 })
  board(p, 28, B - 41, 16, 8, OAK, AMBER)
  if (cafe) {
    p.rect(33, B - 38, 5, 3, tone(WHITE, 0.6))
    p.put(38, B - 37, tone(WHITE, 0.2))
    p.put(34, B - 40, tone(WHITE, 0))
    p.put(36, B - 40, tone(WHITE, 0))
  } else ball(p, 36, B - 37, 2.6, 2.4, BONE, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 1.5 + Math.hypot(dx, dy) * 3) % 2 ? -0.5 : 0.2), bare: true })
  if (level >= 2) {
    if (cafe) {
      post(p, 65, B - 22, B, 1, WHITE)
      awning(p, 58, 73, B - 25, 4, AMBER, CREAM, { stripe: 3, flare: 1 })
      p.begin()
      p.rect(60, B - 8, 11, 2, tone(PINE, 0.5))
      p.end({ ink: 0.5, shadow: 0.2 })
      for (const x of [59, 71]) p.rect(x, B - 5, 1, 5, tone(OAK, -0.2))
    } else {
      pane(p, 60, B - 17, 10, 12, { frame: OAK, rows: 2 })
      ball(p, 65, B - 14, 1.6, 1.8, AMBER, { gloss: 1, bare: true })
      crate(p, 59, B, 12, 5, OAK, 4)
    }
  }
  if (level >= 3) for (let i = 0; i < 10; i++) {
    const x = x0 - 2 + i * 4.8
    p.rect(x, B - 25 + (i % 3 === 1 ? 1 : 0), 2, 2, i % 2 ? rgb('#fff0a0') : rgb('#ffc86a'))
  }
  if (level >= 4) {
    if (cafe) {
      poly(p, [[3, B], [5, B - 15], [12, B - 15], [13, B]], ramp('#33443c'), { l: 0.1 })
      for (const [y, w] of [[B - 12, 5], [B - 9, 4], [B - 6, 5]] as const) p.rect(6, y, w, 1, tone(CREAM, 0.4))
    } else {
      // Peluche gigante de un triceratops.
      ball(p, 6, B - 5, 5.5, 5, TEAL)
      ball(p, 10, B - 9, 4, 3.6, TEAL)
      ball(p, 6.5, B - 11, 2.4, 4, PINK, { end: { ink: 0.45, shadow: 0 } })
      p.rect(12, B - 13, 1, 3, tone(CREAM, 0.6))
      p.rect(11, B - 9, 1, 2, [20, 18, 36])
    }
  }
  if (level >= 5) {
    for (const x of [x0 - 5, x1 + 1]) {
      barrel(p, x + 2, B, 6, 5, OAK, { wood: true })
      clump(p, x + 2, B - 6, 5, 4, LEAF, x, { leaf: 3, dots: PINK, dotAmount: 0.2 })
    }
    emblem(p, 36, B - 41, 2)
  }
  return p.canvas()
}

export const MUSEUM_SMALL_W = 150
export const MUSEUM_SMALL_H = 72

/** Fachada del Museo de Esqueletos: pórtico de piedra, cúpula de cobre y dos ventanales con lo ya restaurado. */
export function museumFacadeArt(shown: readonly SkeletonId[], lit: boolean): HTMLCanvasElement {
  const W = MUSEUM_SMALL_W
  const p = new Painter(W, MUSEUM_SMALL_H)
  const B = MUSEUM_SMALL_H - 2
  const cx = W / 2
  const COPPER = ramp('#5fa890', 1, '#1c3a5a', '#e4fff0')
  // Tambor y cúpula.
  wall(p, cx - 21, B - 52, cx + 21, B - 42, 'stone', STONE, { size: 5, seed: 3 })
  for (let i = 0; i < 5; i++) pane(p, cx - 17 + i * 8, B - 50, 4, 6, { lit, arched: true, frame: STONE })
  dome(p, cx, B - 52, 20, 14, COPPER, { ribs: 5, rings: 1, frame: COPPER })
  post(p, cx, B - 71, B - 65, 2, AMBER)
  // Alas con sus ventanales.
  for (const s of [0, 1] as const) {
    const a = s ? W - 54 : 3
    wall(p, a, B - 40, a + 51, B, 'stone', STONE, { size: 6, eave: 3, seed: 7 + s })
    p.begin()
    p.rect(a - 2, B - 43, 55, 4, tone(STONE, 0.5))
    p.rect(a - 2, B - 40, 55, 1, tone(STONE, -0.4))
    p.end({ ink: 0.55, shadow: 0.35 })
    for (let x = a; x < a + 50; x += 7) p.rect(x, B - 46, 4, 3, tone(STONE, 0.3))
    pane(p, a + 6, B - 34, 39, 28, { lit, arched: true, frame: OAK, cols: 3 })
    const id = shown[s]
    if (id) {
      // El esqueleto montado, reducido a su silueta clara dentro del ventanal.
      const src = skeletonMount(id, false)
      const k = Math.min(33 / src.width, 21 / src.height)
      const c = src.getContext('2d')
      const d = c ? c.getImageData(0, 0, src.width, src.height).data : null
      const w = Math.floor(src.width * k)
      const h = Math.floor(src.height * k)
      if (d) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        let n = 0
        let m = 0
        for (let v = Math.floor(j / k); v < (j + 1) / k; v++) for (let u = Math.floor(i / k); u < (i + 1) / k; u++, m++) if ((d[(Math.min(src.height - 1, v) * src.width + Math.min(src.width - 1, u)) * 4 + 3] ?? 0) > 100) n++
        const f = n / Math.max(1, m)
        if (f > 0.2) p.put(a + 25 - w / 2 + i, B - 8 - h + j, tone(lit ? ramp('#6a4a3a') : BONE, f > 0.5 ? 0.5 : -0.1), f > 0.4 ? 1 : 0.7)
      }
    }
    clump(p, a + 6, B, 8, 5, LEAF, 11 + s, { leaf: 3, dots: PINK, dotAmount: 0.12 })
    clump(p, a + 44, B, 8, 5, LEAF_D, 13 + s, { leaf: 3 })
  }
  // Pórtico: columnas, frontón con el amonites y puertas de bronce.
  wall(p, cx - 24, B - 40, cx + 24, B, 'plaster', CREAM, { l: -0.35, seed: 9 })
  door(p, cx, B, 16, 24, ramp('#9a6a3c'), { frame: STONE, double: true, glass: 0.55, lit })
  for (const u of [-21, -13, 13, 21]) post(p, cx + u, B - 40, B, 5, CREAM, { cap: true, bands: 9 })
  p.begin()
  p.rect(cx - 28, B - 45, 57, 5, tone(CREAM, 0.2))
  p.rect(cx - 28, B - 45, 57, 1, tone(CREAM, 0.8))
  p.end({ ink: 0.55, shadow: 0.35 })
  poly(p, [[cx - 30, B - 45], [cx, B - 60], [cx + 30, B - 45]], (x, y) => tone(CREAM, (y - B + 45 > -2 || Math.abs(x - cx) > (y - B + 60) * 1.75 ? 0.6 : -0.15)))
  ball(p, cx, B - 50, 4, 3.8, AMBER, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 1.6 + Math.hypot(dx, dy) * 4) % 2 ? -0.5 : 0.2), end: { ink: 0.45, shadow: 0 } })
  for (let s = 0; s < 3; s++) {
    p.begin()
    p.rect(cx - 27 - s * 2, B - 2 + s, 55 + s * 4, 1, tone(STONE, 0.5 - s * 0.3))
    p.end({ ink: 0.3, shadow: 0 })
  }
  for (const u of [-31, 27]) awning(p, cx + u, cx + u + 5, B - 37, 17, TEAL, AMBER, { stripe: 5, flare: 0 })
  return p.canvas()
}

// ------------------------------------------------------------------ paseo

/** Paseo entarimado por el que camina el público, con su bordillo de piedra. */
export function deck(p: Painter, x0: number, x1: number, y: number): void {
  p.begin()
  p.area(x0, y, x1, y + 4, (x, yy) => {
    const k = Math.floor(x / 9)
    if (yy === y) return tone(PINE, 0.75 + (hash(k, 3) - 0.5) * 0.4)
    if (yy < y + 3) return tone(PINE, (x % 9 === 0 ? -0.8 : 0.05) + (hash(k, 5) - 0.5) * 0.5)
    return tone(OAK, -0.5)
  })
  p.end({ ink: 0.5, shadow: 0 })
}

/** Baranda de troncos con cuerda y farolas bajas. */
export function promenadeRail(p: Painter, x0: number, x1: number, y: number, lit: boolean): void {
  for (let x = x0 + 4; x < x1; x += 22) {
    post(p, x, y - 1, y + 10, 3, PINE, { kind: 'wood', end: { ink: 0.6, shadow: 0 } })
    p.rect(x - 1, y - 2, 3, 1, tone(PINE, 0.8))
    if (x + 22 < x1) for (const h of [2, 6]) cable(p, x + 2, y + h, x + 20, y + h, 1.6, tone(ramp('#d8bd84'), 0.1))
  }
  for (let x = x0 + 48; x < x1 - 10; x += 132) lamp(p, x, y + 10, 25, DARK_STEEL, { lit, arm: 3 })
}

/** Objeto de enriquecimiento por dieta (1,75 m = 62 px). Las zonas compartidas tienen los suyos. */
export function enrichment(p: Painter, diet: Diet, x: number): void {
  const G = GROUND_Y + 3
  if (diet === 'herbivore') {
    // Comedero elevado con ramas frescas.
    limb(p, [[x + 3, G], [x + 2, G - 66]], 5, 4, BARK, 3, {})
    limb(p, [[x + 3, G - 62], [x - 18, G - 66]], 3, 3, BARK, 5, {})
    for (const dx of [-17, -8]) cable(p, x + dx, G - 64, x + dx + 1, G - 54, 0, tone(ramp('#d8bd84'), 0))
    crate(p, x - 21, G - 42, 18, 12, PINE, 6)
    clump(p, x - 12, G - 55, 13, 7, LEAF, 7, { leaf: 4, ragged: 0.9 })
    clump(p, x - 17, G - 49, 7, 5, FERN, 8, { leaf: 3, ragged: 0.9 })
    clump(p, x - 5, G - 50, 7, 5, FERN, 9, { leaf: 3, ragged: 0.9 })
  } else {
    // Tronco rascador con marcas de garra y pelota de lianas.
    limb(p, [[x - 26, G - 1], [x - 4, G - 6], [x + 16, G - 5]], 13, 11, BARK, 11, { rings: 7 })
    for (let k = 0; k < 4; k++) p.line(x - 15 + k * 4, G - 13, x - 17 + k * 4, G - 4, 1, tone(BARK, 0.9))
    for (let k = 0; k < 4; k++) p.line(x - 14 + k * 4, G - 13, x - 16 + k * 4, G - 4, 1, tone(BARK, -0.9))
    ball(p, x + 9, G - 18, 8, 8, ramp('#c89a5a'), { tex: (px, y) => (Math.abs(((px + y) % 6) - 3) < 1 || Math.abs(((px - y + 60) % 7) - 3) < 1 ? -0.6 : 0.1) })
  }
}
