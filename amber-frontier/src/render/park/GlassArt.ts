import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { AMBER, ball, cable, dome, door, poly, wall, WHITE } from '../art/build'
import { broadleaf, cycad, fernBush, treeFern } from '../art/flora'
import { waterfall } from '../art/geo'
import { clump, conifer, limb, mass, rock, spread } from '../art/nature'
import { mix, Painter, ramp, rgb, tone } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { emblem } from '../Crest'
import {
  banner, BARK, CLIFF, CORAL, CREAM, deck, EDGE, edged, FALL, FEET, FERN, FLAG, flowerBed, FOAM, HEDGE, isLit, LEAF, LEAF_D, LIGHTS, LIME, paving, PINK, PURPLE, RED, SKYWARD, STONE, streetLamp, topiary, TURF, VERDIGRIS, WATER, YEL,
} from './parkKit'
import { PlotBuilder, type PlotSpec } from './PlotArt'

// ------------------------------------------------------------------ invernadero

/**
 * Invernadero victoriano de cuarenta y siete metros: el paseo lo atraviesa entero. Mariposario, galería de
 * cícadas, la gran nave de palmeras con su cascada, galería de helechos y pabellón de orquídeas; de ahí se
 * sale al Gran Aviario.
 */
export function* glasshouseSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const x0 = 14
  const x1 = w - 14
  const cx = Math.round(w / 2)
  const top = (x: number): number => houseTop(x, x0, x1)
  const back = new Painter(w, GAME_HEIGHT)
  // Vidrio del fondo: luz verde de selva entre costillas blancas.
  const air = ramp(on ? '#7a8a5a' : '#bfe0c4', 0.8, '#1f4a4a', '#ffffff')
  back.area(x0, 8, x1, FEET + 1, (x, y) => {
    const t = top(x)
    if (y < t) return null
    const rib = (x - x0) % 13 === 0
    const v = (y - t) / (FEET - t)
    if (rib || (Math.round(y - t) % 17 === 0 && y < FEET - 30) || y - t < 1.5) return tone(WHITE, on ? -0.35 : 0.05)
    return mix(tone(air, 0.55 - v * 0.7 + (back.noise(x, y, 15, seed) - 0.5) * 0.8), [120, 190, 160], 0.15)
  })
  // Roca con cascada al fondo de la nave grande.
  const rocky = new Painter(w, GAME_HEIGHT)
  mass(rocky, cx - 58, cx + 58, (x) => FEET - 46 * Math.pow(Math.max(0, 1 - Math.pow((x - cx) / 59, 2)), 0.4) + Math.sin(x * 0.5) * 1.6, FEET, CLIFF, { facet: 7, moss: LEAF, relief: 9, seed: seed + 2, ridge: 1 })
  for (const d of [-36, 36]) waterfall(rocky, cx + d, FEET - 39, FEET - 2, 9, FALL, seed + d)
  gradePhase(back, s.phase, on ? 0.6 : 1)
  gradePhase(rocky, s.phase, 0.7)
  if (on) for (const f of [0.13, 0.5, 0.87]) back.glow(w * f, FEET - 26, w * (f === 0.5 ? 0.24 : 0.16), 60, rgb('#ffe9a8'), 0.62)
  back.over(rocky)
  for (const d of [-36, 36]) back.life.push(motion('fall', cx + d, FEET - 38, 8, 36, '#f4feff', { s: seed + d, z: 0 }), motion('mist', cx + d - 16, FEET - 12, 32, 10, '#ffffff', { s: d, z: 0 }))
  out.still(back, 0)
  yield
  const inside = new Painter(w, GAME_HEIGHT)
  for (const [f, h, k] of [[0.055, 24, 1], [0.2, 26, 1], [0.375, 50, 0], [0.42, 72, 0], [0.585, 74, 0], [0.63, 52, 0], [0.945, 26, 1]] as const) {
    if (k) cycad(inside, w * f, FEET + 2, h, f < 0.5 ? LEAF : LIME, BARK, seed + Math.round(f * 100))
    else treeFern(inside, w * f, FEET + 2, h, f > 0.4 && f < 0.6 ? LIME : FERN, BARK, seed + Math.round(f * 40))
  }
  // Mariposario: arbustos cuajados de flor; galerías con cestas colgadas; pabellón de orquídeas en árbol muerto.
  for (const [k, d] of spread(w - 50, 17, rngOf(seed + 4)).entries()) {
    const x = 25 + d
    if (Math.abs(x - cx) < 14) continue
    const l = x < w * 0.25
    clump(inside, x, FEET - (l ? 6 : 3), l ? 11 : 9, l ? 11 : 7, k % 2 ? LEAF : LEAF_D, k + 3, { leaf: 3, ragged: 0.8, dots: l ? [PINK, YEL, CORAL, PURPLE][k % 4] ?? PINK : k % 2 ? PINK : YEL, dotAmount: l ? 0.38 : 0.18 })
  }
  for (const f of [0.255, 0.3, 0.7, 0.745]) {
    const x = w * f
    cable(inside, x, 62, x, 69, 0, [96, 90, 84])
    clump(inside, x, 71, 7, 4, f < 0.5 ? LEAF : FERN, Math.round(x), { leaf: 3, ragged: 0.9, dots: f < 0.5 ? RED : PURPLE, dotAmount: 0.3 })
    clump(inside, x + 3, 76, 3, 5, LEAF_D, Math.round(x) + 1, { leaf: 3, ragged: 0.9 })
  }
  const ox = w * 0.86
  limb(inside, [[ox - 4, FEET], [ox, FEET - 26], [ox - 12, FEET - 46]], 6, 2, BARK, seed + 5, {})
  limb(inside, [[ox, FEET - 26], [ox + 14, FEET - 40]], 4, 2, BARK, seed + 6, {})
  for (const [dx, dy, r] of [[-12, -47, PURPLE], [-5, -34, PINK], [4, -29, PURPLE], [14, -41, PINK], [-8, -40, CREAM]] as const) clump(inside, ox + dx, FEET + dy, 5, 4, LEAF, Math.round(dx + dy), { leaf: 3, ragged: 0.9, dots: r, dotAmount: 0.5 })
  gradePhase(inside, s.phase, 0.7)
  out.swing(inside, 0, FEET, 1.1, seed)
  const floor = new Painter(w, GAME_HEIGHT)
  deck(floor, 0, w, FEET)
  gradePhase(floor, s.phase)
  out.still(floor, 0)
  yield
  // Delante del público: hierro blanco, vidrio con reflejos, zócalo de piedra y las puertas de los extremos.
  const E = EDGE
  const W = w + E * 2
  const veil = new Painter(W, GAME_HEIGHT)
  for (let y = 8; y < FEET - 6; y++) for (let x = E + x0; x < E + x1; x++) {
    const t = top(x - E)
    if (y < t) continue
    const sh = (((x + Math.round((y - t) * 0.6)) % 38) + 38) % 38
    veil.put(x, y, sh < 5 || (sh > 8 && sh < 10) ? FOAM : rgb('#bfe6e8'), sh < 5 ? 0.26 : sh > 8 && sh < 10 ? 0.2 : 0.07)
  }
  const iron = new Painter(W, GAME_HEIGHT)
  iron.begin()
  for (let x = E + x0; x <= E + x1; x++) {
    const t = top(x - E)
    const n = top(x + 1 - E)
    for (let y = Math.min(t, n) - 1; y <= Math.max(t, n) + 1; y++) iron.put(x, y, tone(WHITE, y < t ? 0.7 : 0.1))
  }
  const bays = Math.round((x1 - x0) / 26)
  for (let k = 0; k <= bays; k++) {
    const x = Math.round(E + x0 + ((x1 - x0) * k) / bays)
    for (let y = Math.round(top(x - E)); y < FEET + 5; y++) {
      iron.put(x, y, tone(WHITE, 0.6))
      iron.put(x + 1, y, tone(WHITE, -0.2))
    }
  }
  for (const y of [FEET - 33, FEET - 47]) for (let x = E + x0; x < E + x1; x++) if (y > top(x - E)) iron.put(x, y, tone(WHITE, y === FEET - 33 ? 0.5 : 0.2))
  // Arquillos de forja bajo la imposta.
  for (let x = E + x0; x < E + x1; x++) {
    const u = ((x - E - x0) * bays) / (x1 - x0)
    const f = u - Math.floor(u)
    const y = FEET - 32 + Math.pow(Math.abs(f - 0.5) * 2, 2.4) * 9
    iron.put(x, y, tone(WHITE, 0.2))
  }
  iron.end({ ink: 0.42, shadow: 0 })
  // Linternas de las tres naves y crestería.
  for (const [f, y, r] of [[0.5, 15, 17], [0.13, 38, 9], [0.87, 38, 9]] as const) {
    const lx = Math.round(E + x0 + (x1 - x0) * f)
    dome(iron, lx, y, r, r * 0.58, WHITE, { ribs: 5, rings: 1, frame: WHITE })
    ball(iron, lx, y - r * 0.58 - 2, 1.8, 2.6, AMBER, { gloss: 0.8 })
  }
  for (let x = E + x0 + 6; x < E + x1 - 4; x += 6) iron.put(x, top(x - E) - 2, tone(WHITE, 0.6))
  for (const veins of [veil, iron]) gradePhase(veins, s.phase, 0.7)
  veil.over(iron)
  yield
  const base = new Painter(W, GAME_HEIGHT)
  wall(base, E + x0 - 3, FEET - 5, E + x1 + 3, FEET + 9, 'stone', STONE, { size: 6, seed: seed + 2 })
  base.begin()
  base.rect(E + x0 - 5, FEET - 7, x1 - x0 + 10, 2, tone(STONE, 0.7))
  base.end({ ink: 0.55, shadow: 0.3 })
  // Pórtico central con puerta de cristal y escalinata.
  const dx = E + cx
  for (const d of [-1, 1] as const) {
    wall(base, dx + (d < 0 ? -24 : 13), FEET - 27, dx + (d < 0 ? -12 : 25), FEET + 9, 'stone', STONE, { size: 5, seed: seed + 12 + d })
    ball(base, dx + d * 18.5, FEET - 31, 3.4, 3.6, VERDIGRIS)
  }
  poly(base, [[dx - 27, FEET - 26], [dx, FEET - 38], [dx + 28, FEET - 26]], (x, y) => tone(CREAM, y > FEET - 28 || Math.abs(x - dx) > (y - FEET + 38) * 2 ? 0.6 : 0))
  emblem(base, dx, FEET - 30, 2.4)
  door(base, dx + 0.5, FEET + 7, 21, 30, WHITE, { frame: VERDIGRIS, double: true, glass: 0.8, lit: on })
  // Césped, estanques largos y parterres delante, con las dos bocas del paseo a los lados.
  mass(base, 0, W, (x) => FEET + 8 + Math.sin(x * 0.05) * 1.2, GAME_HEIGHT, TURF, { relief: 8, seed: seed + 8 })
  paving(base, dx - 26, dx + 26, FLAG, { from: FEET + 8, seed: seed + 3, size: 15 })
  for (const d of [-1, 1] as const) {
    const pc = dx + d * 92
    base.begin()
    base.area(pc - 38, 115, pc + 39, 132, (x, y) => {
      const u = Math.abs(x - pc) / 37
      const v = Math.abs(y - 123) / 7.5
      const e = Math.max(u, v)
      if (e > 1) return null
      if (e > 0.93 || v > 0.72) return tone(STONE, y < 119 ? 0.7 : 0.1 + ((x + 200) % 11 === 0 ? -0.5 : 0))
      return tone(WATER, Math.abs(base.noise(x, y * 2.6, 9, seed) - 0.5) < 0.06 ? 0.9 : 0.1 + (123 - y) * 0.05)
    })
    base.end({ ink: 0.55, shadow: 0.2 })
    for (const [q, r] of [[-22, 5], [-9, 4], [16, 5], [26, 3.4]] as const) {
      base.begin()
      base.area(pc + q - 6, 119, pc + q + 7, 127, (x, y) => (Math.hypot((x - pc - q) / r, (y - 123) / 1.9) < 1 && !(x > pc + q && y === 123) ? tone(LIME, 0.35 - (x - pc - q) * 0.08) : null))
      base.end({ ink: 0.45, shadow: 0 })
    }
    for (const q of [-20, 18]) base.rect(pc + q, 120, 3, 2, tone(PINK, 0.6))
    base.life.push(motion('jet', pc, 122, d * 5, 15, '#f4feff', { s: seed + d }), motion('jet', pc, 122, d * -5, 15, '#f4feff', { s: seed + d + 2 }), motion('glint', pc - 30, 120, 60, 6, '#f4feff', { s: seed + d }))
    flowerBed(base, d < 0 ? E + 14 : dx + 138, d < 0 ? dx - 138 : E + w - 14, GROUND_Y + 2, seed + 11 + d, d < 0 ? [PINK, PURPLE] : [YEL, CORAL])
    topiary(base, dx + d * 38, GROUND_Y + 9, 42, seed + 20 + d, true)
  }
  gradeLit(base, s.phase, LIGHTS)
  if (on) for (const f of [0.13, 0.5, 0.87]) base.life.push(motion('glow', E + w * f, FEET - 40, 80, 60, '#ffe9a8', { s: f * 9 }))
  base.life.push(
    motion('flit', E + 24, 44, 84, 34, '#ffb04a', { c2: '#fff4d0', s: 2 }), motion('flit', E + 30, 54, 70, 30, '#6ab8f0', { c2: '#ffffff', s: 5 }), motion('flit', E + 20, 50, 90, 38, '#f07ab0', { c2: '#fff0f8', s: 9 }),
    motion('flit', E + w - 100, 50, 76, 30, '#b48af0', { c2: '#ffffff', s: 12 }),
  )
  veil.over(base)
  out.still(veil, 1, -E)
  yield
  const front = edged(w)
  banner(front, E + 16, GAME_HEIGHT - 4, 96, SKYWARD, 'wing')
  streetLamp(front, dx - 140, GAME_HEIGHT - 3, on, seed + 1)
  streetLamp(front, dx + 140, GAME_HEIGHT - 3, on, seed + 2)
  fernBush(front, E + 4, GAME_HEIGHT + 1, 13, FERN, seed + 6)
  clump(front, E + w - 6, GAME_HEIGHT, 15, 8, LEAF, seed + 7, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.2 })
  cycad(front, E + w - 26, GAME_HEIGHT - 2, 20, FERN, BARK, seed + 9)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -E)
}

