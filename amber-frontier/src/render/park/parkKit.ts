import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { Diet } from '../../game/speciesCatalog'
import { ball, bar, barrel, cable, crate, DARK_STEEL, GLASS, lamp, LIT, OAK, PINE, post } from '../art/build'
import { broadleaf, treeFern } from '../art/flora'
import { clump, conifer, limb, mass, rock, spread } from '../art/nature'
import { packed, Painter, ramp, rgb, tone, type RGB, type Ramp } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { seatRamps, STYLE_LIGHTS, styledBench, styledDeck, styledRail, styledStreetLamp, styleNow } from './styleArt'

/**
 * Tramos de paso del Santuario: nunca se pasa de un parque a otro de golpe. La entrada con el laboratorio y
 * el Centro de Visitantes, los senderos entre recintos, la plaza de la fuente, el invernadero que da paso al
 * Aviario, los jardines, el edificio de la concha por el que se baja al túnel del Oceanario, los istmos de
 * roca y el mirador del faro. El público los cruza andando por el paseo (pies en y = 102).
 */
export const FEET = GROUND_Y - 22
/** Lo que un tramo de paso monta sobre sus vecinos, para tapar la junta. */
export const EDGE = 18

export const LEAF = ramp('#5a9a3e')
export const LEAF_D = ramp('#3f7f3c')
export const LIME = ramp('#8dba48')
export const FERN = ramp('#6fae3e')
export const HEDGE = ramp('#4a8a3c', 1, '#15304a')
export const TURF = ramp('#79ad44')
export const BARK = ramp('#8a6846')
export const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
export const YEL = ramp('#f0c848', 1, '#7a4a20', '#fffbd8')
export const RED = ramp('#d8483c', 0.9)
export const TEAL = ramp('#2f9f96', 1, '#123a5a', '#d8fff0')
export const CORAL = ramp('#f08a3a', 1, '#6a1f3a', '#fff0c0')
export const PURPLE = ramp('#9a62d6', 1, '#2a1660', '#f3ddff')
export const STONE = ramp('#b3a690', 1, '#38304e', '#fff6e0')
export const FLAG = ramp('#d2c3a2', 0.9, '#5a4a6a', '#fff8e4')
export const TERRA = ramp('#c98a62', 0.9, '#5a2a44', '#ffe6c4')
export const AQUA = ramp('#7cc4cf', 0.9, '#2a5a8a', '#f2ffff')
export const CREAM = ramp('#efe4cc', 0.8, '#7a6a80', '#fffdf2')
export const CLIFF = ramp('#a39a8a', 1, '#2c3a58', '#fff6e0')
export const BRONZE = ramp('#9a7440', 1, '#2a2440', '#ffe9a8')
export const SOIL = ramp('#8a6444')
export const SAND = ramp('#e2cd98', 0.9, '#7a5a6a', '#fffbe6')
export const WATER = ramp('#3fa9c8', 0.95, '#123a6e', '#f0ffff')
export const FALL = ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff')
export const FOAM: RGB = rgb('#f4feff')
export const WARM = rgb('#ffd98a')
export const SHINGLE = ramp('#b8603c', 1, '#4a1c30', '#ffd9a8')
export const GREEN = ramp('#3f9a5a', 0.9)
/** Cobre envejecido de las cúpulas. */
export const VERDIGRIS = ramp('#5fa890', 1, '#1c3a5a', '#e4fff0')
export const EGG = ramp('#f2e6cc', 0.8, '#8a7a90', '#ffffff')
export const BONE = ramp('#eadfc2', 0.9, '#5a4a5e', '#fffdf0')
/** Color de cada parque, el mismo en banderolas y postes de señales. */
export const RESERVE = ramp('#5f9e3c', 0.95, '#1c3a44', '#eaffc0')
export const SKYWARD = ramp('#e8923c', 0.95, '#5a2348', '#fff0c0')
export const OCEAN = ramp('#2f86c8', 0.95, '#15245c', '#d8f6ff')

