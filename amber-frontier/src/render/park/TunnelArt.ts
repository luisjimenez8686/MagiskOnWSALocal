import { GAME_HEIGHT } from '../../game/config'
import { AMBER, ball, board, cable, CONCRETE, OAK, pane, STEEL, wall, WHITE } from '../art/build'
import { anemone, brainCoral, branchCoral, broadleaf, cycad, fanCoral, fernBush, kelp, treeFern } from '../art/flora'
import { waterfall } from '../art/geo'
import { clump, mass, rock, spread } from '../art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { hash } from '../sprites/dino/Raster'
import {
  AQUA, banner, BARK, BRONZE, CLIFF, CORAL, CREAM, EDGE, edged, FALL, FEET, FERN, FOAM, isLit, LEAF, LIGHTS, LIME, OCEAN, PINK, PURPLE, RED, STONE, streetLamp, TEAL, WARM, WATER, YEL,
} from './parkKit'
import { tubeBack, tubeFront } from './OceanArt'
import { PlotBuilder, statue, type PlotSpec } from './PlotArt'

// ------------------------------------------------------------------ edificio del túnel

/** Entrada del Oceanario: cubierta de concha en tres velas, vestíbulo acristalado y bajada al túnel de cristal. */
export function* tunnelSteps(s: PlotSpec, out: PlotBuilder, water: RGB): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const hall = w - 98
  const back = new Painter(w + EDGE, GAME_HEIGHT)
  // Vestíbulo: pared azul con olas de mosaico, taquillas y el esqueleto de un ictiosaurio colgado.
  const inner = ramp(on ? '#4f86a8' : '#8cc6d6', 0.9, '#1c2f66', '#ffffff')
  back.area(8, 40, hall + 10, FEET + 1, (x, y) => {
    if (y < shellTop(x, hall) + 4) return null
    const v = Math.sin(x * 0.12 + Math.sin(y * 0.2) * 0.6 + y * 0.35)
    return tone(inner, 0.45 - ((y - 40) / 60) * 0.6 + (v > 0.8 ? 0.35 : 0) + (x % 22 === 0 ? -0.35 : 0))
  })
  const bones = dinoPortrait('ichthyosaurus')
  statue(back, bones, 88, 80, ramp('#efe6cc', 0.9, '#5a6a8a', '#ffffff'))
  for (const dx of [-16, 14]) cable(back, 88 + dx, 46, 88 + dx, 66, 0, [226, 236, 246])
  // Cuatro taquillas con su cola de postes y cordón.
  for (const x of [22, 42, 62, 82]) {
    pane(back, x, FEET - 18, 14, 11, { frame: WHITE, lit: on })
    back.rect(x + 5, FEET - 15, 4, 4, tone(ramp('#d8a070', 0.8), 0.3))
    back.rect(x + 3, FEET - 11, 8, 4, tone(x % 40 === 22 ? TEAL : CORAL, 0.2))
    back.rect(x - 1, FEET - 6, 16, 6, tone(OCEAN, 0.1))
    back.rect(x - 1, FEET - 6, 16, 1, tone(WHITE, 0.6))
  }
  gradeLit(back, s.phase, LIGHTS, on ? 0.35 : 1)
  // Gran ventanal del acuario: catorce metros de arrecife detrás del público.
  const reef = new Painter(back.w, GAME_HEIGHT)
  panorama(reef, 128, hall - 34, 54, FEET - 6)
  gradePhase(reef, s.phase, 0.25)
  back.over(reef)
  back.life.push(
    motion('fish', 134, 58, hall - 174, 30, '#ffb14a', { c2: '#fff2c0', s: 2, z: 0 }), motion('fish', 134, 62, hall - 174, 28, '#5ad0ff', { c2: '#eaffff', s: 7, z: 0 }), motion('fish', 134, 66, hall - 174, 22, '#ff7a9a', { c2: '#ffe8f0', s: 11, z: 0 }),
    motion('bubbles', 150, 92, 20, 34, '#f0fdff', { s: 5, z: 0 }), motion('bubbles', hall - 70, 92, 20, 34, '#f0fdff', { s: 9, z: 0 }), motion('glint', 136, 57, hall - 178, 5, '#f4feff', { s: 4, z: 0 }),
  )
  tubeBack(back, hall - 6, w + EDGE, water, on)
  back.begin()
  back.area(0, FEET, hall, FEET + 5, (x, y) => (y === FEET ? tone(WHITE, 0.7) : tone(AQUA, (x % 12 === 0 ? -0.5 : 0.1) - (y - FEET) * 0.12)))
  back.end({ ink: 0.5, shadow: 0 })
  out.still(back, 0)
  yield
  const E = EDGE
  const mid = edged(w)
  // Muro cortina: montantes blancos y vidrio que deja ver a quien entra.
  const veil = new Painter(mid.w, GAME_HEIGHT)
  for (let y = 40; y < FEET; y++) for (let x = E + 12; x < E + hall; x++) {
    if (y < shellTop(x - E, hall) + 6) continue
    const sh = (x + Math.round(y * 0.6)) % 44
    veil.put(x, y, sh < 6 ? FOAM : rgb('#a8dcee'), sh < 6 ? 0.28 : 0.1)
  }
  veil.begin()
  for (let x = E + 12; x <= E + hall; x += 20) for (let y = Math.round(shellTop(x - E, hall)) + 5; y < FEET + 5; y++) {
    veil.put(x, y, tone(WHITE, 0.6))
    veil.put(x + 1, y, tone(WHITE, -0.25))
  }
  for (let x = E + 12; x < E + hall; x++) if (FEET - 24 > shellTop(x - E, hall) + 6) {
    veil.put(x, FEET - 24, tone(WHITE, 0.45))
    veil.put(x, FEET - 23, tone(WHITE, -0.3))
  }
  veil.end({ ink: 0.4, shadow: 0 })
  gradePhase(veil, s.phase, 0.6)
  // Roca por la que el túnel se mete en el agua.
  const cliffTop = (x: number): number => 66 + Math.sin(x * 0.09 + seed) * 4 - clamp((x - E - hall - 10) / 60, 0, 1) * 10 + clamp((E + hall + 26 - x) / 26, 0, 1) * 22
  const stone = new Painter(mid.w, GAME_HEIGHT)
  mass(stone, E + hall - 14, mid.w, cliffTop, GAME_HEIGHT, CLIFF, { facet: 11, moss: LEAF, relief: 14, seed: seed + 31, gully: 0.6, ridge: 1 })
  for (const x of spread(w - hall, 5, rngOf(seed + 3))) clump(stone, E + hall + x, cliffTop(E + hall + x) + 1, 11, 6, hash(Math.round(x), 3) > 0.5 ? LEAF : FERN, Math.round(x) + 3, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.12 })
  treeFern(stone, E + hall + 46, cliffTop(E + hall + 46) + 4, 38, FERN, BARK, seed + 3)
  cycad(stone, E + hall + 14, cliffTop(E + hall + 14) + 3, 20, LIME, BARK, seed + 4)
  waterfall(stone, E + hall + 66, Math.round(cliffTop(E + hall + 66)) + 4, 136, 9, FALL, seed + 6)
  gradePhase(stone, s.phase)
  // Boca del túnel abierta en la roca: aro de acero y vidrio.
  const hole = new Painter(mid.w, GAME_HEIGHT)
  tubeFront(hole, E + hall - 8, mid.w, FEET + 5)
  punch(stone, E + hall - 12, E + hall + 54, FEET - 25, FEET + 5)
  gradePhase(hole, s.phase, 0.5)
  mid.over(veil)
  mid.over(cut(hole, E + hall - 12, E + hall + 54))
  mid.over(stone)
  yield
  const shell = new Painter(mid.w, GAME_HEIGHT)
  shellRoof(shell, E, hall)
  wall(shell, E + 6, FEET - 3, E + hall + 2, FEET + 7, 'concrete', CONCRETE, { seed: 5 })
  shell.begin()
  shell.rect(E + 4, FEET - 5, hall, 2, tone(WHITE, 0.7))
  shell.end({ ink: 0.5, shadow: 0.25 })
  // Suelo de mosaico con olas.
  shell.area(0, FEET + 7, E + hall + 8, GAME_HEIGHT, (x, y) => {
    const t = (y - FEET - 7) / (GAME_HEIGHT - FEET - 7)
    const k = 5 + t * 7
    const v = y - FEET + Math.sin((x - E) / (4 + t * 9)) * (1 + t * 1.6)
    const b = Math.floor(v / k) % 2
    return tone(b ? AQUA : CREAM, 0.25 + (hash(Math.floor(x / (2 + t * 3)), Math.floor(y / 2), 3) - 0.5) * 0.5)
  })
  cylinder(shell, E + 48, 134, on)
  statue(shell, dinoPortrait('ichthyosaurus', false, 'walk', 2), E + 132, 116, BRONZE)
  plinth(shell, E + 132, 133)
  touchPool(shell, E + 222, 134)
  cylinder(shell, E + hall - 34, 134, on, true)
  gradePhase(shell, s.phase, 1)
  mid.over(shell)
  mid.life.push(motion('glint', E + 188, 112, 68, 6, '#f4feff', { s: seed }), motion('crab', E + 206, 118, 26, 0, '#e8604a', { s: 3 }), motion('jelly', E + hall - 50, 72, 32, 46, '#f0a8e8', { c2: '#ffd8ff', s: 1 }), motion('jelly', E + hall - 50, 72, 32, 46, '#a8c8ff', { c2: '#e8f4ff', s: 6 }))
  if (on) {
    mid.glow(E + 48, 100, 34, 48, rgb('#7fe6ff'), 0.45, false)
    mid.glow(E + 70, FEET - 16, 90, 24, WARM, 0.3)
    mid.glow(E + 200, FEET - 26, 100, 34, rgb('#7fe6ff'), 0.3)
    mid.glow(E + hall - 34, 100, 34, 48, rgb('#c8a0ff'), 0.45, false)
    mid.life.push(motion('glow', E + 48, 100, 84, 100, '#6fdcff', { s: 2 }), motion('glow', E + hall - 34, 100, 84, 100, '#c8a0ff', { s: 5 }))
  }
  mid.life.push(
    motion('bubbles', E + 36, 124, 24, 56, '#f0fdff', { s: 3 }),
    motion('fish', E + 30, 78, 36, 34, '#ffb14a', { c2: '#fff2c0', s: 4 }),
  )
  out.still(mid, 1, -E)
  yield
  const front = edged(w)
  streetLamp(front, E + 88, GAME_HEIGHT - 3, on, seed + 2)
  streetLamp(front, E + 176, GAME_HEIGHT - 3, on, seed + 3)
  banner(front, E + 2, GAME_HEIGHT - 4, 100, OCEAN, 'wave')
  for (const [x, ww, h] of [[hall + 8, 17, 13], [hall + 34, 13, 9], [hall + 82, 18, 16]] as const) rock(front, E + x, GAME_HEIGHT + 1, ww, h, CLIFF, seed + x, { facet: 6, cap: LEAF })
  fernBush(front, E + hall + 52, GAME_HEIGHT + 1, 13, FERN, seed + 4)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -E)
}

