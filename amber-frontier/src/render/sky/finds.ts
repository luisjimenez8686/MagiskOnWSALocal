import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import type { SkyFind } from '../../game/world/Sky'
import { AMBER, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, door, GLASS, LIT, OAK, pane, PINE, poly, post, STEEL, tent, truss, wall, WHITE } from '../art/build'
import { crystals, waterfall } from '../art/geo'
import { clump, limb, mass, rock } from '../art/nature'
import { clamp, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { tint } from '../backgrounds/biomeKit'
import { rngOf } from '../backgrounds/bakeKit'
import { B, BONE, DARK, flag, ivy, lantern, longBone, plant, ribs, type Mats } from '../destinations/kit'
import { Stage, type LiveDestination } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { gemOf, skyAir, skyMats, SNOW } from './skyKit'

/**
 * Lo que espera en cada cima, a la escala del equipo, en dos dibujos: como se encuentra y como queda cuando se ha
 * estudiado. Mientras trabajan se va pasando del uno al otro.
 */
const SPANS: Readonly<Record<SkyFind, number>> = { nest: 190, fossil: 236, grove: 220, ruin: 210, spring: 220, geode: 190, beacon: 180, summit: 330, camp: 270 }
export const findSpan = (k: SkyFind): number => SPANS[k]
/** Alto del dibujo y su fila de suelo. */
export const FIND_FOOT = B

const COPPER = ramp('#5fae98', 1, '#16324a', '#eafff0')
const STONE = ramp('#a8a08e', 0.95, '#3a3450', '#fff6dc')
const EGG = ramp('#ead9b4', 0.9, '#6a4a4a', '#fffdf0')
const CANVAS = ramp('#d9b36a', 1, '#4a2a34', '#fff4cc')
const TEAL = ramp('#2f7f78', 1, '#10223c', '#dffbf0')
const SCARLET = ramp('#c8452f', 1, '#3a1226', '#ffd0b0')
const POOL = ramp('#4fc3d0', 0.95, '#145a80', '#f0ffff')
const TRAVERTINE = ramp('#e2d3b4', 0.9, '#7a5a5a', '#fffaf0')
const PETALS: readonly Ramp[] = [ramp('#e58ad8', 1, '#5a1f6a', '#fff0ff'), ramp('#f7f0ff', 0.8, '#8a6ab8', '#ffffff'), ramp('#b48af0', 1, '#3a2280', '#f4eaff')]

/** Trípode con cámara o nivel, y su bolsa. */
function tripod(p: Stage, x: number, lens: 1 | -1): void {
  for (const s of [-9, 1, 10] as const) p.line(x, B - 40, x + s, B, 1, tone(DARK_STEEL, s < 0 ? 0.5 : -0.1))
  p.begin()
  p.rect(x - 7, B - 49, 14, 9, tone(DARK_STEEL, 0.05))
  p.rect(x - 7, B - 49, 14, 2, tone(DARK_STEEL, 0.5))
  p.rect(x + (lens > 0 ? 7 : -13), B - 48, 6, 7, tone(DARK_STEEL, -0.35))
  p.rect(x + (lens > 0 ? 12 : -13), B - 47, 1, 5, tone(GLASS, 0.8))
  p.end({ ink: 0.55, shadow: 0 })
  p.rect(x - 4, B - 47, 2, 2, tone(SCARLET, 0.6))
}

/** Banderita numerada de muestreo. */
function peg(p: Stage, x: number, r: Ramp): void {
  p.line(x, B, x, B - 13, 1, tone(STEEL, 0.5))
  for (let k = 0; k < 5; k++) p.rect(x + 1, B - 13 + k, 7 - Math.abs(k - 2) * 1.5, 1, tone(r, 0.6 - k * 0.14))
}

// ---------------------------------------------------------------- nido

function nest(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.nest / 2
  rock(p, c - 64, B + 1, 22, 26, m.rock, seed, { cap: m.cap, facet: 8 })
  rock(p, c + 66, B + 1, 18, 19, m.rock, seed + 3, { cap: m.cap, facet: 7 })
  // Hueco del nido y su borde de atrás.
  const r = rngOf(seed)
  const twig = (n: number, y0: number, y1: number, l: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (r() - 0.5) * 2
      const x = c + a * 56
      const y = B - y0 - r() * (y1 - y0) - (1 - a * a) * 3
      const len = 13 + r() * 22
      const t = (r() - 0.5) * 0.55 + a * 0.35
      const wood = i % 3 === 0 ? BONE : i % 3 === 1 ? OAK : m.bark
      for (let k = -len / 2; k < len / 2; k++) {
        const px = x + k
        const py = y + k * t + (k * k) / 90
        if (py > B || Math.hypot((px - c) / 68, (py - B + 14) / 21) > 1) continue
        p.put(px, py, tone(wood, l + 0.35 - (i % 4) * 0.16))
        p.put(px, py + 1, tone(wood, l - 0.45))
      }
    }
  }
  p.begin()
  p.area(c - 62, B - 30, c + 63, B + 1, (x, y) => {
    const u = (x - c) / 62
    const top = B - 27 - Math.pow(Math.abs(u), 3) * 3
    const v = (y - B + 15) / (y < B - 15 ? 14 : 20)
    const half = 1 - v * v * (y < B - 15 ? 0.2 : 0.26)
    return y < top || Math.abs(u) > half ? null : tone(m.bark, -0.35 - u * 0.3 + (p.noise(x, y * 2, 4, seed) - 0.5) * 0.9)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  twig(26, 22, 30, -0.3)
  // Huevos sobre un lecho de plumón y helecho.
  clump(p, c, B - 26, 44, 7, m.leaf, seed + 2, { leaf: 3, flat: true, end: { ink: 0.3, shadow: 0.2 } })
  for (const [dx, s, k] of [[-22, 1, 0], [20, 0.94, 1], [-1, 1.12, 2]] as const) {
    p.begin()
    p.area(c + dx - 12 * s, B - 46 * s, c + dx + 13 * s, B - 23, (x, y) => {
      const v = (y - B + 33) / (12.5 * s)
      const u = (x - c - dx) / ((v < 0 ? 8.4 + v * 1.4 : 8.6) * s)
      const d = u * u + v * v
      if (d > 1) return null
      const spot = hash(Math.floor((x + k * 7) / 3), Math.floor(y / 3), seed + k) > 0.8 ? -0.55 : 0
      return tone(EGG, 0.42 - u * 0.42 - v * 0.4 + spot)
    })
    p.end({ ink: 0.5, shadow: 0.3 })
  }
  twig(52, 4, 25, 0.1)
  // Plumón suelto y restos de pescado.
  for (const [x, y] of [[c - 78, 3], [c + 48, 2], [c + 82, 4]] as const) for (let k = 0; k < 9; k++) p.put(x + k, B - y - Math.sin(k * 0.4) * 2, tone(WHITE, 0.6 - k * 0.05))
  if (!done) return
  tripod(p, c - 80, 1)
  peg(p, c + 76, AMBER)
  p.life.push(motion('chick', c + 6, B - 31, 14, 14, '#e9d6a4', { c2: '#7a4a3a', s: seed % 9, z: 1 }))
}

// ---------------------------------------------------------------- pared de fósiles

function fossil(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.fossil / 2
  const strata = m.strata ?? [m.rock, ramp('#b79d7a'), m.rock, ramp('#8f7a66')]
  mass(p, c - 104, c + 104, (x) => {
    const u = (x - c) / 104
    return B + 1 - 84 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3.2)), 0.6) - (p.noise(x, 0, 13, seed) - 0.5) * 11 + u * 9
  }, B + 1, m.rock, { strata, band: 12, dip: 0.13, facet: 9, seed, cap: m.plant === 'pine' ? SNOW : m.turf, capTo: 5, end: { ink: 0.55, shadow: 0.3 } })
  // El reptil volador, en la postura en que quedó: cráneo con cresta, cuello en arco y las alas plegadas.
  const show = (k: number): boolean => done || hash(k, seed, 5) > 0.72
  const bone = (k: number, x0: number, y0: number, x1: number, y1: number, w: number): void => {
    if (show(k)) longBone(p, c + x0, B - y0, c + x1, B - y1, w)
    // Lo que aún no se ha sacado apenas se adivina bajo la roca.
    else for (let q = 0; q <= 12; q += 3) p.put(c + x0 + ((x1 - x0) * q) / 12, B - y0 - ((y1 - y0) * q) / 12, tone(BONE, -0.4))
  }
  bone(1, 6, 42, 44, 60, 4)
  bone(2, 44, 60, 78, 34, 3.4)
  bone(3, 78, 34, 58, 12, 2.6)
  bone(4, -2, 40, -34, 18, 4)
  bone(5, -34, 18, -74, 26, 3.2)
  bone(6, -74, 26, -88, 50, 2.6)
  for (let k = 0; k < 7; k++) if (show(20 + k)) ball(p, c - 4 - k * 5.4, B - 46 - Math.sin(k * 0.5) * 13, 2.7, 2.3, BONE)
  if (done) ribs(p, c + 6, B - 26, 17, 5)
  if (show(9) || done) {
    const x = c - 46
    const y = B - 60
    poly(p, [[x + 8, y - 4], [x + 24, y - 17], [x + 13, y + 3], [x - 2, y + 5], [x - 42, y + 9], [x - 44, y + 7], [x - 6, y - 5]], (px, py) => tone(BONE, 0.5 - (py - y) * 0.06 + (p.noise(px, py, 4, 3) - 0.5) * 0.4))
    poly(p, [[x + 7, y + 6], [x - 4, y + 9], [x - 40, y + 12], [x - 2, y + 12]], (px, py) => tone(BONE, 0.1 - (py - y - 8) * 0.1 + (px % 5 === 0 ? -0.2 : 0)))
    p.rect(x + 1, y - 1, 4, 3, tone(DARK, 0))
  }
  if (!done) {
    // Tierra al pie y raíces sobre la cara.
    mass(p, c - 60, c + 74, (x) => B + 1 - 9 * Math.max(0, 1 - Math.pow((x - c - 7) / 67, 2)), B + 1, m.soil, { relief: 5, seed: 9, end: { ink: 0.3, shadow: 0.1 } })
    for (const x of [c - 66, c + 24, c + 82] as const) ivy(p, x, B - 62, 30, m.leaf, x)
    return
  }
  // Cuadrícula de cuerda, números y un foco.
  for (const x of [-92, -46, 0, 46, 92] as const) p.line(c + x, B - 74 + Math.abs(x) * 0.14, c + x, B - 6, 1, rgb('#f2e2b4'), 0.55)
  for (const y of [18, 42, 66] as const) p.line(c - 94, B - y, c + 94, B - y, 1, rgb('#f2e2b4'), 0.5)
  for (const [x, y] of [[-30, 14], [52, 50], [-60, 40]] as const) p.rect(c + x, B - y, 7, 6, tone(AMBER, 0.6))
  lantern(p, c + 104, B)
  peg(p, c - 108, SCARLET)
}

