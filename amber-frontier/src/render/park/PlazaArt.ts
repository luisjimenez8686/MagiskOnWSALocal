import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import {
  AMBER, awning, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, lamp, OAK, pane, PINE, poly, post, rail, roof, STEEL, wall, WHITE,
} from '../art/build'
import { branchCoral, brainCoral, broadleaf, cycad, fanCoral, fernBush, kelp, treeFern } from '../art/flora'
import { waterfall } from '../art/geo'
import { clump, conifer, mass, rock, spread, tuft } from '../art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradePhase } from '../backgrounds/biomeKit'
import { amberStatueArt, decorSmall, entranceArchArt } from '../DecorArt'
import { motion } from '../Motion'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { hash } from '../sprites/dino/Raster'
import { deck, emblem, heliport, labArt, LAB_ART_W, museumFacadeArt, MUSEUM_SMALL_H, MUSEUM_SMALL_W, promenadeRail, STALL_H, STALL_W, stallArt, tower, visitorCenter } from './BuildingsArt'
import { infoPanel, landDivider, landFlora, landFore, landGround, landWall } from './LandArt'
import { tubeBack, tubeFront } from './OceanArt'
import { statue, type PlotBuilder, type PlotSpec } from './PlotArt'

/**
 * Tramos de paso del Santuario: nunca se pasa de un parque a otro de golpe. La entrada con el laboratorio y
 * el Centro de Visitantes, los senderos entre recintos, la plaza de la fuente, el invernadero que da paso al
 * Aviario, los jardines, el edificio de la concha por el que se baja al túnel del Oceanario, los istmos de
 * roca y el mirador del faro. El público los cruza andando por el paseo (pies en y = 102).
 */
const FEET = GROUND_Y - 22
/** Lo que un tramo de paso monta sobre sus vecinos, para tapar la junta. */
const EDGE = 18

const LEAF = ramp('#5a9a3e')
const LEAF_D = ramp('#3f7f3c')
const LIME = ramp('#8dba48')
const FERN = ramp('#6fae3e')
const HEDGE = ramp('#4a8a3c', 1, '#15304a')
const TURF = ramp('#79ad44')
const BARK = ramp('#8a6846')
const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
const YEL = ramp('#f0c848', 1, '#7a4a20', '#fffbd8')
const RED = ramp('#d8483c', 0.9)
const TEAL = ramp('#2f9f96', 1, '#123a5a', '#d8fff0')
const CORAL = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
const PURPLE = ramp('#9a62d6', 1, '#2a1660', '#f3ddff')
const STONE = ramp('#b3a690', 1, '#38304e', '#fff6e0')
const FLAG = ramp('#d2c3a2', 0.9, '#5a4a6a', '#fff8e4')
const TERRA = ramp('#c98a62', 0.9, '#5a2a44', '#ffe6c4')
const AQUA = ramp('#7cc4cf', 0.9, '#2a5a8a', '#f2ffff')
const CREAM = ramp('#efe4cc', 0.8, '#7a6a80', '#fffdf2')
const CLIFF = ramp('#a39a8a', 1, '#2c3a58', '#fff6e0')
const BRONZE = ramp('#9a7440', 1, '#2a2440', '#ffe9a8')
const SOIL = ramp('#8a6444')
const SAND = ramp('#e2cd98', 0.9, '#7a5a6a', '#fffbe6')
const WATER = ramp('#3fa9c8', 0.95, '#123a6e', '#f0ffff')
const FALL = ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff')
const FOAM: RGB = rgb('#f4feff')
const WARM = rgb('#ffd98a')
/** Color de cada parque, el mismo en banderolas y postes de señales. */
const RESERVE = ramp('#5f9e3c', 0.95, '#1c3a44', '#eaffc0')
const SKYWARD = ramp('#e8923c', 0.95, '#5a2348', '#fff0c0')
const OCEAN = ramp('#2f86c8', 0.95, '#15245c', '#d8f6ff')

const lit = (ph: DayPhase): boolean => ph === 'night' || ph === 'dusk'

// ------------------------------------------------------------------ piezas

/** Suelo de losas en perspectiva: las hiladas crecen hacia el espectador. */
function paving(p: Painter, x0: number, x1: number, r: Ramp, o: { from?: number; joint?: Ramp; mosaic?: Ramp; cx?: number; seed: number; size?: number }): void {
  const y0 = o.from ?? FEET + 1
  const cx = o.cx ?? (x0 + x1) / 2
  const size = o.size ?? 26
  const rows: number[] = []
  for (let y = y0, h = 2; y < GAME_HEIGHT; h += 0.95) {
    rows.push(y)
    y += Math.round(h)
  }
  p.area(x0, y0, x1, GAME_HEIGHT, (x, y) => {
    let k = 0
    while (k + 1 < rows.length && y >= (rows[k + 1] ?? 0)) k++
    const t = (y - y0) / (GAME_HEIGHT - y0)
    const u = (x - cx) / (size * (0.34 + t * 0.9)) + (k % 2) * 0.5
    const i = Math.floor(u)
    const f = u - i
    const edge = y === rows[k] || f < 0.05 + 0.5 / (size * (0.34 + t * 0.9))
    const band = o.mosaic && ((k + 100) % 5 === 2 || (k % 5 === 4 && (i + 200) % 4 === 0))
    const l = 0.32 + (hash(i, k, o.seed) - 0.5) * 0.62 + p.relief(x, y, 7, o.seed) * 0.5 - (1 - t) * 0.1
    if (edge) return tone(o.joint ?? r, -0.42)
    return tone(band && o.mosaic ? o.mosaic : r, l)
  })
}

