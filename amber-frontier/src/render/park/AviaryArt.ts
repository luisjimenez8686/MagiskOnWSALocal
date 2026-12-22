import { DISTRICTS, GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, cable, OAK, PINE, post, STEEL, WHITE } from '../art/build'
import { broadleaf, cycad, fernBush, treeFern, trunk } from '../art/flora'
import { waterfall } from '../art/geo'
import { clump, limb, mass, rock, spread, tuft } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import type { PlotBuilder } from './PlotArt'

/**
 * Gran Aviario: red tensada sobre mástiles, tan alta como la franja, con su propio paisaje dentro —acantilado
 * con cascada, árboles altos, nidos y posaderos— y una pasarela colgante para el público. Tres capas: el
 * paisaje con la red del fondo, los posaderos (por delante de la pasarela) y la red delantera.
 */
const CLIFF = ramp('#b3a184', 1, '#3a3454', '#fff2d0')
const CLIFF_D = ramp('#8f8576', 1, '#2c2f50', '#fff0d8')
const LEAF = ramp('#5c9c3c')
const LEAF_D = ramp('#3f7d3a')
const LIME = ramp('#8dba48')
const FERN = ramp('#6fae3e')
const BARK = ramp('#8b6a48')
const TURF = ramp('#79ad44')
const SOIL = ramp('#9a7248')
const NEST = ramp('#b8905a')
const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
const FALL = ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff')
const NET: RGB = rgb('#f2f7ff')

const FLOOR = DISTRICTS.floor
const TOP = 9
/** Suelo de la pasarela del público. */
const WALK = GROUND_Y - 22

/** Mástiles: dos en los extremos y uno más cada ~150 px. */
function masts(w: number): readonly number[] {
  const n = Math.max(1, Math.round((w - 44) / 150))
  return Array.from({ length: n + 1 }, (_, i) => Math.round(22 + ((w - 44) * i) / n))
}

/** Altura de la red en x: cuelga entre mástiles y cae a plomo en los costados. */
function netTop(x: number, w: number, m: readonly number[]): number {
  const a = m[0] ?? 0
  const b = m[m.length - 1] ?? w
  if (x < a) return TOP + Math.pow(clamp((a - x) / (a - 1), 0, 1), 2.6) * (FLOOR - TOP)
  if (x > b) return TOP + Math.pow(clamp((x - b) / (w - 1 - b), 0, 1), 2.6) * (FLOOR - TOP)
  for (let i = 1; i < m.length; i++) {
    const l = m[i - 1] ?? 0
    const r = m[i] ?? w
    if (x <= r) return TOP + Math.sin(((x - l) / (r - l)) * Math.PI) * 9
  }
  return TOP
}

/** Malla en rombos que sigue la caída de la red, con cables maestros y brillo hacia la luz. */
function mesh(p: Painter, w: number, a: number, step: number): void {
  const m = masts(w)
  for (let x = 0; x < w; x++) {
    const t = Math.round(netTop(x, w, m))
    for (let y = t; y < FLOOR + 3; y++) {
      const v = y - t
      const cell = (((x + v) % step) + step) % step === 0 || (((x - v) % step) + step) % step === 0
      const master = m.some((q) => Math.abs(Math.abs(x - q) - v * 0.55) < 0.6) && v < 74
      if (master) p.put(x, y, NET, Math.min(1, a * 2.1))
      else if (cell) p.put(x, y, NET, a * (0.75 + 0.5 * p.noise(x, y, 40, 3)))
    }
    // Cable de borde, continuo aunque la red caiga casi a plomo.
    const next = netTop(x + 1, w, m)
    for (let y = Math.min(t, next); y <= Math.max(t, next); y++) p.put(x, y, NET, Math.min(1, a * 3.4))
  }
}

function nest(p: Painter, x: number, y: number, w: number, seed: number, eggs: boolean): void {
  if (eggs) for (let i = 0; i < 3; i++) p.area(x - 5 + i * 4, y - 5, x - 1 + i * 4, y, (px, py) => (Math.hypot((px - x + 3.5 - i * 4) / 2, (py - y + 2.5) / 2.6) < 1 ? tone(WHITE, px < x - 3 + i * 4 ? 0.5 : -0.1) : null))
  p.begin()
  for (let i = 0; i < w * 3; i++) {
    const a = hash(i, seed) * w - w / 2
    const yy = y - 1 + hash(i, seed, 3) * 4 - Math.abs(a / w) * 2.4
    const l = 3 + hash(i, seed, 5) * 5
    const s = (hash(i, seed, 7) - 0.5) * 0.7
    for (let k = 0; k < l; k++) if (Math.abs(a + k - l / 2) < w / 2) p.put(x + a + k - l / 2, yy + k * s, tone(NEST, hash(i, seed, 11) * 1.4 - 0.8))
  }
  p.end({ ink: 0.55, shadow: 0.3 })
}

