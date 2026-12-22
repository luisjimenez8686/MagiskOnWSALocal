import { hash } from '../sprites/dino/Raster'
import { AMBER, ball, bar, board, cable, CONCRETE, DARK_STEEL, door, GLASS, LIT, OAK, pane, poly, rail, RUST, STEEL, truss, wall, WHITE } from '../art/build'
import { mass, rock } from '../art/nature'
import { ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { B, flag, ivy, lantern, plant, tall, type Mats } from './kit'
import { BRICK, HAZARD, hazard, LAMP, RED, stain } from './decay'
import type { Part, Stage } from './Stage'

function painted(p: Painter, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, n: number, step: number): void {
  for (let i = 0; i < n; i++) {
    const a = i / n
    const b = (i + 1) / n
    truss(p, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, w0 + (w1 - w0) * a, w0 + (w1 - w0) * b, i % 2 ? WHITE : RED, step)
  }
}

/** Torre partida y caseta de transmisión. */
function mast(p: Stage, m: Mats, explored: boolean): void {
  rock(p, 14, B + 2, 24, 27, m.strata?.[0] ?? m.rock, 5, { cap: m.cap })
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
  if (explored) lantern(p, 150, B)
}

function mastLights(p: Stage, explored: boolean): void {
  p.life.push(
    motion('zap', 226, B - 36, 7, 30, '#ffe08a', { c2: '#ff9a2a', s: 1 }), motion('zap', 209, B - 14, 7, 12, '#8fe8ff', { c2: '#3aa8ff', s: 4 }),
    motion('beacon', 242, B - 51, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 3 }), motion('beacon', 84, 2, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 6 }),
  )
  if (!explored) return
  p.glow(218, 60, 28, 24, LAMP, 0.32)
  p.glow(166, B - 36, 16, 44, LAMP, 0.3)
  p.glow(117, 80, 22, 26, LAMP, 0.45, true)
  p.glow(150, B - 6, 16, 14, LAMP, 0.4)
}

/** Gran antena de 3,4 m sobre pedestal: aún busca señal con un motor que se atasca. */
function bigDish(p: Stage, m: Mats): void {
  // Pedestal de hormigón con puerta de servicio, corona dentada y horquilla.
  wall(p, 44, B - 34, 104, B + 1, 'concrete', CONCRETE, { size: 30, wear: BRICK, wearAmount: 0.22, dirt: 0.8, dirtRamp: m.turf, seed: 14 })
  p.begin()
  p.area(38, B - 39, 110, B - 33, (x, y) => tone(DARK_STEEL, y === B - 39 ? 0.75 : (x % 5 < 2 ? 0.1 : -0.5)))
  p.end()
  door(p, 90, B + 1, 16, 28, RED, { frame: DARK_STEEL, kind: 'panel' })
  stain(p, 50, B - 32, 24, 26, '#5a4038')
  poly(p, [[56, B - 39], [64, B - 70], [84, B - 70], [92, B - 39]], (x, y) => tone(STEEL, 0.2 - (x - 56) * 0.02 + ((y - B) % 10 === 0 ? -0.5 : 0)))
  ball(p, 74, B - 70, 9, 9, DARK_STEEL)
  // Reflector abierto hacia el cielo: gajos, un mordisco en el borde y el trípode del receptor.
  const cx = 78
  const cy = 42
  bar(p, 74, B - 70, cx - 4, cy + 4, 7, STEEL)
  const at = (u: number, v: number): readonly [number, number] => [cx + u * 0.87 + v * 0.5, cy - u * 0.5 + v * 0.87]
  p.begin()
  p.area(cx - 50, cy - 48, cx + 50, cy + 48, (x, y) => {
    const u = ((x - cx) * 0.87 - (y - cy) * 0.5) / 24
    const v = ((y - cy) * 0.87 + (x - cx) * 0.5) / 43
    const d = u * u + v * v
    if (d > 1 || Math.hypot((v + 0.86) * 2.4, (u + 0.4) * 1.3) + (p.noise(x, y, 5, 5) - 0.5) * 0.5 < 0.5) return null
    if (d > 0.89) return tone(WHITE, 0.6 - v * 0.35)
    const rib = Math.abs(((Math.atan2(v, u) / Math.PI) * 8 + 16) % 1) < 0.07 || Math.abs(d - 0.36) < 0.03
    // Cuenco: la luz entra desde arriba y resbala por el lado contrario.
    return tone(p.fbm(x, y, 12, 6) > 0.68 ? RUST : WHITE, -0.5 + v * 0.5 + u * 0.45 - (rib ? 0.4 : 0))
  })
  p.end()
  const [fx, fy] = at(46, 0)
  for (const [u, v] of [[4, -42], [4, 42], [20, 12]] as const) bar(p, ...at(u, v), fx, fy, 1.8, STEEL)
  ball(p, fx, fy, 6, 6, RED, { gloss: 0.8 })
  cable(p, fx, fy + 6, 100, B - 36, 14, rgb('#20202e'))
  cable(p, 104, B - 12, 168, B - 10, 7, rgb('#20202e'))
  for (let i = 0; i < 4; i++) ivy(p, 46 + i * 14, B - 37, 12 + hash(i, 3) * 18, m.leaf, i + 30)
}