/** Vacía un hueco redondeado en la roca (lo de detrás queda a la vista). */
function punch(p: Painter, x0: number, x1: number, y0: number, y1: number): void {
  p.clear((x, y) => {
    if (x < x0 || x >= x1 || y < y0 || y >= y1) return false
    const e = Math.min(x - x0, x1 - 1 - x)
    return e > 9 || y - y0 > 9 - Math.sqrt(Math.max(0, 81 - (9 - e) * (9 - e)))
  })
}

/** Se queda solo con las columnas de `x0` a `x1`. */
function cut(p: Painter, x0: number, x1: number): Painter {
  p.clear((x) => x < x0 || x >= x1)
  return p
}

/** Valvas de la cubierta, de las puntas al centro: centro, medio ancho (partes del vestíbulo) y alto (px). */
const SHELLS = [[0.1, 0.125, 34], [0.905, 0.12, 36], [0.28, 0.16, 50], [0.74, 0.16, 52], [0.51, 0.19, 68]] as const

/** Canto superior de la cubierta: cinco valvas encadenadas, la central más alta. */
function shellTop(x: number, w: number): number {
  let y = 200
  for (const [c, r, h] of SHELLS) {
    const u = (x / w - c) / r
    if (Math.abs(u) < 1) y = Math.min(y, FEET - 24 - h * Math.pow(1 - Math.abs(u) ** 2.2, 0.62))
  }
  return y
}

