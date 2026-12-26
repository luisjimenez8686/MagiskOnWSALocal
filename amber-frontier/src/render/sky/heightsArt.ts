import { THERMAL } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { AMBER, ball, bar, barrel, cable, crate, DARK_STEEL, GLASS, LIT, OAK, pane, PINE, poly, post, roof, STEEL, wall, WHITE } from '../art/build'
import { clump, rock, tuft } from '../art/nature'
import { bayer, clamp, mix, Painter, ramp, rgb, tone } from '../art/Painter'
import { tint } from '../backgrounds/biomeKit'
import { B, BONE, DARK, ivy, lantern } from '../destinations/kit'
import { Stage, type LiveDestination } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { skyAir, skyMats, SNOW } from './skyKit'

/**
 * (Lista 5 · 15–19) Lo que se gana en las alturas: el observatorio, el refugio del nivel +3, los nidos de las cornisas,
 * las columnas de aire caliente, la resina que gotea y las torres de los canopys. A la escala del equipo (35 px por metro).
 */
const COPPER = ramp('#4fae98', 1, '#123248', '#eafff0')
const STONE = ramp('#b4aa96', 0.95, '#38324c', '#fff6dc')
const SCARLET = ramp('#c8452f', 1, '#3a1226', '#ffd0b0')
const NAVY = ramp('#2c4a78', 1, '#0a1430', '#cfe4ff')
const EGG = ramp('#e6d3aa', 0.9, '#6a4a4a', '#fffdf0')
const RESIN = ramp('#f0981c', 1, '#6e2606', '#fff6c4')
const ROPE = rgb('#c9a468')
const ROPE_INK = ramp('#c9a468', 1, '#4a2c1c', '#fff0c4')

const lights = (phase: DayPhase): number => (phase === 'night' ? 1 : phase === 'dusk' ? 0.7 : 0.35)

// ---------------------------------------------------------------- (16) observatorio

export const DOME_SPAN = 176
/** Alto del cuerpo de piedra y medidas de la cúpula. */
const DRUM = { w: 45, h: 54 } as const
const CAP = { rx: 48, ry: 31 } as const