/** Banderola vertical en su mástil, con el emblema del parque al que lleva. */
function banner(p: Painter, x: number, base: number, h: number, r: Ramp, k: 'leaf' | 'wing' | 'wave'): void {
  post(p, x, base - h, base, 3, DARK_STEEL, { cap: true })
  bar(p, x, base - h + 4, x + 15, base - h + 4, 1.4, DARK_STEEL)
  const y0 = base - h + 6
  p.begin()
  p.area(x + 2, y0, x + 15, y0 + 35, (px, y) => {
    const u = px - x - 2
    const v = y - y0
    if (v > 29 + Math.abs(u - 6) * 0.8) return null
    if (u === 0 || u === 12 || v < 2) return tone(CREAM, 0.4)
    return tone(r, 0.25 - v * 0.012 + Math.sin(u * 0.7 + v * 0.12) * 0.22)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  const cx = x + 8
  const cy = y0 + 14
  const c = tone(CREAM, 0.75)
  if (k === 'leaf') for (let i = -5; i <= 5; i++) for (let j = -3; j <= 3; j++) {
    if (Math.abs(j) <= (1 - Math.abs(i) / 5.5) * 3 && j !== 0) p.put(cx + j, cy + i, c)
  } else if (k === 'wing') for (let i = -5; i <= 5; i++) for (let j = 0; j < 4 - Math.abs(i) * 0.5; j++) p.put(cx + i, cy - 1 + Math.round(Math.abs(i) * -0.5) + j, c)
  else for (let q = 0; q < 3; q++) for (let i = -5; i <= 5; i++) p.put(cx + i, cy - 4 + q * 4 + Math.sin(i * 1.1) * 1.4, c)
}

/** Farola alta del primer plano (2,7 m) con cesta de flores. */
function streetLamp(p: Painter, x: number, base: number, on: boolean, seed: number): void {
  post(p, x, base - 92, base, 4, DARK_STEEL, { cap: true, bands: 30 })
  p.begin()
  p.rect(x - 5, base - 4, 11, 4, tone(DARK_STEEL, 0.1))
  p.rect(x - 4, base - 7, 9, 3, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  p.begin()
  p.area(x - 6, base - 106, x + 7, base - 91, (px, y) => {
    const v = (y - base + 106) / 15
    const hw = 2.4 + v * 3.6 - (v > 0.85 ? 2 : 0)
    if (Math.abs(px - x) > hw) return null
    if (v < 0.18) return tone(DARK_STEEL, 0.5)
    if (Math.abs(px - x) > hw - 1 || px === x) return tone(DARK_STEEL, 0.1)
    return on ? [255, 240, 176] : tone(GLASS, 0.6 - v * 0.6)
  })
  p.end({ ink: 0.6, shadow: 0.15 })
  bar(p, x, base - 74, x + 11, base - 75, 1.4, DARK_STEEL)
  cable(p, x + 10, base - 74, x + 10, base - 67, 0, tone(DARK_STEEL, 0))
  clump(p, x + 10, base - 62, 8, 6, LEAF, seed, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.24 })
  if (on) {
    p.life.push(motion('glow', x, base - 98, 58, 50, '#ffcf6a', { s: seed % 7, z: 2 }))
  }
}

/** Banco de listones del primer plano (1,6 m). */
function bench(p: Painter, x: number, base: number): void {
  for (const dx of [2, 50]) {
    p.begin()
    p.rect(x + dx, base - 16, 4, 16, tone(DARK_STEEL, 0.1))
    p.rect(x + dx + 1, base - 30, 3, 15, tone(DARK_STEEL, 0.3))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  for (const y of [base - 30, base - 25, base - 17, base - 14]) {
    p.begin()
    for (let k = 0; k < 57; k++) for (let j = 0; j < 3; j++) p.put(x + k, y + j, tone(PINE, (j === 0 ? 0.65 : 0) + (p.noise(k * 0.6, y, 4, 3) - 0.5) * 0.6))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
}

/** Arriate con bordillo de piedra y flores a hileras. */
function flowerBed(p: Painter, x0: number, x1: number, base: number, seed: number, cols: readonly Ramp[]): void {
  mass(p, x0 + 3, x1 - 3, (x) => base - 6 - Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 3, base, SOIL, { relief: 5, seed })
  for (const [k, q] of spread(x1 - x0 - 12, Math.round((x1 - x0) / 7), rngOf(seed)).entries()) {
    const x = x0 + 6 + q
    clump(p, x, base - 7 - (k % 2) * 3, 5, 4, k % 3 ? LEAF : FERN, seed + k, { leaf: 3, ragged: 0.9, dots: cols[k % cols.length] ?? PINK, dotAmount: 0.4 })
  }
  for (let x = x0; x < x1; x += 9) rock(p, x + 4, base + 2, 5, 5, STONE, seed + x, { facet: 4, sharp: 4 })
}

/** Seto recortado en bola sobre tronco, o en cono. */
function topiary(p: Painter, x: number, base: number, h: number, seed: number, cone = false): void {
  barrel(p, x, base, h * 0.36, h * 0.24, TERRA, {})
  post(p, x, base - h * 0.5, base - h * 0.22, 2, BARK, { kind: 'wood' })
  if (cone) for (let k = 0; k < 4; k++) clump(p, x, base - h * 0.34 - k * h * 0.16, h * (0.27 - k * 0.055), h * 0.11, HEDGE, seed + k, { leaf: 3, ragged: 0.25 })
  else {
    clump(p, x, base - h * 0.48, h * 0.25, h * 0.2, HEDGE, seed, { leaf: 3, ragged: 0.2 })
    clump(p, x, base - h * 0.82, h * 0.17, h * 0.14, HEDGE, seed + 1, { leaf: 3, ragged: 0.2 })
  }
}

/** Banco y papelera del paseo (16 px por persona). */
function smallBench(p: Painter, x: number): void {
  p.begin()
  p.rect(x, FEET - 8, 15, 1, tone(PINE, 0.6))
  p.rect(x, FEET - 6, 15, 1, tone(PINE, 0.2))
  p.rect(x - 1, FEET - 4, 17, 1, tone(PINE, 0.7))
  p.rect(x + 1, FEET - 3, 1, 3, tone(DARK_STEEL, 0))
  p.rect(x + 13, FEET - 3, 1, 3, tone(DARK_STEEL, 0))
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** Poste de señales con una flecha por parque. */
function signpost(p: Painter, x: number, base: number): void {
  post(p, x, base - 62, base, 4, OAK, { kind: 'wood' })
  const row: readonly (readonly [Ramp, number, -1 | 1])[] = [[RESERVE, 58, -1], [SKYWARD, 46, 1], [OCEAN, 34, 1]]
  for (const [r, h, d] of row) {
    p.begin()
    for (let j = 0; j < 9; j++) for (let i = -4; i < 27 - Math.abs(j - 4); i++) p.put(x + i * d, base - h + j, tone(r, (j === 0 ? 0.6 : 0.15) - j * 0.05))
    p.end({ ink: 0.6, shadow: 0.35 })
    for (let i = 3; i < 17; i += 2) p.rect(x + i * d, base - h + 4, i % 5 === 0 ? 1 : 2, 1, tone(CREAM, 0.6))
  }
}

/** Hilera de árboles del fondo del paseo, a la escala del público. */
function backTrees(p: Painter, x0: number, x1: number, seed: number, n: number): void {
  for (const [k, q] of spread(x1 - x0, n, rngOf(seed)).entries()) {
    const x = x0 + q
    const h = 30 + hash(k, seed) * 22
    const kind = Math.floor(hash(k, seed, 5) * 4)
    if (kind === 0) conifer(p, x, FEET, h + 8, h * 0.42, LEAF_D, BARK, seed + k)
    else if (kind === 1) treeFern(p, x, FEET, h * 0.85, FERN, BARK, seed + k)
    else broadleaf(p, x, FEET, h, h * 0.72, kind === 2 ? LEAF : LIME, BARK, seed + k, k % 3 === 0 ? { dots: PINK, dotAmount: 0.06 } : {})
  }
}

const edged = (w: number): Painter => new Painter(w + EDGE * 2, GAME_HEIGHT)

// ------------------------------------------------------------------ entrada

/** Laboratorio, plaza de llegada, pórtico y, cuando existen, Centro de Visitantes y Museo. */
export function* entranceSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const L = LAB_ART_W
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, L - 20, w - 6, seed + 3, Math.round((w - L) / 40))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  let x = L + 78
  // Pórtico de llegada: dos torreones de piedra, viga de madera y la gota de ámbar.
  gateway(back, x, on)
  x += 74
  const glow: number[] = []
  if (s.level >= 3) {
    visitorCenter(back, x + 74, FEET, on)
    glow.push(x + 74)
    x += 152
  }
  if (s.museum.length > 0) {
    back.paste(museumFacadeArt(s.museum, on), x + 6, FEET + 1 - MUSEUM_SMALL_H)
    glow.push(x + 6 + MUSEUM_SMALL_W / 2)
    x += MUSEUM_SMALL_W + 12
  }
  smallBench(back, L + 16)
  gradePhase(back, s.phase)
  if (on) for (const g of glow) back.glow(g, FEET - 14, 74, 34, WARM, 0.32)
  if (on) for (const d of [-22, 22]) back.life.push(motion('glow', L + 78 + d, FEET - 33, 26, 24, '#ffb45a', { s: 11 + d, z: 0 }))
  back.life.push(motion('flag', L + 78 - 22, FEET - 56, 12, 6, '#f0b43c', { c2: '#d08a24', s: 1, z: 0 }), motion('flag', L + 78 + 23, FEET - 56, 12, 6, '#2f9f96', { c2: '#1f7a78', s: 3, z: 0 }))
  if (s.decor & 2) {
    const a = decorSmall(entranceArchArt(on), 50)
    back.paste(a, L + 78 - a.width / 2, FEET - a.height)
  }
  out.still(back, 0)
  yield
  // Suelo de losas con el laboratorio en primer plano.
  const fore = new Painter(w, GAME_HEIGHT)
  paving(fore, 0, w, FLAG, { seed, mosaic: TERRA, cx: L + 90 })
  flowerBed(fore, L + 22, L + 96, GROUND_Y + 1, seed + 5, [PINK, YEL])
  if (w > 380) bench(fore, L + 118, GROUND_Y + 5)
  if (w > 420) for (let k = 0; k < Math.floor((w - L - 200) / 120); k++) topiary(fore, L + 206 + k * 120, GROUND_Y + 8, 44, seed + k * 3, k % 2 === 1)
  gradePhase(fore, s.phase)
  fore.paste(labArt(s.phase), 0, 0)
  if (on) fore.life.push(motion('glow', 76, GROUND_Y - 34, 90, 60, '#ffd890', { s: 2 }))
  out.still(fore, 1)
  yield
  const front = edged(w)
  streetLamp(front, EDGE + L + 14, GAME_HEIGHT - 3, on, seed + 1)
  banner(front, EDGE + w - 26, GAME_HEIGHT - 4, 100, RESERVE, 'leaf')
  fernBush(front, EDGE + w - 34, GAME_HEIGHT + 1, 11, FERN, seed + 8)
  clump(front, EDGE + w - 14, GAME_HEIGHT, 13, 7, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  landDivider(front, EDGE + w, s.fenceR, on)
  gradePhase(front, s.phase)
  out.still(front, 2, -EDGE)
}

function gateway(p: Painter, x: number, on: boolean): void {
  // Camino que llega desde el fondo.
  p.area(x - 22, FEET - 12, x + 23, FEET + 1, (px, y) => (Math.abs(px - x) < 5 + (y - FEET + 12) * 0.9 ? tone(FLAG, 0.2 + (hash(px >> 2, y, 3) - 0.5) * 0.6) : null))
  for (const d of [-1, 1] as const) {
    const c = x + d * 22
    wall(p, c - 7, FEET - 40, c + 7, FEET, 'stone', STONE, { size: 5, seed: 4 + d })
    wall(p, c - 9, FEET - 8, c + 9, FEET, 'stone', STONE, { size: 4, seed: 8 + d })
    roof(p, c - 10, c + 10, FEET - 51, FEET - 39, 8, 'shingle', ramp('#b8603c', 1, '#4a1c30', '#ffd9a8'), { seed: d + 3 })
    post(p, c, FEET - 60, FEET - 50, 1, WHITE)
    p.rect(c - 2, FEET - 34, 4, 5, on ? [255, 226, 150] : tone(AMBER, 0.2))
    clump(p, c + d * 8, FEET, 7, 5, LEAF, 12 + d, { leaf: 3, dots: PINK, dotAmount: 0.18 })
    clump(p, c + d * 5, FEET - 20, 4, 12, LEAF_D, 15 + d, { leaf: 3, ragged: 0.9 })
  }
  // Viga labrada con el rótulo y las puertas abiertas.
  for (const y of [FEET - 38, FEET - 26]) {
    p.begin()
    p.area(x - 17, y, x + 18, y + 4, (px, yy) => tone(OAK, 0.5 - (yy - y) * 0.3 + (p.noise(px, yy, 5, 3) - 0.5) * 0.5))
    p.end({ ink: 0.6, shadow: 0.35 })
  }
  board(p, x - 13, FEET - 35, 27, 9, PINE, AMBER)
  emblem(p, x, FEET - 30, 3)
  for (const d of [-1, 1] as const) {
    p.begin()
    p.area(d < 0 ? x - 15 : x + 11, FEET - 22, d < 0 ? x - 10 : x + 16, FEET, (px, y) => tone(PINE, (px % 2 ? 0.1 : -0.35) + (y % 9 === 0 ? -0.4 : 0)))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
}

// ------------------------------------------------------------------ sendero entre recintos

/** Sendero de servicio que baja del paseo entre dos cercas, con el panel del recinto siguiente. */
export function* trailSteps(s: PlotSpec, out: PlotBuilder, sil: HTMLCanvasElement | null): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const back = new Painter(w, GAME_HEIGHT)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 4, w - 4, seed + 7, 2)
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.3, seed)
  deck(back, 0, w, FEET)
  gradePhase(back, s.phase)
  out.still(back, 0)
  const mid = new Painter(w, GAME_HEIGHT)
  const c = w / 2
  mass(mid, 0, w, () => FEET + 3, GAME_HEIGHT, TURF, { relief: 7, seed })
  mid.area(0, FEET + 2, w, GAME_HEIGHT, (x, y) => {
    const t = (y - FEET - 2) / (GAME_HEIGHT - FEET - 2)
    const m = c + Math.sin(t * 3 + seed) * 5
    const hw = 6 + t * 17 + (mid.noise(x, y, 5, seed) - 0.5) * 3
    if (Math.abs(x - m) > hw) return null
    const step = Math.floor(Math.pow(t, 0.7) * 6)
    const lip = Math.floor(Math.pow((y - FEET - 1) / (GAME_HEIGHT - FEET - 2), 0.7) * 6) !== step
    // Escalones de tronco con la tierra pisada entre medias.
    return lip ? tone(PINE, 0.55 - Math.abs(x - m) * 0.03) : tone(SAND, -0.05 + mid.relief(x, y, 6, seed) * 1.1 - (Math.abs(x - m) > hw - 2 ? 0.5 : 0))
  })
  for (const [k, q] of spread(w - 10, 5, rngOf(seed + 2)).entries()) {
    const y = 114 + ((k * 7) % 22)
    if (Math.abs(5 + q - c) < 13 + (y - 104) * 0.4) continue
    if (k % 2) clump(mid, 5 + q, y, 6, 4, LEAF, seed + k, { leaf: 3, ragged: 0.8, dots: k % 3 ? PINK : YEL, dotAmount: 0.25 })
    else tuft(mid, 5 + q, y, 9, 5, TURF, seed + k, { spread: 0.7 })
  }
  promenadeRail(mid, 0, 14, FEET - 8, false)
  promenadeRail(mid, w - 18, w, FEET - 8, false)
  infoPanel(mid, Math.round(c - 9), FEET + 1, sil, ramp('#e2c88a'))
  gradePhase(mid, s.phase)
  out.still(mid, 1)
  yield
  const front = edged(w)
  lamp(front, EDGE + c + 13, GROUND_Y - 6, 30, DARK_STEEL, { lit: on, arm: 0 })
  landDivider(front, EDGE, s.fenceL, on)
  landDivider(front, EDGE + w, s.fenceR, on)
  gradePhase(front, s.phase)
  if (on) {
    front.life.push(motion('glow', EDGE + c + 13, GROUND_Y - 34, 40, 36, '#ffcf6a', { s: seed % 5, z: 2 }))
    for (const [x, f] of [[0, s.fenceL], [w, s.fenceR]] as const) {
      if (f === 3 || f === 4) front.life.push(motion('spark', EDGE + x, GROUND_Y - 34, 7, 7, '#fef08a', { s: seed + x, z: 2 }))
      if (f >= 5) front.life.push(motion('glow', EDGE + x, GROUND_Y - 46, 38, 34, '#ffcf6a', { s: seed % 5, z: 2 }))
    }
  }
  out.still(front, 2, -EDGE)
}

// ------------------------------------------------------------------ plaza de la fuente

/** Plaza central: la gran fuente con la escultura de bronce, los puestos, los árboles y los postes de cada parque. */
export function* plazaSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const cx = Math.round(w / 2)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 10, w - 10, seed + 3, Math.round(w / 36))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  // Pérgola con glicinas al fondo, y los puestos a cada lado.
  pergola(back, cx - 46, cx + 46, on)
  const stalls: number[] = []
  if (s.cafe > 0) {
    back.paste(stallArt('cafe', s.cafe), cx - 62 - STALL_W, FEET + 1 - STALL_H)
    stalls.push(cx - 62 - STALL_W / 2)
  }
  if (s.shop > 0) {
    back.paste(stallArt('shop', s.shop), cx + 60, FEET + 1 - STALL_H)
    stalls.push(cx + 60 + STALL_W / 2)
  }
  for (const x of [cx - 32, cx + 18]) smallBench(back, x)
  if (s.decor & 1) {
    const st = decorSmall(amberStatueArt(), 40)
    back.paste(st, s.shop > 0 ? cx + 62 + STALL_W : cx + 74, FEET - st.height)
  }
  gradePhase(back, s.phase)
  if (on) for (const x of [...stalls, cx]) back.glow(x, FEET - 18, 40, 24, WARM, 0.42)
  if (s.cafe > 0) back.life.push(motion('smoke', cx - 62 - STALL_W + 48, FEET - 22, 5, 16, '#ffffff', { c2: '#e4ecf4', s: 2, z: 0 }))
  out.still(back, 0)
  yield
  const fore = new Painter(w, GAME_HEIGHT)
  paving(fore, 0, w, TERRA, { seed, mosaic: CREAM, joint: ramp('#a06a50'), cx })
  fountain(fore, cx, on)
  gradePhase(fore, s.phase)
  if (on) fore.glow(cx, 120, 88, 26, rgb('#a8f0ff'), 0.32)
  // Surtidores: seis arcos que caen hacia el centro y uno alto por detrás de la escultura.
  for (const [k, d] of [-62, -40, 40, 62].entries()) fore.life.push(motion('jet', cx + d, 126, -d * 0.55, 20 + (k % 2) * 6, '#f4feff', { s: k * 3 }))
  fore.life.push(motion('glint', cx - 68, 123, 136, 6, '#f4feff', { s: seed }))
  if (on) fore.life.push(motion('glow', cx, 104, 120, 90, '#7fe0ff', { s: 3 }))
  out.still(fore, 1)
  yield
  const front = edged(w)
  const B = GAME_HEIGHT - 4
  streetLamp(front, EDGE + cx - 104, B, on, seed + 1)
  streetLamp(front, EDGE + cx + 104, B, on, seed + 2)
  signpost(front, EDGE + cx + 88, B + 1)
  bench(front, EDGE + cx - 92 - 74, B - 1)
  if (w > 330) topiary(front, EDGE + 40, B, 48, seed + 5, true)
  banner(front, EDGE + w - 24, B, 100, s.next === 'tunnel' ? OCEAN : SKYWARD, s.next === 'tunnel' ? 'wave' : 'wing')
  clump(front, EDGE + w - 10, GAME_HEIGHT, 14, 8, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradePhase(front, s.phase)
  out.still(front, 2, -EDGE)
}

function pergola(p: Painter, x0: number, x1: number, on: boolean): void {
  for (let x = x0; x <= x1; x += (x1 - x0) / 4) post(p, x, FEET - 33, FEET, 3, CREAM, { cap: true, bands: 12 })
  p.begin()
  p.rect(x0 - 6, FEET - 37, x1 - x0 + 13, 4, tone(PINE, 0.1))
  p.rect(x0 - 6, FEET - 37, x1 - x0 + 13, 1, tone(PINE, 0.7))
  for (let x = x0 - 4; x < x1 + 5; x += 6) p.rect(x, FEET - 40, 2, 3, tone(PINE, 0.35))
  p.end({ ink: 0.55, shadow: 0.35 })
  for (let k = 0; k < 11; k++) {
    const x = x0 - 2 + (k * (x1 - x0 + 4)) / 10
    clump(p, x, FEET - 38 + (k % 3), 8, 4, k % 2 ? LEAF : LEAF_D, k + 40, { leaf: 3, ragged: 0.8, dots: PURPLE, dotAmount: 0.3 })
    for (let j = 0; j < 4 + (k % 3) * 2; j++) p.rect(x - 1 + (j % 2), FEET - 34 + j, 2 - (j >> 2), 1, tone(PURPLE, 0.5 - j * 0.12))
  }
  if (on) for (let k = 0; k < 9; k++) p.rect(x0 + 5 + k * 10, FEET - 30 + (k % 2), 2, 2, [255, 236, 170])
}

/** Fuente: vaso de piedra de 4 m, agua viva y un braquiosaurio de bronce con su cría sobre el pedestal. */
function fountain(p: Painter, cx: number, on: boolean): void {
  const cy = 127
  const rx = 76
  const ry = 9
  p.begin()
  p.area(cx - rx - 4, cy - ry - 3, cx + rx + 5, cy + ry + 11, (x, y) => {
    const u = (x - cx) / (rx + 3)
    const top = cy + Math.sqrt(Math.max(0, 1 - u * u)) * ry
    const rim = Math.hypot((x - cx) / (rx + 3), (y - cy) / (ry + 1.6))
    if (rim <= 1) return tone(STONE, 0.72 - rim * 0.1 + (Math.floor((x - cx + 200) / 13) % 2 ? -0.12 : 0))
    if (Math.abs(u) > 1 || y < top || y > top + 9) return null
    const k = y - top
    return tone(STONE, (k < 1.4 ? 0.5 : -0.05) - u * 0.4 + (Math.floor(Math.asin(clamp(u, -1, 1)) * 11) !== Math.floor(Math.asin(clamp((x + 1 - cx) / (rx + 3), -1, 1)) * 11) ? -0.5 : 0) + p.relief(x, y, 5, 7) * 0.6)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  p.area(cx - rx, cy - ry, cx + rx + 1, cy + ry, (x, y) => {
    const d = Math.hypot((x - cx) / (rx - 3), (y - cy) / (ry - 1.2))
    if (d > 1) return null
    const v = Math.abs(p.noise(x, y * 3, 11, 5) - 0.5)
    return tone(WATER, d > 0.9 ? -0.5 : v < 0.06 ? 0.9 : 0.15 + (cy - y) * 0.04)
  })
  // Pedestal octogonal con carátulas de las que mana el agua.
  p.begin()
  p.area(cx - 32, cy - 20, cx + 33, cy + 4, (x, y) => {
    const v = (y - cy + 20) / 24
    const hw = v < 0.16 ? 32 : v > 0.82 ? 31 : 27
    if (Math.abs(x - cx) > hw) return null
    const f = Math.floor((x - cx + 27) / 14)
    return tone(STONE, (v < 0.05 ? 0.85 : v < 0.16 ? 0.4 : 0.1) - (f - 1.5) * 0.18 + ((x - cx + 27) % 14 === 0 ? -0.5 : 0) + p.relief(x, y, 5, 3) * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.4 })
  for (const dx of [-19, 0, 19]) ball(p, cx + dx, cy - 9, 3.2, 3.2, AMBER, { gloss: 0.8, end: { ink: 0.55, shadow: 0.3 } })
  statue(p, dinoPortrait('brachiosaurus'), cx - 3, cy - 18, BRONZE)
  if (on) for (const dx of [-48, 48]) p.rect(cx + dx - 2, cy - 3, 5, 2, FOAM)
}

// ------------------------------------------------------------------ invernadero

/** Invernadero victoriano: el paseo lo atraviesa entre palmeras y da al Gran Aviario. */
export function* glasshouseSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const x0 = 14
  const x1 = w - 14
  const cx = w / 2
  const top = (x: number): number => houseTop(x, x0, x1, cx)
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
  const inside = new Painter(w, GAME_HEIGHT)
  for (const [f, h] of [[0.14, 38], [0.3, 60], [0.5, 80], [0.69, 62], [0.86, 40]] as const) treeFern(inside, w * f, FEET + 2, h, f === 0.5 ? LIME : FERN, BARK, seed + f * 40)
  for (const x of spread(w - 50, 9, rngOf(seed + 4))) clump(inside, 25 + x, FEET, 9, 6, hash(Math.round(x), 3) > 0.5 ? LEAF : LEAF_D, Math.round(x), { leaf: 3, ragged: 0.8, dots: hash(Math.round(x), 7) > 0.5 ? PINK : YEL, dotAmount: 0.18 })
  gradePhase(back, s.phase, on ? 0.6 : 1)
  if (on) back.glow(cx, FEET - 26, w * 0.5, 52, rgb('#ffe9a8'), 0.42)
  out.still(back, 0)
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
    veil.put(x, y, sh < 5 || (sh > 8 && sh < 10) ? FOAM : rgb('#bfe6e8'), sh < 5 ? 0.3 : sh > 8 && sh < 10 ? 0.22 : 0.09)
  }
  const iron = new Painter(W, GAME_HEIGHT)
  iron.begin()
  for (let x = E + x0; x <= E + x1; x++) {
    const t = top(x - E)
    const n = top(x + 1 - E)
    for (let y = Math.min(t, n) - 1; y <= Math.max(t, n) + 1; y++) iron.put(x, y, tone(WHITE, y < t ? 0.7 : 0.1))
  }
  for (let k = 0; k <= 7; k++) {
    const x = Math.round(E + x0 + ((x1 - x0) * k) / 7)
    for (let y = Math.round(top(x - E)); y < FEET + 5; y++) {
      iron.put(x, y, tone(WHITE, 0.6))
      iron.put(x + 1, y, tone(WHITE, -0.2))
    }
  }
  for (const y of [FEET - 33, FEET - 47]) for (let x = E + x0; x < E + x1; x++) if (y > top(x - E)) iron.put(x, y, tone(WHITE, y === FEET - 33 ? 0.5 : 0.2))
  // Arquillos de forja bajo la imposta.
  for (let x = E + x0; x < E + x1; x++) {
    const u = ((x - E - x0) * 7) / (x1 - x0)
    const f = u - Math.floor(u)
    const y = FEET - 32 + Math.pow(Math.abs(f - 0.5) * 2, 2.4) * 9
    iron.put(x, y, tone(WHITE, 0.2))
  }
  iron.end({ ink: 0.42, shadow: 0 })
  // Linterna central y crestería.
  dome(iron, E + cx, 15, 15, 9, WHITE, { ribs: 5, rings: 1, frame: WHITE })
  post(iron, E + cx, 1, 7, 1, AMBER)
  for (let x = E + x0 + 6; x < E + x1 - 4; x += 6) iron.put(x, top(x - E) - 2, tone(WHITE, 0.6))
  const base = new Painter(W, GAME_HEIGHT)
  wall(base, E + x0 - 3, FEET - 5, E + x1 + 3, FEET + 9, 'stone', STONE, { size: 6, seed: seed + 2 })
  base.begin()
  base.rect(E + x0 - 5, FEET - 7, x1 - x0 + 10, 2, tone(STONE, 0.7))
  base.end({ ink: 0.55, shadow: 0.3 })
  // Césped y parterre delante, con las dos bocas del paseo a los lados.
  mass(base, 0, W, (x) => FEET + 8 + Math.sin(x * 0.05) * 1.2, GAME_HEIGHT, TURF, { relief: 8, seed: seed + 8 })
  paving(base, E + cx - 26, E + cx + 26, FLAG, { from: FEET + 9, seed: seed + 3, size: 15 })
  for (const d of [-1, 1] as const) {
    flowerBed(base, d < 0 ? E + 14 : E + cx + 32, d < 0 ? E + cx - 32 : E + w - 14, GROUND_Y + 2, seed + 11 + d, d < 0 ? [PINK, PURPLE] : [YEL, CORAL])
    topiary(base, E + cx + d * 36, GROUND_Y + 9, 40, seed + 20 + d, true)
  }
  for (const m of [veil, iron, base]) gradePhase(m, s.phase, m === base ? 1 : 0.7)
  veil.over(iron)
  veil.over(base)
  if (on) for (const f of [0.22, 0.5, 0.78]) veil.life.push(motion('glow', E + w * f, FEET - 40, 70, 56, '#ffe9a8', { s: f * 9 }))
  out.still(veil, 1, -E)
  yield
  const front = edged(w)
  banner(front, E + 16, GAME_HEIGHT - 4, 96, SKYWARD, 'wing')
  fernBush(front, E + 4, GAME_HEIGHT + 1, 13, FERN, seed + 6)
  clump(front, E + w - 6, GAME_HEIGHT, 15, 8, LEAF, seed + 7, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.2 })
  cycad(front, E + w - 26, GAME_HEIGHT - 2, 20, FERN, BARK, seed + 9)
  gradePhase(front, s.phase)
  out.still(front, 2, -E)
}

/** Perfil del invernadero: nave alta en el centro y dos alas más bajas, todas en bóveda. */
function houseTop(x: number, x0: number, x1: number, cx: number): number {
  const a = (x1 - x0) * 0.24
  const d = Math.abs(x - cx)
  if (d <= a) return 15 + (1 - Math.sqrt(Math.max(0, 1 - Math.pow(d / (a + 1), 2.2)))) * 26
  const u = (d - a) / ((x1 - x0) / 2 - a)
  return 45 + (1 - Math.sqrt(Math.max(0, 1 - Math.pow(u, 2.6)))) * 44
}

// ------------------------------------------------------------------ jardín entre aviarios

/** Jardín de flores entre dos aviarios: arcos de rosas sobre el paseo, setos y un estanque con nenúfares. */
export function* gardenSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = lit(s.phase)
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
  gradePhase(front, s.phase)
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

// ------------------------------------------------------------------ edificio del túnel

/** Entrada del Oceanario: cubierta de concha en tres velas, vestíbulo acristalado y bajada al túnel de cristal. */
export function* tunnelSteps(s: PlotSpec, out: PlotBuilder, water: RGB): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const hall = 176
  const back = new Painter(w + EDGE, GAME_HEIGHT)
  // Vestíbulo: pared azul con olas de mosaico, taquillas y el esqueleto de un ictiosaurio colgado.
  const inner = ramp(on ? '#4f86a8' : '#8cc6d6', 0.9, '#1c2f66', '#ffffff')
  back.area(8, 40, hall + 10, FEET + 1, (x, y) => {
    if (y < shellTop(x, hall) + 4) return null
    const v = Math.sin(x * 0.12 + Math.sin(y * 0.2) * 0.6 + y * 0.35)
    return tone(inner, 0.45 - ((y - 40) / 60) * 0.6 + (v > 0.8 ? 0.35 : 0) + (x % 22 === 0 ? -0.35 : 0))
  })
  const bones = dinoPortrait('ichthyosaurus')
  statue(back, bones, 70, 82, ramp('#efe6cc', 0.9, '#5a6a8a', '#ffffff'))
  for (const dx of [-16, 14]) cable(back, 70 + dx, 50, 70 + dx, 68, 0, [226, 236, 246])
  for (const x of [118, 138]) {
    pane(back, x, FEET - 17, 13, 10, { frame: WHITE, lit: on })
    back.rect(x - 1, FEET - 6, 15, 6, tone(OCEAN, 0.1))
  }
  gradePhase(back, s.phase, on ? 0.35 : 1)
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
  statue(shell, dinoPortrait('ichthyosaurus', false, 'walk', 2), E + 128, 116, BRONZE)
  plinth(shell, E + 128, 133)
  gradePhase(shell, s.phase, 1)
  mid.over(shell)
  if (on) {
    mid.glow(E + 48, 100, 34, 48, rgb('#7fe6ff'), 0.45, false)
    mid.glow(E + 92, FEET - 16, 90, 24, WARM, 0.3)
    mid.life.push(motion('glow', E + 48, 100, 84, 100, '#6fdcff', { s: 2 }))
  }
  mid.life.push(
    motion('bubbles', E + 36, 124, 24, 56, '#f0fdff', { s: 3 }),
    motion('fish', E + 30, 78, 36, 34, '#ffb14a', { c2: '#fff2c0', s: 4 }),
  )
  out.still(mid, 1, -E)
  yield
  const front = edged(w)
  streetLamp(front, E + 88, GAME_HEIGHT - 3, on, seed + 2)
  banner(front, E + 2, GAME_HEIGHT - 4, 100, OCEAN, 'wave')
  for (const [x, ww, h] of [[hall + 8, 17, 13], [hall + 34, 13, 9], [hall + 82, 18, 16]] as const) rock(front, E + x, GAME_HEIGHT + 1, ww, h, CLIFF, seed + x, { facet: 6, cap: LEAF })
  fernBush(front, E + hall + 52, GAME_HEIGHT + 1, 13, FERN, seed + 4)
  gradePhase(front, s.phase)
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

/** Canto superior de la cubierta: tres valvas encadenadas, la central más alta. */
function shellTop(x: number, w: number): number {
  let y = 200
  for (const [c, r, h] of [[0.2, 0.26, 40], [0.52, 0.3, 66], [0.84, 0.24, 46]] as const) {
    const u = (x / w - c) / r
    if (Math.abs(u) < 1) y = Math.min(y, FEET - 24 - h * Math.pow(1 - Math.abs(u) ** 2.2, 0.62))
  }
  return y
}

function shellRoof(p: Painter, x0: number, w: number): void {
  for (const [c, r, h, k] of [[0.2, 0.26, 40, 0], [0.84, 0.24, 46, 2], [0.52, 0.3, 66, 1]] as const) {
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
      return tone(Math.floor(f) % 2 ? WHITE : k === 1 ? AQUA : CREAM, rib + (0.35 - (x - cx) / rx * 0.3) - (y > low - 2 ? 0.55 : 0))
    })
    p.end({ ink: 0.5, shadow: 0.35 })
  }
  // Remate: la perla de ámbar en la valva central.
  ball(p, x0 + w * 0.52, FEET - 31, 5, 5, AMBER, { gloss: 0.9 })
}