// ---------------------------------------------------------------- orquídeas

function blossoms(p: Stage, x: number, y: number, n: number, seed: number, open: boolean): void {
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * Math.PI * 2
    const d = 3 + hash(i, seed + 2) * 12
    const fx = Math.round(x + Math.cos(a) * d)
    const fy = Math.round(y + Math.sin(a) * d * 0.7)
    const r = PETALS[Math.floor(hash(i, seed + 4) * PETALS.length)] ?? (PETALS[0] as Ramp)
    if (!open) {
      p.rect(fx, fy, 2, 3, tone(r, 0.1))
      continue
    }
    for (const [dx, dy, l] of [[0, -2, 0.7], [-2, -1, 0.5], [2, -1, 0.3], [-2, 1, 0.2], [2, 1, -0.1], [0, 1, 0.1], [-1, 0, 0.5], [1, 0, 0.3], [-1, -1, 0.6], [1, -1, 0.5], [0, -1, 0.7]] as const) p.put(fx + dx, fy + dy, tone(r, l))
    p.put(fx, fy, tone(AMBER, 0.5))
    p.put(fx, fy + 1, tone(SCARLET, 0.2))
  }
}

function grove(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.grove / 2
  // Un tronco viejo caído en arco, cubierto de musgo.
  const bark = m.plant === 'salt' ? m.rock : m.bark
  limb(p, [[c - 88, B + 1], [c - 74, B - 34], [c - 34, B - 62], [c + 16, B - 66], [c + 60, B - 44], [c + 82, B + 1]], 19, 13, bark, seed, { bark: 0.9 })
  limb(p, [[c - 30, B - 62], [c - 42, B - 86], [c - 30, B - 104]], 8, 3, bark, seed + 2)
  limb(p, [[c + 32, B - 62], [c + 54, B - 82], [c + 50, B - 98]], 7, 3, bark, seed + 4)
  const green = m.plant === 'pine' ? SNOW : m.leaf
  for (const [x, y, rx] of [[-72, 42, 13], [-38, 70, 18], [0, 77, 20], [38, 68, 16], [66, 44, 12], [-32, 102, 13], [50, 96, 12]] as const) clump(p, c + x, B - y, rx, rx * 0.42, green, seed + x, { leaf: 3, flat: true, end: { ink: 0.45, shadow: 0.25 } })
  for (const x of [-56, -20, 10, 34, 54] as const) ivy(p, c + x, B - 56 + Math.abs(x) * 0.3, 20 + hash(x + 90, seed) * 22, m.leaf, seed + x)
  for (const [x, y, n] of [[-66, 40, 5], [-40, 74, 7], [-2, 78, 9], [36, 70, 7], [64, 40, 4], [-30, 100, 5], [50, 94, 5]] as const) blossoms(p, c + x, B - y, done ? n : Math.ceil(n * 0.7), seed + x, done || (x + seed) % 3 === 0)
  for (const x of [-96, -50, 24, 92] as const) plant(p, m, c + x, B + 1, 14, seed + x + 100)
  blossoms(p, c - 12, B - 8, done ? 7 : 4, seed + 50, done)
  if (m.plant !== 'ash') p.life.push(motion('flit', c - 60, B - 96, 130, 64, '#f4b8e8', { c2: '#8a5ad0', s: seed % 9, z: 1 }), motion('moth', c - 30, B - 70, 70, 50, '#d8ffe0', { c2: '#ffffff', s: seed % 7, z: 1 }))
  p.life.push(motion('mist', c - 80, B - 8, 160, 14, '#ffffff', { s: 4, z: 1 }))
  if (!done) return
  // Prensas de campo y tarros con etiqueta.
  crate(p, c - 6, B + 1, 24, 13, PINE, 5)
  for (const [x, r] of [[0, PETALS[0] as Ramp], [7, PETALS[2] as Ramp], [14, PETALS[1] as Ramp]] as const) {
    p.rect(c - 5 + x, B - 21, 5, 9, tone(GLASS, 0.5))
    p.rect(c - 4 + x, B - 17, 3, 4, tone(r, 0.3))
    p.rect(c - 5 + x, B - 22, 5, 2, tone(OAK, 0.3))
  }
  peg(p, c - 84, AMBER)
  peg(p, c + 72, SCARLET)
}