function shellRoof(p: Painter, x0: number, w: number): void {
  for (const [k, [c, r, h]] of SHELLS.entries()) {
    const cx = x0 + w * c
    const rx = w * r
    p.begin()
    p.area(cx - rx - 2, FEET - 26 - h, cx + rx + 3, FEET - 22, (x, y) => {
      const u = (x - cx) / rx
      if (Math.abs(u) >= 1) return null
      const t = FEET - 24 - h * Math.pow(1 - Math.abs(u) ** 2.2, 0.62)
      const low = FEET - 24 - (h - 13) * Math.pow(1 - Math.abs(u) ** 2.4, 0.7)
      if (y < t || y > low) return null
      // Nervios radiales de la valva, blancos y nácar.
      const a = Math.atan2(FEET - 24 - y, x - cx)
      const f = (a / Math.PI) * 15
      const g = f - Math.floor(f)
      const rib = g < 0.16 ? -0.55 : 0.62 - Math.abs(g - 0.58) * 0.9
      return tone(Math.floor(f) % 2 ? WHITE : k % 2 ? CREAM : AQUA, rib + (0.35 - (x - cx) / rx * 0.3) - (y > low - 2 ? 0.55 : 0))
    })
    p.end({ ink: 0.5, shadow: 0.35 })
  }
  // Remate: la perla de ámbar en la valva central.
  ball(p, x0 + w * 0.51, FEET - 31, 5, 5, AMBER, { gloss: 0.9 })
}

