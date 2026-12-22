import type { PlayableBiomeId } from '../../game/world/biomes'
import { hash } from '../sprites/dino/Raster'
import {
  AMBER, awning, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, RUST, STEEL, truss, wall, WHITE,
} from '../art/build'
import { limb, mass, rock, tuft } from '../art/nature'
import { hex, ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { B, BONE, DARK, flag, ivy, lantern, longBone, plant, skull, tall, type Mats } from './kit'
import type { Stage } from './Stage'

const BRICK = ramp('#a8644a')
const RED = ramp('#b8443a')
const GREEN = ramp('#5f7f6a')
const HAZARD = ramp('#f0b429')
const ROPE = rgb('#d8b478')
const LAMP = rgb('#ffd27a')
const RUBBER = ramp('#3a3a48', 1, '#0f0f1c', '#c0c8dc')

/** Grieta quebrada en un paramento, con su labio iluminado. */
function crack(p: Painter, x: number, y: number, n: number, seed: number, r: Ramp): void {
  for (let k = 0; k < n; k++) {
    x += Math.round((hash(k, seed) - 0.42) * 2.6)
    p.put(x, y + k, tone(r, -1))
    p.put(x + 1, y + k, tone(r, 0.55))
    if (hash(k, seed + 3) > 0.86) for (let q = 1; q < 5; q++) p.put(x - q, y + k + q, tone(r, -0.8))
  }
}

/** Chorretones de óxido o humedad bajo un punto. */
function stain(p: Painter, x: number, y: number, w: number, h: number, c: string): void {
  p.glaze(x, y, w, h, rgb(c), (px, py) => (p.noise(px, 0, 2, x) > 0.35 ? 0.42 * (1 - (py - y) / (h * (0.4 + p.noise(px, 3, 2, x) * 0.7))) : 0))
}

/** Franja de peligro amarilla y negra. */
function hazard(p: Painter, x0: number, x1: number, y: number, h: number): void {
  p.area(x0, y, x1, y + h, (x, yy) => (((x + yy) % 10) < 5 ? tone(HAZARD, yy === y ? 0.5 : 0) : tone(RUBBER, -0.2)))
}

/** Tablones clavados sobre un hueco. */
function boarded(p: Painter, x: number, y: number, w: number, h: number): void {
  for (const [a, b] of [[0.12, 0.2], [0.55, 0.42], [0.78, 0.95]] as const) limb(p, [[x - 3, y + h * a], [x + w + 3, y + h * b]], 5, 5, PINE, Math.round(x + a * 9), { end: { ink: 0.6, shadow: 0.35 } })
}

// ------------------------------------------------------------------ Base de investigación abandonada

/** Una planta de 2,6 m, puerta doble de 2,1 m y ventanas a la altura de los ojos. */
export function outpost(p: Stage, m: Mats, biome: PlayableBiomeId, explored: boolean): void {
  tall(p, m, 288, B, 88, 4)
  // Mástil de comunicaciones: sale por arriba de la franja.
  truss(p, 262, B, 262, -4, 17, 12, STEEL, 9)
  dishArt(p, 247, 26, 13, 17, -1)
  // Caseta del generador, de chapa.
  wall(p, 3, 48, 58, B + 1, 'sheet', GREEN, { size: 5, wear: RUST, wearAmount: 0.42, dirt: 0.7, seed: 5 })
  roof(p, 0, 58, 42, 48, 2, 'metal', DARK_STEEL, { seed: 3 })
  post(p, 16, 22, 43, 5, RUST, { bands: 6 })
  p.begin()
  p.rect(12, 20, 9, 3, tone(RUST, 0.4))
  p.end()
  p.begin()
  p.area(12, 60, 46, 86, (x, y) => (x < 14 || x > 43 || y < 62 || y > 83 ? tone(DARK_STEEL, x < 14 || y < 62 ? 0.4 : -0.4) : tone(DARK_STEEL, (y - 62) % 4 < 2 ? -0.9 : 0.15)))
  p.end()
  hazard(p, 4, 57, B - 9, 7)
  bar(p, 46, 92, 60, 92, 3.4, RUST)
  // Cuerpo principal.
  wall(p, 54, 27, 238, B + 1, 'concrete', CONCRETE, { size: 30, eave: 9, wear: BRICK, wearAmount: 0.34, dirt: 0.75, dirtRamp: m.plant === 'reef' ? m.leaf : m.turf, seed: 8 })
  for (const [x, y, h] of [[70, 76, 24], [96, 76, 18], [190, 76, 26], [212, 76, 20], [126, 40, 14]] as const) stain(p, x, y, 6, h, '#5a4a44')
  crack(p, 108, 34, 40, 3, CONCRETE)
  crack(p, 226, 44, 50, 9, CONCRETE)
  // Azotea: losa, climatizador y depósito sobre bastidor.
  p.begin()
  p.area(47, 20, 246, 28, (x, y) => tone(CONCRETE, y === 20 ? 0.75 : y < 24 ? 0.2 - (x - 47) * 0.0015 + (p.noise(x, y, 7, 2) - 0.5) * 0.5 : -0.65))
  p.end()
  for (const x of [80, 122] as const) post(p, x, 12, 20, 3, DARK_STEEL)
  p.begin()
  p.area(72, -1, 131, 14, (x, y) => {
    const e = Math.min(x - 72, 130 - x)
    const c = e < 5 ? 5 - e : 0
    const v = (y - 6) / 7.5
    if (Math.abs(y - 6) > 7.5 - c * 0.7) return null
    return tone(p.noise(x, y, 6, 4) > 0.68 ? RUST : STEEL, -v * 0.75 + (e % 18 === 8 ? -0.5 : 0) + 0.1)
  })
  p.end()
  wall(p, 184, 7, 210, 20, 'panel', WHITE, { size: 13, wear: RUST, wearAmount: 0.25 })
  ball(p, 197, 13, 5, 5, DARK_STEEL, { l: -0.2, end: { ink: 0.4, shadow: 0 } })
  p.life.push(motion('fan', 197, 13, 4, 4, hex(WHITE[4]), { c2: hex(WHITE[2]) }))
  // Ventanas: la izquierda con persiana o tablones; la derecha rota.
  pane(p, 66, 48, 36, 26, { frame: STEEL, cols: 3, sill: true, lit: explored, broken: explored ? 0 : 0.35 })
  if (!explored) boarded(p, 66, 48, 36, 26)
  pane(p, 182, 48, 36, 26, { frame: STEEL, cols: 3, rows: 2, sill: true, lit: explored, broken: explored ? 0 : 0.52 })
  // Puerta doble: una hoja abierta deja ver el laboratorio.
  p.begin()
  p.area(118, B - 77, 164, B + 1, (x, y) => {
    if (x < 121 || x > 160 || y < B - 74) return tone(DARK_STEEL, x < 121 || y < B - 75 ? 0.35 : -0.35)
    if (explored) return tone(LIT, 0.35 - (y - B + 74) * 0.012 + (y > B - 6 ? -0.5 : 0))
    return y > B - 7 ? tone(CONCRETE, -0.9) : (x + y) % 23 === 0 ? tone(DARK, 0.5) : tone(DARK, -0.4)
  })
  p.end()
  // Estantería al fondo.
  for (const y of [B - 52, B - 34, B - 16] as const) {
    p.rect(122, y, 17, 2, explored ? tone(OAK, 0) : tone(DARK, 0.3))
    for (let k = 0; k < 4; k++) p.rect(124 + k * 4, y - 6 + (k % 2), 2, 6 - (k % 2), explored ? tone([GLASS, RED, AMBER, GREEN][k] ?? GLASS, 0.2) : tone(DARK, 0.6))
  }
  // Hoja derecha, de acero, entornada; la izquierda cuelga de una bisagra.
  wall(p, 140, B - 74, 161, B + 1, 'panel', DARK_STEEL, { size: 21, wear: RUST, wearAmount: 0.3, seed: 6 })
  pane(p, 146, B - 64, 9, 15, { frame: STEEL, lit: explored, broken: explored ? 0 : 0.4 })
  p.rect(143, B - 40, 2, 7, tone(STEEL, 0.7))
  poly(p, [[121, B - 74], [106, B - 68], [107, B + 1], [121, B - 1]], (x, y) => tone(DARK_STEEL, -0.35 + ((x + 200) % 7 === 0 ? -0.3 : 0) + (p.noise(x, y, 8, 5) > 0.66 ? 0.35 : 0)), { end: { ink: 0.6, shadow: 0.35 } })
  // Placa con la doble hélice.
  board(p, 116, B - 88, 50, 10, AMBER, OAK)
  for (let k = 0; k < 40; k++) {
    const s = Math.sin(k * 0.38)
    p.put(121 + k, B - 83 + s * 2.6, rgb('#5a2410'))
    p.put(121 + k, B - 83 - s * 2.6, rgb('#8a3a14'))
    if (k % 4 === 0 && Math.abs(s) > 0.3) for (let q = -Math.abs(s) * 2; q <= Math.abs(s) * 2; q++) p.put(121 + k, B - 83 + q, rgb('#8a3a14'))
  }
  // Bajante, escala y cableado.
  post(p, 174, 28, B + 1, 4, RUST, { bands: 22 })
  for (const x of [230, 237] as const) bar(p, x, 6, x, B, 1.4, STEEL, { ink: 0.5, shadow: 0.25 })
  for (let y = 9; y < B; y += 6) p.rect(230, y, 8, 1, tone(STEEL, 0.4))
  cable(p, 58, 40, 118, 34, 9, rgb('#20202e'))
  cable(p, 164, 34, 262, 20, 12, rgb('#20202e'))
  // El tendido hace corto junto a la puerta y el alero sigue goteando.
  p.life.push(motion('zap', 166, 36, 7, B - 38, '#8fe8ff', { c2: '#3aa8ff', s: 2 }), motion('drip', 111, 30, 1, B - 33, '#bfe8f4', { s: 3 }), motion('drip', 214, 30, 1, B - 33, '#bfe8f4', { s: 5 }))
  // La naturaleza se cobra el edificio.
  for (let i = 0; i < 12; i++) ivy(p, 56 + i * 15 + hash(i, 3) * 7, 22, 12 + hash(i, 6) * (i % 3 === 0 ? 62 : 26), m.leaf, i + 40)
  for (let i = 0; i < 8; i++) ball(p, 58 + i * 25 + hash(i, 2) * 9, 21, 7, 3.2, m.plant === 'pine' || m.plant === 'salt' ? (m.cap ?? m.leaf) : m.leaf, { tex: (x, y) => (hash(x, y, 4) - 0.5) * 0.9, end: { ink: 0.4, shadow: 0.2 } })
  // Delante: vallado vencido, bidones, cajas y una torre de luz caída.
  for (const [x, lean] of [[6, -3], [30, 2]] as const) limb(p, [[x, B + 1], [x + lean, B - 40]], 3.4, 3, OAK, x, { bark: 0.6 })
  for (let k = 0; k < 24; k += 1) for (let j = 0; j < 26; j++) if ((k + j) % 6 === 0 || (k - j + 60) % 6 === 0) p.put(5 + k, B - 8 - j - k * 0.12, tone(STEEL, 0.2), 0.75)
  barrel(p, 216, B + 1, 17, 26, RUST, { hoops: STEEL })
  barrel(p, 234, B + 1, 17, 26, GREEN, { hoops: STEEL })
  crate(p, 266, B + 1, 30, 26, PINE, 4)
  crate(p, 262, B - 25, 21, 18, OAK, 7)
  crate(p, 288, B + 1, 18, 15, OAK, 9)
  for (const [x, s] of [[62, 15], [100, 12], [178, 13], [200, 11], [250, 15]] as const) plant(p, m, x, B + 1, s, x + 1)
  if (biome === 'tar_marsh') p.area(60, B - 3, 104, B + 1, (x, y) => (Math.hypot((x - 82) / 21, (y - B + 1) / 2.4) < 1 ? rgb((x + y) % 11 === 0 ? '#5a5048' : '#17120f') : null))
  if (explored) {
    lantern(p, 112, B)
    flag(p, 36, B)
  }
}

export function outpostLights(p: Stage, explored: boolean): void {
  p.life.push(motion('beacon', 262, 1, 26, 26, '#ff5a4a', { c2: '#ffe0d0', s: 2 }))
  if (!explored) {
    // Alguien se ha instalado entre las estanterías.
    p.life.push(motion('eyes', 131, B - 25, 6, 1, '#c8ff7a', { c2: '#6ad83a', s: 2 }))
    return
  }
  p.life.push(motion('smoke', 18, 18, 12, 26, '#8a8a94', { c2: '#6a6a78', s: 2 }), motion('glow', 112, B - 6, 30, 26, '#ffd27a', { s: 12 }))
  p.glow(84, 61, 34, 26, LAMP, 0.32)
  p.glow(200, 61, 34, 26, LAMP, 0.32)
  p.glow(131, B - 34, 26, 48, LAMP, 0.32)
  p.glow(112, B - 6, 16, 14, LAMP, 0.4)
}

/** Antena parabólica de perfil, abierta hacia `dir`. */
function dishArt(p: Painter, x: number, y: number, rx: number, ry: number, dir: 1 | -1): void {
  bar(p, x + dir * 2, y, x - dir * 12, y + 4, 3, STEEL)
  ball(p, x, y, rx * 0.62, ry, WHITE, { l: -0.15 })
  ball(p, x + dir * 2.4, y, rx * 0.46, ry * 0.9, ramp('#b7bfca', 1, '#3a4668', '#ffffff'), { bare: true, tex: (_x, _y, dx, dy) => (dx * dir > 0 ? 0.25 : -0.5) + dy * 0.6 })
  bar(p, x + dir * 2, y, x + dir * 13, y - 2, 1.2, STEEL)
  ball(p, x + dir * 14, y - 2, 2.2, 2.2, RED)
}

// ------------------------------------------------------------------ Torre de Radio en Ruinas

function painted(p: Painter, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, n: number, step: number): void {
  for (let i = 0; i < n; i++) {
    const a = i / n
    const b = (i + 1) / n
    truss(p, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, w0 + (w1 - w0) * a, w0 + (w1 - w0) * b, i % 2 ? WHITE : RED, step)
  }
}

export function tower(p: Stage, m: Mats, explored: boolean): void {
  rock(p, 14, B + 2, 24, 27, m.strata?.[0] ?? m.rock, 5, { cap: m.cap })
  rock(p, 286, B + 2, 25, 32, m.strata?.[1] ?? m.rock, 9, { cap: m.cap })
  // Tramo superior, desplomado sobre el terreno por detrás de la caseta.
  painted(p, 304, 34, 206, B - 4, 24, 17, 5, 9)
  // Zapatas y patas de la torre: 2,5 m entre apoyos.
  for (const x of [40, 128] as const) wall(p, x - 13, B - 13, x + 14, B + 1, 'concrete', CONCRETE, { size: 14, dirt: 0.8, dirtRamp: m.turf, seed: x })
  painted(p, 84, B - 13, 84, -8, 88, 40, 4, 30)
  // Escala con quitamiedos.
  for (const x of [80, 88] as const) bar(p, x, -2, x, B - 2, 1.6, STEEL, { ink: 0.5, shadow: 0 })
  for (let y = 2; y < B - 4; y += 5) p.rect(80, y, 9, 1, tone(STEEL, 0.5))
  // Plataforma intermedia con la barandilla arrancada y un foco colgando del cable.
  p.begin()
  p.area(46, 50, 124, 55, (x, y) => tone(STEEL, y === 50 ? 0.7 : y === 54 ? -0.8 : (x % 6 < 2 ? -0.5 : 0.05)))
  p.end()
  rail(p, 48, 76, 50, 15, STEEL, 9)
  bar(p, 100, 50, 98, 36, 1.4, STEEL)
  bar(p, 98, 37, 122, 46, 1.4, STEEL)
  const lamp = p.part(null, 3.4, 5.2)
  cable(lamp, 114, 55, 117, 72, 0, rgb('#20202e'))
  ball(lamp, 117, 75, 5, 4, DARK_STEEL)
  lamp.rect(113, 77, 9, 2, explored ? rgb('#fff2b0') : tone(GLASS, 0.1))
  for (const [x, e, s] of [[60, 30, 10], [106, 138, 16], [72, 66, 5]] as const) cable(p, x, 4, e, B - 6, s, rgb('#20202e'))
  // Caseta de transmisión: 2,4 m de alto.
  wall(p, 156, 34, 238, B + 1, 'brick', ramp('#b08468'), { size: 8, eave: 8, wear: CONCRETE, wearAmount: 0.42, dirt: 0.8, dirtRamp: m.turf, seed: 12 })
  p.begin()
  p.area(150, 26, 245, 35, (x, y) => tone(CONCRETE, y === 26 ? 0.75 : y < 31 ? 0.15 + (p.noise(x, y, 6, 3) - 0.5) * 0.5 : -0.6))
  p.end()
  door(p, 180, B + 1, 32, 73, RED, { frame: DARK_STEEL, kind: 'panel' })
  p.area(164, B - 72, 197, B + 1, (x, y) => (p.noise(x, y, 7, 4) > 0.74 ? tone(RUST, (p.noise(x, y, 3, 5) - 0.5) * 1.4) : null))
  p.rect(191, B - 38, 2, 7, tone(STEEL, 0.8))
  if (explored) p.rect(164, B - 72, 5, 73, rgb('#ffdf8a'))
  pane(p, 206, 50, 24, 20, { frame: STEEL, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.5 })
  stain(p, 208, 74, 20, 22, '#4a3a40')
  // Cuadro eléctrico con su aviso y rótulo de ondas (sin texto).
  wall(p, 207, B - 34, 229, B - 7, 'panel', STEEL, { size: 22 })
  poly(p, [[218, B - 30], [225, B - 17], [211, B - 17]], HAZARD, { l: 0.3, end: { ink: 0.6, shadow: 0 } })
  p.rect(218, B - 26, 1, 5, rgb('#201820'))
  p.rect(218, B - 20, 1, 1, rgb('#201820'))
  board(p, 168, 36, 25, 10, AMBER, OAK)
  for (const s of [-1, 1] as const) for (const [d, h] of [[3, 1], [6, 2], [9, 3]] as const) for (let j = -h; j <= h; j++) p.put(180 + s * (d - (Math.abs(j) === h ? 1 : 0)), 41 + j, rgb('#5a2410'))
  p.rect(180, 40, 1, 2, rgb('#5a2410'))
  // Equipos de la azotea y parabólica clavada en el suelo.
  wall(p, 212, 15, 232, 26, 'panel', WHITE, { size: 10, wear: RUST, wearAmount: 0.3 })
  bar(p, 162, 26, 162, 4, 1.4, STEEL)
  for (const [y, w] of [[6, 9], [11, 7], [16, 5]] as const) p.rect(162 - w / 2, y, w, 1, tone(STEEL, 0.4))
  p.begin()
  p.area(232, B - 50, 288, B + 1, (x, y) => {
    const u = ((x - 260) * 0.86 + (y - B + 22) * 0.5) / 25
    const v = ((y - B + 22) * 0.86 - (x - 260) * 0.5) / 17
    const d = u * u + v * v
    if (d > 1) return null
    if (d > 0.86) return tone(WHITE, 0.5 - v * 0.6)
    const rib = Math.abs(((Math.atan2(v, u) / Math.PI) * 6) % 1) < 0.12
    return tone(p.noise(x, y, 7, 6) > 0.7 ? RUST : WHITE, -0.25 + u * 0.45 + v * 0.4 - (rib ? 0.35 : 0) - (d < 0.12 ? 0.4 : 0))
  })
  p.end()
  bar(p, 260, B - 22, 243, B - 50, 1.6, STEEL)
  ball(p, 242, B - 51, 3.4, 3.4, RED)
  for (let i = 0; i < 7; i++) ivy(p, 154 + i * 13, 28, 10 + hash(i, 6) * 30, m.leaf, i + 70)
  for (let i = 0; i < 3; i++) ivy(p, 42 + i * 5, 60 + i * 12, 40 - i * 8, m.leaf, i + 90)
  for (const [x, s] of [[24, 15], [66, 14], [106, 13], [146, 15], [204, 12], [232, 14]] as const) plant(p, m, x, B + 1, s, x)
  if (explored) {
    lantern(p, 150, B)
    flag(p, 138, B)
  }
}

export function towerLights(p: Stage, explored: boolean): void {
  p.life.push(
    motion('zap', 226, B - 36, 7, 30, '#ffe08a', { c2: '#ff9a2a', s: 1 }), motion('zap', 209, B - 14, 7, 12, '#8fe8ff', { c2: '#3aa8ff', s: 4 }),
    motion('beacon', 242, B - 51, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 3 }), motion('beacon', 84, 2, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 6 }),
  )
  if (p.wet) p.life.push(motion('fish', 20, 60, 180, 30, '#d8ecd0', { c2: '#ffffff', s: 4 }))
  else p.life.push(motion('bird', 10, 14, 150, 8, '#3a3448', { s: 5 }))
  if (!explored) return
  p.glow(218, 60, 28, 24, LAMP, 0.32)
  p.glow(166, B - 36, 16, 44, LAMP, 0.3)
  p.glow(117, 80, 22, 26, LAMP, 0.45, true)
  p.glow(150, B - 6, 16, 14, LAMP, 0.4)
}