/** Acuario cilíndrico de 1,7 m del primer plano, con corales y peces. */
function cylinder(p: Painter, cx: number, base: number, on: boolean): void {
  const hw = 20
  const top = base - 72
  p.begin()
  p.area(cx - hw, top, cx + hw + 1, base - 8, (x, y) => {
    const u = (x - cx) / hw
    const edge = Math.abs(u) > 0.93
    if (edge) return tone(WHITE, u < 0 ? 0.6 : -0.1)
    const l = 0.35 - (y - top) * 0.009 - Math.abs(u) * 0.2 + (Math.abs(p.noise(x, y * 2, 9, 5) - 0.5) < 0.05 ? 0.5 : 0) + (on ? 0.2 : 0)
    return tone(WATER, l)
  })
  p.end({ ink: 0.5, shadow: 0.35 })
  kelp(p, cx - 11, base - 9, 38, ramp('#7d9a35', 1, '#173f3a', '#f2ffb0'), 3)
  brainCoral(p, cx + 9, base - 8, 8, 7, YEL, 5)
  branchCoral(p, cx - 3, base - 8, 15, CORAL, CREAM, 7)
  fanCoral(p, cx + 3, base - 8, 11, PURPLE, 9)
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
  const on = lit(s.phase)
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
  gradePhase(front, s.phase)
  out.still(front, 2, -E)
}