/** Búnker de transmisión semienterrado: puerta blindada, bancada de baterías y placas. */
function bunker(p: Stage, m: Mats, explored: boolean): void {
  rock(p, 332, B + 2, 26, 40, m.strata?.[1] ?? m.rock, 9, { cap: m.cap })
  // Mástil auxiliar de enlace, con tambores y antenas de varilla.
  for (const x of [186, 340] as const) cable(p, 262, 12, x, B, 0, rgb('#8a94a4'))
  truss(p, 262, B - 50, 262, -8, 15, 11, STEEL, 9)
  for (const [x, y, r] of [[250, 22, 10], [275, 40, 9]] as const) {
    ball(p, x, y, r * 0.72, r, WHITE, { l: 0.05 })
    ball(p, x + (x < 262 ? -2.5 : 2.5), y, r * 0.5, r * 0.82, ramp('#c9d2dc', 1, '#3a4668', '#ffffff'), { bare: true, tex: (_x, _y, _dx, dy) => dy * 0.5 - 0.1 })
  }
  for (const [y, w] of [[4, 15], [9, 13], [14, 11], [19, 9]] as const) p.rect(268, y, w, 1, tone(STEEL, 0.5))
  // Talud y paramento inclinado.
  mass(p, 146, 326, (x) => B - 62 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x - 236) / 90, 3.2)), 0.8) + (p.noise(x, 0, 9, 5) - 0.5) * 4, B + 1, m.soil, { relief: 14, seed: 15, moss: m.turf, end: { ink: 0.55, shadow: 0.2 } })
  wall(p, 176, B - 56, 298, B + 1, 'concrete', CONCRETE, { size: 40, eave: 8, wear: BRICK, wearAmount: 0.18, dirt: 0.7, dirtRamp: m.turf, seed: 23 })
  p.begin()
  p.area(168, B - 63, 306, B - 54, (x, y) => tone(CONCRETE, y === B - 63 ? 0.8 : y < B - 58 ? 0.25 + (p.noise(x, y, 6, 3) - 0.5) * 0.5 : -0.7))
  p.end()
  for (const x of [182, 246, 286] as const) stain(p, x, B - 54, 7, 34, '#5a4a44')
  // Puerta blindada redonda, de 1,5 m, con volante.
  p.begin()
  p.area(182, B - 54, 236, B + 1, (x, y) => {
    const d = Math.hypot(x - 209, y - B + 26)
    if (d > 26) return null
    if (d > 21.5) return tone(DARK_STEEL, -((x - 209) + (y - B + 26)) / 60 + (Math.abs(((Math.atan2(y - B + 26, x - 209) / Math.PI) * 6 + 12) % 1 - 0.5) < 0.12 ? 0.6 : 0))
    if (explored) return tone(LIT, 0.5 - d * 0.03)
    return tone(STEEL, 0.15 - (x - 209) * 0.02 - (y - B + 26) * 0.018 + (Math.abs(d - 14) < 0.8 ? -0.5 : 0) + (p.fbm(x, y, 9, 5) > 0.62 ? -0.45 : 0))
  })
  p.end()
  if (!explored) {
    p.begin()
    for (let a = 0; a < 40; a++) for (const r of [8, 9] as const) p.put(209 + Math.cos((a / 20) * Math.PI) * r, B - 26 + Math.sin((a / 20) * Math.PI) * r, tone(RED, -Math.sin((a / 20) * Math.PI) * 0.5))
    for (const a of [0.5, 2.6, 4.7] as const) bar(p, 209, B - 26, 209 + Math.cos(a) * 8, B - 26 + Math.sin(a) * 8, 1.6, RED, undefined, true)
    p.end({ ink: 0.5, shadow: 0.35 })
  }
  hazard(p, 178, 184, B - 52, 52)
  hazard(p, 235, 241, B - 52, 52)
  // Armarios de baterías con sus testigos.
  for (const x of [248, 272] as const) {
    wall(p, x, B - 42, x + 21, B - 2, 'panel', DARK_STEEL, { size: 21, wear: RUST, wearAmount: 0.2, seed: x })
    for (let k = 0; k < 4; k++) p.rect(x + 3, B - 37 + k * 5, 11, 2, tone(DARK_STEEL, -0.8))
  }
  // Sacos terreros y placas solares, una vencida.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) ball(p, 314 + i * 11 + r * 5.5, B - 3 - r * 6, 6.4, 3.8, ramp('#b7a27a'), { base: B + 1, tex: (x, y) => ((x + y) % 4 === 0 ? -0.35 : 0.05) })
  for (const [x, t] of [[180, 0], [222, 4]] as const) {
    poly(p, [[x, B - 64], [x + 12, B - 82 + t], [x + 42, B - 82 + t * 2], [x + 30, B - 64 + t]], (px, py) => (Math.round(px - x - (B - 64 - py) * 0.66) % 8 === 0 || (py - B) % 5 === 0 ? tone(STEEL, 0.6) : tone(ramp('#28549c', 1, '#0c1838', '#bfe4ff'), -0.2 + ((px + py * 2) % 30 < 6 ? 0.6 : 0))))
  }
  for (let i = 0; i < 6; i++) ivy(p, 172 + i * 23, B - 55, 10 + hash(i, 6) * 22, m.leaf, i + 50)
  for (const [x, s] of [[12, 15], [36, 12], [120, 14], [152, 13], [244, 11], [304, 15]] as const) plant(p, m, x, B + 1, s, x + 1)
  tall(p, m, 24, B, 66, 3)
  if (explored) {
    lantern(p, 168, B)
    flag(p, 142, B)
  }
}