export function* aviarySteps(w: number, phase: DayPhase, seed: number, out: PlotBuilder): Generator<void, void> {
  const D = DISTRICTS
  const lit = phase === 'night' || phase === 'dusk'
  const m = masts(w)

  // ------------------------------------------------ paisaje del fondo
  const back = new Painter(w, GAME_HEIGHT)
  mesh(back, w, 0.13, 9)
  // Mástiles interiores, por detrás de todo.
  for (const x of m.slice(1, -1)) post(back, x, TOP - 3, FLOOR + 2, 3, STEEL, { bands: 26 })
  const land = new Painter(w, GAME_HEIGHT)
  const cx = w * 0.5
  const peak = (x: number): number => {
    const d = Math.abs(x - cx) / (w * 0.34)
    return FLOOR - 74 * Math.pow(clamp(1 - d, 0, 1), 0.55) - 12 * clamp(1.4 - d, 0, 1) + Math.sin(x * 0.19) * 2.4 + Math.sin(x * 0.07 + 2) * 4
  }
  mass(land, 12, w - 12, peak, FLOOR + 6, CLIFF, { facet: 13, moss: LEAF, relief: 16, seed, gully: 0.75, ridge: 1, end: { ink: 0.5, shadow: 0 } })
  waterfall(land, Math.round(cx - w * 0.07), Math.round(peak(cx - w * 0.07)) + 5, FLOOR - 8, 13, FALL, seed + 3)
  if (w > 300) waterfall(land, Math.round(cx + w * 0.1), Math.round(peak(cx + w * 0.1)) + 6, FLOOR - 14, 7, FALL, seed + 5)
  for (const x of spread(w * 0.62, Math.round(w / 34), rngOf(seed + 9))) {
    const px = w * 0.19 + x
    clump(land, px, peak(px) + 2, 9 + hash(Math.round(px), 3) * 5, 5, hash(Math.round(px), 5) > 0.5 ? LEAF : LIME, Math.round(px), { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: hash(Math.round(px), 7) > 0.6 ? 0.12 : 0 })
  }
  // Arboleda alta a los lados, con troncos que se pierden en la copa.
  back.over(land)
  gradePhase(back, phase)
  out.still(back, 0)
  yield
  const grove = [new Painter(w, GAME_HEIGHT), new Painter(w, GAME_HEIGHT)] as const
  const trees = w > 300 ? [0.09, 0.2, 0.8, 0.92] : [0.12, 0.88]
  trees.forEach((f, i) => {
    const x = w * f
    const h = 84 + hash(i, seed, 5) * 14
    const at = f < 0.5 ? grove[0] : grove[1]
    if (i % 3 === 1) treeFern(at, x, FLOOR + 4, h * 0.72, FERN, BARK, seed + i)
    else broadleaf(at, x, FLOOR + 5, Math.min(h, FLOOR - TOP - 14), 52, i % 2 ? LEAF : LEAF_D, BARK, seed + i * 7, i === 0 ? { dots: PINK, dotAmount: 0.08 } : {})
  })
  for (const [i, g] of grove.entries()) {
    gradePhase(g, phase)
    out.swing(g, 0, FLOOR, 2, seed + i * 2.1)
  }
  // Pasarela colgante por la que el público cruza el aviario, entre las copas.
  const walk = new Painter(w, GAME_HEIGHT)
  walkway(walk, w, lit)
  gradePhase(walk, phase)
  out.still(walk, 0)
  yield

  // ------------------------------------------------ posaderos y suelo
  const mid = new Painter(w, GAME_HEIGHT)
  const ground = (x: number): number => FLOOR - 1 + Math.sin(x * 0.05 + seed) * 1.6 + Math.sin(x * 0.13) * 0.8
  mass(mid, 0, w, ground, GAME_HEIGHT, SOIL, { relief: 9, seed: seed + 2 })
  for (let x = 0; x < w; x++) {
    const y0 = Math.round(ground(x))
    const n = 5 + mid.noise(x, 0, 6, seed + 6) * 5
    for (let y = y0 - 1; y < y0 + n; y++) mid.put(x, y, tone(TURF, 0.55 - (y - y0) * 0.14 + (hash(x, y, seed) - 0.5) * 0.7))
  }
  // Rocas bajas: donde se posan los grandes.
  for (const [i, q] of D.lowPerches.entries()) {
    const x = Math.round(w * (q[0] ?? 0))
    const y = q[1] ?? 0
    const rx = clamp(w * 0.07, 17, 30)
    rock(mid, x, FLOOR + 6, rx, FLOOR + 6 - y + 1, i % 2 ? CLIFF : CLIFF_D, seed + i * 13, { facet: 7, cap: LEAF, sharp: 5 })
    clump(mid, x - rx, FLOOR + 5, 8, 6, LIME, seed + i, { leaf: 3, ragged: 0.7 })
    fernBush(mid, x + rx + 2, FLOOR + 6, 9, FERN, seed + i + 3)
  }
  // Posaderos altos: troncos con rama en cruz; los alternos sostienen un nido.
  for (const [i, q] of D.highPerches.entries()) {
    const x = Math.round(w * (q[0] ?? 0))
    const y = q[1] ?? 0
    trunk(mid, x + 5, y - 7, FLOOR + 5, 5, BARK, seed + i * 5, { moss: LEAF, flare: 1.8 })
    limb(mid, [[x + 7, y + 7], [x - 2, y + 2], [x - 15, y + 1]], 4, 2, BARK, seed + i, {})
    limb(mid, [[x + 4, y + 9], [x + 11, y + 2], [x + 16, y + 1]], 3, 1.6, BARK, seed + i + 2, {})
    clump(mid, x - 17, y - 1, 6, 4, i % 2 ? LEAF : LIME, seed + i + 21, { leaf: 3, ragged: 0.8 })
    clump(mid, x + 18, y, 6, 4, LEAF, seed + i + 31, { leaf: 3, ragged: 0.8 })
    clump(mid, x + 6, y - 11, 8, 5, LEAF_D, seed + i + 41, { leaf: 3, ragged: 0.8 })
    if (i % 2 === 0) nest(mid, x - 5, y + 1, 17, seed + i, false)
  }
  nest(mid, Math.round(w * 0.43), FLOOR + 3, 24, seed + 77, true)
  for (const x of spread(w - 30, Math.round(w / 40), rngOf(seed + 17))) tuft(mid, 15 + x, ground(x) + 4, 9, 6, TURF, Math.round(x), { spread: 0.7 })
  walkRail(mid, w)
  gradePhase(mid, phase)
  if (lit) for (const q of D.highPerches) {
    // Farolillos cálidos en cada posadero.
    const x = Math.round(w * (q[0] ?? 0)) + 12
    const y = (q[1] ?? 0) + 8
    mid.glow(x, y, 22, 20, rgb('#ffcf6a'), 0.5)
    mid.rect(x - 1, y - 2, 3, 4, rgb('#fff2b0'))
    mid.rect(x - 1, y - 3, 3, 1, rgb('#4a3a30'))
    mid.life.push(motion('glow', x, y, 40, 36, '#ffcf6a', { s: 10 + x % 5 }))
  }
  out.still(mid, 1)
  yield

  // ------------------------------------------------ red delantera
  const front = new Painter(w, GAME_HEIGHT)
  mesh(front, w, 0.17, 12)
  for (const [i, x] of m.entries()) {
    const edge = i === 0 || i === m.length - 1
    if (edge) {
      const s = i === 0 ? -1 : 1
      post(front, x + s * 2, TOP - 4, FLOOR + 6, 3, STEEL, { bands: 26 })
      front.begin()
      front.rect(x + s * 2 - 3, TOP - 7, 8, 4, tone(AMBER, 0.3))
      front.rect(x + s * 2 - 2, TOP - 8, 6, 1, tone(AMBER, 0.8))
      front.end()
      // Zapata de hormigón con jardinera.
      rock(front, x + s * 2, FLOOR + 12, 11, 10, CLIFF_D, i + 3, { facet: 5, cap: LEAF })
    }
  }
  // Vegetación baja del borde.
  const herbs = new Painter(w, GAME_HEIGHT)
  for (const x of spread(w - 40, Math.round(w / 70), rngOf(seed + 29))) {
    if (hash(Math.round(x), 9) > 0.5) fernBush(herbs, 20 + x, GAME_HEIGHT + 1, 11, FERN, Math.round(x))
    else clump(herbs, 20 + x, GAME_HEIGHT, 11, 6, LEAF, Math.round(x), { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: 0.15 })
  }
  if (w > 220) cycad(herbs, 8, GAME_HEIGHT - 6, 22, FERN, OAK, seed + 5)
  gradePhase(front, phase)
  gradePhase(herbs, phase)
  out.still(front, 2)
  out.swing(herbs, 2, GAME_HEIGHT, 1.2, seed + 9)
}

/** Suelo de la pasarela: tablones colgados de tirantes, a la altura del paseo. */
function walkway(p: Painter, w: number, lit: boolean): void {
  const y = WALK
  for (let x = 14; x < w; x += 30) cable(p, x, y, x + 6, y - 46, 0, [96, 84, 76], 0.7)
  p.begin()
  p.area(0, y, w, y + 4, (x, yy) => (yy === y ? tone(PINE, 0.7) : tone(PINE, (x % 6 === 0 ? -0.85 : 0) - (yy - y) * 0.18)))
  p.end({ ink: 0.55, shadow: 0.25 })
  if (lit) for (let x = 24; x < w; x += 44) p.rect(x, y - 1, 2, 1, rgb('#fff2b0'))
}

/** Barandilla de cuerda por delante del público, con sus pilotes. */
function walkRail(p: Painter, w: number): void {
  const y = WALK
  for (let x = 11; x < w; x += 44) post(p, x, y - 8, FLOOR + 4, 2, BARK, { kind: 'wood', end: { ink: 0.6, shadow: 0 } })
  for (let x = 11; x < w - 4; x += 44) for (const o of [-7, -4]) cable(p, x + 1, y + o, Math.min(w, x + 44), y + o, 1.6, [226, 200, 146])
}