// ------------------------------------------------------------------ mirador del final

/** Final del parque: playa con embarcadero y faro, torre y helipuerto; si sobra sitio, tierra virgen por poblar. */
export function* endSteps(s: PlotSpec, out: PlotBuilder, base: number): Generator<void, void> {
  const on = lit(s.phase)
  const { w, seed } = s
  const E = EDGE
  const wild = Math.max(0, w - base)
  const x0 = wild > 60 ? wild : 0
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 6, w - 70, seed + 3, Math.round(w / 48))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  if (x0 > 0) deck(back, 0, x0, FEET)
  let x = x0 + 52
  if (s.level >= 4) {
    tower(back, x, FEET, on)
    if (on) back.life.push(motion('glow', x, FEET - 71, 60, 34, '#ffe9a8', { s: 1, z: 0 }))
    x += 82
  }
  if (s.level >= 5) {
    heliport(back, x + 26, FEET, on)
    x += 142
  }
  lighthouse(back, w - 48, FEET + 1, on)
  smallBench(back, w - 108)
  gradePhase(back, s.phase)
  back.life.push(motion('flag', w - 40, FEET - 30, 13, 6, '#2f86c8', { c2: '#1f62a0', s: 2, z: 0 }))
  if (on) back.life.push(motion('beam', w - 48, FEET - 78, 190, 26, '#fff2b8', { s: 0, z: 0 }), motion('glow', w - 48, FEET - 78, 46, 40, '#fff2b8', { s: 4, z: 0 }))
  out.still(back, 0)
  yield
  if (x0 > 0) {
    // Parcelas por poblar: hábitats sin cerca, jalonados con estacas y cuerda.
    const n = Math.max(1, Math.round(x0 / 250))
    const pw = x0 / n
    const kinds = ['forest', 'water', 'rocky', 'plains', 'forest', 'swamp'] as const
    for (let i = 0; i < n; i++) {
      const z = { x0: 0, x1: Math.ceil(pw), habitat: kinds[(i + seed) % kinds.length] ?? 'forest', fence: 1, seed: seed * 3 + i * 17 }
      const a = new Painter(z.x1, GAME_HEIGHT)
      const l = new Painter(z.x1, GAME_HEIGHT)
      const r = new Painter(z.x1, GAME_HEIGHT)
      const c = new Painter(z.x1, GAME_HEIGHT)
      const f = new Painter(z.x1, GAME_HEIGHT)
      const at = Math.round(i * pw)
      promenadeRail(a, 0, z.x1, FEET - 8, on)
      landWall(a, z)
      gradePhase(a, s.phase)
      out.still(a, 1, at)
      yield
      landFlora(l, r, c, z)
      for (const q of [l, r]) {
        gradePhase(q, s.phase)
        out.swing(q, 1, GROUND_Y + 3, 1.9, z.seed + (q === l ? 0 : 2), at)
      }
      landGround(c, z)
      stakes(c, 14, z.x1 - 14)
      gradePhase(c, s.phase)
      out.still(c, 1, at)
      yield
      landFore(f, z)
      gradePhase(f, s.phase)
      out.still(f, 2, at)
      yield
    }
  }
  // Playa y embarcadero.
  const beach = edged(w)
  const shore = (px: number): number => FEET + 2 + Math.sin(px * 0.04 + seed) * 1.4
  mass(beach, E + x0, beach.w, shore, GAME_HEIGHT, SAND, { relief: 9, seed: seed + 5 })
  const sea = E + Math.round(x0 + (w - x0) * 0.5)
  beach.area(E + x0 + 20, 118, beach.w, GAME_HEIGHT, (px, y) => {
    const edge = 121 + Math.sin(px * 0.05 + seed) * 3 + clamp((sea - px) / 46, 0, 1) * 22
    if (y < edge) return null
    const k = y - edge
    return k < 2 ? FOAM : tone(WATER, 0.55 - k * 0.05 + (Math.abs(beach.noise(px, y * 2.6, 12, 5) - 0.5) < 0.05 ? 0.4 : 0))
  })
  // Muelle de madera que entra en el agua hacia el espectador.
  const px0 = sea + 26
  for (const d of [4, 32, 60]) post(beach, px0 + d, 120, 140, 4, BARK, { kind: 'wood' })
  beach.begin()
  beach.area(px0, 112, px0 + 68, 120, (px, y) => (y < 113 ? tone(PINE, 0.75) : y < 117 ? tone(PINE, ((px - px0) % 8 === 0 ? -0.7 : 0.1) + (hash(Math.floor((px - px0) / 8), 3) - 0.5) * 0.5) : tone(OAK, -0.4)))
  beach.end({ ink: 0.6, shadow: 0.35 })
  rail(beach, px0 + 34, px0 + 66, 112, 24, PINE, 15, { ink: 0.5, shadow: 0.15 }, 2)
  barrel(beach, px0 + 10, 112, 13, 17, OAK, { wood: true, hoops: DARK_STEEL })
  crate(beach, px0 + 24, 112, 14, 13, PINE, 4)
  if (x0 === 0 || w - x0 > 200) {
    umbrella(beach, E + x0 + 46, 126, CORAL)
    umbrella(beach, E + x0 + 96, 122, TEAL)
  }
  for (const [k, q] of spread(90, 5, rngOf(seed + 9)).entries()) tuft(beach, E + x0 + 14 + q, 116 + k * 4, 10, 5, TURF, seed + k, { spread: 0.7 })
  gradePhase(beach, s.phase)
  beach.life.push(motion('foam', sea - 10, 121, E + w - sea, 3, '#f4feff', { s: seed }), motion('glint', sea, 126, E + w - sea, 11, '#f4feff', { s: seed + 2 }))
  out.still(beach, 1, -E)
  yield
  const front = edged(w)
  if (x0 === 0 && s.prev === 'land') landDivider(front, E, s.fenceL, on)
  streetLamp(front, E + x0 + 22, GAME_HEIGHT - 3, on, seed + 3)
  for (const [dx, ww, h] of [[6, 16, 12], [58, 11, 8]] as const) rock(front, E + w - dx, GAME_HEIGHT + 1, ww, h, CLIFF, seed + dx, { facet: 6, cap: dx === 6 ? LEAF : undefined })
  gradePhase(front, s.phase)
  out.still(front, 2, -E)
}