function bunkerLights(p: Stage, explored: boolean): void {
  const ok = explored ? '#8aff9a' : '#ff5a4a'
  p.life.push(
    motion('beacon', 262, 1, 24, 24, '#ff5a4a', { c2: '#ffe0d0', s: 1 }), motion('beacon', 266, B - 39, 9, 9, ok, { c2: '#ffffff', s: 0 }), motion('beacon', 290, B - 34, 9, 9, ok, { c2: '#ffffff', s: 2 }),
    motion('glow', 118, 19, 30, 30, '#ff6a5a', { s: 8 }), motion('zap', 104, B - 12, 7, 11, '#8fe8ff', { c2: '#3aa8ff', s: 3 }),
  )
  if (!explored) return
  p.glow(209, B - 26, 36, 32, LAMP, 0.32)
  p.glow(168, B - 6, 16, 14, LAMP, 0.4)
}

/** Torre de Radio en Ruinas: la torre partida, su caseta, la gran antena y el búnker de transmisión. */
export function towerParts(m: Mats, explored: boolean): readonly Part[] {
  return [
    { x: 296, paint: (p) => bigDish(p, m) },
    { x: 0, paint: (p) => mast(p, m, explored), light: (p) => mastLights(p, explored) },
    { x: 296, paint: (p) => bunker(p, m, explored), light: (p) => bunkerLights(p, explored) },
  ]
}