/** Interior iluminado visto a través de un ventanal. */
export const INDOOR = ramp('#e8c890')
/** Bombillas y pantallas. */
export const BULB: RGB = rgb('#fff0b0')
/** Colores que siguen encendidos de noche. */
export const LIGHTS: ReadonlySet<number> = new Set([...[...LIT, ...INDOOR, BULB, rgb('#fffbe0')].map(packed), ...STYLE_LIGHTS])

export const isLit = (ph: DayPhase): boolean => ph === 'night' || ph === 'dusk'

// ------------------------------------------------------------------ piezas

/** Césped o arena que invade el suelo vecino en lenguas irregulares: así dos tramos nunca se cortan en línea recta. */
export function spill(p: Painter, x: number, side: -1 | 1, r: Ramp, seed: number, reach = 14, top = FEET + 2): void {
  for (let y = top; y < GAME_HEIGHT; y++) {
    const n = Math.round(2 + p.noise(3, y, 5, seed) * reach + p.noise(9, y, 2, seed + 4) * 3)
    for (let k = 0; k < n; k++) {
      const px = side > 0 ? x + k : x - 1 - k
      p.put(px, y, tone(r, 0.15 + p.relief(px, y, 9, seed) * 0.75 - (k > n - 2 ? 0.55 : 0)))
    }
    // Motas sueltas más allá del borde.
    if (p.noise(y, 7, 1.4, seed + 9) > 0.62) p.put(side > 0 ? x + n + 2 : x - n - 3, y, tone(r, 0.1))
  }
}