/** Torre redonda de sillares: `top(x)` = fila en la que acaba (rota, en las ruinas). */
function drum(p: Stage, c: number, top: (x: number) => number, seed: number): void {
  p.begin()
  p.area(c - DRUM.w, B - DRUM.h - 2, c + DRUM.w + 1, B + 1, (x, y) => {
    if (y < top(x)) return null
    const u = (x - c) / DRUM.w
    if (Math.abs(u) > 1) return null
    // Las hiladas dan la vuelta: los sillares se estrechan hacia los lados.
    const row = Math.floor((B - y) / 9)
    const lon = (Math.asin(u) / Math.PI + 0.5) * 9 + (row % 2) * 0.5
    const j = (B - y) % 9
    const k = lon - Math.floor(lon)
    let l = 0.34 - u * 0.62 - u * u * 0.3 + (hash(Math.floor(lon), row, seed) - 0.5) * 0.36 + (p.noise(x, y, 4, seed) - 0.5) * 0.3
    if (j === 0) l -= 0.55
    else if (j === 8) l += 0.18
    if (k < 0.05 / Math.max(0.25, Math.sqrt(1 - u * u))) l -= 0.45
    return tone(STONE, l)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
}

/** Plancha de cobre de la cúpula en un punto (null = fuera). `u` y `v`: de −1 a 1 y de 0 a 1. */
function plate(p: Painter, c: number, base: number, x: number, y: number, seed: number): { u: number; v: number; lon: number; l: number } | null {
  const v = (base - y) / CAP.ry
  if (v < 0 || v > 1) return null
  const w = Math.sqrt(1 - v * v) * CAP.rx
  const u = (x - c) / Math.max(0.5, w)
  if (Math.abs(u) > 1) return null
  const lon = (Math.asin(clamp(u, -1, 1)) / Math.PI + 0.5) * 10
  const rib = lon - Math.floor(lon)
  return { u, v, lon, l: 0.28 - u * 0.62 + v * 0.3 + (rib < 0.12 ? 0.42 : rib > 0.86 ? -0.45 : 0) + (p.noise(x, y, 6, seed) - 0.5) * 0.35 }
}

function observatory(p: Stage, seed: number): void {
  const c = DOME_SPAN / 2
  const base = B - DRUM.h
  // Garita meteorológica de celosía sobre patas, con su cartel de colores.
  for (const x of [c - 78, c - 58] as const) post(p, x, B - 34, B + 1, 3, WHITE)
  p.begin()
  p.area(c - 82, B - 56, c - 53, B - 33, (x, y) => tone(WHITE, y < B - 53 ? 0.7 : (y - B + 56) % 4 === 3 ? -0.5 : 0.3 - (x - c + 82) * 0.012))
  p.end({ ink: 0.55, shadow: 0.25 })
  poly(p, [[c - 85, B - 56], [c - 50, B - 56], [c - 55, B - 62], [c - 80, B - 62]], NAVY)
  // Mástil con anemómetro y veleta, y el pluviómetro al pie.
  post(p, c + 70, B - 82, B + 1, 4, STEEL, { kind: 'metal' })
  bar(p, c + 58, B - 66, c + 82, B - 66, 2, STEEL)
  for (const s of [-1, 1] as const) cable(p, c + 70, B - 60, c + 70 + s * 15, B, 0, tone(DARK_STEEL, 0.5))
  p.begin()
  p.area(c + 78, B - 20, c + 87, B + 1, (x, y) => tone(y < B - 17 ? COPPER : GLASS, 0.45 - (x - c - 78) * 0.09))
  p.end({ ink: 0.55, shadow: 0.25 })
  drum(p, c, () => B - DRUM.h, seed)
  // Cornisa y cúpula de cobre, abierta por la ranura del telescopio.
  p.begin()
  p.area(c - CAP.rx - 1, base - CAP.ry, c + CAP.rx + 2, base + 1, (x, y) => {
    const q = plate(p, c, base, x, y, seed)
    if (!q) return null
    if (q.lon > 5.55 && q.lon < 7.15 && q.v < 0.95) return q.lon < 5.75 ? tone(COPPER, -0.7) : mix(rgb('#141430'), rgb('#ffcf7a'), clamp(0.55 - q.v * 0.55, 0, 1))
    return tone(COPPER, q.l)
  })
  p.end({ ink: 0.6, shadow: 0.2 })
  // El telescopio asoma por la ranura, con su contrapeso dentro.
  bar(p, c + 6, base - 9, c + 34, base - 30, 9, WHITE)
  bar(p, c + 28, base - 25.5, c + 41, base - 35, 11, NAVY)
  bar(p, c + 14, base - 15, c + 17, base - 17.5, 11, AMBER)
  p.begin()
  p.area(c - CAP.rx - 3, base - 2, c + CAP.rx + 4, base + 4, (x, y) => tone(STONE, (y < base ? 0.75 : -0.1) - ((x - c) / CAP.rx) * 0.35))
  p.end({ ink: 0.6, shadow: 0.45 })
  ball(p, c, base - CAP.ry - 2, 2.6, 2.6, AMBER)
  // Puerta azul con escalón, ojo de buey encendido y el barómetro de la pared.
  p.begin()
  p.area(c - 33, B - 47, c - 9, B + 1, (x, y) => {
    const dy = B - 36 - y
    if (dy > 0 && Math.hypot((x - c + 21) / 11.5, dy / 11) > 1) return null
    const edge = x < c - 31 || x > c - 12 || (dy > 0 && Math.hypot((x - c + 21) / 9.4, dy / 9) > 1)
    return edge ? tone(STONE, 0.6) : tone(NAVY, 0.25 - ((x + 300) % 5 === 0 ? 0.5 : 0) - (y - B + 47) * 0.008)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  p.rect(c - 15, B - 20, 2, 3, tone(AMBER, 0.8))
  p.rect(c - 36, B - 1, 30, 3, tone(STONE, 0.5))
  p.begin()
  p.area(c + 6, B - 40, c + 27, B - 19, (x, y) => {
    const d = Math.hypot(x - c - 16, y - B + 30)
    if (d > 9.6) return null
    if (d > 7.2) return tone(AMBER, 0.55 - (x - c - 16) * 0.05)
    return Math.abs(x - c - 16) < 1 || Math.abs(y - B + 30) < 1 ? tone(AMBER, 0) : tone(LIT, 0.7 - d * 0.06)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  lantern(p, c - 46, B)
  tuft(p, c + 42, B + 1, 6, 9, ramp('#6f9a3a'), seed)
  p.life.push(
    motion('cups', c + 70, B - 84, 8, 8, '#e8f0f8', { c2: '#8fa0b8', s: seed % 9 }),
    motion('vane', c + 70, B - 73, 11, 8, '#ffcf6a', { c2: '#b8782a', s: seed % 7 }),
  )
}

/** Como se encuentra: la torre rajada, la cúpula en los huesos y el telescopio en el suelo. */
function ruined(p: Stage, m: ReturnType<typeof skyMats>, seed: number): void {
  const c = DOME_SPAN / 2
  const base = B - DRUM.h
  const lip = (x: number): number => {
    const u = (x - c) / DRUM.w
    return base + Math.round(Math.max(0, u + 0.15) * 27 + (hash(Math.floor((x + 400) / 8), 3, seed) - 0.4) * 8)
  }
  // Costillas de la cúpula que aún aguantan, con dos planchas.
  for (let k = 1; k <= 7; k++) {
    if (k === 6) continue
    const f = Math.sin((k / 10 - 0.5) * Math.PI)
    const upto = k < 4 ? 1 : k === 4 ? 0.82 : k === 5 ? 0.6 : 0.34
    p.begin()
    for (let v = 0; v <= upto; v += 0.012) {
      const x = c + f * Math.sqrt(1 - v * v) * CAP.rx
      p.rect(x - 1, base - v * CAP.ry, 2, 1, tone(COPPER, 0.35 - f * 0.4))
    }
    p.end({ ink: 0.6, shadow: 0 })
  }
  p.begin()
  p.area(c - CAP.rx - 1, base - CAP.ry, c + CAP.rx + 2, base + 1, (x, y) => {
    const q = plate(p, c, base, x, y, seed)
    if (!q || !((q.lon < 2.98 && q.v < 0.62 + p.noise(x, y, 5, seed) * 0.2) || (q.lon > 4 && q.lon < 5 && q.v < 0.24))) return null
    return tone(p.noise(x, y, 5, seed + 4) > 0.62 ? ramp('#8a5a3a') : COPPER, q.l - 0.25)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  // La pared del fondo, también rota, a la sombra.
  p.begin()
  p.area(c - DRUM.w + 3, base - 8, c + DRUM.w - 2, B, (x, y) => {
    const u = (x - c) / (DRUM.w - 3)
    const rim = lip(c - u * 30) * 0.35 + lip(x) * 0.65 - 5 + (hash(Math.floor((x + 400) / 6), 5, seed) - 0.5) * 6
    if (y < rim || y > lip(x) + 8) return null
    return tone(STONE, -0.62 + u * 0.2 + ((B - y) % 9 === 0 ? -0.25 : 0) + (y < rim + 1.5 ? 0.3 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  drum(p, c, lip, seed)
  // La grieta de arriba abajo y el hueco de la puerta.
  let x = c + 20
  for (let y = lip(c + 20); y < B - 3; y++) {
    x += (hash(y, seed, 6) - 0.5) * 2.4
    p.rect(x, y, y % 7 < 3 ? 2 : 1, 1, tone(DARK, -0.1))
  }
  p.begin()
  p.area(c - 33, B - 46, c - 9, B + 1, (px, py) => {
    const dy = B - 36 - py
    if (dy > 0 && Math.hypot((px - c + 21) / 11.5, dy / 10) > 1) return null
    return px < c - 31 || px > c - 12 ? tone(STONE, 0.2) : tone(DARK, 0.1 + (py - B + 46) * 0.004)
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  bar(p, c - 30, B - 34, c - 13, B - 4, 3, OAK)
  bar(p, c - 12, B - 30, c - 31, B - 12, 3, OAK)
  // El tubo del telescopio y los sillares caídos.
  bar(p, c + 40, B - 5, c + 82, B - 13, 10, WHITE)
  bar(p, c + 76, B - 11.5, c + 87, B - 14, 12, NAVY)
  for (let k = 0; k < 9; k++) {
    const s = 5 + hash(k, seed, 21) * 7
    rock(p, c + 26 + hash(k, seed, 22) * 58, B + 1, s, s * 0.8, STONE, seed + k, { facet: 5 })
  }
  rock(p, c - 62, B + 1, 12, 11, STONE, seed + 40, { cap: m.cap, facet: 6 })
  // Lo que ha crecido encima desde que se fueron.
  clump(p, c - 34, base - 1, 15, 5, m.leaf, seed + 3, { leaf: 3, flat: true, end: { ink: 0.45, shadow: 0.2 } })
  clump(p, c + 37, lip(c + 37), 12, 5, m.leaf, seed + 5, { leaf: 3, flat: true, end: { ink: 0.45, shadow: 0.2 } })
  if (m.plant === 'pine') clump(p, c - 16, base - 22, 22, 4, SNOW, seed + 8, { leaf: 3, flat: true, ragged: 0.4, end: { ink: 0, shadow: 0 } })
  for (const [dx, l] of [[-41, 30], [-36, 20], [2, 25], [30, 17], [37, 28]] as const) ivy(p, c + dx, lip(c + dx) - 1, l, m.leaf, seed + dx)
  for (const dx of [-72, -50, 14, 50, 80] as const) tuft(p, c + dx, B + 1, 7, 9, m.turf, seed + dx)
}

export function* observatorySteps(biome: PlayableBiomeId, seed: number, phase: DayPhase, done: boolean): Generator<void, LiveDestination> {
  const p = new Stage(DOME_SPAN)
  const s = seed % 997
  if (done) observatory(p, s)
  else ruined(p, skyMats(biome), s)
  yield
  tint(p, skyAir(biome), phase, 0.03)
  yield
  if (done) {
    const c = DOME_SPAN / 2
    const k = lights(phase)
    p.glow(c + 16, B - 30, 20 + 12 * k, 20 + 12 * k, rgb('#ffd27a'), 0.25 + 0.4 * k)
    p.glow(c + 22, B - DRUM.h - 12, 18 + 10 * k, 20 + 8 * k, rgb('#ffcf7a'), 0.15 + 0.4 * k)
    p.glow(c - 46, B - 6, 18, 16, rgb('#ffd27a'), 0.12 + 0.4 * k)
  }
  return p.finish()
}

// ---------------------------------------------------------------- (19) refugio del nivel +3

export const REFUGE_SPAN = 176
/** Refugio de montaña abierto por delante: techo a un agua con piedras, estufa, literas de equipo, faroles y un banco corrido. */
export function* refugeSteps(biome: PlayableBiomeId, phase: DayPhase): Generator<void, LiveDestination> {
  const p = new Stage(REFUGE_SPAN)
  const m = skyMats(biome)
  const c = REFUGE_SPAN / 2
  const [x0, x1] = [c - 66, c + 66] as const
  // Zócalo de piedra y pared del fondo, de tablones.
  wall(p, x0, B - 58, x1, B + 1, 'plank', OAK, { seed: 4, l: -0.35, eave: 12, end: { ink: 0.5, shadow: 0.2 } })
  wall(p, x0, B - 13, x1, B + 1, 'stone', STONE, { seed: 6, size: 8, l: -0.1, dirt: 0.6, dirtRamp: m.turf, end: { ink: 0.45, shadow: 0.2 } })
  yield
  // Ventana con el cielo detrás y el mapa de las corrientes.
  pane(p, c - 12, B - 48, 26, 20, { frame: PINE, cols: 2, rows: 1, sill: true, lit: phase === 'night' })
  p.begin()
  p.area(c + 24, B - 51, c + 45, B - 33, (x, y) => tone(ramp('#e8d8b0', 0.8), 0.4 - ((x + y) % 9 === 0 ? 0.5 : 0) - (Math.hypot(x - c - 33, y - B + 42) < 3 ? 0.9 : 0)))
  p.end({ ink: 0.5, shadow: 0.25 })
  // Estantes: arneses enrollados, cascos y bombonas de aire.
  for (const y of [24, 41] as const) p.rect(c - 62, B - y, 40, 3, tone(PINE, 0.35))
  for (const [x, y, r] of [[-56, 24, SCARLET], [-45, 24, AMBER], [-34, 24, NAVY], [-52, 41, AMBER], [-38, 41, SCARLET]] as const) ball(p, c + x, B - y - 1, 5, 5, r, { base: B - y, gloss: 1 })
  for (const x of [52, 60] as const) {
    barrel(p, c + x, B - 12, 7, 26, x === 52 ? NAVY : COPPER)
    p.rect(c + x - 1, B - 41, 3, 3, tone(STEEL, 0.6))
  }
  // Estufa con su tubo, que sale por el techo.
  bar(p, c + 34, B - 27, c + 34, B - 84, 4, DARK_STEEL)
  p.begin()
  p.area(c + 24, B - 29, c + 45, B - 4, (x, y) => {
    if (y > B - 8) return Math.abs(Math.abs(x - c - 34) - 7) < 1.6 ? tone(DARK_STEEL, -0.2) : null
    if (y > B - 21 && y < B - 12 && Math.abs(x - c - 34) < 6) return tone(ramp('#ff7a2a'), 0.4 + (hash(x, y, 3) - 0.5) * 0.9)
    return tone(DARK_STEEL, (y < B - 27 ? 0.7 : 0.05) - (x - c - 34) * 0.05)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  ball(p, c + 31, B - 33, 4.6, 4, COPPER, { gloss: 1 })
  yield
  // Postes, techo de tablillas con piedras encima y el alero.
  for (const x of [x0 - 2, c - 20, x1 + 2] as const) post(p, x, B - 62, B + 1, 5, PINE, { kind: 'wood' })
  roof(p, x0 - 13, x1 + 13, B - 79, B - 59, 9, 'shingle', ramp('#8a5a44', 1, '#2a1626', '#ffd9b0'), { seed: 7, ...(m.plant === 'pine' ? { cap: SNOW, capAmount: 0.5 } : { cap: m.turf, capAmount: 0.12 }) })
  for (const [x, s] of [[-52, 8], [-8, 7], [20, 6], [58, 8]] as const) rock(p, c + x, B - 74 + (s % 3), s, s * 0.7, STONE, s + 3, { facet: 4 })
  bar(p, c + 34, B - 74, c + 34, B - 88, 5, DARK_STEEL)
  p.rect(c + 30, B - 90, 9, 2, tone(DARK_STEEL, 0.4))
  // Banco corrido con mantas, y los faroles que cuelgan del alero.
  p.begin()
  p.rect(x0 + 2, B - 17, 132, 4, tone(PINE, 0.35))
  p.rect(x0 + 2, B - 17, 132, 1, tone(PINE, 0.8))
  for (const x of [x0 + 8, c - 22, c + 18, x1 - 12] as const) p.rect(x, B - 13, 4, 14, tone(OAK, -0.1))
  p.end({ ink: 0.55, shadow: 0.35 })
  for (const [x, r] of [[-38, SCARLET], [6, NAVY], [50, AMBER]] as const) {
    p.begin()
    p.area(c + x - 8, B - 19, c + x + 9, B - 9, (_a, b) => tone((b - B + 19) % 5 === 2 ? WHITE : r, 0.35 - (b - B + 19) * 0.04))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  const k = lights(phase)
  for (const x of [-44, 4, 48] as const) {
    p.line(c + x, B - 59, c + x, B - 54, 1, tone(DARK_STEEL, 0.3))
    p.begin()
    p.rect(c + x - 3, B - 54, 7, 8, tone(LIT, 0.9))
    p.rect(c + x - 4, B - 55, 9, 2, tone(DARK_STEEL, 0.4))
    p.rect(c + x - 4, B - 46, 9, 2, tone(DARK_STEEL, 0.1))
    p.end({ ink: 0.5, shadow: 0 })
    p.life.push(motion('glow', c + x, B - 49, 30 + 34 * k, 28 + 30 * k, '#ffd27a', { s: x + 50 }))
  }
  crate(p, x1 + 13, B + 1, 20, 15, PINE, 4)
  tint(p, skyAir(biome), phase, 0.03)
  yield
  for (const x of [-44, 4, 48] as const) p.glow(c + x, B - 44, 22 + 20 * k, 24 + 18 * k, rgb('#ffd27a'), 0.12 + 0.36 * k)
  p.glow(c + 34, B - 16, 18 + 12 * k, 18 + 8 * k, rgb('#ff9a3c'), 0.25 + 0.35 * k)
  p.life.push(motion('smoke', c + 31, B - 92, 7, 20, '#e4e0ea', { c2: '#ffffff', s: 3 }), motion('ember', c + 29, B - 15, 10, 8, '#ffb23a', { c2: '#fff0a0', s: 5 }))
  return p.finish()
}

// ---------------------------------------------------------------- (15) cornisas y aire caliente

export const LEDGE_SPAN = 76
/** Fila de la lámina en la que queda la cima. */
export const LEDGE_TOP = 6
/** Un nido en un hueco de la pared, justo bajo el borde: escondido tras los helechos (solo se ven plumas) o a la vista. */
export function* ledgeSteps(biome: PlayableBiomeId, seed: number, phase: DayPhase, found: boolean): Generator<void, LiveDestination> {
  const p = new Stage(LEDGE_SPAN, false, 48, 47)
  const m = skyMats(biome)
  const c = LEDGE_SPAN / 2
  const mid = LEDGE_TOP + THERMAL.below
  const s = seed % 991
  // La oquedad, con el labio de roca que la guarda.
  p.begin()
  p.area(c - 31, mid - 12, c + 32, mid + 13, (x, y) => {
    const d = Math.pow(Math.abs(x - c) / 30, 2.4) + Math.pow(Math.abs(y - mid) / 11.5, 2.4) + (p.noise(x, y, 5, s) - 0.5) * 0.3
    return d > 1 ? null : tone(DARK, 0.1 + (y - mid) * 0.02)
  })
  p.end({ ink: 0.3, shadow: 0 })
  for (let k = 0; k < 7; k++) rock(p, c - 30 + k * 10, mid + 15 + hash(k, s) * 3, 8 + hash(k, s, 2) * 3, 6, m.rock, s + k, { cap: m.cap, facet: 4 })
  // Ramas trenzadas y los huevos.
  for (const [dx, k] of [[-10, 0], [9, 1], [0, 2]] as const) ball(p, c + dx, mid + 2 - (k === 2 ? 1 : 0), 5.4, 6.6, EGG, { gloss: 1, tex: (x, y) => (hash(Math.floor(x / 2), Math.floor(y / 2), s + k) > 0.85 ? -0.4 : 0) })
  for (let k = 0; k < 34; k++) {
    const x = c + (hash(k, s, 5) - 0.5) * 48
    const y = mid + 6 + hash(k, s, 6) * 7 - Math.pow((x - c) / 24, 2) * -3
    const l = 7 + hash(k, s, 7) * 9
    const t = (hash(k, s, 8) - 0.5) * 0.7
    for (let q = -l / 2; q < l / 2; q++) p.put(x + q, y + q * t, tone(k % 3 === 0 ? BONE : k % 3 === 1 ? OAK : m.bark, 0.3 - (k % 4) * 0.2))
  }
  if (found) p.life.push(motion('chick', c - 3, mid + 6, 12, 12, '#e9d6a4', { c2: '#7a4a3a', s: s % 9 }))
  else {
    // Matas por delante, del color de la cima: solo asoma alguna pluma.
    const bush = m.turf
    for (let k = 0; k < 7; k++) clump(p, c - 27 + k * 9, mid - 4 + hash(k, s, 9) * 9, 9, 8, bush, s + k * 3, { leaf: 3, ragged: 0.6, end: { ink: 0.45, shadow: 0.2 } })
    for (const dx of [-24, -9, 7, 22] as const) ivy(p, c + dx, mid - 9, 20, bush, s + dx)
    p.life.push(motion('sparkle', c - 20, mid - 6, 40, 14, '#fff4cc', { s: s % 11 }))
  }
  for (const [dx, dy, k] of [[-21, 9, 0], [15, 12, 1], [26, 3, 2]] as const) for (let q = 0; q < 7; q++) p.put(c + dx + q, mid + dy - Math.sin(q * 0.45) * 2 - k * 0.1 * q, tone(WHITE, 0.7 - q * 0.08))
  yield
  tint(p, skyAir(biome), phase, 0.03)
  return p.finish()
}

/** Columna de aire caliente: cintas de calima que suben ensortijadas; se repite cada `RISE_H` px. */
export const RISE_W = THERMAL.half * 2
export const RISE_H = 160
export function riseArt(): HTMLCanvasElement {
  const cv = document.createElement('canvas')
  cv.width = RISE_W
  cv.height = RISE_H
  const ctx = cv.getContext('2d')
  if (!ctx) return cv
  const img = ctx.createImageData(RISE_W, RISE_H)
  const a = new Float64Array(RISE_W * RISE_H)
  const put = (x: number, y: number, v: number): void => {
    const xi = Math.round(x)
    if (xi >= 0 && xi < RISE_W) a[y * RISE_W + xi] = (a[y * RISE_W + xi] ?? 0) + v
  }
  // Hilos anchos que suben casi a plomo, ondulando cada uno a su aire y rompiéndose a ratos.
  for (let k = 0; k < 10; k++) {
    const at = 20 + (k / 9) * (RISE_W - 40)
    const sway = 4 + hash(k, 1, 3) * 7
    const waves = 1 + (k % 2)
    const thick = 3 + hash(k, 5, 3) * 4
    for (let y = 0; y < RISE_H; y++) {
      const t = (y / RISE_H) * Math.PI * 2
      const x = at + Math.sin(t * waves + k * 2.4) * sway + Math.sin(t * 3 + k) * 1.5
      const gap = Math.max(0, 0.35 + 0.65 * Math.sin(t * (1 + (k % 3)) + k * 1.9))
      const v = 0.4 * gap * (1 - Math.pow(Math.abs(at - RISE_W / 2) / (RISE_W / 2), 2) * 0.6)
      for (let d = -8; d <= 8; d++) put(x + d, y, v * Math.exp(-((d / thick) * (d / thick)) * 1.8))
    }
  }
  for (let y = 0; y < RISE_H; y++) for (let x = 0; x < RISE_W; x++) {
    const i = y * RISE_W + x
    const u = (x + 0.5 - RISE_W / 2) / (RISE_W / 2)
    // Calima de fondo, más densa en el centro; en cuatro pasos de luz, como el resto del dibujo.
    const v = Math.min(0.62, (a[i] ?? 0) + 0.13 * Math.pow(Math.max(0, 1 - u * u), 1.5))
    const q = Math.floor(v * 16 + bayer(x, y) * 0.8) / 16
    img.data[i * 4] = 255
    img.data[i * 4 + 1] = 244
    img.data[i * 4 + 2] = 212
    img.data[i * 4 + 3] = Math.max(0, Math.min(1, q)) * 255
  }
  ctx.putImageData(img, 0, 0)
  return cv
}

// ---------------------------------------------------------------- (17) resina

export const DROP_W = 15
export const DROP_H = 22
/** Gota que cae y charquito en el que se queda. */
export function dropArt(): readonly [HTMLCanvasElement, HTMLCanvasElement] {
  const fall = new Painter(DROP_W, DROP_H)
  const c = DROP_W / 2 - 0.5
  fall.begin()
  fall.area(0, 0, DROP_W, DROP_H, (x, y) => {
    const t = (y - 1) / 19
    if (t < 0 || t > 1) return null
    const r = t < 0.62 ? 5.6 * Math.pow(t / 0.62, 1.7) + 0.5 : 5.9 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.62) / 0.38, 2)))
    const u = (x - c) / Math.max(0.6, r)
    if (Math.abs(u) > 1) return null
    return tone(RESIN, 0.45 - u * 0.45 - (t > 0.8 ? 0.35 : 0) + (Math.hypot(x - c + 2, y - 12) < 1.8 ? 1 : 0))
  })
  fall.end({ ink: 0.55, shadow: 0 })
  const rest = new Painter(26, 14)
  ball(rest, 12.5, 11, 10.5, 8, RESIN, { base: 13, gloss: 1, l: 0.1 })
  rest.rect(8, 6, 3, 2, tone(WHITE, 0.9))
  for (const [x, w] of [[1, 4], [21, 3]] as const) rest.rect(x, 11, w, 2, tone(RESIN, 0.2))
  return [fall.canvas(), rest.canvas()]
}

// ---------------------------------------------------------------- (18) canopy

export const TOWER_W = 74
/** Columna del dibujo por la que pasa el eje de la torre, y fila del cable. */
export const TOWER_AXIS = 48
export const TOWER_CABLE = 14
/**
 * Torre de salida de un canopy, con el cable a `h` px: cuatro patas de tronco con sus riostras, la viga de la que cuelga la
 * rueda, los vientos que la sujetan tierra adentro y el banderín del equipo. Mira hacia el este; la de enfrente va en espejo.
 */
export function towerArt(h: number): HTMLCanvasElement {
  const H = h + TOWER_CABLE + 2
  const p = new Painter(TOWER_W, H)
  const c = TOWER_AXIS
  const foot = H - 2
  // Vientos: dos cuerdas hasta sus estacas, con el tensor a media altura.
  for (const [x, y] of [[7, 0], [20, 3]] as const) {
    cable(p, c - 2, TOWER_CABLE + 4, x, foot - 6 + y, 2, ROPE)
    bar(p, x - 2, foot - 9 + y, x + 1, foot + y, 2.4, OAK)
  }
  // Las patas del fondo, más juntas y en sombra.
  for (const s of [-1, 1] as const) bar(p, c + s * 3, 16, c + s * 8, foot - 3, 3, OAK, { shadow: 0.4 })
  // Riostras en aspa y travesaños.
  for (const [y0, y1] of [[24, 46], [48, foot - 8]] as const) {
    const w0 = 4 + (y0 / foot) * 9
    const w1 = 4 + (y1 / foot) * 9
    bar(p, c - w0, y0, c + w1, y1, 2, PINE)
    bar(p, c + w0, y0, c - w1, y1, 2, PINE)
  }
  for (const s of [-1, 1] as const) bar(p, c + s * 4, 10, c + s * 13, foot, 4.4, PINE)
  for (const y of [22, 47, foot - 6] as const) {
    const w = 5 + (y / foot) * 9
    bar(p, c - w, y, c + w, y, 3, OAK)
    for (const s of [-1, 1] as const) p.rect(Math.round(c + s * (w - 1)) - 2, y - 2, 4, 4, tone(ROPE_INK, 0.35))
  }
  // Viga de cabeza y la rueda del cable.
  bar(p, c - 12, 9, c + 13, 9, 5, OAK)
  ball(p, c + 7, TOWER_CABLE, 4.6, 4.6, STEEL, { gloss: 1 })
  p.rect(c + 6, TOWER_CABLE - 1, 3, 3, tone(DARK_STEEL, 0.1))
  // Casco colgado de su gancho y cuerda recogida.
  ball(p, c - 9, 31, 4.4, 3.4, SCARLET, { gloss: 1 })
  p.rect(c - 14, 33, 10, 1, tone(SCARLET, -0.4))
  for (let k = 0; k < 3; k++) p.rect(c + 9, 52 + k * 2, 7, 1, tone(ROPE_INK, k === 1 ? -0.2 : 0.5))
  // Banderín.
  bar(p, c - 11, 1, c - 11, 9, 1.6, OAK)
  poly(p, [[c - 11, 1], [c - 25, 4], [c - 11, 7]], SCARLET)
  return p.canvas()
}

/** Polea con sus dos ruedas, que corre por el cable con quien cuelga. */
export const TROLLEY_W = 15
export const TROLLEY_H = 12
export function trolleyArt(): HTMLCanvasElement {
  const p = new Painter(TROLLEY_W, TROLLEY_H)
  p.begin()
  p.rect(2, 4, 11, 4, tone(SCARLET, 0.35))
  p.rect(6, 8, 3, 4, tone(STEEL, 0.2))
  p.end({ ink: 0.55, shadow: 0 })
  for (const x of [4, 10] as const) ball(p, x, 3, 2.6, 2.6, STEEL, { gloss: 1 })
  return p.canvas()
}
