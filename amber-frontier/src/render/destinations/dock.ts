import { hash } from '../sprites/dino/Raster'
import { AMBER, ball, bar, barrel, cable, DARK_STEEL, door, GLASS, LIT, OAK, pane, PINE, poly, post, roof, RUST, STEEL, truss, wall, WHITE } from '../art/build'
import { anemone, brainCoral, branchCoral, fanCoral, kelp, tubes } from '../art/flora'
import { limb, mass } from '../art/nature'
import { clamp, ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { B, CORAL_O, DARK, flag, lantern, PINK, PURPLE, TIP, type Mats } from './kit'
import type { Part, Stage } from './Stage'

const DRIFT = ramp('#8b9478', 1, '#1f3a4a', '#f0f6d8')
const DRIFT_D = ramp('#66735f', 1, '#14303f', '#dbe8c4')
const ROPE = rgb('#c9ad7a')
const TEAL = ramp('#23a3b8', 1, '#0a3450', '#e4ffff')
const YELLOW = ramp('#e8b32a', 1, '#6a3418', '#fff8cc')

/** Fondo de arena; `p.ox` da continuidad entre módulos. */
function sand(p: Painter, m: Mats, x1: number): void {
  mass(p, 0, x1, (x) => B - 7 - Math.sin((x + p.ox) * 0.028 + 0.6) * 4 - Math.sin((x + p.ox) * 0.1) * 1.2, B + 1, m.soil, { relief: 7, seed: 5, end: { ink: 0.25, shadow: 0 } })
}

/** Percebes y mejillones pegados a un pilote. */
function barnacles(p: Painter, x: number, y0: number, y1: number, w: number, seed: number): void {
  for (let i = 0; i < (y1 - y0) / 4; i++) {
    const a = x + (hash(i, seed) - 0.5) * w
    const b = y1 - hash(i, seed + 1) ** 1.6 * (y1 - y0)
    p.rect(a, b, 2, 2, tone(TIP, 0.2))
    p.put(a, b, tone(TIP, 0.8))
    p.put(a + 1, b + 1, tone(DARK, 0.2))
  }
}

/** Embarcadero, barca y cargamento. */
function pier(p: Stage, m: Mats, explored: boolean): void {
  kelp(p.back, 12, B, 78, m.leaf, 7)
  // Pilotes de atrás y largueros.
  for (const [x, top] of [[120, 30], [172, 18], [224, 14], [276, 12]] as const) post(p, x, top, B - 2, 7, DRIFT_D, { kind: 'wood' })
  const deck = (x: number): number => (x > 150 ? 29 : 29 + (150 - x) * 0.42)
  limb(p, [[86, deck(86) + 9], [150, 38], [300, 38]], 5, 5, DRIFT_D, 3)
  // Tablero: tablas sueltas, faltan dos y algunas se han vencido.
  for (let i = 0; i < 27; i++) {
    const x = 82 + i * 8.2
    if (i === 6 || i === 7 || i === 16) continue
    const y = deck(x) + (hash(i, 5) > 0.8 ? 3 : 0)
    const t = (hash(i, 8) - 0.5) * 2.4
    poly(p, [[x, y + t], [x + 7, y - t], [x + 7, y + 6 - t], [x, y + 6 + t]], (px, py) => tone(i % 3 ? DRIFT : DRIFT_D, (py < y + 2 ? 0.65 : -0.25) + (p.noise(px * 2, py, 3, i) - 0.5) * 0.8), { end: { ink: 0.55, shadow: 0.25 } })
  }
  // Pilotes de delante, con amarras y colonias de percebes.
  for (const [x, top] of [[104, 38], [156, 9], [206, 7], [256, 4]] as const) {
    post(p, x, top, B, 10, DRIFT, { kind: 'wood', cap: true })
    barnacles(p, x, top + 34, B - 6, 8, x)
    for (let k = 0; k < 4; k++) {
      p.begin()
      p.rect(x - 6, top + 8 + k * 3, 13, 3, k % 2 ? [201, 173, 122] : [168, 138, 92])
      p.rect(x - 6, top + 8 + k * 3, 6, 1, [236, 214, 168])
      p.end({ ink: 0.4, shadow: 0.15 })
    }
  }
  cable(p, 161, 16, 201, 15, 15, ROPE)
  cable(p, 211, 14, 251, 12, 17, ROPE)
  cable(p.part(null, 5, 1.7), 99, 48, 88, 88, -6, ROPE)
  // Farol del embarcadero.
  post(p, 236, 0, 30, 3, DARK_STEEL)
  bar(p, 236, 3, 248, 3, 2, DARK_STEEL)
  const lamp = p.part(null, 2.6, 0.9)
  lamp.begin()
  lamp.rect(244, 5, 9, 2, tone(DARK_STEEL, 0.4))
  lamp.rect(245, 7, 7, 9, explored ? rgb('#fff0b0') : tone(GLASS, -0.4))
  lamp.rect(248, 7, 1, 9, tone(DARK_STEEL, 0))
  lamp.rect(244, 16, 9, 2, tone(DARK_STEEL, -0.2))
  lamp.end()
  sand(p, m, 330)
  // Barca de remos de 3 m, escorada, con el costado abierto.
  const tilt = (x: number): number => (x - 60) * 0.1
  poly(p, [[8, B - 44], [30, B - 37], [62, B - 32], [96, B - 32], [122, B - 36], [118, B - 26], [40, B - 27]], (x, y) => tone(OAK, -0.75 + (p.noise(x, y, 5, 3) - 0.5) * 0.4))
  for (const x of [44, 74, 100] as const) limb(p, [[x - 3, B - 34 + tilt(x)], [x + 8, B - 27 + tilt(x)]], 4, 4, PINE, x)
  poly(p, [[6, B - 45], [30, B - 36], [62, B - 30], [96, B - 29], [124, B - 34], [116, B - 14], [100, B - 2], [40, B - 5], [20, B - 20]], (x, y) => {
    const yy = y - tilt(x)
    const k = Math.floor((yy - B + 60) / 6)
    const j = (((yy - B + 60) % 6) + 6) % 6
    if (Math.hypot((x - 84) / 13, (y - B + 15) / 7.5) + (p.noise(x, y, 4, 6) - 0.5) * 0.5 < 1) return tone(DARK, -0.3)
    const paint = k < 4 ? WHITE : k < 8 ? ramp('#c2553a') : ramp('#7a3a30')
    const bare = p.noise(x, y, 6, 9) > 0.6
    return tone(bare ? PINE : paint, (j < 1 ? 0.5 : j >= 5 ? -0.75 : 0.05) - (y - B + 40) * 0.012 + (p.noise(x, y * 2, 4, 2) - 0.5) * 0.5)
  })
  for (const [x, y] of [[72, 18], [79, 22], [90, 21], [96, 15]] as const) limb(p, [[x, B - y], [x + 2, B - y + 7]], 2, 1.2, PINE, x)
  limb(p, [[16, B - 53], [68, B - 26]], 2.6, 2.6, PINE, 2)
  ball(p, 14, B - 54, 7, 3.4, PINE)
  // Ancla de 60 cm con su cadena.
  bar(p, 142, B - 27, 142, B - 5, 3, STEEL)
  bar(p, 134, B - 23, 151, B - 23, 2.4, STEEL)
  limb(p, [[130, B - 13], [134, B - 6], [142, B - 3], [150, B - 6], [154, B - 13]], 3, 3, STEEL, 3, { bark: 0 })
  for (const [x, s] of [[130, -1], [154, 1]] as const) poly(p, [[x - 3 * s, B - 11], [x + s, B - 18], [x + 4 * s, B - 11]], STEEL)
  for (let i = 0; i < 13; i++) {
    const x = 144 + i * 3.4
    const y = B - 29 + Math.sin(i * 0.5) * 3 + i * 1.9
    if (i % 2) p.rect(x, y, 3, 1, tone(STEEL, 0.4))
    else for (const [a, b] of [[0, -1], [1, -1], [2, 0], [1, 1], [0, 1], [-1, 0]] as const) p.put(x + a, y + b, tone(STEEL, b < 0 ? 0.6 : -0.4))
  }
  // Cofre de muestras y barriles del cargamento.
  if (explored) poly(p, [[184, B - 21], [190, B - 37], [216, B - 37], [214, B - 21]], TEAL, { l: -0.2 })
  p.begin()
  p.area(183, B - (explored ? 22 : 27), 216, B - 3, (x, y) => {
    const e = x < 186 || x > 212 || y > B - 6
    const lid = !explored && y < B - 20
    if (explored && y < B - 18 && !e) return x % 7 < 4 ? tone(AMBER, 0.5) : tone(DARK, -0.3)
    return tone(e || y === B - 20 ? STEEL : TEAL, (lid ? 0.35 : 0) + (e ? 0.2 : 0) - (y - B + 27) * 0.02 - (x - 183) * 0.008)
  })
  p.end()
  if (!explored) {
    p.begin()
    p.rect(196, B - 23, 7, 8, tone(AMBER, 0.2))
    p.rect(199, B - 20, 1, 3, rgb('#4a1a08'))
    p.end({ ink: 0.5, shadow: 0 })
  }
  barrel(p, 230, B - 2, 20, 28, OAK, { hoops: STEEL, wood: true })
  p.begin()
  p.area(260, B - 20, 290, B - 1, (x, y) => {
    const v = (y - B + 10) / 9.5
    const w = 13 - Math.pow(Math.abs(x - 275) / 15, 2) * 3
    if (Math.abs(y - B + 10) > w * 0.72) return null
    const hoop = Math.abs(Math.abs(x - 275) - 8) < 1
    return tone(hoop ? STEEL : OAK, -v * 0.7 + 0.05 + ((y - B + 30) % 4 === 0 ? -0.35 : 0))
  })
  p.end()
  // Arrecife que lo coloniza.
  branchCoral(p, 124, B - 2, 30, PINK, TIP, 4)
  brainCoral(p, 170, B - 1, 13, 10, YELLOW, 6)
  branchCoral(p, 252, B, 24, CORAL_O, TIP, 9)
  fanCoral(p, 292, B, 19, PURPLE, 11)
  tubes(p, 12, B, 22, PURPLE, 5, 4)
  anemone(p.front, 58, B, 9, PINK, TIP, 6)
  anemone(p.front, 212, B, 8, TEAL, TIP, 8)
  // Vecinos: un banco entre los pilotes, un cangrejo en la arena y el aire que aún suelta la barca.
  p.life.push(
    motion('fish', 96, 48, 190, 26, '#f0c040', { c2: '#fff4c0', s: 3 }), motion('fish', 30, 26, 250, 18, '#8fd0ff', { c2: '#ffffff', s: 6, z: 2 }),
    motion('bubbles', 78, B - 18, 14, 74, '#ecfff8', { s: 5 }), motion('bubbles', 200, B - 30, 10, 60, '#ecfff8', { s: 8 }),
    motion('crab', 128, B - 1, 60, 1, '#e8603a', { s: 2, z: 2 }), motion('jelly', 10, 10, 60, 50, '#f8b8e0', { c2: '#ffe4f6', s: 5, z: 0 }),
  )
  fanCoral(p, 160, 72, 9, CORAL_O, 3)
  tubes(p, 209, 86, 12, PINK, 7, 3)
  if (explored) {
    lantern(p, 160, B - 3)
    flag(p, 172, B - 5)
  }
}

function pierLights(p: Stage, explored: boolean): void {
  if (!explored) return
  p.glow(248, 11, 22, 18, rgb('#ffe08a'), 0.5, true)
  p.glow(160, B - 9, 22, 18, rgb('#ffe08a'), 0.45)
}

// ------------------------------------------------------------------ Caseta del puerto, grúa y pesquero

const NAVY = ramp('#2f5a86', 1, '#0c1c3e', '#d8f0ff')
const HULL_RED = ramp('#a8483a', 1, '#3a1230', '#ffd8c0')
const KEEL = ramp('#7a3a34', 1, '#2a0f2a', '#f0c0a8')

/** Caseta de tablas sobre pilotes: 2,4 m de alto, puerta de 2 m y ventana redonda. */
function boathouse(p: Stage, m: Mats, explored: boolean): void {
  kelp(p.back, 128, B, 88, m.leaf, 4)
  for (const x of [6, 44, 82, 114] as const) post(p, x, B - 24, B, 8, DRIFT_D, { kind: 'wood' })
  limb(p, [[10, B - 4], [40, B - 22]], 4, 4, DRIFT_D, 2)
  limb(p, [[112, B - 4], [86, B - 22]], 4, 4, DRIFT_D, 5)
  p.begin()
  p.area(-4, B - 26, 124, B - 19, (x, y) => tone(DRIFT, (y === B - 26 ? 0.8 : y > B - 22 ? -0.6 : 0) + (x % 17 === 0 ? -0.6 : 0)))
  p.end()
  wall(p, 2, 12, 118, B - 26, 'siding', ramp('#7fa0a0', 1, '#173a4e', '#f0ffff'), { size: 8, eave: 6, wear: DRIFT_D, wearAmount: 0.4, seed: 12 })
  // Boquetes por los que entran los peces.
  for (const [x, y, r] of [[101, 74, 11], [60, 30, 7]] as const) p.area(x - r * 1.5, y - r, x + r * 1.5, y + r, (px, py) => (Math.hypot((px - x) / (r * 1.3), (py - y) / r) + (p.noise(px, py, 4, x) - 0.5) * 0.7 < 0.85 ? tone(DARK, -0.2) : null))
  door(p, 32, B - 26, 27, 70, HULL_RED, { frame: DRIFT, kind: 'plank' })
  p.begin()
  p.area(66, 38, 97, 69, (x, y) => {
    const d = Math.hypot(x - 81, y - 53)
    if (d > 15) return null
    if (d > 11.5) return tone(DRIFT, -((x - 81) + (y - 53)) / 34)
    if (Math.abs(x - 81) < 1 || Math.abs(y - 53) < 1) return tone(DRIFT, 0.3)
    return explored ? tone(LIT, 0.5 - d * 0.03) : p.noise(x, y, 4, 9) > 0.55 ? tone(DARK, -0.1) : tone(GLASS, (x + y) % 13 < 3 ? 0.5 : -0.6)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  roof(p, -8, 128, 0, 14, 12, 'shingle', ramp('#5a6f86', 1, '#13243e', '#dcefff'), { seed: 6 })
  // Salvavidas, remos y nasas.
  p.begin()
  p.area(2, 26, 21, 45, (x, y) => {
    const d = Math.hypot(x - 11, y - 35)
    return d > 8.5 || d < 4 ? null : tone(Math.floor(((Math.atan2(y - 35, x - 11) / Math.PI) * 4 + 8.5) % 2) ? WHITE : HULL_RED, -((x - 11) + (y - 35)) / 20)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const x of [106, 112] as const) limb(p, [[x, 88], [x + 3, 22]], 2.6, 2.6, PINE, x)
  for (let k = 0; k < 2; k++) {
    p.begin()
    p.area(50 + k * 23, B - 40, 71 + k * 23, B - 26, (x, y) => (x === 50 + k * 23 || x === 70 + k * 23 || y === B - 40 || y > B - 28 ? tone(PINE, 0.3) : (x + y) % 5 === 0 || (x - y + 200) % 5 === 0 ? tone(PINE, -0.2) : tone(DARK, 0.4)))
    p.end({ ink: 0.5, shadow: 0.3 })
  }
  sand(p, m, 360)
  fanCoral(p, 22, 1, 11, PURPLE, 7)
  tubes(p, 96, 6, 13, CORAL_O, 9, 4)
  branchCoral(p, 66, B, 24, PINK, TIP, 3)
  anemone(p.front, 98, B, 8, CORAL_O, TIP, 4)
  p.life.push(motion('fish', 10, 66, 110, 26, '#f08a3a', { c2: '#fff0dc', s: 7 }), motion('bubbles', 96, 62, 12, 58, '#ecfff8', { s: 2 }), motion('crab', 20, B - 1, 70, 1, '#e8603a', { s: 7, z: 2 }))
}

/** Pesquero de arrastre hundido de proa, con puente de 2,2 m; la grúa del muelle le cayó al lado. */
function trawler(p: Stage, m: Mats, explored: boolean): void {
  kelp(p.back, 232, B, 98, m.leaf, 9)
  // Grúa de puerto: columna de celosía, pluma y gancho que aún se balancea.
  truss(p, 14, B - 2, 14, 6, 17, 13, YELLOW, 10)
  truss(p, 6, 9, 74, 3, 9, 5, YELLOW, 9)
  ball(p, 14, 7, 6, 5, DARK_STEEL)
  const hook = p.part(null, 6, 2.3)
  cable(hook, 70, 5, 70, 34, 0, rgb('#1c2a3a'))
  for (let y = 8; y < 34; y += 4) hook.rect(69, y, 3, 2, tone(STEEL, 0.4))
  ball(hook, 70, 37, 4, 4, RUST)
  limb(hook, [[70, 40], [71, 46], [66, 49], [63, 45]], 2.6, 1.6, STEEL, 3, { bark: 0 })
  // Mástil, puente y chimenea.
  const lean = (x: number, y: number): number => y + (x - 150) * -0.05
  post(p, 134, 0, 62, 4, DRIFT)
  bar(p, 134, 8, 182, 34, 2.4, DRIFT)
  cable(p, 134, 2, 84, 50, 4, ROPE)
  wall(p, 142, 8, 200, 74, 'panel', WHITE, { size: 20, eave: 5, wear: RUST, wearAmount: 0.4, seed: 17 })
  p.begin()
  p.area(136, 3, 207, 10, (_x, y) => tone(NAVY, y === 3 ? 0.8 : y < 7 ? 0.1 : -0.6))
  p.end()
  for (const x of [148, 166] as const) pane(p, x, 18, 14, 16, { frame: DARK_STEEL, lit: explored, broken: explored ? 0 : 0.5 })
  door(p, 191, 74, 15, 58, NAVY, { frame: DARK_STEEL, kind: 'panel' })
  post(p, 212, 22, 72, 13, HULL_RED, { bands: 14 })
  // Casco: proa alta a la izquierda, franja blanca, obra viva y una vía de agua.
  const sheer = (x: number): number => 60 + Math.pow(clamp((x - 84) / 90, 0, 1), 0.7) * 13 - Math.max(0, x - 200) * 0.12
  poly(p, [[84, 58], [104, 62], [140, 69], [180, 72], [226, 68], [224, B - 4], [118, B - 2], [104, B - 14], [92, 78]], (x, y) => {
    if (y < sheer(x) - 3) return null
    const yy = lean(x, y)
    if (Math.hypot((x - 176) / 17, (y - 96) / 10) + (p.noise(x, y, 5, 8) - 0.5) * 0.6 < 0.95) return (y - 90) % 9 === 0 ? tone(OAK, -0.6) : tone(DARK, -0.2)
    const r = p.fbm(x, y, 12, 5) > 0.63 ? RUST : yy < 80 ? NAVY : yy < 84 ? WHITE : KEEL
    const seam = Math.round(yy - 60) % 9 === 0 || (Math.round(x + Math.floor((yy - 60) / 9) * 14) % 30 === 0)
    return tone(r, 0.32 - (y - 60) * 0.013 - (x - 84) * 0.0015 + (seam ? -0.45 : 0) + (y < sheer(x) ? 0.5 : 0) + (p.noise(x, y, 4, 7) - 0.5) * 0.35)
  })
  // Borda, escobén con su cadena y ojos de buey.
  for (let x = 92; x < 226; x += 14) post(p, x, sheer(x) - 13, sheer(x) - 1, 2, STEEL)
  for (let x = 90; x < 224; x++) p.put(x, sheer(x) - 13, tone(STEEL, 0.5))
  for (const x of [126, 148] as const) {
    ball(p, x, 84, 5, 5, STEEL)
    ball(p, x, 84, 3, 3, explored ? LIT : DARK, { bare: true })
  }
  ball(p, 104, 74, 4, 3, DARK_STEEL)
  for (let k = 0; k < 11; k++) p.rect(102 - k * 1.4, 77 + k * 3.4, k % 2 ? 1 : 3, 3, tone(STEEL, k % 2 ? 0.5 : -0.1))
  // Red de arrastre colgada del costado, mecida por la corriente.
  const net = p.part(null, 4, 3.4)
  net.area(196, 62, 238, 112, (x, y) => {
    const w = 18 - Math.abs(y - 90) * 0.12 + Math.sin(y * 0.2) * 2
    if (Math.abs(x - 218) > w || y < 64) return null
    return (x + y) % 5 === 0 || (x - y + 400) % 5 === 0 ? tone(ramp('#5fae8a', 1, '#174a46', '#e0fff0'), (x + y) % 10 === 0 ? 0.4 : -0.1) : null
  })
  for (let k = 0; k < 6; k++) ball(net, 202 + k * 7, 64 + (k % 2) * 2, 2.6, 2.6, CORAL_O)
  sand(p, m, 246)
  // Lo que ya ha crecido sobre él.
  branchCoral(p, 110, 62, 17, CORAL_O, TIP, 6)
  fanCoral(p, 152, 5, 9, PINK, 4)
  tubes(p, 182, 5, 11, PURPLE, 8, 3)
  brainCoral(p, 46, B - 1, 16, 12, TEAL, 5)
  branchCoral(p, 76, B, 30, PINK, TIP, 12)
  tubes(p, 100, B, 18, YELLOW, 14, 4)
  fanCoral(p, 236, B, 20, PURPLE, 15)
  anemone(p.front, 30, B, 9, PINK, TIP, 16)
  anemone(p.front, 164, B, 8, TEAL, TIP, 18)
  barnacles(p, 118, 88, 112, 22, 41)
  p.life.push(
    motion('fish', 84, 88, 150, 22, '#f0c040', { c2: '#fff4c0', s: 8, z: 2 }), motion('fish', 20, 18, 200, 22, '#8fd0ff', { c2: '#ffffff', s: 4, z: 2 }), motion('bubbles', 170, 92, 14, 84, '#ecfff8', { s: 9 }),
    motion('jelly', 34, 44, 50, 54, '#b8d0ff', { c2: '#eef6ff', s: 3 }), motion('crab', 112, B - 1, 80, 1, '#e8603a', { s: 11, z: 2 }),
  )
  if (explored) flag(p, 206, B - 4)
}

function trawlerLights(p: Stage, explored: boolean): void {
  if (!explored) {
    p.life.push(motion('eyes', 176, 95, 7, 2, '#b8ff7a', { c2: '#5ad04a', s: 5 }))
    return
  }
  p.glow(164, 26, 34, 24, rgb('#ffe08a'), 0.34)
}

/** Muelle Hundido: el embarcadero, la caseta del puerto, la grúa y un pesquero de arrastre; 19 m de naufragio. */
export function dockParts(m: Mats, explored: boolean): readonly Part[] {
  return [
    { x: 296, paint: (p) => boathouse(p, m, explored), light: (p) => (explored ? p.glow(81, 53, 32, 30, rgb('#ffe08a'), 0.3) : undefined) },
    { x: 416, paint: (p) => trawler(p, m, explored), light: (p) => trawlerLights(p, explored) },
    { x: 0, paint: (p) => pier(p, m, explored), light: (p) => pierLights(p, explored) },
  ]
}