// ---------------------------------------------------------------- observatorio

function ruin(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.ruin / 2
  // Tambor de piedra y cúpula de cobre verde.
  wall(p, c - 54, B - 46, c + 50, B + 1, 'stone', STONE, { size: 9, seed, eave: 6, dirt: 0.7 })
  p.begin()
  p.rect(c - 59, B - 51, 114, 6, tone(STONE, 0.35))
  p.rect(c - 59, B - 46, 114, 1, tone(STONE, -0.6))
  p.end({ ink: 0.55, shadow: 0.35 })
  const slit = done ? 11 : 5
  p.begin()
  p.area(c - 50, B - 98, c + 47, B - 50, (x, y) => {
    const dx = (x - c + 2) / 47
    const dy = (B - 50 - y) / 46
    const d = dx * dx + dy * dy
    if (d > 1) return null
    const z = Math.sqrt(1 - d)
    // La ranura por la que mira el telescopio.
    const s = dx * 47 - 16 + dy * 10
    if (Math.abs(s) < slit && dy > 0.16) return done ? tone(LIT, 0.1 - dy * 0.7) : tone(DARK, 0)
    const rib = Math.abs(((Math.atan2(dx, z + 0.1) / Math.PI) * 9) % 1) < 0.09
    const rust = p.fbm(x, y, 12, seed) > (done ? 0.7 : 0.58)
    return tone(rust ? ramp('#a8623c') : COPPER, -dx * 0.5 + dy * 0.35 + z * 0.2 - 0.12 + (rib ? -0.4 : 0) + (Math.abs(Math.abs(s) - slit) < 1.6 ? 0.5 : 0))
  })
  p.end({ ink: 0.58, shadow: 0.2 })
  // El telescopio: asoma entero cuando lo ponen en marcha.
  if (done) {
    limb(p, [[c + 12, B - 74], [c + 48, B - 106]], 9, 10.5, AMBER, 4, { bark: 0.05 })
    limb(p, [[c + 44, B - 102], [c + 53, B - 110]], 13, 13, DARK_STEEL, 4, { bark: 0 })
    p.rect(c + 26, B - 94, 3, 8, tone(DARK_STEEL, 0.2))
  } else limb(p, [[c + 14, B - 76], [c + 30, B - 91]], 9, 9, DARK_STEEL, 4, { bark: 0.1 })
  door(p, c - 34, B + 1, 20, 37, done ? TEAL : OAK, { frame: STONE })
  pane(p, c + 12, B - 38, 18, 15, { frame: OAK, lit: done })
  if (!done) {
    for (const [a, b] of [[34, 26], [28, 34]] as const) bar(p, c + 8, B - a, c + 34, B - b, 3, OAK)
    for (const x of [-52, -40, -8, 4, 40] as const) ivy(p, c + x, B - 50, 24 + hash(x + 60, seed) * 20, m.leaf, seed + x)
    clump(p, c - 34, B - 82, 20, 8, m.leaf, seed, { leaf: 3, end: { ink: 0.5, shadow: 0.2 } })
  }
  // Escombros, mástil con veleta y papeles.
  for (const [x, r, h] of [[-78, 13, 13], [-92, 8, 8], [74, 15, 16], [92, 9, 9]] as const) rock(p, c + x, B + 1, r, h, STONE, seed + x + 100, { facet: 6 })
  post(p, c + 82, B - 92, B, 3, DARK_STEEL)
  p.life.push(motion('vane', c + 82, B - 94, 20, 10, '#e8d090', { c2: '#5a4a3a', s: seed % 5, z: 1 }))
  plant(p, m, c - 66, B + 1, 13, seed)
  plant(p, m, c + 62, B + 1, 12, seed + 5)
  if (!done) return
  lantern(p, c - 46, B)
  flag(p, c - 98, B)
}