/** Ventanal del arrecife: agua en degradado, roca con corales y algas, y el marco de acero. */
function panorama(p: Painter, x0: number, x1: number, y0: number, y1: number): void {
  p.begin()
  p.area(x0 - 2, y0 - 2, x1 + 2, y1 + 2, (_, y) => tone(STEEL, y < y0 ? 0.7 : y >= y1 ? -0.3 : 0.1))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.area(x0, y0, x1, y1, (x, y) => tone(WATER, 0.75 - ((y - y0) / (y1 - y0)) * 1.1 + ((x + y * 0.7) % 31 < 5 ? 0.25 : 0)))
  mass(p, x0, x1, (x) => y1 - 6 - Math.abs(Math.sin(x * 0.045)) * 9 - Math.sin(x * 0.17) * 2, y1, CLIFF, { facet: 5, relief: 8, seed: 12 })
  for (const [k, q] of spread(x1 - x0 - 16, 14, rngOf(17)).entries()) {
    const x = x0 + 8 + q
    const b = y1 - 5 - Math.abs(Math.sin(x * 0.045)) * 7
    if (k % 4 === 0) kelp(p, x, y1 - 2, 26, KELP, k)
    else if (k % 4 === 1) branchCoral(p, x, b, 11, k % 3 ? CORAL : PINK, CREAM, k)
    else if (k % 4 === 2) brainCoral(p, x, b, 6, 5, k % 3 ? YEL : PURPLE, k)
    else fanCoral(p, x, b, 9, k % 3 ? PURPLE : CORAL, k)
  }
  p.clear((_, y) => y >= y1 + 3)
  for (let x = x0 + 34; x < x1 - 8; x += 34) p.rect(x, y0, 2, y1 - y0, tone(STEEL, 0.5))
}

