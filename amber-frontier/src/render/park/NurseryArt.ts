import { GAME_HEIGHT, GROUND_Y, NURSERY } from '../../game/config'
import { AMBER, awning, ball, bar, board, cable, DARK_STEEL, door, LIT, OAK, pane, PINE, poly, post, roof, wall, WHITE } from '../art/build'
import { broadleaf } from '../art/flora'
import { clump, limb, mass, spread, tuft } from '../art/nature'
import { mix, Painter, ramp, tone, type Ramp } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import {
  backTrees, BARK, BULB, CORAL, CREAM, deck, EDGE, edged, EGG, FEET, FERN, GREEN, isLit, LEAF, LEAF_D, LIGHTS, LIME, PINK, promenadeRail, PURPLE, RED, SAND, SHINGLE, smallBench, spill, STONE, streetLamp, TEAL, TURF, WARM, WATER, YEL,
} from './parkKit'
import { landDivider } from './LandArt'
import type { PlotBuilder, PlotSpec } from './PlotArt'

/** (L4·62) Guardería de Crías: casa nido al fondo y, delante, el corral de juegos de las recién nacidas. */

const STRAW = ramp('#d9b65c', 1, '#6a3f24', '#fff6c8')
const MUD = ramp('#9a7148', 1, '#3a2440', '#ffe2b4')
const PAINT: readonly Ramp[] = [CORAL, YEL, TEAL, PURPLE, LIME]
/** Alto de la valla de juego, al fondo del corral (45 cm). */
const FENCE_H = 16