// ---------------------------------------------------------------- manantial

function spring(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.spring / 2
  rock(p, c + 14, B + 1, 62, 78, m.rock, seed, { cap: m.plant === 'pine' ? SNOW : m.cap ?? m.turf, facet: 13 })
  rock(p, c - 52, B + 1, 30, 44, m.rock, seed + 2, { cap: m.cap, facet: 10 })
  rock(p, c + 78, B + 1, 24, 36, m.rock, seed + 5, { cap: m.cap, facet: 9 })
  waterfall(p, c + 8, B - 62, B - 26, 13, ramp('#bfe6f2', 0.8, '#4a8ab8', '#ffffff'), seed)
  // Pilas de travertino en terraza, cada una derrama en la siguiente.
  for (const [x, y, w] of [[4, 24, 46], [-26, 14, 60], [24, 5, 88]] as const) {
    p.begin()
    p.area(c + x - w / 2 - 3, B - y - 3, c + x + w / 2 + 4, B + 1, (px, py) => {
      const u = (px - c - x) / (w / 2 + 2)
      const v = (py - B + y) / 5
      const rim = 1 - Math.abs(u)
      if (rim < 0) return null
      if (py < B - y + 3 + rim * 2.2 && rim > 0.05) return py < B - y - 1 ? null : tone(POOL, 0.55 - v * 0.35 + (p.noise(px, py * 3, 5, seed) - 0.5) * 0.7)
      const h = py - B + y
      return h > 12 + rim * 5 ? null : tone(TRAVERTINE, 0.5 - h * 0.075 + (p.noise(px, py * 0.2, 4, seed + 3) - 0.5) * 1.1 - u * 0.2)
    })
    p.end({ ink: 0.45, shadow: 0.25 })
    p.life.push(motion('glint', c + x - w / 2 + 4, B - y - 1, w - 8, 4, '#f0ffff', { s: x + 30 }))
  }
  p.life.push(motion('mist', c - 26, B - 32, 64, 18, '#ffffff', { s: 5, z: 1 }), motion('drip', c - 28, B - 22, 1, 10, '#dff6ff', { s: 3 }))
  for (const x of [-92, -66, 62, 96] as const) plant(p, m, c + x, B + 1, 15, seed + x + 100)
  if (m.plant !== 'ash') p.life.push(motion('dragonfly', c - 50, B - 44, 100, 30, '#7fe0ff', { c2: '#ffffff', s: seed % 9, z: 2, path: [11] }))
  if (!done) return
  // Toma de muestras: sonda, garrafa y gradilla.
  bar(p, c - 76, B - 40, c - 34, B - 20, 2, STEEL)
  post(p, c - 76, B - 41, B, 3, DARK_STEEL)
  board(p, c - 84, B - 52, 16, 12, TEAL, STEEL)
  p.rect(c - 81, B - 49, 10, 4, rgb('#bff6ff'))
  barrel(p, c + 74, B + 1, 13, 20, GLASS, { hoops: STEEL })
  for (let k = 0; k < 4; k++) p.rect(c + 88 + k * 4, B - 12, 2, 10, tone(k % 2 ? POOL : GLASS, 0.5))
  p.rect(c + 86, B - 5, 18, 5, tone(PINE, 0.2))
  peg(p, c - 98, AMBER)
}