/** Poza táctil a la altura de los niños: vaso de roca con estrellas, anémonas y erizos. */
function touchPool(p: Painter, cx: number, base: number): void {
  const top = base - 24
  p.begin()
  p.area(cx - 42, top, cx + 43, base + 1, (x, y) => {
    const u = (x - cx) / 42
    const v = (y - top) / 24
    if (Math.abs(u) > 1 - v * 0.08 || y < top + Math.abs(Math.sin(x * 0.21)) * 1.6) return null
    p.facet(x, y * 1.2, 8, 41, F)
    return tone(STONE, 0.25 - u * 0.4 - v * 0.3 + F.tilt * 0.4 - (F.crack ? 0.6 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  p.begin()
  p.area(cx - 37, top - 1, cx + 38, top + 11, (x, y) => (Math.hypot((x - cx) / 37, (y - top - 5) / 5.4) > 1 ? null : tone(WATER, (Math.abs(p.noise(x, y * 2.6, 8, 5) - 0.5) < 0.06 ? 0.9 : 0.25) - (y < top + 1 ? 0.6 : 0))))
  p.end({ ink: 0.5, shadow: 0 })
  anemone(p, cx - 24, top + 8, 7, PINK, CREAM, 3)
  anemone(p, cx + 26, top + 7, 6, PURPLE, CREAM, 5)
  for (const [dx, dy, r] of [[-8, 7, CORAL], [13, 5, RED]] as const) for (let a = 0; a < 5; a++) for (let q = 0; q < 4; q++) p.rect(cx + dx + Math.cos((a / 5) * Math.PI * 2 - 1.57) * q, top + dy + Math.sin((a / 5) * Math.PI * 2 - 1.57) * q * 0.55, 2, 1, tone(r, 0.5 - q * 0.15))
  board(p, cx - 12, top + 13, 25, 9, OAK, AMBER, { ink: 0.5, shadow: 0.2 })
  for (const d of [-6, 0, 6]) p.rect(cx + d - 1, top + 16, 3, 3, tone(CREAM, 0.6))
}
const F = { tilt: 0, crack: false }
const KELP = ramp('#7d9a35', 1, '#173f3a', '#f2ffb0')

/** Acuario cilíndrico de 1,7 m del primer plano, con corales y peces; o, en penumbra violeta, el de las medusas. */
function cylinder(p: Painter, cx: number, base: number, on: boolean, jelly = false): void {
  const hw = 20
  const top = base - 72
  p.begin()
  p.area(cx - hw, top, cx + hw + 1, base - 8, (x, y) => {
    const u = (x - cx) / hw
    const edge = Math.abs(u) > 0.93
    if (edge) return tone(WHITE, u < 0 ? 0.6 : -0.1)
    const l = 0.35 - (y - top) * 0.009 - Math.abs(u) * 0.2 + (Math.abs(p.noise(x, y * 2, 9, 5) - 0.5) < 0.05 ? 0.5 : 0) + (on ? 0.2 : 0)
    return tone(jelly ? DEEP : WATER, l)
  })
  p.end({ ink: 0.5, shadow: 0.35 })
  if (!jelly) {
  kelp(p, cx - 11, base - 9, 38, KELP, 3)
  brainCoral(p, cx + 9, base - 8, 8, 7, YEL, 5)
  branchCoral(p, cx - 3, base - 8, 15, CORAL, CREAM, 7)
  fanCoral(p, cx + 3, base - 8, 11, PURPLE, 9)
  }
  for (const [y, h, r] of [[base - 9, 9, STONE], [top - 5, 6, STEEL]] as const) {
    p.begin()
    p.area(cx - hw - 4, y, cx + hw + 5, y + h, (x, yy) => tone(r, 0.45 - ((x - cx) / hw) * 0.5 - (yy - y) * 0.07 + (yy === y ? 0.4 : 0)))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  for (let y = top + 3; y < base - 12; y++) {
    p.put(cx - 14, y, FOAM, 0.6)
    p.put(cx - 13, y, FOAM, 0.35)
    if (y % 9 < 6) p.put(cx + 14, y, FOAM, 0.3)
  }
}

const DEEP = ramp('#4a4ab0', 0.95, '#15164a', '#e8d8ff')

function plinth(p: Painter, cx: number, base: number): void {
  p.begin()
  p.area(cx - 27, base - 17, cx + 28, base + 1, (x, y) => {
    const k = y - base + 17
    if (Math.abs(x - cx) > (k < 3 || k > 14 ? 27 : 24)) return null
    return tone(STONE, (k === 0 ? 0.85 : k < 3 ? 0.4 : 0.1) - ((x - cx) / 27) * 0.35 + p.relief(x, y, 5, 3) * 0.6)
  })
  p.end({ ink: 0.6, shadow: 0.4 })
  board(p, cx - 11, base - 12, 23, 8, OAK, AMBER, { ink: 0.5, shadow: 0.15 })
  for (let i = -7; i < 8; i += 2) p.rect(cx + i, base - 9, i % 3 ? 2 : 1, 1, tone(CREAM, 0.6))
}

// ------------------------------------------------------------------ istmo entre lagunas

/** Collado de roca entre dos lagunas: el túnel lo atraviesa por una gruta con luz, y arriba crece un jardín. */
export function* isthmusSteps(s: PlotSpec, out: PlotBuilder, water: RGB): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const E = EDGE
  const back = edged(w)
  tubeBack(back, 0, back.w, mix(water, [90, 80, 96], 0.45), on)
  // Pared de gruta vista a través del vidrio.
  for (let x = 0; x < back.w; x++) for (let y = FEET - 21; y < FEET - 1; y++) if (back.noise(x, y * 1.4, 8, seed) > 0.56) back.put(x, y, tone(CLIFF, -0.4 + back.relief(x, y, 7, seed)), 0.7)
  back.life.push(motion('glow', E + w / 2, FEET - 14, 70, 40, '#8fe6ff', { s: seed % 5, z: 0 }))
  out.still(back, 0, -E)
  yield
  const top = (x: number): number => 60 + Math.pow(Math.abs(x - E - w / 2) / (w / 2 + E), 2) * 12 + Math.sin(x * 0.13 + seed) * 3
  const glass = edged(w)
  tubeFront(glass, 0, glass.w, FEET + 5)
  gradePhase(glass, s.phase, 0.5)
  const stone = edged(w)
  mass(stone, 0, stone.w, top, GAME_HEIGHT, CLIFF, { facet: 12, moss: LEAF, relief: 15, seed: seed + 11, gully: 0.7, ridge: 1 })
  for (const x of spread(w, 5, rngOf(seed + 3))) clump(stone, E + x, top(E + x) + 1, 11 + hash(Math.round(x), 3) * 4, 6, hash(Math.round(x), 5) > 0.5 ? LEAF : LIME, Math.round(x) + seed, { leaf: 3, ragged: 0.8, dots: hash(Math.round(x), 7) > 0.5 ? PINK : YEL, dotAmount: 0.14 })
  if (seed % 2) waterfall(stone, E + w * 0.5, Math.round(top(E + w * 0.5)) + 24, 137, 8, FALL, seed + 5)
  punch(stone, E + 9, E + w * 0.5 - 6, FEET - 25, FEET + 5)
  punch(stone, E + w * 0.5 + 7, E + w - 9, FEET - 25, FEET + 5)
  gradePhase(stone, s.phase)
  glass.over(stone)
  out.still(glass, 1, -E)
  const trees = edged(w)
  if (seed % 3 === 0) broadleaf(trees, E + w * 0.46, top(E + w * 0.46) + 3, 44, 40, LEAF, BARK, seed + 2, { dots: PINK, dotAmount: 0.08 })
  else {
    treeFern(trees, E + w * 0.34, top(E + w * 0.34) + 4, 40, FERN, BARK, seed + 2)
    treeFern(trees, E + w * 0.62, top(E + w * 0.62) + 4, 30, LIME, BARK, seed + 4)
  }
  gradePhase(trees, s.phase)
  out.swing(trees, 1, 66, 1.6, seed, -E)
  yield
  const front = edged(w)
  for (const [f, ww, h] of [[0.2, 16, 14], [0.52, 18, 11], [0.83, 15, 15]] as const) rock(front, E + w * f, GAME_HEIGHT + 1, ww, h, CLIFF, seed + f * 90, { facet: 6, cap: LEAF })
  fernBush(front, E + w * 0.36, GAME_HEIGHT + 1, 12, FERN, seed + 6)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -E)
}