/** Faro de piedra encalada con franjas y linterna de cobre (9 m). */
function lighthouse(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x + 8, B - 17, x + 34, B, 'plaster', CREAM, { seed: 3 })
  roof(p, x + 5, x + 37, B - 28, B - 16, 5, 'shingle', ramp('#b8603c', 1, '#4a1c30', '#ffd9a8'), { seed: 4 })
  pane(p, x + 14, B - 13, 6, 6, { frame: OAK, lit: on, cols: 2 })
  door(p, x + 27, B, 7, 13, OAK, { frame: PINE })
  p.begin()
  p.area(x - 14, B - 70, x + 15, B, (px, y) => {
    const v = (y - B + 70) / 70
    const hw = 7.5 + v * 5.5
    const u = (px - x) / hw
    if (Math.abs(u) > 1) return null
    const band = Math.floor((v * 5 + u * 0.12) % 2)
    return tone(band ? RED : CREAM, 0.45 - u * 0.7 + p.relief(px, y, 5, 9) * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  for (const [dy, dx] of [[56, 2], [36, -3], [18, 1]] as const) pane(p, x + dx - 1, B - dy, 4, 6, { frame: STONE, lit: on, arched: true })
  p.begin()
  p.rect(x - 11, B - 73, 23, 3, tone(STONE, 0.5))
  p.end({ ink: 0.55, shadow: 0.3 })
  rail(p, x - 10, x + 9, B - 73, 5, WHITE, 5, { ink: 0.35, shadow: 0 })
  p.begin()
  p.area(x - 5, B - 84, x + 6, B - 73, (px) => ((px - x + 5) % 5 === 0 ? tone(DARK_STEEL, 0.2) : on ? [255, 246, 196] : tone(GLASS, 0.5)))
  p.end({ ink: 0.5, shadow: 0 })
  dome(p, x, B - 84, 7, 6, ramp('#5fa890', 1, '#1c3a5a', '#e4fff0'), { ribs: 3, rings: 1 })
  post(p, x, B - 95, B - 90, 1, DARK_STEEL)
  clump(p, x - 13, B, 8, 5, LEAF, 5, { leaf: 3, dots: YEL, dotAmount: 0.15 })
}

function umbrella(p: Painter, x: number, base: number, r: Ramp): void {
  post(p, x, base - 44, base, 2, WHITE)
  awning(p, x - 17, x + 18, base - 52, 9, r, CREAM, { stripe: 7, flare: 4 })
  // Tumbona de lona.
  poly(p, [[x + 7, base], [x + 12, base - 8], [x + 38, base - 7], [x + 46, base - 20], [x + 49, base - 19], [x + 42, base - 3], [x + 12, base - 3]], r, { l: 0.1 })
}

/** Estacas con cuerda y cartel: aquí irá el próximo recinto. */
function stakes(p: Painter, x0: number, x1: number): void {
  const y = GROUND_Y + 6
  for (let x = x0; x < x1; x += 34) {
    post(p, x, y - 19, y, 3, PINE, { kind: 'wood' })
    p.rect(x - 1, y - 21, 3, 3, tone(CORAL, 0.2))
    if (x + 34 < x1) cable(p, x + 1, y - 16, x + 34, y - 16, 3, [236, 214, 160])
  }
  const c = Math.round((x0 + x1) / 2)
  for (const d of [-14, 14]) post(p, c + d, y - 34, y + 2, 3, OAK, { kind: 'wood' })
  board(p, c - 19, y - 42, 39, 22, PINE, OAK)
  // Huella de tres dedos pintada en el tablero.
  for (const [dx, dy, r] of [[0, 5, 4], [-6, -3, 2.4], [0, -5, 2.6], [6, -3, 2.4]] as const) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j * 0.8) < r) p.put(c + dx + i, y - 31 + dy + j, tone(OAK, -0.7))
}