/** Perfil del invernadero: nave alta en el centro, un pabellón en cada punta y galerías bajas entre ellos. */
function houseTop(x: number, x0: number, x1: number): number {
  const u = (x - x0) / (x1 - x0)
  let y = u < 0.13 || u > 0.87 ? 200 : 60
  for (const [c, r, t] of [[0.5, 0.185, 15], [0.13, 0.135, 38], [0.87, 0.135, 38]] as const) {
    const d = Math.abs(u - c) / r
    if (d < 1) y = Math.min(y, t + (1 - Math.sqrt(1 - Math.pow(d, 2.3))) * (c === 0.5 ? 45 : 50))
  }
  return Math.min(y, FEET - 14)
}

// ------------------------------------------------------------------ jardín entre aviarios

/** Jardín de flores entre dos aviarios: arcos de rosas sobre el paseo, setos y un estanque con nenúfares. */
export function* gardenSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const cx = w / 2
  const back = new Painter(w, GAME_HEIGHT)
  clump(back, cx, FEET + 1, w * 0.52, 12, HEDGE, seed, { leaf: 3, ragged: 0.25, flat: true })
  deck(back, 0, w, FEET)
  gradePhase(back, s.phase)
  const trees = new Painter(w, GAME_HEIGHT)
  for (const [f, h] of [[0.24, 40], [0.76, 46]] as const) conifer(trees, w * f, FEET, h, 13, HEDGE, BARK, seed + f * 10)
  broadleaf(trees, cx, FEET, 52, 34, seed % 2 ? ramp('#e08ab0', 1, '#4a2458', '#fff0f4') : LIME, BARK, seed + 5, { dots: PINK, dotAmount: 0.12 })
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  out.still(back, 0)
  yield
  const mid = edged(w)
  const E = EDGE
  // Arcos de rosas por los que pasa el público.
  for (const f of [0.2, 0.5, 0.8]) roseArch(mid, E + w * f, on, seed + f * 10)
  mass(mid, 0, mid.w, (x) => FEET + 4 + Math.sin(x * 0.06 + seed) * 1.2, GAME_HEIGHT, TURF, { relief: 8, seed: seed + 1 })
  // Estanque con nenúfares y borde de piedra.
  mid.begin()
  mid.area(E + cx - 27, 116, E + cx + 28, 133, (x, y) => {
    const d = Math.hypot((x - E - cx) / 26, (y - 124) / 7)
    return d > 1 ? null : tone(WATER, d > 0.86 ? -0.7 : Math.abs(mid.noise(x, y * 2.6, 9, seed) - 0.5) < 0.06 ? 0.9 : 0.1)
  })
  mid.end({ ink: 0.55, shadow: 0 })
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2
    rock(mid, E + cx + Math.cos(a) * 28, 126 + Math.sin(a) * 8, 4 + hash(k, seed) * 2, 4, STONE, seed + k, { facet: 4 })
  }
  for (const [dx, dy] of [[-13, 3], [-3, -2], [10, 2]] as const) {
    mid.begin()
    mid.area(E + cx + dx - 4, 122 + dy, E + cx + dx + 5, 126 + dy, (x, y) => (Math.hypot((x - E - cx - dx) / 4, (y - 124 - dy) / 1.7) < 1 ? tone(LIME, 0.3 - (x - E - cx - dx) * 0.08) : null))
    mid.end({ ink: 0.45, shadow: 0 })
    if (dx !== 10) mid.rect(E + cx + dx, 122 + dy, 2, 2, tone(PINK, 0.6))
  }
  flowerBed(mid, E + 2, E + cx - 32, GROUND_Y + 7, seed + 4, [PINK, YEL])
  flowerBed(mid, E + cx + 32, E + w - 2, GROUND_Y + 7, seed + 6, [PURPLE, CORAL])
  gradePhase(mid, s.phase)
  mid.life.push(motion('glint', E + cx - 20, 120, 40, 7, '#f4feff', { s: seed }))
  if (on) for (const f of [0.2, 0.5, 0.8]) mid.life.push(motion('glow', E + w * f, FEET - 26, 34, 30, '#ffd27a', { s: 10 + f * 9 }))
  out.still(mid, 1, -E)
  yield
  const front = edged(w)
  for (const x of [E - 2, E + w + 2]) {
    rock(front, x, GAME_HEIGHT + 1, 16, 12, STONE, seed + x, { facet: 6, cap: LEAF })
    clump(front, x + (x < E + cx ? 14 : -14), GAME_HEIGHT, 9, 6, LEAF, seed + x + 1, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.25 })
  }
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -E)
}

function roseArch(p: Painter, x: number, on: boolean, seed: number): void {
  p.begin()
  for (let k = 0; k <= 40; k++) {
    const a = Math.PI * (k / 40)
    const px = x - Math.cos(a) * 9
    const py = FEET - 19 - Math.sin(a) * 9
    p.rect(px, py, 2, 2, tone(WHITE, 0.4 - k * 0.015))
  }
  for (const d of [-9, 9]) p.rect(x + d, FEET - 19, 2, 21, tone(WHITE, d < 0 ? 0.4 : -0.1))
  p.end({ ink: 0.45, shadow: 0.15 })
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * (k / 8)
    clump(p, x - Math.cos(a) * 10 + 1, FEET - 18 - Math.sin(a) * 10, 5, 4, k % 2 ? LEAF : LEAF_D, seed + k, { leaf: 3, ragged: 0.9, dots: k % 3 ? PINK : RED, dotAmount: 0.34 })
  }
  for (const d of [-10, 10]) clump(p, x + d, FEET - 6, 4, 8, LEAF, seed + d, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.25 })
  if (on) p.rect(x, FEET - 27, 2, 3, [255, 236, 170])
}