// ---------------------------------------------------------------- geoda

function geode(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.geode / 2
  const gem = gemOf(m)
  const shell = ramp('#6d6478', 1, '#1f1838', '#f0e0ff')
  const body = (x: number, y: number): number => Math.hypot((x - c) / 62, (y - B + 34) / 43) + (p.noise(x, y, 15, seed) - 0.5) * 0.16
  const F = { tilt: 0, crack: false }
  p.begin()
  p.area(c - 70, B - 84, c + 71, B + 1, (x, y) => {
    const d = body(x, y)
    if (d > 1) return null
    const u = (x - c) / 62
    const v = (y - B + 34) / 43
    // Abierta, enseña la corteza clara, la banda de ágata y el hueco lleno de cristal.
    const e = Math.hypot((x - c + 4) / 45, (y - B + 34) / 32) + (p.noise(x, y, 9, seed + 4) - 0.5) * 0.18
    if (done && e < 1) {
      if (e > 0.9) return tone(WHITE, 0.5 - v * 0.4)
      if (e > 0.78) return tone(gem, 0.55 + (Math.floor(e * 60) % 2 ? 0.25 : -0.2))
      return tone(gem, -0.75 + e * 0.5 + (p.noise(x, y, 5, seed + 9) - 0.5) * 0.5)
    }
    // Cerrada, solo una grieta por la que sale luz.
    const line = x - c + 6 - (p.noise(0, y, 8, seed + 6) - 0.5) * 26
    if (!done && Math.abs(line) < 2.4 - Math.abs(v) * 1.8) return tone(gem, 0.9)
    if (!done && Math.abs(line) < 4.4 - Math.abs(v) * 2) return tone(gem, 0.1)
    p.facet(x, y, 12, seed, F)
    return tone(shell, -u * 0.45 - v * 0.5 + F.tilt * 0.34 - (F.crack ? 0.4 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  if (done) {
    for (const [x, y, h, s] of [[-26, 10, 24, 1], [18, 9, 28, 2], [-4, 6, 34, 3], [30, 24, 15, 4], [-34, 28, 14, 5]] as const) crystals(p, c + x, B - y, h, gem, seed + s, 5)
    for (const [x, r, h] of [[-72, 12, 12], [66, 15, 15], [80, 9, 8]] as const) rock(p, c + x, B + 1, r, h, shell, seed + x + 90, { facet: 6 })
    crystals(p, c + 84, B + 1, 14, gem, seed + 7, 4)
    lantern(p, c - 86, B)
  } else {
    clump(p, c - 24, B - 74, 26, 8, m.plant === 'pine' ? SNOW : m.leaf, seed, { leaf: 3, flat: true, end: { ink: 0.4, shadow: 0.2 } })
    ivy(p, c + 30, B - 66, 34, m.leaf, seed)
    for (const x of [-74, 72] as const) plant(p, m, c + x, B + 1, 14, seed + x + 100)
  }
  crystals(p, c - 58, B + 1, 13, gem, seed + 8, 3)
}

// ---------------------------------------------------------------- baliza

function beacon(p: Stage, _m: Mats, _seed: number, done: boolean): void {
  const c = SPANS.beacon / 2
  p.begin()
  p.rect(c - 24, B - 7, 48, 9, tone(CONCRETE, 0))
  p.rect(c - 24, B - 7, 48, 2, tone(CONCRETE, 0.55))
  p.end({ ink: 0.55, shadow: 0.3 })
  if (!done) {
    // El material tal como lo bajan del helicóptero.
    crate(p, c + 34, B + 1, 30, 22, PINE, 4)
    crate(p, c + 40, B - 21, 18, 13, OAK, 8)
    for (const [y, x] of [[3, -80], [11, -76]] as const) truss(p, c + x, B - y, c + x + 52, B - y, 7, 7, STEEL, 8)
    truss(p, c, B - 30, c, B - 7, 9, 11, STEEL, 8)
    limb(p, [[c + 70, B - 3], [c + 78, B - 9], [c + 86, B - 3], [c + 78, B - 1]], 2.4, 2.4, OAK, 3, { rings: 3 })
    return
  }
  for (const [x, y] of [[-72, 92], [74, 92], [-52, 60], [54, 60]] as const) cable(p, c, B - y, c + x, B, 1, tone(DARK_STEEL, 0.4))
  truss(p, c, B - 100, c, B - 7, 8, 13, STEEL, 9)
  bar(p, c - 13, B - 78, c + 14, B - 78, 3, DARK_STEEL)
  // Plato de radio, panel solar y linterna de destellos.
  p.begin()
  p.area(c - 27, B - 90, c - 9, B - 66, (x, y) => {
    const v = (y - B + 78) / 11
    const d = (x - c + 12 + (1 - v * v) * 8) / 5
    return Math.abs(v) > 1 || d < -1 || d > 1 ? null : tone(WHITE, 0.5 - v * 0.35 - d * 0.3)
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  poly(p, [[c + 10, B - 58], [c + 34, B - 70], [c + 38, B - 58], [c + 14, B - 46]], (x, y) => tone((x + y) % 6 === 0 ? STEEL : ramp('#2f5a9a', 1, '#0a1838', '#cfe6ff'), 0.25 - (y - B + 60) * 0.02))
  p.begin()
  p.rect(c - 5, B - 106, 11, 7, tone(SCARLET, 0.25))
  p.rect(c - 3, B - 114, 7, 8, rgb('#fff6d0'))
  p.rect(c - 5, B - 116, 11, 2, tone(SCARLET, 0.5))
  p.end({ ink: 0.5, shadow: 0 })
  board(p, c - 17, B - 40, 14, 20, DARK_STEEL, STEEL)
  p.rect(c - 14, B - 36, 3, 3, rgb('#8ff0c0'))
  p.rect(c - 9, B - 36, 3, 3, tone(AMBER, 0.6))
  crate(p, c + 40, B + 1, 26, 19, PINE, 4)
  p.life.push(motion('beacon', c, B - 110, 74, 74, '#ffcf6a', { c2: '#ffffff', s: 2, z: 2 }))
}

// ---------------------------------------------------------------- el gigante de la cumbre

function summit(p: Stage, m: Mats, seed: number, done: boolean): void {
  const c = SPANS.summit / 2
  rock(p, c + 116, B + 1, 36, 58, m.rock, seed, { cap: m.cap, facet: 12 })
  rock(p, c - 138, B + 1, 22, 30, m.rock, seed + 3, { cap: m.cap, facet: 9 })
  // Un volador de doce metros, tendido como cayó: cráneo, cuello de dos metros, costillas y el ala larga.
  const x = (v: number): number => c + v
  const buried = done ? 0 : 1
  limb(p, [[x(70), B - 30], [x(40), B - 50], [x(2), B - 58], [x(-34), B - 50]], 5, 4, BONE, 3, { rings: 11, bark: 0.2 })
  for (let k = 0; k < 9; k++) {
    const t = k / 8
    ball(p, x(68 - t * 100), B - 32 - Math.sin(t * 2.6) * 24, 5.2, 4.2, BONE)
  }
  ribs(p, x(58), B + 1, 42, 6)
  longBone(p, x(96), B - 24, x(132), B - 74, 6)
  longBone(p, x(132), B - 74, x(150), B - 6, 4.6)
  longBone(p, x(92), B - 20, x(56), B - 82, 6.4)
  longBone(p, x(56), B - 82, x(-24), B - 96, 4.6)
  longBone(p, x(-24), B - 96, x(-112), B - 72, 3.4)
  for (let k = 0; k < 4; k++) longBone(p, x(108 + k * 11), B - 4 - k, x(120 + k * 11), B - 3, 2.6)
  // Cráneo de dos metros, con su cresta.
  const sx = x(-48)
  const sy = B - 40
  poly(p, [[sx + 14, sy - 8], [sx + 2, sy - 26], [sx - 12, sy - 14], [sx - 88, sy + 15], [sx - 92, sy + 19], [sx - 30, sy + 12], [sx + 12, sy + 10]], (px, py) => {
    if (Math.hypot((px - sx + 3) / 6, (py - sy + 3) / 5) < 1 || Math.hypot((px - sx + 26) / 13, (py - sy - 1) / 4) < 1) return tone(DARK, 0)
    return tone(BONE, 0.55 - (py - sy + 20) * 0.022 + (p.noise(px, py, 5, 4) - 0.5) * 0.4)
  })
  poly(p, [[sx + 12, sy + 13], [sx - 28, sy + 16], [sx - 86, sy + 24], [sx - 84, sy + 27], [sx - 20, sy + 24], [sx + 8, sy + 20]], (px, py) => tone(BONE, 0.2 - (py - sy - 13) * 0.05 + (p.noise(px, py, 5, 7) - 0.5) * 0.4))
  if (buried) {
    // Medio enterrado: la tierra y la hierba le llegan a la mitad.
    mass(p, 14, SPANS.summit - 10, (q) => B + 1 - 30 * Math.pow(Math.max(0, 1 - Math.pow((q - c - 6) / 150, 2)), 0.7) - (p.noise(q, 0, 17, seed) - 0.5) * 9, B + 1, m.soil, { relief: 8, seed, moss: m.turf, end: { ink: 0.4, shadow: 0.25 } })
    for (const q of [-104, -60, 6, 44, 88] as const) plant(p, m, c + q, B - 14, 13, seed + q + 200)
    return
  }
  for (const q of [-70, 20, 92] as const) p.rect(x(q), B - 3, 9, 3, tone(ramp('#f4f0e4', 0.8, '#8a86a0', '#ffffff'), 0.5))
  tripod(p, x(-118), 1)
  lantern(p, x(-8), B)
  lantern(p, x(88), B)
  flag(p, x(104), B)
  peg(p, x(30), AMBER)
}

// ---------------------------------------------------------------- campamento

function camp(p: Stage, m: Mats, seed: number, done: boolean, night: boolean): void {
  const c = SPANS.camp / 2
  if (!done) {
    // Los bultos recién descargados.
    crate(p, c - 40, B + 1, 32, 24, PINE, 4)
    crate(p, c - 34, B - 23, 20, 14, OAK, 7)
    for (const [x, y, r] of [[2, 6, TEAL], [22, 6, CANVAS], [12, 16, SCARLET]] as const) {
      ball(p, c + x + 8, B - y, 11, 5.4, r)
      for (const d of [2, 13] as const) p.rect(c + x + d, B - y - 5, 1, 10, tone(DARK, 0.4))
    }
    barrel(p, c + 52, B + 1, 14, 21, TEAL, { hoops: STEEL })
    rock(p, c + 86, B + 1, 14, 13, m.rock, seed, { cap: m.cap, facet: 6 })
    return
  }
  tent(p, c - 74, B + 1, 92, 62, CANVAS, { lit: true, seed })
  tent(p, c + 88, B + 1, 78, 54, TEAL, { lit: true, seed: seed + 3 })
  // Fogón con su cazo, y troncos para sentarse.
  for (const x of [-9, -3, 4, 10] as const) rock(p, c + x, B + 1, 4, 5, m.rock, x + 20, { facet: 3 })
  for (const [a, b] of [[-7, 6], [6, -7]] as const) limb(p, [[c + a, B - 1], [c + b, B - 10]], 3, 2.4, OAK, a + 9)
  for (const s of [-1, 1] as const) bar(p, c + s * 13, B, c + s * 2, B - 31, 2, DARK_STEEL)
  p.line(c, B - 30, c, B - 21, 1, tone(DARK_STEEL, 0.3))
  ball(p, c, B - 17, 5, 4, DARK_STEEL)
  p.life.push(motion('glow', c, B - 7, night ? 90 : 40, night ? 70 : 30, '#ff9a3c', { s: 4, z: 1 }), motion('ember', c - 5, B - 4, 10, 16, '#ffb23a', { c2: '#fff0a0', s: 3, z: 1 }), motion('smoke', c - 3, B - 34, 7, 44, '#d0ccd8', { c2: '#ffffff', s: 6, z: 1 }))
  for (const x of [-27, 30] as const) limb(p, [[c + x - 11, B - 3], [c + x + 11, B - 3]], 7, 7, m.bark, x + 40, { bark: 0.6 })
  // Cuerda con farolillos de tienda a tienda, y el banderín.
  cable(p, c - 74, B - 62, c + 88, B - 54, 16, tone(DARK, 0.8))
  for (const t of [0.18, 0.36, 0.54, 0.72, 0.88] as const) {
    const x = c - 74 + 162 * t
    const y = B - 62 + 8 * t + 16 * 4 * t * (1 - t)
    p.rect(x - 1, y + 1, 3, 4, rgb('#ffe9a8'))
  }
  flag(p, c - 124, B)
}

const PAINT: Readonly<Record<SkyFind, (p: Stage, m: Mats, seed: number, done: boolean, night: boolean) => void>> = { nest, fossil, grove, ruin, spring, geode, beacon, summit, camp }

/** Pinta un hallazgo por pasos: `done` = ya estudiado. */
export function* findSteps(biome: PlayableBiomeId, kind: SkyFind, seed: number, phase: DayPhase, done: boolean): Generator<void, LiveDestination> {
  const p = new Stage(SPANS[kind])
  const m = skyMats(biome)
  const s = seed % 997
  const night = phase === 'night'
  PAINT[kind](p, m, s, done, night)
  yield
  tint(p, skyAir(biome), phase, 0.03)
  yield
  const c = SPANS[kind] / 2
  const k = night ? 1 : phase === 'dusk' ? 0.7 : 0.4
  const lit = (x: number, y: number, r: number, a: number): void => p.glow(c + x, B - y, r * (0.7 + k * 0.6), r * 0.8 * (0.7 + k * 0.6), rgb('#ffd27a'), a * clamp(k + 0.15, 0, 1))
  if (done) {
    if (kind === 'ruin') {
      lit(21, 31, 22, 0.55)
      lit(20, 76, 24, 0.35)
      lit(-46, 6, 18, 0.5)
    } else if (kind === 'fossil') lit(104, 6, 26, 0.55)
    else if (kind === 'geode') lit(-86, 6, 20, 0.55)
    else if (kind === 'summit') {
      lit(-8, 6, 24, 0.55)
      lit(88, 6, 24, 0.55)
    } else if (kind === 'camp') {
      lit(0, 8, 44, 0.45)
      lit(-74, 16, 22, 0.5)
      lit(88, 14, 20, 0.5)
    } else if (kind === 'beacon') lit(0, 110, 16, 0.6)
  }
  if (kind === 'geode') {
    p.glow(c, B - 34, done ? 56 : 24, done ? 44 : 40, rgb('#8fe8ff'), (done ? 0.28 : 0.3) * (0.6 + k))
    p.life.push(motion('glow', c, B - 34, done ? 120 : 70, done ? 90 : 80, '#8fe8ff', { s: 5, z: 1 }))
  }
  return p.finish()
}