export function* nurserySteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  // Casa a la izquierda e incubadora en el centro, con claros entre medias para lo que se mueve delante.
  const cx = Math.round(w * 0.35)
  const warm = Math.round(w * 0.585)
  const milk = Math.round(w * 0.79)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 10, w - 10, seed + 3, Math.round(w / 40))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  nestHouse(back, cx, FEET, on)
  incubator(back, warm, FEET, on)
  storks(back, cx - 98, FEET)
  milkKitchen(back, milk, FEET, on)
  growthChart(back, milk + 56, FEET)
  smallBench(back, 44)
  smallBench(back, cx + 92)
  smallBench(back, warm + 48)
  smallBench(back, w - 58)
  deck(back, 0, w, FEET)
  gradeLit(back, s.phase, LIGHTS)
  if (on) {
    for (const [x, r] of [[cx - 42, 46], [cx, 40], [cx + 42, 46], [warm, 40], [milk - 14, 44], [milk + 18, 44]] as const) back.glow(x, FEET - 15, r, 24, WARM, 0.34)
    back.life.push(motion('glow', warm, FEET - 22, 60, 44, '#ffb347', { s: 3, z: 0 }))
  }
  back.life.push(motion('smoke', cx + 28, FEET - 66, 5, 16, '#ffffff', { c2: '#dfe6ee', s: 4, z: 0 }), motion('flag', cx, FEET - 80, 13, 6, '#ff8a6a', { c2: '#d9583c', s: 2, z: 0 }), motion('smoke', milk - 24, FEET - 50, 5, 14, '#ffffff', { c2: '#e8eef4', s: 2, z: 0 }))
  out.still(back, 0)
  yield
  const garland = new Painter(w, GAME_HEIGHT)
  bunting(garland, 22, w - 22, FEET - 30, on)
  gradePhase(garland, s.phase, 0.7)
  if (on) for (let x = 40; x < w - 30; x += 74) garland.life.push(motion('glow', x, FEET - 24, 22, 18, '#ffe08a', { s: x % 6 }))
  out.still(garland, 1)
  // Corral de juegos: talud de hierba bajo la baranda y arena blanda con paja.
  const yard = new Painter(w, GAME_HEIGHT)
  mass(yard, 0, w, (x) => FEET + 2 + Math.sin(x * 0.05 + seed) * 1.2, GROUND_Y + 2, TURF, { relief: 8, seed: seed + 1 })
  for (const [k, q] of spread(w - 20, Math.round(w / 21), rngOf(seed + 4)).entries()) clump(yard, 10 + q, FEET + 9 + (k % 3) * 4, 9, 5, k % 2 ? LEAF : FERN, seed + k, { leaf: 3, ragged: 0.8, dots: [PINK, YEL, CORAL, PURPLE][k % 4] ?? PINK, dotAmount: 0.26 })
  yield
  const soil = (x: number): number => GROUND_Y - 1 + Math.sin(x * 0.045 + seed) * 1.3
  yard.area(0, GROUND_Y - 4, w, GAME_HEIGHT, (x, y) => {
    const t = soil(x)
    if (y < t) return null
    // Hierba en los bordes y arena hacia el centro del corral.
    const side = Math.min(x, w - x) / 74 + (yard.noise(x, y, 9, seed + 7) - 0.5) * 0.7
    if (side < 0.55) return tone(TURF, 0.5 - (y - t) * 0.07 + (hash(x, y, seed) - 0.5) * 0.6)
    const straw = yard.noise(x * 0.5, y * 2.2, 5, seed + 9) > 0.68
    return tone(straw ? STRAW : SAND, 0.32 - (y - t) * 0.035 + yard.relief(x, y, 7, seed) * 0.6 + (straw ? 0.2 : 0) + (hash(x, y, 5) - 0.5) * 0.2)
  })
  promenadeRail(yard, 0, w, FEET - 8, on)
  playFence(yard, 34, w - 34, GROUND_Y + 1, seed)
  for (const [i, f] of NURSERY.puddles.entries()) puddle(yard, Math.round(w * f), GROUND_Y + 7, 34 - i * 4, 6, seed + i)
  yield
  slide(yard, 96, GROUND_Y + 2)
  tunnelLog(yard, Math.round(w * 0.393), GROUND_Y + 1)
  tyreSwing(yard, w - 128, GROUND_Y + 1)
  eggShells(yard, Math.round(w * 0.255) + 52, GROUND_Y + 3)
  strawNest(yard, w - 66, GROUND_Y + 5)
  sign(yard, 138, on)
  gradeLit(yard, s.phase, LIGHTS)
  for (const [i, f] of NURSERY.puddles.entries()) yard.life.push(motion('glint', w * f - 24, GROUND_Y + 4, 48 - i * 6, 5, '#f2fdff', { s: seed + i }))
  yard.life.push(motion('flit', 120, FEET - 2, 110, 24, '#ffd24a', { c2: '#7a3a10', s: 1 }), motion('flit', w - 200, FEET - 8, 90, 18, '#ff9ac0', { c2: '#6a1f50', s: 4 }))
  out.still(yard, 1)
  // Manguera de los charcos: un surtidor bajito que va y viene.
  out.add(motion('jet', w * (NURSERY.puddles[1] ?? 0.7) + 40, GROUND_Y + 4, -40, 17, '#f4feff', { s: seed }))
  if (on) for (const x of [w * 0.3, w * 0.72]) out.add(motion('glow', x, GROUND_Y - 6, 150, 70, '#ffd58a', { s: Math.round(x) % 7 }))
  yield
  // Delante, solo flores bajas: el corral se ve entero.
  const front = edged(w)
  spill(front, EDGE + w, 1, TURF, seed + 6)
  for (const [q, y] of [[3, 116], [8, 127], [2, 139]] as const) tuft(front, EDGE + w + q, y, 7, 5, LEAF, seed + y, { spread: 0.8 })
  streetLamp(front, EDGE + 14, GAME_HEIGHT - 3, on, seed + 1)
  streetLamp(front, EDGE + w - 14, GAME_HEIGHT - 3, on, seed + 2)
  for (const [k, q] of spread(w - 40, 7, rngOf(seed + 8)).entries()) clump(front, EDGE + 20 + q, GAME_HEIGHT + 1, 9, 5, k % 2 ? LEAF : LEAF_D, seed + k, { leaf: 3, ragged: 0.8, dots: k % 2 ? YEL : PINK, dotAmount: 0.24 })
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** Casa nido (12 m): dos alas de madera con aleros curvos, nave central con forma de huevo y porche con toldo. */
function nestHouse(p: Painter, x: number, B: number, on: boolean): void {
  for (const d of [-1, 1] as const) {
    const a = x + d * 42
    wall(p, a - 27, B - 28, a + 27, B, 'plank', d < 0 ? ramp('#e8b86a') : ramp('#e6a878'), { size: 4, eave: 4, seed: 40 + d })
    wall(p, a - 27, B - 6, a + 27, B, 'stone', STONE, { size: 4, seed: 44 + d })
    for (const k of [-15, 0, 15]) pane(p, a + k - 4, B - 22, 9, 11, { frame: WHITE, lit: on, cols: 2, arched: true })
    roof(p, a - 32, a + 32, B - 45, B - 27, 12, 'shingle', d < 0 ? ramp('#e2705a', 1, '#5a1c34', '#ffe0c0') : SHINGLE, { seed: 46 + d })
    for (const k of [-15, 0, 15]) clump(p, a + k, B - 8, 6, 3, LEAF, 50 + k + d, { leaf: 2, ragged: 0.8, dots: k ? PINK : YEL, dotAmount: 0.35 })
  }
  wall(p, x + 24, B - 64, x + 32, B - 42, 'brick', ramp('#c4785a'), { size: 3, seed: 5 })
  // Nave central: un huevo de madera clara con manchas, ventana redonda y puerta doble.
  p.begin()
  p.area(x - 27, B - 68, x + 28, B, (px, y) => {
    const v = (y - B + 34) / 34
    const hw = 26 * Math.sqrt(Math.max(0, 1 - v * v * (v < 0 ? 1 : 0.5))) * (v < 0 ? 1 - Math.abs(v) * 0.16 : 1)
    const u = (px - x) / Math.max(1, hw)
    if (Math.abs(u) > 1) return null
    const spot = p.noise(px, y, 9, 71) > 0.7
    return tone(spot ? ramp('#e6a86a') : EGG, 0.55 - u * 0.5 - (v + 1) * 0.28 + (y % 5 === 0 ? -0.22 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.4 })
  p.begin()
  p.area(x - 9, B - 50, x + 10, B - 31, (px, y) => {
    const r = Math.hypot(px - x, y - B + 41)
    if (r > 9) return null
    if (r > 7) return tone(OAK, 0.5 - (px - x) * 0.05)
    return Math.abs(px - x) < 1 || y === B - 41 ? tone(WHITE, 0.3) : tone(on ? LIT : TEAL, on ? 0.5 : 0.3 + ((px + y) % 7 < 2 ? 0.5 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  door(p, x, B, 20, 20, ramp('#4fb0a0'), { frame: WHITE, double: true, glass: 0.6, lit: on })
  awning(p, x - 17, x + 18, B - 27, 6, CORAL, CREAM, { stripe: 5, flare: 3 })
  post(p, x, B - 82, B - 66, 1, WHITE)
  // Huellas de colores que llevan a la puerta.
  for (let k = 0; k < 6; k++) p.rect(x - 24 + k * 9, B - 1 - (k % 2), 3, 1, tone(PAINT[k % PAINT.length] ?? CORAL, 0.4))
}

/** Incubadora de paso: caseta acristalada con tres huevos al calor de una lámpara ámbar. */
function incubator(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x - 26, B - 32, x + 26, B, 'panel', WHITE, { size: 7, seed: 8 })
  p.begin()
  p.area(x - 21, B - 27, x + 22, B - 6, (px, y) => (((px - x + 21) % 14 === 0) ? tone(WHITE, 0.4) : mix(tone(AMBER, 0.55 - (y - B + 27) * 0.03), [255, 246, 214], on ? 0.35 : 0.12)))
  p.end({ ink: 0.55, shadow: 0 })
  for (const d of [-14, 0, 14]) {
    ball(p, x + d, B - 11, 4, 5, d ? EGG : ramp('#b9dcc0', 0.8, '#3a6a70', '#ffffff'), { tex: (a, b) => (hash(a >> 1, b >> 1, 3) > 0.78 ? -0.5 : 0.05) })
    p.rect(x + d - 5, B - 7, 11, 2, tone(STRAW, 0.4))
    p.rect(x + d - 2, B - 26, 5, 2, on ? BULB : tone(AMBER, 0.7))
  }
  roof(p, x - 30, x + 30, B - 42, B - 31, 9, 'metal', TEAL, { seed: 9 })
  p.rect(x - 6, B - 36, 13, 5, tone(CREAM, 0.6))
  p.rect(x - 1, B - 35, 3, 3, tone(RED, 0.3))
}

/** Cocina de biberones (7 m): mostrador con toldo, estante de frascos y un biberón gigante en el tejado. */
function milkKitchen(p: Painter, x: number, B: number, on: boolean): void {
  const cream = ramp('#f2dcae', 1, '#7a4a3a', '#fffbe6')
  wall(p, x - 34, B - 32, x + 34, B, 'plank', cream, { size: 4, eave: 4, seed: 61 })
  wall(p, x - 34, B - 6, x + 34, B, 'stone', STONE, { size: 4, seed: 62 })
  wall(p, x - 28, B - 50, x - 21, B - 36, 'brick', ramp('#c4785a'), { size: 3, seed: 63 })
  // Ventanal del mostrador, con los frascos en fila.
  p.begin()
  p.area(x - 27, B - 26, x + 10, B - 11, (px, y) => (px === x - 27 || px === x + 9 || y === B - 26 ? tone(WHITE, 0.4) : mix(tone(ramp('#5b4a6a'), 0.3 - (y - B + 26) * 0.03), [255, 226, 150], on ? 0.75 : 0.2)))
  p.end({ ink: 0.55, shadow: 0 })
  for (let k = 0; k < 6; k++) {
    const q = x - 23 + k * 6
    p.rect(q, B - 17, 3, 5, tone(k % 3 === 1 ? CORAL : WHITE, 0.6))
    p.rect(q, B - 19, 3, 2, tone(PAINT[k % PAINT.length] ?? CORAL, 0.4))
  }
  p.begin()
  p.rect(x - 30, B - 12, 43, 3, tone(PINE, 0.6))
  p.end({ ink: 0.55, shadow: 0.3 })
  awning(p, x - 30, x + 13, B - 30, 7, TEAL, CREAM, { stripe: 5, flare: 3 })
  door(p, x + 22, B, 13, 20, CORAL, { frame: WHITE, glass: 0.5, lit: on })
  roof(p, x - 39, x + 39, B - 45, B - 31, 10, 'shingle', ramp('#5fae8c', 1, '#1f4a58', '#dcffe0'), { seed: 64 })
  // Biberón gigante.
  p.begin()
  p.area(x + 1, B - 66, x + 15, B - 42, (px, y) => {
    const d = Math.abs(px - x - 7.5)
    const v = y - B + 66
    if (v < 5) return d > 1.6 + v * 0.3 ? null : tone(CORAL, 0.6 - (px - x - 7) * 0.1)
    if (v < 8) return d > 5.4 ? null : tone(TEAL, 0.5 - (px - x - 7) * 0.08)
    if (d > 6) return null
    return tone(v < 12 ? ramp('#cfe8f0') : WHITE, 0.6 - (px - x - 7) * 0.08 - (v > 13 && (v - 13) % 4 === 0 && px < x + 6 ? 0.8 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.3 })
}

/** Báscula de crías con su regla: aquí se apunta cuánto han crecido. */
function growthChart(p: Painter, x: number, B: number): void {
  post(p, x + 7, B - 30, B - 3, 3, WHITE, { kind: 'wood', cap: true })
  for (let y = B - 27, k = 0; y < B - 5; y += 3, k++) p.rect(x + 6, y, k % 3 ? 2 : 4, 1, tone(k % 3 ? TEAL : RED, 0.2))
  p.begin()
  p.rect(x - 11, B - 5, 23, 3, tone(ramp('#8fa4b4'), 0.6))
  p.rect(x - 8, B - 2, 17, 2, tone(DARK_STEEL, 0.2))
  p.end({ ink: 0.6, shadow: 0.3 })
  ball(p, x - 7, B - 14, 4, 4, WHITE, {})
  p.line(x - 7, B - 14, x - 5, B - 16, 1, tone(RED, 0.4))
  p.rect(x - 8, B - 10, 2, 5, tone(DARK_STEEL, 0.4))
}

/** Escultura de bienvenida: huevo grande roto del que asoma una cría de bronce. */
function storks(p: Painter, x: number, B: number): void {
  wall(p, x - 15, B - 6, x + 15, B, 'stone', STONE, { size: 4, seed: 3 })
  ball(p, x + 2, B - 20, 6, 7, GREEN, { gloss: 0.5 })
  ball(p, x + 7, B - 23, 5, 3.6, GREEN, {})
  p.rect(x + 7, B - 25, 1, 1, [24, 20, 40])
  p.begin()
  p.area(x - 12, B - 19, x + 13, B - 5, (px, y) => {
    const hw = 12 * Math.sqrt(Math.max(0, 1 - Math.pow((y - B + 13) / 9, 2)))
    if (Math.abs(px - x) > hw || y < B - 17 + ((px + 60) % 6 < 3 ? 2 : 0)) return null
    return tone(EGG, 0.5 - (px - x) * 0.05 + (hash(px >> 1, y >> 1, 7) > 0.82 ? -0.6 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.3 })
}

// ------------------------------------------------------------------ corral (62 px = 1,75 m)

/** Charco de barro claro con orilla blanda. */
export function puddle(p: Painter, cx: number, y: number, rx: number, ry: number, seed: number): void {
  p.area(cx - rx - 6, y - ry - 3, cx + rx + 7, y + ry + 4, (x, yy) => {
    const d = Math.hypot((x - cx) / rx, (yy - y) / ry) + (p.noise(x, yy, 7, seed) - 0.5) * 0.3
    if (d > 1.22) return null
    if (d > 1) return tone(MUD, 0.1 + (yy < y ? -0.5 : 0.35))
    const v = Math.abs(p.noise(x, yy * 2.4, 8, seed + 3) - 0.5)
    return tone(WATER, d > 0.86 && yy < y ? -0.5 : v < 0.07 ? 0.95 : 0.35 - (yy - y) * 0.05)
  })
}

/** Rampa de tocones con tobogán (80 cm de alto). */
function slide(p: Painter, x: number, B: number): void {
  for (const [d, h] of [[-26, 10], [-13, 19]] as const) {
    p.begin()
    p.area(x + d - 7, B - h, x + d + 7, B, (px, y) => (y < B - h + 3 ? tone(PINE, 0.7 - Math.abs(px - x - d) * 0.06) : tone(BARK, 0.35 - (px - x - d) * 0.09 + (p.noise(px * 2, y * 0.3, 4, 3) - 0.5) * 0.7)))
    p.end({ ink: 0.6, shadow: 0.3 })
  }
  for (const d of [0, 14]) post(p, x + d, B - 30, B, 4, PINE, { kind: 'wood' })
  p.begin()
  p.rect(x - 4, B - 31, 23, 4, tone(PINE, 0.55))
  p.end({ ink: 0.6, shadow: 0.3 })
  poly(p, [[x + 17, B - 31], [x + 22, B - 31], [x + 58, B - 5], [x + 66, B - 4], [x + 66, B], [x + 54, B]], TEAL, { l: 0.3 })
  bar(p, x + 18, B - 34, x + 56, B - 7, 2, YEL)
}

/** Tronco hueco por el que se cuelan las crías. */
function tunnelLog(p: Painter, x: number, B: number): void {
  limb(p, [[x - 26, B - 11], [x + 26, B - 11]], 22, 22, BARK, 13, {})
  ball(p, x + 26, B - 11, 6, 11, PINE, {})
  p.area(x + 21, B - 19, x + 31, B - 2, (px, y) => (Math.hypot((px - x - 26) / 4, (y - B + 11) / 8) > 1 ? null : [38, 26, 44]))
  clump(p, x - 12, B - 22, 11, 4, LEAF, 5, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  clump(p, x + 8, B - 22, 7, 3, LIME, 6, { leaf: 3, ragged: 0.8 })
}

/** Rama con neumático colgado. */
function tyreSwing(p: Painter, x: number, B: number): void {
  broadleaf(p, x + 22, B, 62, 46, LEAF, BARK, 31, { dots: PINK, dotAmount: 0.08 })
  bar(p, x + 20, B - 44, x - 8, B - 48, 4, BARK)
  for (const d of [-4, 4]) cable(p, x - 4 + d, B - 46, x - 4 + d, B - 23, 0, tone(ramp('#d8bd84'), 0.2))
  p.begin()
  p.area(x - 15, B - 25, x + 8, B - 3, (px, y) => {
    const r = Math.hypot(px - x + 4, y - B + 14)
    return r > 10 || r < 5 ? null : tone(DARK_STEEL, (r > 8.6 ? (((px + y) & 3) === 0 ? 0.2 : -0.7) : -0.2) - (px - x + 4) * 0.03)
  })
  p.end({ ink: 0.65, shadow: 0.3 })
}

/** Cáscaras recién estrenadas. */
function eggShells(p: Painter, x: number, B: number): void {
  for (const [d, r, c] of [[0, 8, EGG], [17, 6, ramp('#bfe0d0', 0.8, '#3a6a70', '#ffffff')]] as const) {
    p.begin()
    p.area(x + d - r, B - r - 2, x + d + r + 1, B + 1, (px, y) => {
      const u = (px - x - d) / r
      if (Math.hypot(u, (y - B + 1) / (r + 1)) > 1 || y < B - r * 0.72 + ((px + 80) % 5 < 2 ? 3 : 0)) return null
      return tone(c, 0.5 - u * 0.5 + (hash(px >> 1, y >> 1, 9) > 0.8 ? -0.55 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.3 })
  }
}

/** Nido de paja para la siesta. */
function strawNest(p: Painter, x: number, B: number): void {
  mass(p, x - 32, x + 32, (px) => B - 11 * Math.pow(Math.max(0, 1 - Math.pow((px - x) / 33, 2)), 0.6), B + 2, STRAW, { relief: 4, seed: 6 })
  for (let k = 0; k < 34; k++) {
    const a = x - 30 + hash(k, 3) * 60
    const y = B - 9 * Math.sqrt(Math.max(0, 1 - Math.pow((a - x) / 32, 2))) + hash(k, 5) * 7
    p.line(a, y, a + (hash(k, 7) - 0.5) * 13, y - hash(k, 9) * 4, 1, tone(STRAW, hash(k, 11) * 1.4 - 0.5))
  }
}

/** Cartel de la casa: un huevo y una huella sobre tablero pintado. */
function sign(p: Painter, x: number, on: boolean): void {
  const y = FEET - 33
  for (const d of [-17, 17]) post(p, x + d, y - 2, FEET + 3, 3, PINE, { kind: 'wood', cap: true })
  board(p, x - 22, y, 45, 17, ramp('#4fb0a0'), AMBER)
  ball(p, x - 11, y + 8, 5, 6, EGG, { tex: (a, b) => (hash(a >> 1, b >> 1, 5) > 0.75 ? -0.55 : 0.05) })
  // Huella de tres dedos.
  const c = tone(CREAM, 0.7)
  p.rect(x + 7, y + 8, 7, 5, c)
  p.rect(x + 8, y + 13, 5, 1, c)
  for (const [d, h] of [[4, 5], [9, 3], [14, 5]] as const) p.rect(x + d, y + h, 3, 5, c)
  if (on) p.life.push(motion('glow', x, y + 6, 74, 40, '#ffd58a', { s: 3 }))
}

/** Banderines de colores entre postes, con bombillas de noche. */
function bunting(p: Painter, x0: number, x1: number, y: number, on: boolean): void {
  const n = Math.round((x1 - x0) / 74)
  const span = (x1 - x0) / n
  for (let i = 0; i <= n; i++) post(p, Math.round(x0 + i * span), y - 2, FEET - 6, 2, WHITE, { cap: true })
  for (let i = 0; i < n; i++) for (let k = 0; k <= span; k++) {
    const u = k / span
    const x = Math.round(x0 + i * span + k)
    const yy = Math.round(y + Math.sin(u * Math.PI) * 5)
    p.put(x, yy, [236, 224, 200])
    if (k % 9 !== 4) continue
    const c = PAINT[(i * 3 + Math.floor(k / 9)) % PAINT.length] ?? CORAL
    p.begin()
    for (let j = 0; j < 6; j++) p.rect(x - 2 + (j >> 1), yy + 1 + j, 5 - (j >> 1) * 2, 1, tone(c, 0.45 - j * 0.12))
    p.end({ ink: 0.45, shadow: 0 })
    if (on && k % 18 === 4) p.rect(x + 4, yy, 2, 2, BULB)
  }
}

/** Valla de tablillas de colores con remate redondo. */
function playFence(p: Painter, x0: number, x1: number, B: number, seed: number): void {
  for (const y of [B - 12, B - 6]) {
    p.begin()
    p.rect(x0, y, x1 - x0, 2, tone(PINE, 0.35))
    p.end({ ink: 0.45, shadow: 0 })
  }
  for (let x = x0, k = 0; x < x1 - 6; x += 14, k++) {
    const c = PAINT[Math.floor(hash(k, seed) * PAINT.length)] ?? CORAL
    const h = FENCE_H + (k % 3 === 0 ? 3 : 0)
    p.begin()
    p.area(x, B - h, x + 7, B, (px, y) => {
      if (y < B - h + 3 && Math.abs(px - x - 3) > 1 + (y - B + h)) return null
      return tone(c, 0.45 - (px - x) * 0.12 - (y - B + h) * 0.02 + (p.noise(px * 2, y * 0.3, 4, k) - 0.5) * 0.4)
    })
    p.end({ ink: 0.55, shadow: 0.25 })
  }
}

/** (L4·62) Corralito de la guardería en la isla del laboratorio del Safari: cama de paja, valla de colores y bebedero. */
export function playpenArt(w: number): HTMLCanvasElement {
  const H = 40
  const p = new Painter(w, H)
  const base = H - 14
  p.area(0, base, w, H, (x, y) => {
    const u = (x / w) * 2 - 1
    const v = (y - base - 6) / 7
    return u * u * u * u + v * v > 1 + (p.noise(x, y, 5, 3) - 0.5) * 0.5 ? null : tone(STRAW, 0.45 - (y - base) * 0.05 + (hash(x, y, 9) - 0.5) * 0.8)
  })
  playFence(p, 8, w - 8, base + 2, 4)
  puddle(p, Math.round(w * 0.72), base + 9, 15, 4, 5)
  return p.canvas()
}

/** (L4·62) Bola de heno en ocho giros, a su tamaño (40 cm). */
export function hayBallArt(r: number, turns: number): HTMLCanvasElement {
  const W = r * 2 + 4
  const p = new Painter(W * turns, W)
  for (let t = 0; t < turns; t++) {
    const cx = W * t + r + 1.5
    const a = (t / turns) * Math.PI * 2
    ball(p, cx, r + 1.5, r, r, STRAW, {
      tex: (x, y) => {
        const dx = x - cx
        const dy = y - r - 1.5
        const u = dx * Math.cos(a) + dy * Math.sin(a)
        const v = -dx * Math.sin(a) + dy * Math.cos(a)
        return (Math.abs(v) < 1 ? -0.85 : 0) + (Math.sin(u * 2.1 + v * 0.7) > 0.4 ? 0.35 : -0.12) + (hash(Math.round(u), Math.round(v), 3) - 0.5) * 0.5
      },
    })
  }
  return p.canvas()
}