// ------------------------------------------------------------------ Estación Meteorológica

const BLUE = ramp('#3a7fc4', 1, '#14244e', '#e0f4ff')
const CELL = ramp('#28549c', 1, '#0c1838', '#bfe4ff')

function solar(p: Painter, x: number, y: number): void {
  bar(p, x + 8, y, x + 15, y - 15, 1.6, STEEL)
  bar(p, x + 26, y, x + 31, y - 15, 1.6, STEEL)
  poly(p, [[x, y - 1], [x + 11, y - 17], [x + 40, y - 17], [x + 29, y - 1]], (px, py) => {
    const u = px - x - (y - 1 - py) * 0.69
    const v = y - 1 - py
    return u < 1.2 || u > 28 || v < 1 || v > 15 ? tone(STEEL, 0.5) : Math.round(u) % 7 === 0 || v % 5 === 0 ? tone(CELL, 0.75) : tone(CELL, -0.25 + v * 0.03 + ((u + v * 2) % 30 < 6 ? 0.5 : 0))
  })
}

export function station(p: Stage, m: Mats, explored: boolean): void {
  rock(p, 288, B + 2, 24, 22, m.strata?.[0] ?? m.rock, 5, { cap: m.cap })
  tall(p, m, 292, B, 70, 8)
  // Mástil de instrumentos arriostrado: veleta y anemómetro de cazoletas.
  for (const x of [222, 274] as const) cable(p, 248, 34, x, B, 0, rgb('#8a94a4'))
  post(p, 248, 6, B + 1, 3, WHITE, { bands: 18 })
  bar(p, 232, 14, 264, 14, 1.6, STEEL)
  for (const [x, c] of [[233, RED], [263, WHITE]] as const) {
    bar(p, x, 14, x, 6, 1.4, STEEL)
    p.life.push(motion('cups', x, 5, 6, 5, hex(c[4]), { c2: hex(c[2]), s: x % 5 }))
  }
  p.life.push(motion('vane', 249, 25, 10, 8, hex(AMBER[4]), { c2: hex(AMBER[2]), s: 2 }), motion('sparkle', 116, 2, 84, 14, '#dff4ff', { s: 4 }), motion('sparkle', 68, 0, 28, 12, '#ffffff', { s: 8 }))
  // Cabina de 2,3 m sobre pilotes regulables.
  for (const x of [58, 98, 146, 192] as const) {
    post(p, x, B - 13, B, 4, STEEL)
    p.begin()
    p.rect(x - 5, B - 1, 11, 2, tone(STEEL, 0.3))
    p.end()
  }
  wall(p, 46, 24, 206, B - 11, 'siding', WHITE, { size: 7, eave: 7, wear: RUST, wearAmount: 0.24, seed: 15 })
  p.area(47, B - 36, 205, B - 27, (x, y) => tone(BLUE, (y === B - 36 ? 0.6 : y === B - 28 ? -0.6 : 0.1) - (x - 47) * 0.0018 + (p.noise(x, y, 5, 2) - 0.5) * 0.3))
  for (const x of [46, 203] as const) post(p, x + 1, 24, B - 11, 4, WHITE)
  p.begin()
  p.area(40, 17, 213, 25, (x, y) => tone(DARK_STEEL, y === 17 ? 0.8 : y < 21 ? 0.25 : -0.55 + (x % 12 === 0 ? 0.3 : 0)))
  p.end()
  // Puerta con mirilla y dos peldaños.
  if (explored) {
    p.begin()
    p.area(110, B - 84, 143, B - 10, (x, y) => (x < 113 || x > 139 || y < B - 81 ? tone(DARK_STEEL, 0.2) : tone(LIT, 0.4 - (y - B + 84) * 0.01 + (x > 130 ? -0.25 : 0))))
    p.end()
    poly(p, [[141, B - 82], [154, B - 77], [154, B - 6], [141, B - 11]], (x, y) => tone(DARK_STEEL, 0.05 + ((y - B) % 24 === 0 ? -0.4 : 0) - (x - 141) * 0.03))
  } else {
    door(p, 126, B - 10, 28, 72, DARK_STEEL, { frame: STEEL, kind: 'panel' })
    pane(p, 118, B - 75, 15, 18, { frame: STEEL, broken: 0.42 })
  }
  for (const [x, y, w] of [[104, B - 10, 44], [98, B - 4, 56]] as const) {
    p.begin()
    p.area(x, y, x + w, y + 5, (px, py) => tone(STEEL, py === y ? 0.7 : py === y + 4 ? -0.6 : px % 5 < 2 ? -0.4 : 0.05))
    p.end()
  }
  pane(p, 60, 42, 38, 26, { frame: WHITE, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.2 })
  pane(p, 160, 42, 34, 26, { frame: WHITE, cols: 2, sill: true, lit: explored, broken: explored ? 0 : 0.5 })
  // Radomo geodésico y placas solares.
  p.begin()
  p.area(62, 13, 102, 18, (x, y) => tone(STEEL, y === 13 ? 0.6 : -0.2 - (x - 62) * 0.008))
  p.end()
  dome(p, 82, 14, 17, 15, ramp('#e4eaf0', 0.9, '#7a8cb8', '#ffffff'), { ribs: 6, rings: 3, frame: ramp('#b4c0cf', 0.9, '#5a6a94', '#ffffff') })
  solar(p, 116, 18)
  solar(p, 160, 18)
  // Garita meteorológica: persianas blancas a la altura del pecho.
  for (const x of [13, 35] as const) post(p, x, B - 28, B + 1, 3, WHITE)
  bar(p, 14, B - 3, 35, B - 26, 1.6, WHITE)
  p.begin()
  p.area(8, B - 56, 41, B - 27, (x, y) => (x < 11 || x > 37 || y > B - 30 ? tone(WHITE, x < 11 ? 0.6 : -0.2) : tone(WHITE, (y - B + 56) % 4 === 0 ? 0.75 : (y - B + 56) % 4 === 3 ? -0.75 : 0.05 - (x - 11) * 0.008)))
  p.end()
  roof(p, 3, 45, B - 65, B - 56, 13, 'metal', WHITE)
  // Pluviómetro y globo sonda.
  post(p, 222, B - 18, B + 1, 3, STEEL)
  barrel(p, 222, B - 17, 11, 17, STEEL)
  barrel(p, 268, B + 1, 11, 34, RED, { hoops: WHITE })
  if (explored) {
    const probe = p.part(B - 32, 5, 2.7)
    ball(probe, 282, 32, 17, 20, ramp('#f4ead0', 0.9, '#8a7ab0', '#ffffff'), { gloss: 1 })
    poly(probe, [[279, 52], [285, 52], [283, 56], [281, 56]], ramp('#f4ead0'))
    cable(probe, 282, 56, 276, 86, 3, ROPE)
    crate(probe, 276, 96, 12, 10, RED, 3)
    cable(probe, 276, 96, 268, B - 32, 2, ROPE)
  } else {
    p.begin()
    p.area(256, B - 11, 299, B + 1, (x, y) => (Math.hypot((x - 280) / 19, (y - B) / 10) + (p.noise(x, y, 7, 3) - 0.5) * 0.4 < 1 ? tone(ramp('#e0d2b0'), p.relief(x, y, 7, 5) * 2 + 0.1) : null))
    p.end()
  }
  for (const [x, s] of [[52, 13], [88, 11], [164, 12], [206, 14], [240, 12]] as const) plant(p, m, x, B + 1, s, x + 2)
  if (explored) flag(p, 236, B)
}

