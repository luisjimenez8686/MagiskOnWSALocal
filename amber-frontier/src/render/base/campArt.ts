import { CAMP, GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, ball, bar, barrel, cable, crate, GLASS, LIT, OAK, PINE, poly, post, STEEL, WHITE } from '../art/build'
import { broadleaf, fernBush } from '../art/flora'
import { clump, conifer, limb, mass, rock, spread, tuft, water } from '../art/nature'
import { clamp, haze, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { rngOf } from '../backgrounds/bakeKit'
import { motion, sway, type Motion, type Sway } from '../Motion'
import { AQUA, BARK, BULB, CREAM, FEET, FERN, GREEN, isLit, LEAF, LEAF_D, LIGHTS, LIME, PINK, RED, STONE, TEAL, TURF, WATER, YEL } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { bedroll, jerrycans, RUBBER } from '../vehicles/kit'
import { clothesPosts, KHAKI, laundry, PEBBLE, SAILCLOTH, TRIM, wallTent, woodpile } from './tentArt'

/**
 * El campamento, donde el equipo descansa mientras nadie usa la computadora: un claro de 30 m a la orilla de un lago,
 * con el todoterreno bajo un toldo, la hamaca, la fogata y el catre en primer plano (35 px por metro), las tiendas
 * detrás (21 px por metro) y, en la otra orilla, los dinosaurios que bajan a beber. No hay edificios: se acampa.
 * El claro mide `CAMP_W` y va centrado; el bosque llena el resto.
 */
export const CAMP_W = CAMP.width
/** Suelo del primer plano. */
export const BASE = GROUND_Y + 3
/** Sitio de cada cosa dentro del claro (px desde su borde izquierdo). */
export const SPOT = {
  jeep: 24, hammock: 292, reader: 402, tea: 452, fire: 512, photo: 572, guitar: 624, table: 690, cot: 794, pet: 546, flag: 872,
} as const

const DIRT = ramp('#c2996a', 0.9, '#5a3a4a', '#fff0cc')
const CANVAS = ramp('#8fa05a', 0.95, '#28384a', '#f4f8c4')
const STRIPE = ramp('#d8643c', 0.9, '#581a34', '#ffe4bc')
const WOOL = ramp('#3f78a8', 0.95, '#18264e', '#d8f0ff')
const COPPER = ramp('#c87a4a', 1, '#4a1c2c', '#ffe6b8')
const IRON = ramp('#4c5060', 1, '#14141f', '#b8c0d0')
const FIRE_OUT = rgb('#e8481f')
const FIRE_MID = rgb('#ff9a24')
const FIRE_IN = rgb('#ffd95a')
const FIRE_CORE = rgb('#fff6c8')
const COAL = rgb('#ff7a2e')
/** Fila de la orilla de enfrente, a unos 9 px por metro, y su vegetación aclarada por la distancia. */
export const SHORE = 101
const FAR_PINE = haze(LEAF_D, '#b8d8e4', 0.5)
const FAR_LEAF = haze(LEAF, '#c4e0e0', 0.46)
const FAR_BARK = haze(BARK, '#b8d0dc', 0.5)
const FAR_TURF = haze(TURF, '#c4e0e0', 0.32)
const CATTAIL = ramp('#7a4a2c')

// ------------------------------------------------------------------ primer plano

/** Toldo de postes y lona (5,9 m × 2,7 m) que guarda el todoterreno del sol y la lluvia. */
function carport(p: Painter, X: number, on: boolean): void {
  const x1 = X + 212
  const top = BASE - 95
  for (const x of [X + 14, x1 - 14]) post(p, x, top + 8, BASE - 5, 5, OAK, { kind: 'wood' })
  // Faldón y techo de lona, tensado por tres cumbreras.
  const y0 = (x: number): number => top + 4 - Math.sin(clamp((x - X) / 212, 0, 1) * Math.PI) * 9 + Math.abs(Math.sin(((x - X) / 212) * Math.PI * 3)) * -2.4
  p.begin()
  p.area(X - 5, top - 12, x1 + 6, top + 20, (x, y) => {
    const t = y0(x)
    const low = top + 13 + ((x - X + 400) % 14 === 0 ? 0 : Math.sin((((x - X + 400) % 14) / 14) * Math.PI) * 3)
    if (y < t || y > low) return null
    const hem = y > top + 11
    return tone(hem ? CREAM : CANVAS, 0.42 - ((y - t) / 18) * 0.55 - ((x - X) / 212) * 0.25 + p.relief(x, y, 11, 5) * 0.6 + (Math.round((x - X) % 71) === 0 ? 0.35 : 0) - (y > top + 9 && !hem ? 0.35 : 0))
  })
  p.end({ ink: 0.62, shadow: 0 })
  p.glaze(X + 6, top + 16, 200, 12, [24, 18, 48], (_x, y) => 0.3 * (1 - (y - top - 16) / 12))
  for (const x of [X + 2, x1 - 2]) post(p, x, top + 9, BASE, 7, PINE, { kind: 'wood', bands: 34 })
  for (const s of [0, 1] as const) bar(p, s ? x1 - 4 : X + 4, top + 32, s ? x1 - 26 : X + 26, top + 14, 3, PINE)
  // Farol colgado.
  const lx = X + 126
  cable(p, lx, top + 14, lx, top + 22, 0, tone(IRON, 0))
  p.begin()
  poly(p, [[lx - 2, top + 21], [lx + 2, top + 21], [lx + 8, top + 28], [lx - 8, top + 28]], GREEN, { bare: true })
  p.end({ ink: 0.6, shadow: 0 })
  p.rect(lx - 2, top + 29, 5, 2, on ? BULB : tone(WHITE, 0.2))
  if (on) p.life.push(motion('glow', lx, top + 36, 120, 84, '#ffcf7a', { s: 4, z: 1 }))
}

/** Ruedas de repuesto y bidón junto al toldo. */
function workshop(p: Painter, X: number): void {
  for (let k = 0; k < 3; k++) {
    p.begin()
    p.area(X - 34, BASE - 10 - k * 9, X - 8, BASE - 1 - k * 9, (x, y) => {
      const u = (x - X + 21) / 13
      const v = (y - BASE + 5.5 + k * 9) / 4.6
      return Math.pow(Math.abs(u), 6) + Math.pow(Math.abs(v), 4) > 1 ? null : tone(RUBBER, 0.3 - v * 0.4 - u * 0.2 + (Math.round(x + (k % 2)) % 3 === 0 ? -0.4 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.3 })
  }
  barrel(p, X + 226, BASE, 20, 30, TEAL, { hoops: STEEL })
  p.rect(X + 221, BASE - 19, 10, 7, tone(CREAM, 0.3))
  p.rect(X + 225, BASE - 18, 2, 5, tone(RED, 0.3))
}

/** Postes de la hamaca: un árbol vivo y un puntal, separados 3,4 m. */
export const HANG = { half: 60, tie: 50 } as const
function hammockPosts(p: Painter, x: number, seed: number): void {
  const a = x - HANG.half
  const b = x + HANG.half
  limb(p, [[a - 2, BASE + 1], [a - 5, BASE - 50], [a - 3, BASE - 132]], 15, 11, BARK, seed, { bark: 0.8 })
  for (const s of [-1, 1] as const) limb(p, [[a - 2, BASE - 3], [a - 2 + s * 12, BASE + 2]], 6, 2, BARK, seed + 4)
  p.begin()
  for (let k = 0; k < 3; k++) p.rect(a - 10, BASE - HANG.tie - 2 + k * 2, 13, 1, tone(CREAM, 0.4 - k * 0.3))
  p.end({ ink: 0.45, shadow: 0.2 })
  limb(p, [[b + 1, BASE + 1], [b + 4, BASE - 66]], 8, 6, PINE, seed + 7, { bark: 0.7 })
  bar(p, b + 3, BASE - 40, b + 24, BASE + 1, 2, OAK)
  p.begin()
  for (let k = 0; k < 3; k++) p.rect(b - 2, BASE - HANG.tie - 2 + k * 2, 9, 1, tone(CREAM, 0.4 - k * 0.3))
  p.end({ ink: 0.45, shadow: 0.2 })
}

/** Curva de la tela: fila del borde a `u` (−1…1) del centro. */
const sagAt = (u: number, deep: number): number => BASE - HANG.tie + 3 + (1 - u * u) * deep

/**
 * Tela de la hamaca desplazada `dx` px por el balanceo; `front` es el paño cercano, que arropa a quien duerme.
 * El lienzo mide lo que `HAMMOCK` y su centro es el de la hamaca.
 */
export const HAMMOCK = { w: 140, h: 70 } as const
export function hammockArt(front: boolean, dx: number): Painter {
  const p = new Painter(HAMMOCK.w, HAMMOCK.h)
  const cx = HAMMOCK.w / 2
  const oy = HAMMOCK.h - BASE - 4
  const R = 45
  // Cuerdas en abanico hasta los nudos.
  for (const s of [-1, 1] as const) for (let k = 0; k < 4; k++) {
    if (front === k < 2) continue
    cable(p, cx + s * (HANG.half - 4), BASE - HANG.tie + oy, cx + s * R + dx * 0.6, sagAt(1, 0) + oy + 1 + k * 2.4, 0.4, tone(SAILCLOTH, front ? 0.35 : -0.15))
  }
  p.begin()
  for (let x = -R; x <= R; x++) {
    const u = x / R
    const lift = Math.pow(Math.abs(u), 6) * 5
    const y0 = sagAt(u, front ? 21 : 13) + oy + (front ? 0 : -1)
    const y1 = sagAt(u, 32) + oy + 4 - lift
    for (let y = Math.round(y0); y <= y1; y++) {
      const v = (y - y0) / Math.max(1, y1 - y0)
      const band = Math.floor((x + R) / 6) % 4
      const r = band === 1 ? STRIPE : band === 3 ? TEAL : SAILCLOTH
      p.put(cx + x + dx * (0.6 + v * 0.4), y, tone(r, front ? 0.45 - v * 0.75 - u * 0.12 + (p.noise(x, y * 0.4, 3, 4) - 0.5) * 0.4 + (y === Math.round(y0) ? 0.35 : 0) : -0.4 - v * 0.3))
    }
  }
  p.end({ ink: 0.6, shadow: 0 })
  if (front) for (let x = -R + 6; x < R - 4; x += 5) p.line(cx + x + dx, sagAt(x / R, 32) + oy + 5, cx + x + dx * 1.3, sagAt(x / R, 32) + oy + 9, 1, tone(SAILCLOTH, 0.1))
  return p
}

/** Silla plegable de campaña, de perfil: `d` 1 mira a la derecha. `x` = cadera de quien se sienta. */
function campChair(p: Painter, x: number, d: 1 | -1, r: Ramp): void {
  const at = (dx: number): number => x + dx * d
  bar(p, at(-9), BASE - 1, at(8), BASE - 16, 2, OAK)
  bar(p, at(8), BASE - 1, at(-8), BASE - 16, 2, PINE)
  bar(p, at(-8), BASE - 16, at(-12), BASE - 40, 2.4, PINE)
  p.begin()
  for (let k = 0; k < 17; k++) for (let j = 0; j < 4; j++) p.put(at(-13.5 + (16 - k) * 0.16 + j * 0.9), BASE - 38 + k, tone(r, 0.35 - j * 0.16 - k * 0.02))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.begin()
  for (let k = -9; k <= 9; k++) p.rect(at(k), BASE - 17 + Math.round((1 - (k * k) / 81) * 1.6), 1, 3, tone(r, 0.3 - (k * d) * 0.02))
  p.end({ ink: 0.55, shadow: 0.25 })
  bar(p, at(-10), BASE - 25, at(8), BASE - 25, 2, PINE)
  bar(p, at(7), BASE - 25, at(6), BASE - 16, 1.6, OAK)
}

/** Fogata: corro de piedras, leña cruzada, brasas y trípode con el hervidor. La llama va aparte. */
function firePit(p: Painter, hot: Painter, x: number): void {
  for (let k = 0; k < 6; k++) rock(p, x - 20 + k * 8, BASE - 5, 6, 7, PEBBLE, 40 + k, { facet: 4 })
  for (const [a, b, l] of [[-15, 11, 0], [-9, 15, 1], [-2, 3, 2]] as const) limb(p, [[x + a, BASE - 2 - l], [x + b, BASE - 12 - l * 2]], 5, 4, BARK, 50 + l, { rings: 9 })
  for (let k = 0; k < 7; k++) rock(p, x - 23 + k * 7.6, BASE + 2, 5.6, 7.5, STONE, 60 + k, { facet: 4, sharp: 3 })
  for (let i = 0; i < 26; i++) hot.put(x - 13 + hash(i, 3) * 26, BASE - 4 - hash(i, 5) * 6, i % 3 ? COAL : FIRE_IN)
  // Trípode de 1,4 m y hervidor de cobre colgado.
  for (const dx of [-27, 27, 5]) bar(p, x + dx, BASE + (dx === 5 ? -6 : 1), x, BASE - 53, 1.8, IRON)
  p.rect(x - 2, BASE - 55, 5, 3, tone(IRON, 0.4))
  cable(p, x, BASE - 52, x, BASE - 44, 0, tone(IRON, 0.1))
  for (let k = -5; k <= 5; k++) p.put(x + k, BASE - 38 - Math.sqrt(Math.max(0, 30 - k * k)), tone(IRON, 0.3))
  ball(p, x, BASE - 33, 7.4, 6, COPPER, { gloss: 1 })
  p.begin()
  p.rect(x - 4, BASE - 39, 8, 2, tone(COPPER, 0.5))
  p.rect(x - 1, BASE - 41, 2, 2, tone(IRON, 0.3))
  p.end({ ink: 0.5, shadow: 0 })
  bar(p, x + 6, BASE - 34, x + 11, BASE - 38, 2, COPPER)
  p.life.push(motion('smoke', x + 12, BASE - 40, 9, 26, '#ffffff', { c2: '#e6eef2', s: 4, z: 1 }))
}

/** Tronco cortado que hace de banco. */
function logBench(p: Painter, x: number, w: number): void {
  for (const dx of [-w / 2 + 7, w / 2 - 7]) limb(p, [[x + dx, BASE - 7], [x + dx, BASE + 1]], 10, 11, BARK, x + dx)
  limb(p, [[x - w / 2, BASE - 10], [x + w / 2 - 3, BASE - 10]], 13, 12, BARK, x, { bark: 0.8 })
  ball(p, x + w / 2 - 3, BASE - 10, 3.4, 6, PINE, { tex: (_x, _y, dx, dy) => (Math.abs(Math.hypot(dx, dy) - 0.55) < 0.14 ? -0.45 : 0.1) })
}

/** Toldo de descanso (3,6 m) con el catre, la mesilla y su farol. */
const FLY = 124
function restFly(p: Painter, x: number, on: boolean): void {
  const top = BASE - 82
  const a = x - FLY / 2
  const b = x + FLY / 2
  for (const s of [-1, 1] as const) {
    cable(p, s < 0 ? a : b, top + 2, (s < 0 ? a : b) + s * 24, BASE + 1, 0, tone(CREAM, 0.2))
    p.rect((s < 0 ? a : b) + s * 24 - 1, BASE - 3, 2, 5, tone(OAK, 0))
  }
  for (const q of [a, b]) post(p, q, top, BASE, 4, PINE, { kind: 'wood' })
  p.begin()
  p.area(a - 7, top - 13, b + 8, top + 13, (px, y) => {
    const u = (px - x) / (FLY / 2 + 7)
    const t = top - 11 + Math.pow(Math.abs(u), 1.7) * 13
    const low = top + 6 + Math.sin(((px - a + 70) % 13) / 13 * Math.PI) * 2.6
    if (y < t || y > low) return null
    const k = Math.floor((px - a + 70) / 13) % 2
    return tone(k ? CREAM : TEAL, 0.5 - ((y - t) / 18) * 0.6 - u * 0.18 + p.relief(px, y, 10, 9) * 0.5 - (y > top + 3 ? 0.3 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.25 })
  // Catre plegable de 1,95 m con colchoneta y almohada.
  const c = x + 2
  for (const dx of [-28, 0, 28]) {
    bar(p, c + dx - 6, BASE, c + dx + 6, BASE - 14, 1.8, OAK)
    bar(p, c + dx + 6, BASE, c + dx - 6, BASE - 14, 1.8, PINE)
  }
  p.begin()
  p.rect(c - 37, BASE - 16, 74, 3, tone(PINE, 0.25))
  p.rect(c - 37, BASE - 16, 74, 1, tone(PINE, 0.8))
  p.end({ ink: 0.6, shadow: 0.35 })
  p.begin()
  p.area(c - 36, BASE - 20, c + 37, BASE - 15, (px, y) => tone(KHAKI, 0.5 - (y - BASE + 20) * 0.16 - (Math.round(px) % 12 === 0 ? 0.35 : 0)))
  p.end({ ink: 0.55, shadow: 0.1 })
  ball(p, c - 28, BASE - 21, 9, 4.4, CREAM, { end: { ink: 0.5, shadow: 0.2 } })
  // Cajón con despertador, libro y farol.
  crate(p, x + 50, BASE, 17, 18, PINE, 9)
  p.begin()
  p.rect(x + 43, BASE - 21, 9, 3, tone(RED, 0.2))
  p.rect(x + 44, BASE - 23, 7, 2, tone(WOOL, 0.4))
  p.end({ ink: 0.5, shadow: 0.1 })
  p.begin()
  p.rect(x + 53, BASE - 28, 6, 2, tone(IRON, 0.4))
  p.rect(x + 54, BASE - 26, 4, 6, on ? BULB : tone(GLASS, 0.3))
  p.rect(x + 53, BASE - 20, 6, 2, tone(IRON, 0.1))
  p.end({ ink: 0.55, shadow: 0 })
  if (on) p.life.push(motion('glow', x + 56, BASE - 23, 96, 76, '#ffc460', { s: 3, z: 1 }))
}

/** Manta de lana que tapa a quien duerme en el catre (va por delante del cuerpo). */
export const BLANKET = { w: 56, h: 22 } as const
export function blanketArt(breath: number): Painter {
  const p = new Painter(BLANKET.w, BLANKET.h)
  p.begin()
  p.area(2, 1, BLANKET.w - 2, BLANKET.h - 2, (x, y) => {
    const u = (x - 2) / (BLANKET.w - 4)
    const top = 7 - Math.sin(clamp(u * 1.15, 0, 1) * Math.PI) * (2 + breath) - (u > 0.84 ? Math.sin(((u - 0.84) / 0.16) * Math.PI) * 5 : 0)
    if (y < top || y > 17 + Math.sin(x * 0.55) * 1.2) return null
    const stripe = Math.floor(x / 5) % 4 === 1 ? AMBER : Math.floor(x / 5) % 4 === 3 ? CREAM : WOOL
    return tone(stripe, 0.5 - (y - top) * 0.075 + p.relief(x, y, 6, 3) * 0.7)
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p
}

/** Mesa plegable con mapa, radio, cantimplora y fruta. */
function campTable(p: Painter, x: number, on: boolean): void {
  for (const s of [-1, 1] as const) bar(p, x - s * 17, BASE, x + s * 17, BASE - 25, 2, s < 0 ? OAK : PINE)
  p.begin()
  p.rect(x - 25, BASE - 28, 50, 4, tone(PINE, 0.15))
  p.rect(x - 25, BASE - 28, 50, 1, tone(PINE, 0.85))
  p.end({ ink: 0.6, shadow: 0.35 })
  p.begin()
  p.area(x - 22, BASE - 30, x + 6, BASE - 27, (px, y) => tone(CREAM, 0.5 - (y - BASE + 30) * 0.1 - (Math.round(px) % 7 === 0 ? 0.3 : 0)))
  p.end({ ink: 0.45, shadow: 0.1 })
  p.rect(x - 15, BASE - 30, 3, 1, tone(RED, 0.3))
  p.rect(x - 6, BASE - 30, 4, 1, tone(LEAF, 0.2))
  // Radio de válvulas con el dial encendido.
  p.begin()
  p.area(x + 7, BASE - 42, x + 24, BASE - 28, (px, y) => (y < BASE - 40 && (px < x + 8 || px > x + 22) ? null : tone(TRIM, 0.45 - (y - BASE + 42) * 0.05)))
  p.end({ ink: 0.6, shadow: 0.2 })
  p.rect(x + 9, BASE - 39, 13, 4, on ? tone(LIT, 0.5) : tone(AMBER, 0.2))
  for (let k = 0; k < 5; k++) p.rect(x + 9 + k * 2, BASE - 33, 1, 4, tone(CREAM, -0.1))
  p.rect(x + 20, BASE - 33, 2, 2, tone(STEEL, 0.6))
  p.line(x + 22, BASE - 43, x + 29, BASE - 60, 1, tone(STEEL, 0.5))
  barrel(p, x - 18, BASE - 30, 7, 10, TEAL, { hoops: STEEL })
}

/** Nevera, mochilas y guantes junto al tronco. */
function clutter(p: Painter, x: number): void {
  p.begin()
  p.area(x - 14, BASE - 18, x + 15, BASE, (px, y) => (y < BASE - 12 ? tone(WHITE, 0.45 - (px - x) * 0.012) : tone(AQUA, 0.3 - (y - BASE + 12) * 0.05 - (px - x) * 0.015)))
  p.end({ ink: 0.6, shadow: 0.3 })
  p.rect(x - 4, BASE - 14, 8, 2, tone(STEEL, 0.4))
  bar(p, x - 9, BASE - 21, x + 9, BASE - 21, 1.6, STEEL)
}

/** Mochila de campo de pie en el suelo: 45 cm, con tapa, bolsillo y la esterilla enrollada encima. */
function backpack(p: Painter, x: number, cloth: Ramp, trim: Ramp): void {
  p.begin()
  p.area(x - 7, BASE - 16, x + 8, BASE, (px, y) => {
    const u = (px - x) / 7
    const v = (y - BASE + 16) / 16
    if (Math.abs(u) > 0.98 - Math.max(0, 0.22 - v) * 1.6) return null
    if (v < 0.3) return tone(cloth, 0.62 - u * 0.3 - v)
    if (v > 0.5 && Math.abs(u) < 0.62) return tone(cloth, (v < 0.58 ? 0.6 : 0.28) - u * 0.25)
    return tone(cloth, 0.2 - u * 0.35 - v * 0.2)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  p.rect(x - 4, BASE - 12, 1, 5, tone(trim, 0.5))
  p.rect(x + 3, BASE - 12, 1, 5, tone(trim, 0.2))
  p.put(x - 4, BASE - 7, tone(STEEL, 0.9))
  p.put(x + 3, BASE - 7, tone(STEEL, 0.7))
  bedroll(p, x - 8, BASE - 21, 16, 6, trim)
}

/** Letrero con las flechas del Parque y de los senderos. */
function signs(p: Painter, x: number): void {
  post(p, x, BASE - 70, BASE, 5, OAK, { kind: 'wood', cap: true })
  for (const [h, d, r] of [[62, 1, TEAL], [48, -1, RED], [34, 1, AMBER]] as const) {
    p.begin()
    p.area(x - 34, BASE - h, x + 35, BASE - h + 10, (px, y) => {
      const u = (px - x) * d
      return u < -8 || u > 30 - Math.abs(y - BASE + h - 5) ? null : tone(r, 0.35 - (y - BASE + h) * 0.05 + (y === BASE - h ? 0.3 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.35 })
    for (let k = 0; k < 5; k++) p.rect(x + d * (k * 4 - 2) - (d < 0 ? 2 : 0), BASE - h + 4, 3, 2, tone(CREAM, 0.5))
  }
}

// ------------------------------------------------------------------ llama

export const FLAME = { w: 40, h: 46, frames: 10 } as const
/** Un fotograma de la llama: cuatro lenguas que se estiran y se trenzan; el ciclo encaja. */
export function flameArt(f: number): HTMLCanvasElement {
  const p = new Painter(FLAME.w, FLAME.h)
  const a = (f / FLAME.frames) * Math.PI * 2
  const cx = FLAME.w / 2
  const B = FLAME.h - 1
  const tongues = [[-6, 21, 5, 0.4], [0, 33, 7, 2.1], [6, 24, 5.4, 4], [2, 15, 8.4, 5.2]] as const
  for (let y = 0; y < B; y++) for (let x = 0; x < FLAME.w; x++) {
    let heat = 0
    for (const [ox, h0, w0, q] of tongues) {
      const h = h0 * (0.86 + 0.17 * Math.sin(a * 2 + q) + 0.08 * Math.sin(a * 3 + q * 2))
      const t = (B - y) / h
      if (t > 1 || t < 0) continue
      const mid = cx + ox * (1 - t * 0.35) + Math.sin(t * 4.4 - a * 2 + q) * 2.6 * t
      const w = w0 * Math.pow(1 - t, 0.72) * (0.86 + 0.24 * Math.sin(t * 7 - a * 3 + q))
      const d = Math.abs(x - mid) / Math.max(0.6, w)
      if (d < 1) heat = Math.max(heat, (1 - d * d) * (1.12 - t * 0.82))
    }
    if (heat <= 0.06) continue
    p.put(x, y, heat > 0.78 ? FIRE_CORE : heat > 0.5 ? FIRE_IN : heat > 0.24 ? FIRE_MID : FIRE_OUT, heat > 0.14 ? 1 : 0.75)
  }
  // Chispas sueltas en lo alto.
  for (let i = 0; i < 3; i++) p.put(cx + Math.sin(a + i * 2.1) * 7, 12 - ((f * 1.2 + i * 4) % 11), i ? FIRE_MID : FIRE_IN)
  return p.canvas()
}

// ------------------------------------------------------------------ claro completo

export interface Camp {
  /** Borde izquierdo del claro. */
  readonly x: number
  /** Orilla de enfrente y lago: detrás de los animales. */
  readonly far: HTMLCanvasElement
  /** Orilla cercana y tiendas (se atenúan con el escenario). */
  readonly back: HTMLCanvasElement
  /** Muebles y toldos: todo lo que queda detrás de las personas. */
  readonly props: HTMLCanvasElement
  /** Hierba y matas de primer término. */
  readonly near: HTMLCanvasElement
  readonly sway: readonly Sway[]
  readonly life: readonly Motion[]
  readonly glow: readonly Motion[]
}

/** Orilla de enfrente: hierba, arbolado suelto y el lago con su reflejo. Va detrás de los animales. */
function* lake(p: Painter, width: number): Generator<void, void> {
  const rnd = rngOf(31)
  for (const [k, x] of spread(width, Math.round(width / 46), rnd).entries()) {
    if (hash(k, 4) < 0.3) continue
    const h = 20 + hash(k, 3) * 24
    if (hash(k, 5) < 0.4) conifer(p, x, SHORE - 1, h + 8, h * 0.42, FAR_PINE, FAR_BARK, 300 + k)
    else broadleaf(p, x, SHORE - 1, h, h * 0.95, k % 2 ? FAR_LEAF : FAR_PINE, FAR_BARK, 340 + k)
    if (k % 8 === 7) yield
  }
  mass(p, 0, width, (x) => SHORE - 4 + Math.sin(x * 0.021) * 1.1, SHORE + 2, FAR_TURF, { seed: 9, relief: 4 })
  water(p, 0, width, SHORE + 2, 118, WATER, 14, { mirror: 0.55, calm: 0.8, glint: rgb('#f4ffff') })
}

/** Canoa de 4,6 m varada en la orilla, con su remo. */
function canoe(p: Painter, x: number, y: number): void {
  bar(p, x - 40, y - 13, x + 26, y - 9, 1.6, PINE)
  p.begin()
  p.area(x - 47, y - 15, x + 48, y + 2, (px, py) => {
    const u = (px - x) / 47
    const rim = y - 9 - Math.pow(Math.abs(u), 3.2) * 6
    const keel = y + 1 - Math.pow(Math.abs(u), 5) * 8
    if (py < rim || py > keel) return null
    if (py < rim + 1.4) return tone(PINE, 0.7)
    return tone(py > keel - 2.5 ? CREAM : RED, 0.4 - ((py - rim) / 10) * 0.8 - u * 0.12 + (p.noise(px * 0.3, py * 2, 4, 5) - 0.5) * 0.4)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
}

/** Dónde está la canoa en el claro, y sobre ella el emblema y el banderín de popa (L5·63). */
export const CANOE = { x: 640, y: 115, mark: 14, pole: 12 } as const

/** Juncos de la orilla. */
function reeds(p: Painter, x: number, y: number, k: number): void {
  tuft(p, x, y, 15 + hash(k, 3) * 7, 8, k % 2 ? FERN : LEAF, k, { spread: 0.45, head: CATTAIL })
}

/** Árboles de esta orilla: cierran los lados y dejan el lago a la vista. */
function* forest(p: Painter, X: number, width: number): Generator<void, void> {
  const rnd = rngOf(77)
  for (const [k, q] of spread(width + 80, Math.round(width / 58), rnd).entries()) {
    const x = q - 40
    if (x > X + 236 && x < X + 868) continue
    const h = 84 + hash(k, 3) * 46
    const base = 109 + Math.round(hash(k, 9) * 3)
    if (hash(k, 5) < 0.55) conifer(p, x, base, h, h * 0.42, k % 3 ? LEAF_D : GREEN, BARK, 100 + k)
    else broadleaf(p, x, base, h * 0.86, h * 0.72, k % 2 ? LEAF : LIME, BARK, 140 + k)
    if (k % 6 === 5) yield
  }
}

/** Fila de la orilla cercana: el lago entra en una ensenada frente a la fogata y se cierra hacia los lados. */
function bankAt(dx: number): number {
  const bay = clamp((dx - 190) / 90, 0, 1) * clamp((880 - dx) / 90, 0, 1)
  return FEET + 4 + bay * bay * (3 - 2 * bay) * 7 + Math.sin(dx * 0.03) * 1.1 + Math.sin(dx * 0.011) * 1.2
}

function clearing(p: Painter, X: number, width: number): void {
  mass(p, 0, width, (x) => bankAt(x - X), GAME_HEIGHT, TURF, { seed: 21, relief: 7 })
  // Playa de guijarros al borde del agua y tierra pisada alrededor de la fogata.
  p.area(X + 200, FEET, X + 870, FEET + 17, (x, y) => {
    const d = y - bankAt(x - X)
    return d < 0 || d > 3.4 + (p.fbm(x, y, 16, 4) - 0.5) * 3 ? null : tone(hash(x, y, 9) > 0.86 ? PEBBLE : DIRT, 0.55 - d * 0.14 + (hash(x, y, 3) - 0.5) * 0.4)
  })
  p.area(0, FEET + 5, width, GAME_HEIGHT, (x, y) => {
    const t = (y - FEET - 5) / (GAME_HEIGHT - FEET - 5)
    const n = (p.fbm(x, y * 2.4, 30, 8) - 0.5) * 90
    const yard = Math.abs(x - X - 505) < 150 + t * 330 + n
    if (!yard || t < 0.24 + n * 0.0016) return null
    const speck = hash(x, y, 5)
    return tone(DIRT, 0.12 + p.relief(x, y, 6, 14) * 0.8 - (1 - t) * 0.12 + (speck > 0.985 ? 0.6 : speck < 0.02 ? -0.5 : 0))
  })
  for (let k = 0; k < width / 16; k++) {
    const x = hash(k, 2, 7) * width
    const y = FEET + 7 + hash(k, 4, 7) * 26
    if (Math.abs(x - X - 505) > 150 + ((y - FEET) / 38) * 330) tuft(p, x, y, 5 + hash(k, 6) * 5, 5, k % 3 ? LEAF : LIME, k, { spread: 0.9 })
    else rock(p, x, y, 1.6 + hash(k, 8) * 1.6, 2.4, STONE, k, { facet: 3 })
  }
}

/** Relleno del bosque fuera del claro, para las pantallas anchas. */
function wings(p: Painter, X: number, width: number): void {
  const plant = (x: number, k: number): void => {
    switch (Math.floor(hash(k, 31) * 5)) {
      case 0:
        rock(p, x, BASE + 1, 14 + hash(k, 5) * 12, 14 + hash(k, 7) * 14, STONE, k, { cap: LEAF })
        return
      case 1:
        fernBush(p, x, BASE + 2, 22 + hash(k, 5) * 12, FERN, k)
        return
      case 2:
        clump(p, x, BASE - 12, 20 + hash(k, 5) * 8, 15, k % 2 ? LEAF : LEAF_D, k, { dots: k % 3 ? PINK : YEL, dotAmount: 0.12 })
        return
      case 3:
        limb(p, [[x - 26, BASE - 4], [x + 24, BASE - 6]], 14, 11, BARK, k, { rings: 11 })
        fernBush(p, x + 20, BASE + 2, 15, FERN, k + 2)
        return
      default:
        limb(p, [[x, BASE + 1], [x - 3, BASE - 60], [x + 2, BASE - 132]], 17, 12, BARK, k, { bark: 0.85 })
        fernBush(p, x + 10, BASE + 2, 16, FERN, k + 4)
    }
  }
  for (let x = X - 70, k = 1; x > -30; x -= 62 + hash(k, 3) * 36, k++) plant(x, k)
  for (let x = X + CAMP_W + 24, k = 60; x < width + 30; x += 62 + hash(k, 3) * 36, k++) plant(x, k)
}

/** Guirnalda de bombillas entre dos puntos. */
function bulbs(p: Painter, x0: number, y0: number, x1: number, y1: number, sag: number, on: boolean): void {
  cable(p, x0, y0, x1, y1, sag, tone(IRON, 0))
  const n = Math.round(Math.abs(x1 - x0) / 19)
  for (let k = 1; k < n; k++) {
    const t = k / n
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag)
    p.rect(x, y + 1, 1, 1, tone(IRON, 0.2))
    p.begin()
    p.rect(x - 1, y + 2, 3, 3, on ? BULB : tone([AMBER, CREAM, RED, TEAL][k % 4] ?? CREAM, 0.4))
    p.end({ ink: on ? 0.2 : 0.5, shadow: 0 })
    if (on && k % 2 === 0) p.life.push(motion('glow', x, y + 3, 34, 30, '#ffc25a', { s: (k * 3) % 9, z: 0 }))
  }
}

const STRAW = ramp('#e0b84e', 0.9, '#6a4420', '#fff2b4')
const FOSSIL = ramp('#ecd9b0', 1, '#6a4a3c', '#fffbea')
/** Cráneo de terópodo de perfil (px): morro, dientes y cuenca, para asomar de la caja. */
function skull(p: Painter, x: number, y: number): void {
  p.begin()
  p.area(x - 11, y - 9, x + 11, y + 4, (px, py) => {
    const u = (px - x) / 11
    const v = py - y
    // Hocico hacia la derecha: alto por detrás y afilado por delante.
    const top = -8 + Math.max(0, u + 0.1) * 6
    if (v < top || v > 2.6 - Math.max(0, -u - 0.5) * 5) return null
    if (Math.hypot(px - x + 3.4, (py - y + 3.6) * 0.9) < 2.3 || Math.hypot(px - x - 2.6, (py - y + 2.2) * 1.3) < 1.7) return tone(FOSSIL, -0.85)
    if (v > 1 && u > -0.4) return px % 2 === 0 ? tone(FOSSIL, 0.85) : null
    return tone(FOSSIL, 0.55 - (v - top) * 0.07 - u * 0.1)
  })
  p.end({ ink: 0.6, shadow: 0.25 })
}

/** (L5·63) La caja de fósiles: 85 cm de pino, abierta, con paja, un cráneo y unas costillas. */
function fossilBox(p: Painter, x: number): void {
  p.begin()
  for (const [dx, h, bend] of [[5, 15, 3], [9, 13, 4], [12, 10, 4]] as const) p.line(x + dx, BASE - 12, x + dx + bend, BASE - 12 - h, 1.6, tone(FOSSIL, 0.5))
  p.end({ ink: 0.5, shadow: 0.15 })
  skull(p, x - 4, BASE - 19)
  p.begin()
  p.area(x - 14, BASE - 16, x + 15, BASE - 10, (px, y) => (y < BASE - 14 + hash(px, 7) * 3 ? null : tone(STRAW, 0.6 - hash(px, y, 3) * 0.7)))
  p.end({ ink: 0.35, shadow: 0.1 })
  crate(p, x, BASE, 31, 12, PINE, 5)
}

/** (L5·63) Farol de vela en su gancho, a 21 px por metro. */
function lantern(p: Painter, x: number, y: number, k: number, on: boolean): void {
  p.line(x, y, x, y - 26, 1, tone(IRON, 0.35))
  p.line(x, y - 26, x + 5, y - 28, 1, tone(IRON, 0.5))
  p.put(x + 6, y - 27, tone(IRON, 0.3))
  const hood = [RED, TEAL, AMBER][k % 3] ?? AMBER
  p.begin()
  p.rect(x + 4, y - 26, 5, 2, tone(hood, 0.5))
  p.area(x + 3, y - 24, x + 10, y - 17, (px, py) => (on ? (Math.hypot(px - x - 6, py - y + 20) < 2.2 ? tone(LIT, 1) : tone(LIT, 0.4)) : tone(GLASS, 0.5 - (px - x - 6) * 0.15)))
  p.rect(x + 3, y - 17, 7, 1, tone(hood, 0))
  p.end({ ink: on ? 0.35 : 0.6, shadow: 0 })
  if (on) p.life.push(motion('glow', x + 6, y - 20, 62, 52, '#ffc25a', { s: k * 2, z: 0 }))
}

/** (L5·63) Farolillo de papel que flota en el lago con su reflejo; `far` 0–1, de lejos a cerca. */
function floating(p: Painter, x: number, y: number, k: number, on: boolean): void {
  const r = [AMBER, RED, CREAM, PINK][k % 4] ?? AMBER
  p.begin()
  p.rect(x - 3, y, 7, 1, tone(OAK, 0.2))
  p.area(x - 2, y - 5, x + 3, y, (px, py) => tone(on ? LIT : r, on ? 0.8 - Math.abs(px - x) * 0.2 : 0.55 - (py - y + 5) * 0.08))
  p.end({ ink: on ? 0.25 : 0.5, shadow: 0 })
  for (let j = 1; j < 5; j++) if (j % 2) p.rect(x - 1, y + j, 3, 1, on ? tone(LIT, 0.1 - j * 0.12) : tone(r, 0.1))
  if (on) p.life.push(motion('glow', x, y - 2, 36, 26, '#ffc25a', { s: k * 3 + 1, z: 0 }))
}

/** Hornea el claro para un ancho de franja y una hora del día, por pasos: ninguno detiene la pantalla. `keep`: `GameWorld.keepsakes`. */
export function* bakeCamp(width: number, phase: DayPhase, keep: number): Generator<void, Camp> {
  const X = Math.round((width - CAMP_W) / 2)
  const on = isLit(phase)
  const H = GAME_HEIGHT
  const far = new Painter(width, H)
  yield* lake(far, width)
  gradePhase(far, phase)
  yield
  const trees = new Painter(width, H)
  yield* forest(trees, X, width)
  gradePhase(trees, phase)
  yield
  const back = new Painter(width, H)
  clearing(back, X, width)
  yield
  for (let k = 0; k < 13; k++) {
    const dx = 222 + k * 50 + hash(k, 5, 2) * 26
    if (Math.abs(dx - 640) > 62) reeds(back, X + dx, bankAt(dx) + 3, k)
  }
  canoe(back, X + CANOE.x, CANOE.y)
  if (keep & 2) {
    for (const [k, dx, y] of [[0, 236, 106], [1, 338, 108], [2, 484, 105], [3, 546, 109], [4, 722, 106], [5, 872, 108], [6, 60, 107]] as const) floating(back, X + dx, y, k, on)
    for (const [k, dx] of [[0, 214], [1, 372], [2, 494], [3, 664], [4, 724], [5, 866]] as const) lantern(back, X + dx, bankAt(dx) + 2, k, on)
  }
  yield
  wallTent(back, X + 912, 114, on, 1)
  wallTent(back, X + 1026, 115, on, 2)
  clothesPosts(back, X + 98, X + 186, 112)
  const wash = new Painter(width, H)
  laundry(wash, X + 98, 112)
  bulbs(back, X + SPOT.hammock - 64, 36, X + SPOT.cot - 62, 48, 20, on)
  bulbs(back, X + SPOT.cot + 62, 48, X + CAMP_W - 30, 40, 13, on)
  gradeLit(back, phase, LIGHTS)
  gradeLit(wash, phase, LIGHTS)
  yield

  const props = new Painter(width, H)
  carport(props, X, on)
  workshop(props, X)
  yield
  hammockPosts(props, X + SPOT.hammock, 12)
  campChair(props, X + SPOT.reader - 4, 1, STRIPE)
  campChair(props, X + SPOT.tea - 4, 1, TEAL)
  campChair(props, X + SPOT.photo + 4, -1, AMBER)
  logBench(props, X + SPOT.guitar + 8, 50)
  campTable(props, X + SPOT.table, on)
  restFly(props, X + SPOT.cot, on)
  clutter(props, X + 948)
  if (keep & 1) fossilBox(props, X + 370)
  backpack(props, X + CAMP.sniff - 9, KHAKI, RED)
  backpack(props, X + CAMP.sniff - 24, TEAL, AMBER)
  post(props, X + SPOT.flag, 10, BASE, 4, WHITE, { cap: true })
  ball(props, X + SPOT.flag, 8, 3, 3, AMBER, {})
  signs(props, X + 1082)
  woodpile(props, X + 976, X + 1030, BASE, 3, 4.6, 21)
  jerrycans(props, X + 216, BASE - 13, 1, RED, 13)
  bedroll(props, X + 990, BASE - 34, 26, 9, CANVAS)
  yield
  wings(props, X, width)
  yield
  const hot = new Painter(width, H)
  firePit(props, hot, X + SPOT.fire)
  gradeLit(props, phase, LIGHTS)
  props.over(hot)
  yield

  const near = new Painter(width, H)
  for (let k = 0; k < width / 40; k++) {
    const x = hash(k, 11, 3) * width
    if (Math.abs(x - X - 505) < 300 && k % 3) continue
    if (k % 5 === 0) fernBush(near, x, H + 6, 15 + hash(k, 5) * 7, k % 2 ? FERN : LEAF, k)
    else tuft(near, x, H + 2, 8 + hash(k, 5) * 7, 7, k % 2 ? LEAF : LIME, k, { spread: 1 })
  }
  gradePhase(near, phase)

  const life = [...back.life, ...props.life]
  const F = X + SPOT.fire
  life.push(motion('glint', X + 200, SHORE + 3, 670, 6, on ? '#c8dcff' : '#ffffff', { s: 2, z: 0 }))
  life.push(motion('crest', X + SPOT.flag + 2, 14, 1, 20, '#ffffff', { s: 1, z: 1 }))
  if (phase === 'day' || phase === 'dawn') life.push(motion('bird', 0, 14, width, 6, '#40506a', { s: 5, z: 0 }))
  else for (let k = 0; k < 5; k++) life.push(motion('moth', X + 130 + k * 190, 60 + (k % 3) * 16, 60, 26, '#ffe9a0', { c2: '#fff8d8', s: k * 3 + 1, z: 2 }))
  const glow: Motion[] = [
    motion('ember', F - 12, BASE - 22, 26, 62, '#ff9a3c', { c2: '#ffe08a', s: 3, z: 2 }),
    motion('smoke', F - 2, BASE - 46, 16, 60, '#c8c4c8', { c2: '#9a98a8', s: 1, z: 2 }),
    motion('glow', F, BASE - 18, on ? 340 : 96, on ? 200 : 74, '#ff9a3c', { s: 12, z: 2 }),
    ...(on ? [motion('glow', F, BASE - 26, 200, 130, '#ffb45a', { s: 15, z: 2 })] : []),
  ]
  return {
    x: X,
    back: back.canvas(),
    props: props.canvas(),
    near: near.canvas(),
    far: far.canvas(),
    sway: [sway(trees.canvas(), 0, 112, 1.6, 2, 0), sway(wash.canvas(), 0, 72, 2.4, 5, 0)],
    life,
    glow,
  }
}