/** Suelo de losas en perspectiva: las hiladas crecen hacia el espectador. */
export function paving(p: Painter, x0: number, x1: number, r: Ramp, o: { from?: number; joint?: Ramp; mosaic?: Ramp; cx?: number; seed: number; size?: number }): void {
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
export function banner(p: Painter, x: number, base: number, h: number, r: Ramp, k: 'leaf' | 'wing' | 'wave'): void {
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
export function streetLamp(p: Painter, x: number, base: number, on: boolean, seed: number): void {
  if (styleNow() !== 'timber') return styledStreetLamp(p, x, base, on, seed)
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
export function bench(p: Painter, x: number, base: number): void {
  if (styleNow() !== 'timber') return styledBench(p, x, base)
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
export function flowerBed(p: Painter, x0: number, x1: number, base: number, seed: number, cols: readonly Ramp[]): void {
  mass(p, x0 + 3, x1 - 3, (x) => base - 6 - Math.sin(((x - x0) / (x1 - x0)) * Math.PI) * 3, base, SOIL, { relief: 5, seed })
  for (const [k, q] of spread(x1 - x0 - 12, Math.round((x1 - x0) / 7), rngOf(seed)).entries()) {
    const x = x0 + 6 + q
    clump(p, x, base - 7 - (k % 2) * 3, 5, 4, k % 3 ? LEAF : FERN, seed + k, { leaf: 3, ragged: 0.9, dots: cols[k % cols.length] ?? PINK, dotAmount: 0.4 })
  }
  for (let x = x0; x < x1; x += 9) rock(p, x + 4, base + 2, 5, 5, STONE, seed + x, { facet: 4, sharp: 4 })
}

/** Seto recortado en bola sobre tronco, o en cono. */
export function topiary(p: Painter, x: number, base: number, h: number, seed: number, cone = false): void {
  barrel(p, x, base, h * 0.36, h * 0.24, TERRA, {})
  post(p, x, base - h * 0.5, base - h * 0.22, 2, BARK, { kind: 'wood' })
  if (cone) for (let k = 0; k < 4; k++) clump(p, x, base - h * 0.34 - k * h * 0.16, h * (0.27 - k * 0.055), h * 0.11, HEDGE, seed + k, { leaf: 3, ragged: 0.25 })
  else {
    clump(p, x, base - h * 0.48, h * 0.25, h * 0.2, HEDGE, seed, { leaf: 3, ragged: 0.2 })
    clump(p, x, base - h * 0.82, h * 0.17, h * 0.14, HEDGE, seed + 1, { leaf: 3, ragged: 0.2 })
  }
}

/** Banco y papelera del paseo (16 px por persona). */
export function smallBench(p: Painter, x: number): void {
  const [seat, legs] = seatRamps()
  p.begin()
  p.rect(x, FEET - 8, 15, 1, tone(seat, 0.6))
  p.rect(x, FEET - 6, 15, 1, tone(seat, 0.2))
  p.rect(x - 1, FEET - 4, 17, 1, tone(seat, 0.7))
  p.rect(x + 1, FEET - 3, 1, 3, tone(legs, 0))
  p.rect(x + 13, FEET - 3, 1, 3, tone(legs, 0))
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** Poste de señales con una flecha por parque. */
export function signpost(p: Painter, x: number, base: number): void {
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
export function backTrees(p: Painter, x0: number, x1: number, seed: number, n: number): void {
  for (const [k, q] of spread(x1 - x0, n, rngOf(seed)).entries()) {
    const x = x0 + q
    const h = 30 + hash(k, seed) * 22
    const kind = Math.floor(hash(k, seed, 5) * 4)
    if (kind === 0) conifer(p, x, FEET, h + 8, h * 0.42, LEAF_D, BARK, seed + k)
    else if (kind === 1) treeFern(p, x, FEET, h * 0.85, FERN, BARK, seed + k)
    else broadleaf(p, x, FEET, h, h * 0.72, kind === 2 ? LEAF : LIME, BARK, seed + k, k % 3 === 0 ? { dots: PINK, dotAmount: 0.06 } : {})
  }
}

export const edged = (w: number): Painter => new Painter(w + EDGE * 2, GAME_HEIGHT)

/** Paseo entarimado por el que camina el público, con su bordillo de piedra. */
export function deck(p: Painter, x0: number, x1: number, y: number): void {
  if (styleNow() !== 'timber') return styledDeck(p, x0, x1, y)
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
  if (styleNow() !== 'timber') return styledRail(p, x0, x1, y, lit)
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
    // Colmado: las ramas asoman por encima del cajón y unas cuantas cuelgan por delante.
    clump(p, x - 13, G - 53, 14, 6, LEAF, 7, { leaf: 4, ragged: 0.9 })
    clump(p, x - 20, G - 51, 6, 5, FERN, 8, { leaf: 3, ragged: 0.9 })
    for (const dx of [-22, -5]) cable(p, x + dx + (dx < -9 ? 4 : 0), G - 64, x + dx, G - 49, 0, tone(ramp('#d8bd84'), 0.2))
    crate(p, x - 13, G - 37, 22, 12, PINE, 6)
    for (const [dx, n] of [[-22, 5], [-17, 3], [-10, 4], [-4, 6]] as const) for (let j = 0; j < n; j++) p.rect(x + dx - (j & 1), G - 50 + j, 2, 1, tone(j & 1 ? FERN : LEAF, 0.35 - j * 0.12))
  } else {
    // Tronco rascador con marcas de garra y pelota de lianas.
    limb(p, [[x - 26, G - 1], [x - 4, G - 6], [x + 16, G - 5]], 13, 11, BARK, 11, { rings: 7 })
    for (let k = 0; k < 4; k++) p.line(x - 15 + k * 4, G - 13, x - 17 + k * 4, G - 4, 1, tone(BARK, 0.9))
    for (let k = 0; k < 4; k++) p.line(x - 14 + k * 4, G - 13, x - 16 + k * 4, G - 4, 1, tone(BARK, -0.9))
    ball(p, x + 9, G - 18, 8, 8, ramp('#c89a5a'), { tex: (px, y) => (Math.abs(((px + y) % 6) - 3) < 1 || Math.abs(((px - y + 60) % 7) - 3) < 1 ? -0.6 : 0.1) })
  }
}