export function stationLights(p: Stage, explored: boolean): void {
  p.life.push(motion('beacon', 248, 4, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 1 }))
  // La consola sigue parpadeando tras el cristal.
  p.life.push(motion('glow', 177, 55, 38, 28, explored ? '#ffd27a' : '#6fe0ff', { s: 13 }))
  if (!explored) return
  p.glow(79, 55, 32, 26, LAMP, 0.3)
  p.glow(177, 55, 30, 26, LAMP, 0.3)
  p.glow(126, B - 44, 24, 46, LAMP, 0.28)
}

// ------------------------------------------------------------------ Fosa de Fósiles Colosal

/** Escalera de mano. */
function ladder(p: Painter, x0: number, y0: number, x1: number, y1: number): void {
  for (const d of [0, 11] as const) limb(p, [[x0 + d, y0], [x1 + d, y1]], 2.6, 2.6, PINE, d, { bark: 0.4 })
  const n = Math.floor(Math.abs(y1 - y0) / 7)
  for (let k = 1; k < n; k++) {
    const t = k / n
    p.rect(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 12, 2, tone(PINE, 0.6))
  }
}

export function pit(p: Stage, m: Mats, explored: boolean): void {
  const S = m.strata ?? [m.soil, m.rock, ramp('#a8825a'), m.soil, ramp('#8a6a4a')]
  // Tajo de la excavación: tres bancos que suben hacia la derecha.
  const bank = (x: number, k: number): number => (p.noise(x, k, 9, 4) - 0.5) * 3
  const slope = (x: number, x0: number, y: number): number => y + Math.pow(Math.max(0, x0 - x) / 26, 1.6) * 44
  mass(p, 60, 300, (x) => slope(x, 120, 14) + bank(x, 1), B + 1, S[0] ?? m.soil, { strata: S, band: 8, relief: 9, seed: 6, gully: 0.35, moss: m.turf, end: { ink: 0.6, shadow: 0 } })
  mass(p, 22, 300, (x) => slope(x, 74, 58) + bank(x, 2) + (x > 236 ? -(x - 236) * 0.3 : 0), B + 1, S[1] ?? m.soil, { strata: [S[2] ?? m.soil, S[1] ?? m.soil, S[0] ?? m.soil], band: 9, relief: 9, seed: 8, end: { ink: 0.5, shadow: 0.3 } })
  // Saurópodo en conexión anatómica: vértebras, espinas y costillas más altas que una persona.
  const sp = (t: number): readonly [number, number] => [66 + t * 214, 50 - Math.sin(t * Math.PI * 0.95) * 30 + t * t * 14 - (1 - t) * (1 - t) * 16]
  for (let i = 9; i >= 0; i--) {
    const [x, y] = sp(0.3 + i * 0.047)
    const len = 58 - Math.abs(i - 4) * 5
    limb(p, [[x, y + 3], [x + 7, y + len * 0.4], [x + 5, y + len * 0.78], [x - 3, y + len]], 4.6, 2.2, BONE, i, { bark: 0.18, end: { ink: 0.55, shadow: 0.35 } })
  }
  for (let i = 0; i <= 30; i++) {
    const [x, y] = sp(i / 30)
    const s = 3 + Math.sin((i / 30) * Math.PI) * 3
    if (i > 2 && i < 27) limb(p, [[x, y - s], [x - 2, y - s * 2.4]], s * 0.8, 2, BONE, i, { bark: 0.15, end: { ink: 0.5, shadow: 0.25 } })
    ball(p, x, y, s, s * 0.95, BONE, { tex: (px, py) => (p.noise(px, py, 3, 5) - 0.5) * 0.5, end: { ink: 0.55, shadow: 0.25 } })
  }
  // Pelvis y fémur en pie: 1,9 m de hueso.
  ball(p, 238, 40, 15, 10, BONE, { tex: (x, y) => (Math.hypot(x - 240, (y - 42) * 1.3) < 4 ? -1.6 : 0) })
  longBone(p, 246, 44, 250, B - 10, 10)
  // Fondo de la fosa con cuadrícula de cordel.
  mass(p, 0, 300, (x) => 101 + bank(x, 3) + (x < 30 ? (30 - x) * 0.45 : 0), B + 1, m.soil, { relief: 9, seed: 12, end: { ink: 0.3, shadow: 0.35 } })
  for (let i = 0; i < 7; i++) {
    const x = 84 + i * 24
    post(p, x, 93, 106, 2, PINE)
    if (i < 6) cable(p, x, 96, x + 24, 96, 1, rgb('#f4f0e4'))
    cable(p, x, 104, x - 8, B, 0, rgb('#f4f0e4'), 0.8)
  }
  cable(p, 78, 111, 222, 111, 0, rgb('#f4f0e4'), 0.8)
  // Trípode con polipasto que iza una vértebra.
  for (const [x, l] of [[126, 0.3], [160, -0.3], [186, 0]] as const) limb(p, [[156, 5], [x, 104 - l * 6]], 3.6, 4, PINE, x, { bark: 0.4 })
  ball(p, 156, 6, 4, 4, DARK_STEEL)
  const load = p.part(null, 4, 4.4)
  cable(load, 156, 9, 156, 70, 0, ROPE)
  for (const s of [-1, 1] as const) {
    cable(load, 156, 68, 156 + s * 9, 77, 0, ROPE)
    limb(load, [[156 + s * 5, 80], [156 + s * 15, 75]], 5, 2, BONE, 3, { bark: 0.15 })
  }
  limb(load, [[156, 78], [155, 68]], 4, 2.4, BONE, 5, { bark: 0.15 })
  ball(load, 156, 82, 9, 7, BONE, { tex: (x, y) => (Math.hypot(x - 156, y - 80) < 2 ? -1.6 : (p.noise(x, y, 3, 6) - 0.5) * 0.5) })
  // Hilos de arena que se escurren de los bancos y polvo de la excavación.
  const grit = hex((S[1] ?? m.soil)[5])
  if (p.wet) p.life.push(motion('bubbles', 96, 100, 110, 80, '#ecfff8', { s: 3 }), motion('fish', 40, 36, 220, 40, '#f0c040', { c2: '#fff4c0', s: 5 }))
  else p.life.push(motion('fall', 92, 62, 3, 38, grit, { c2: grit, s: 3 }), motion('fall', 196, 58, 2, 44, grit, { c2: grit, s: 7 }), motion('dust', 110, 98, 130, 10, hex((S[1] ?? m.soil)[6]), { s: 4 }), motion('dust', 130, 14, 120, 6, hex((S[0] ?? m.soil)[6]), { s: 8 }))
  ladder(p, 212, 104, 206, 52)
  // Cráneo de 1,2 m en el frente… o su hueco y la caja con el molde de yeso.
  if (!explored) skull(p, 44, B + 1, 58, -1)
  else {
    p.area(14, 104, 76, B, (x, y) => (Math.hypot((x - 46) / 29, (y - 111) / 5) < 1 ? tone(m.soil, y < 110 ? -1 : -0.5) : null))
    crate(p, 40, B + 1, 50, 33, PINE, 4)
    board(p, 27, B - 25, 27, 12, AMBER, OAK)
  }
  // Moldes de yeso, herramientas y cajas de muestras.
  for (const [x, w] of [[196, 11], [224, 9]] as const) ball(p, x, B, w, w * 0.75, ramp('#ece6d8', 0.9, '#7a7090', '#ffffff'), { base: B + 1, tex: (px, py) => ((px * 2 + py) % 7 === 0 ? -0.5 : 0) })
  limb(p, [[232, B], [240, B - 28]], 2.6, 2.6, PINE, 4)
  bar(p, 232, B - 31, 248, B - 26, 3, STEEL)
  crate(p, 274, B + 1, 28, 22, PINE, 8)
  crate(p, 280, B - 21, 20, 15, OAK, 9)
  // Toldo de campaña en la terraza alta.
  for (const x of [262, 296] as const) post(p, x, 2, 48, 2, STEEL)
  awning(p, 258, 299, 0, 9, ramp('#e6d3a0'), ramp('#c96a3a'), { stripe: 6, flare: 2 })
  for (const [x, s] of [[10, 17], [68, 12], [246, 12]] as const) plant(p, m, x, B + 1, s, x)
  tuft(p, 116, 16, 8, 6, m.leaf, 3)
  if (explored) {
    lantern(p, 82, B)
    flag(p, 104, B - 6)
  }
}

export function pitLights(p: Stage, explored: boolean): void {
  if (!explored) return
  p.glow(82, B - 6, 32, 24, LAMP, 0.4)
  p.life.push(motion('glow', 82, B - 6, 50, 38, '#ffd27a', { s: 12 }))
}

