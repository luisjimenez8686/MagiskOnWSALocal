import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import {
  AMBER, ball, bar, board, cable, crate, dome, door, GLASS, lamp, OAK, pane, PINE, post, roof, STEEL, wall, WHITE,
} from '../art/build'
import { broadleaf, cycad, fernBush, treeFern } from '../art/flora'
import { clump, ground, rock, tuft } from '../art/nature'
import { ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { aviarySteps } from '../park/AviaryArt'
import { emblem } from '../Crest'
import { BARK, BULB, CREAM, FERN, INDOOR, LEAF, LEAF_D, LIME, PINK, RED, SHINGLE, SOIL, STONE, TEAL, TURF, WARM, YEL } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { beach, freeSign, speciesSign, track, type Strip } from './islandKit'

/** Isla aviario: dos palacios de hierro blanco, uno por especie, y la Casa de Aves en medio. */
const G = GROUND_Y + 4
const NEST = ramp('#b8905a')
const AIR = ramp('#c4e2dc', 0.8, '#1f4a5a', '#ffffff')

/** Percha de cetrería en T donde se posa el animal mientras lo atienden. */
function perch(p: Painter, x: number): void {
  const top = GROUND_Y - 33
  post(p, x, top, G, 5, OAK, { kind: 'wood' })
  for (const s of [-1, 1]) bar(p, x + s * 2, top + 15, x + s * 15, top + 3, 2, OAK)
  p.begin()
  p.area(x - 30, top - 1, x + 31, top + 4, (px, y) => tone(ramp('#7f9a4a', 0.9), 0.6 - (y - top) * 0.3 + (hash(px, y, 3) - 0.5) * 0.7))
  p.end({ ink: 0.6, shadow: 0.35 })
  rock(p, x - 5, G + 2, 9, 7, STONE, x, { facet: 4, cap: LEAF })
  rock(p, x + 7, G + 3, 7, 5, STONE, x + 1, { facet: 4 })
}

export function* aviarySection(st: Strip, part: 0 | 2): Generator<void, void> {
  const { s } = st
  const W = SAFARI.islandW
  const x0 = part === 0 ? 12 : 948
  const w = 440
  st.still(0, (p) => {
    for (const [d, r] of [[-2, 13], [452, 14]] as const) clump(p, x0 + d, G - 4, r, 11, LEAF_D, d + 9, { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: 0.1 })
  })
  yield* st.shifted(x0, (out) => aviarySteps(w, s.phase, s.seed, out))
  yield
  st.still(1, (p) => {
    beach(p, part === 0 ? -1 : 1, s.seed, 30)
    track(p, part === 0 ? 4 : st.x0, part === 0 ? st.x1 : W - 5)
    perch(p, part === 0 ? 238 : 1166)
    const sx = part === 0 ? 374 : 972
    if (s.species) speciesSign(p, sx, G, s.species)
    else freeSign(p, sx, G)
  })
  st.lamps('sky', x0 + 20, x0 + w - 20)
}

/** Casa de Aves: sala de cría, rotonda de vidrio y halconera, trece metros en total. */
export function* birdHouse(st: Strip): Generator<void, void> {
  const on = st.lit
  st.swing(0, G, 2, 1.7, (p) => {
    for (const [x, h, k] of [[478, 82, 1], [610, 96, 2], [796, 94, 3], [930, 84, 4]] as const) k % 2 ? treeFern(p, x, G, h, FERN, BARK, 60 + k) : broadleaf(p, x, G, h, 46, LEAF_D, BARK, 60 + k, { dots: PINK, dotAmount: 0.06 })
  })
  st.still(1, (p) => {
    ground(p, () => 122, GAME_HEIGHT, SOIL, { turf: TURF, blades: 3, turfH: 4, seed: 7 })
    nursery(p, 482, 618, on)
    mews(p, 786, 922, on)
    rotunda(p, 702, on)
    track(p, st.x0, st.x1)
  }, {
    light: on ? (p) => {
      p.glow(702, 70, 78, 60, WARM, 0.3)
      p.glow(550, 78, 56, 32, WARM, 0.35)
      p.life.push(motion('glow', 702, 62, 150, 100, '#ffcf6a', { s: 3 }), motion('glow', 550, 80, 90, 56, '#ffb060', { s: 6 }), motion('glow', 854, 62, 80, 50, '#ffcf6a', { s: 1 }))
    } : undefined,
  })
  yield
  st.still(1, (p) => {
    for (const [x, r, k] of [[480, 9, 1], [622, 8, 2], [782, 8, 3], [924, 9, 4]] as const) clump(p, x, G - 1, r, 7, k % 2 ? LEAF : LIME, 90 + k, { leaf: 3, ragged: 0.8, dots: k % 2 ? PINK : YEL, dotAmount: 0.22 })
    fernBush(p, 640, G, 11, FERN, 3)
    fernBush(p, 770, G, 10, FERN, 5)
    lamp(p, 628, G, 60, STEEL, { lit: on, arm: 6 })
    lamp(p, 776, G, 60, STEEL, { lit: on, arm: 6 })
  })
}

const glassAt = (cx: number) => (x: number): number => {
  const u = Math.abs(x - cx) / 72
  return u >= 1 ? 999 : 58 - 47 * Math.pow(1 - Math.pow(u, 2.1), 0.6)
}

/** Rotonda: tambor de vidrio con cúpula, un árbol con nidos dentro y la puerta de doble hoja. */
function rotunda(p: Painter, cx: number, on: boolean): void {
  const top = glassAt(cx)
  const air = on ? ramp('#b8a468', 0.8, '#3a4a4a', '#fff4d0') : AIR
  p.area(cx - 72, 8, cx + 73, G - 8, (x, y) => (y < top(x) ? null : tone(air, 0.45 - (y - 10) * 0.007 + (p.noise(x, y, 14, 3) - 0.5) * 0.7)))
  // El árbol de los nidos.
  broadleaf(p, cx - 30, G - 8, 92, 56, LEAF, BARK, 71, { dots: PINK, dotAmount: 0.05 })
  cycad(p, cx + 56, G - 8, 32, FERN, BARK, 72)
  cycad(p, cx - 60, G - 8, 24, LIME, BARK, 73)
  for (const [x, y] of [[cx - 48, 60], [cx - 12, 66]] as const) {
    ball(p, x, y - 3, 3, 3, CREAM)
    ball(p, x + 5, y - 3, 3, 3, CREAM)
    p.begin()
    p.area(x - 9, y - 2, x + 13, y + 6, (px, py) => (Math.hypot((px - x - 2) / 11, (py - y + 2) / 8) > 1 ? null : tone(NEST, 0.2 + (hash(px, py, 5) - 0.5) * 1.7)))
    p.end({ ink: 0.55, shadow: 0.25 })
  }
  // Móvil de aves en vuelo, colgado de la clave.
  cable(p, cx + 24, 16, cx + 24, 34, 0, [90, 100, 116])
  bar(p, cx + 10, 34, cx + 40, 34, 1, STEEL)
  for (const [d, h, r] of [[11, 8, TEAL], [25, 14, RED], [39, 6, AMBER]] as const) {
    p.line(cx + d, 35, cx + d, 34 + h, 1, tone(STEEL, 0))
    p.begin()
    p.area(cx + d - 7, 34 + h, cx + d + 8, 41 + h, (x, y) => {
      const u = Math.abs(x - cx - d)
      const v = y - 34 - h
      return Math.abs(v - 3 + u * 0.42) < 1.5 - u * 0.1 || (u < 1.5 && v < 6) ? tone(r, 0.5 - v * 0.12) : null
    })
    p.end({ ink: 0.45, shadow: 0 })
  }
  // Nervios de hierro blanco: meridianos, dos anillos y el tambor.
  p.begin()
  for (let x = cx - 73; x <= cx + 73; x++) {
    const a = top(x)
    if (a > 900) continue
    const b = Math.max(a, Math.min(top(x + 1), 58), Math.min(top(x - 1), 58))
    for (let y = Math.round(a) - 1; y <= b + 1; y++) p.put(x, y, tone(WHITE, y < a + 1 ? 0.9 : 0.1))
  }
  for (const k of [-0.86, -0.56, -0.2, 0.2, 0.56, 0.86]) for (let y = 12; y < G - 8; y++) {
    const spread = y > 58 ? 1 : Math.pow(Math.max(0, 1 - Math.pow((58 - y) / 47, 1.7)), 0.5)
    const x = Math.round(cx + k * 72 * spread)
    if (y >= top(x)) p.rect(x, y, 2, 1, tone(WHITE, 0.55 - (k + 1) * 0.25))
  }
  for (const y of [58, 84]) for (let x = cx - 72; x <= cx + 72; x++) if (Math.abs(x - cx) > (y > 60 ? 19 : 0)) {
    p.put(x, y, tone(WHITE, 0.85))
    p.put(x, y + 1, tone(WHITE, -0.1))
  }
  for (const s of [-1, 1]) p.rect(cx + s * 72 - 1, 57, 3, G - 65, tone(WHITE, 0.3 - s * 0.35))
  p.end({ ink: 0.5, shadow: 0 })
  for (const [o, ww, a] of [[-52, 7, 0.17], [-40, 2, 0.26], [30, 5, 0.14]] as const) for (let y = 20; y < G - 14; y++) for (let k = 0; k < ww; k++) {
    const x = cx + o + k + (70 - y) * 0.35
    if (y > top(x) + 2) p.put(x, y, [255, 255, 255], a)
  }
  wall(p, cx - 74, G - 12, cx + 75, G, 'stone', STONE, { size: 6, seed: 4 })
  door(p, cx, G, 36, 70, TEAL, { frame: WHITE, glass: 0.7, lit: on, double: true })
  // Marquesina con el emblema del ala.
  board(p, cx - 30, 45, 60, 14, TEAL, AMBER)
  emblem(p, cx, 52, 4)
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.line(cx + s * (8 + i * 2), 52 + i * 2, cx + s * (24 - i * 4), 48 + i * 3, 2, tone(CREAM, 0.6 - i * 0.25))
  // Linterna con veleta.
  dome(p, cx, 12, 11, 8, GLASS, { ribs: 4, rings: 0, lit: on, frame: WHITE })
  p.life.push(motion('vane', cx, 2, 12, 8, '#f2c24a', { c2: '#8a5a20', s: 2 }))
}

/** Sala de cría: ladrillo, un ventanal corrido y, detrás, los nidos con sus lámparas de calor. */
function nursery(p: Painter, x0: number, x1: number, on: boolean): void {
  wall(p, x0 + 4, 48, x1 - 2, G - 12, 'brick', ramp('#c98a68', 0.95), { size: 4, eave: 5, seed: 12 })
  wall(p, x0 + 2, G - 15, x1, G, 'stone', STONE, { size: 6, seed: 13 })
  const a = x0 + 16
  const b = x1 - 18
  p.begin()
  p.rect(a - 3, 57, b - a + 6, 46, tone(WHITE, 0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  p.area(a, 60, b, 100, (x, y) => tone(on ? INDOOR : ramp('#c8b48e', 0.9), (on ? 0.45 : 0.1) - (y - 60) * 0.02 + (p.noise(x, y, 8, 3) - 0.5) * 0.3))
  // Mesa con tres nidos bajo la lámpara; las crías asoman y pían.
  p.begin()
  p.rect(a, 92, b - a, 3, tone(PINE, 0.6))
  p.rect(a, 95, b - a, 5, tone(OAK, -0.2))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (let i = 0; i < 3; i++) {
    const x = Math.round(a + 17 + i * 34)
    p.line(x, 60, x, 67, 1, tone(STEEL, -0.4))
    p.begin()
    p.area(x - 7, 66, x + 8, 72, (px, y) => (Math.abs(px - x) > 2 + (y - 66) ? null : tone(RED, 0.4 - (px - x) * 0.09)))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(x - 4, 72, 9, 1, BULB)
    for (let y = 73; y < 90; y++) for (let k = -4 - (y - 73) * 0.4; k <= 4 + (y - 73) * 0.4; k++) p.put(x + k, y, rgb('#ffd890'), 0.2)
    p.begin()
    p.area(x - 12, 84, x + 13, 92, (px, y) => (Math.hypot((px - x) / 12, (y - 84) / 8) > 1 ? null : tone(NEST, 0.25 + (hash(px, y, 7) - 0.5) * 1.7)))
    p.end({ ink: 0.55, shadow: 0.25 })
    p.life.push(motion('chick', x - 5, 84, 5, 5, i % 2 ? '#f2c24a' : '#d8e07a', { c2: '#8a5a20', s: i }), motion('chick', x + 4, 84, 5, 5, i % 2 ? '#d8e07a' : '#f2c24a', { c2: '#8a5a20', s: i + 4 }))
  }
  for (let x = a + 34; x < b - 6; x += 34) p.rect(x, 58, 2, 44, tone(WHITE, 0.4))
  for (const o of [6, 74]) for (let y = 60; y < 100; y++) for (let k = 0; k < 6; k++) p.put(a + o + k + (100 - y) * 0.35, y, [255, 255, 255], 0.12)
  roof(p, x0 - 5, x1 + 6, 20, 49, 15, 'tile', TEAL, { seed: 14 })
  // Palomar en el tejado.
  wall(p, x0 + 54, 14, x0 + 78, 32, 'siding', WHITE, { size: 3, seed: 15 })
  for (const [dx, dy] of [[59, 19], [67, 19], [63, 25], [71, 25]] as const) p.rect(x0 + dx, dy, 4, 4, tone(ramp('#4a3a40'), -0.4))
  roof(p, x0 + 49, x0 + 83, 4, 15, 12, 'tile', TEAL, { seed: 16 })
}

/** Halconera: galería de madera abierta con perchas, caperuzas, guantes y la báscula. */
function mews(p: Painter, x0: number, x1: number, on: boolean): void {
  const eave = 50
  wall(p, x0 + 6, eave, x1 - 6, G - 8, 'plank', PINE, { size: 7, eave: 7, seed: 21 })
  p.area(x0 + 6, eave, x1 - 6, G - 8, (x, y) => tone(on ? INDOOR : ramp('#a5825a'), on ? (x % 9 === 0 ? -0.1 : 0.55) : -0.25 - (y - eave) * 0.004 - (x % 9 === 0 ? 0.5 : 0) + (p.noise(x, y * 0.3, 4, 5) - 0.5) * 0.4))
  // Tablero con caperuzas y guantes.
  p.begin()
  p.rect(x0 + 16, 58, 46, 26, tone(CREAM, 0))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (let i = 0; i < 4; i++) {
    ball(p, x0 + 22 + i * 11, 65, 3.4, 3, [RED, TEAL, AMBER, SHINGLE][i] ?? RED, { end: { ink: 0.5, shadow: 0.2 } })
    p.begin()
    p.rect(x0 + 20 + i * 11, 73, 5, 7, tone(OAK, 0.3 - (i % 2) * 0.4))
    p.rect(x0 + 19 + i * 11, 72, 7, 2, tone(OAK, 0.7))
    p.end({ ink: 0.5, shadow: 0.15 })
  }
  // Banco de perchas con sus posaderos de césped, y báscula.
  for (const [x, h] of [[x0 + 24, 27], [x0 + 48, 34]] as const) {
    post(p, x, G - 8 - h, G - 8, 3, OAK, { kind: 'wood' })
    p.begin()
    p.rect(x - 9, G - 10 - h, 19, 4, tone(ramp('#7f9a4a'), 0.3))
    p.end({ ink: 0.55, shadow: 0.25 })
  }
  crate(p, x0 + 72, G - 8, 26, 22, PINE, 6)
  p.begin()
  p.rect(x0 + 76, G - 33, 18, 3, tone(STEEL, 0.6))
  p.area(x0 + 78, G - 46, x0 + 92, G - 33, (x, y) => (Math.hypot(x - x0 - 85, y - G + 40) > 6.4 ? null : tone(CREAM, Math.hypot(x - x0 - 85, y - G + 40) > 5 ? -0.6 : 0.7)))
  p.line(x0 + 85, G - 40, x0 + 88, G - 43, 1, tone(RED, 0))
  p.end({ ink: 0.55, shadow: 0.2 })
  pane(p, x0 + 74, 58, 22, 17, { lit: on, frame: OAK, cols: 2, rows: 2 })
  door(p, x1 - 22, G - 4, 25, 66, SHINGLE, { frame: OAK, glass: 0.3, lit: on })
  for (const x of [x0 + 3, x0 + 68, x1 - 4]) post(p, x, eave - 1, G, 5, OAK, { kind: 'wood' })
  wall(p, x0, G - 8, x1, G, 'stone', STONE, { size: 5, seed: 22 })
  roof(p, x0 - 8, x1 + 7, 24, eave + 1, 13, 'shingle', SHINGLE, { seed: 23, cap: LEAF, capAmount: 0.12 })
  // Estación de viento sobre la cumbrera.
  post(p, x0 + 34, 5, 25, 2, STEEL)
  p.life.push(motion('cups', x0 + 34, 5, 12, 6, '#f4f7fb', { c2: '#d8483c', s: 3 }), motion('flag', x1 - 26, 7, 18, 9, '#2f9aa8', { c2: '#f4ead0', s: 5 }))
  post(p, x1 - 27, 5, 26, 2, STEEL)
  tuft(p, x0 + 8, G, 8, 6, LIME, 5, { spread: 0.7 })
}

