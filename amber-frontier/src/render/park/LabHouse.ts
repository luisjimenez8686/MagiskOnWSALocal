import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, ball, bar, board, cable, CONCRETE, DARK_STEEL, dome, door, GLASS, LIT, OAK, PINE, poly, post, roof, STEEL, wall, WHITE } from '../art/build'
import { cycad, fernBush, treeFern } from '../art/flora'
import { clump, rock, tuft } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone } from '../art/Painter'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { emblem } from '../Crest'
import {
  AQUA, BARK, BULB, CREAM, EGG, FERN, FOAM, GREEN, INDOOR, isLit, LEAF, LEAF_D, LIGHTS, LIME, PINK, PURPLE, RED, SHINGLE, STONE, TEAL, TERRA, topiary, WARM, YEL,
} from './parkKit'
import { pantry, pantryLight, PANTRY_W } from './PantryArt'
import { PlotBuilder } from './PlotArt'

/**
 * Laboratorio de Incubación, en primer plano (62 px = 1,75 m): veinte metros de edificio con seis
 * cuerpos —invernadero de aclimatación, sala de incubación, torre de entrada, rotonda de genética,
 * guardería y despensa—, cada uno con algo que funciona: el riego, las constantes de los huevos, la doble hélice que
 * gira y las crías que corretean por la paja. Se hornea cuerpo a cuerpo.
 */
const LAB_HOUSE_W = 600
export const LAB_ART_W = LAB_HOUSE_W + PANTRY_W
/** Borde izquierdo de la Despensa, y pies del faro de la incubadora, sobre el tejado de la sala. */
export const PANTRY_X = LAB_HOUSE_W + 2
export const BEACON_X = 262
export const BEACON_Y = 50
/** Centro del huevo en incubación, y primer hueco de la balda de los que esperan. */
export const LAB_EGG_X = 200
export const LAB_SHELF_X = 136
/** (L5·71) Cartel de la hora: centro y borde de arriba, sobre el tejado de paja de la guardería. */
export const LAB_CLOCK_X = 540
export const LAB_CLOCK_Y = 32

const G = GROUND_Y + 4
const STRAW = ramp('#e0b860', 0.95, '#7a4a30', '#fff4c8')
const THATCH = ramp('#c8a058', 1, '#4e3030', '#fff0c0')
const MEDIC = ramp('#e8eef0', 0.8, '#5a7a9a', '#ffffff')
const DAY_GLASS = ramp('#a8c8cc')
const SOLAR = ramp('#2f5a9a', 1, '#101a44', '#cfe8ff')

type Module = (p: Painter, on: boolean) => void

export function* labSteps(phase: DayPhase, out: PlotBuilder): Generator<void, void> {
  const on = isLit(phase)
  const parts: readonly (readonly [number, number, Module, Module])[] = [
    [PANTRY_X, PANTRY_W + 8, pantry, pantryLight],
    [474, 130, nursery, nurseryLight],
    [0, 134, greenhouse, greenhouseLight],
    [112, 192, hall, hallLight],
    [356, 126, genetics, geneticsLight],
    [294, 70, portal, portalLight],
  ]
  for (const [x, w, paint, light] of parts) {
    const p = new Painter(w, GAME_HEIGHT)
    paint(p, on)
    gradeLit(p, phase, LIGHTS)
    if (on) light(p, on)
    out.still(p, 1, x)
    yield
  }
  // Cerca baja de la guardería y macizos al pie: tapan la junta de los cuerpos y dejan a las crías detrás.
  const f = new Painter(LAB_ART_W + 24, GAME_HEIGHT)
  pen(f, 480, 600)
  fernBush(f, 4, G + 5, 13, FERN, 71)
  for (const [x, r, h, k] of [[118, 10, 8, 73], [297, 9, 7, 74], [361, 9, 8, 75]] as const) rock(f, x, G + 5, r, h, STONE, k, { facet: 5, cap: LEAF })
  for (const [x, k] of [[128, 1], [290, 2], [368, 3], [476, 4], [606, 5]] as const) clump(f, x, G + 4, 9, 6, k % 2 ? LEAF : FERN, 80 + k, { leaf: 3, ragged: 0.8, dots: k % 2 ? PINK : YEL, dotAmount: 0.2 })
  gradePhase(f, phase)
  out.still(f, 2)
}

// ------------------------------------------------------------------ invernadero de aclimatación

const GH = { x0: 6, x1: 126, cx: 66, eave: 66, top: 30 } as const
const ghTop = (x: number): number => {
  const u = Math.abs(x - GH.cx) / ((GH.x1 - GH.x0) / 2)
  return u >= 1 ? GH.eave : GH.eave - (GH.eave - GH.top) * Math.pow(1 - u ** 2.3, 0.62)
}

function greenhouse(p: Painter, on: boolean): void {
  // Fondo de vidrio empañado y, dentro, el bosque en macetas.
  const air = ramp(on ? '#8a9a5e' : '#c4e2c8', 0.8, '#1f4a4a', '#ffffff')
  p.area(GH.x0, GH.top - 2, GH.x1, G - 12, (x, y) => (y < ghTop(x) ? null : tone(air, 0.5 - ((y - GH.top) / 90) * 0.8 + (p.noise(x, y, 13, 3) - 0.5) * 0.8)))
  treeFern(p, 30, G - 14, 58, FERN, BARK, 3)
  treeFern(p, 96, G - 14, 66, LEAF, BARK, 8)
  cycad(p, 64, G - 14, 34, LIME, BARK, 5)
  for (const [x, r, c, k] of [[16, 9, LEAF_D, 1], [48, 8, FERN, 2], [80, 9, LEAF, 3], [114, 9, FERN, 4]] as const) clump(p, x, G - 20, r, 8, c, 20 + k, { leaf: 3, ragged: 0.9, dots: k % 2 ? PINK : YEL, dotAmount: 0.16 })
  // Cestas colgadas y tubería de riego con goteros.
  p.begin()
  p.rect(12, 72, 108, 2, tone(STEEL, 0.4))
  for (let x = 20; x < 118; x += 16) p.rect(x, 74, 2, 2, tone(DARK_STEEL, 0.1))
  p.end({ ink: 0.45, shadow: 0 })
  for (const x of [42, 90]) {
    for (const d of [-5, 5]) cable(p, x, 52, x + d, 61, 0, [70, 74, 80])
    clump(p, x, 62, 8, 4, LEAF, x, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.3 })
    clump(p, x - 3, 67, 4, 5, LEAF_D, x + 1, { leaf: 3, ragged: 0.9 })
  }
  // Mesa de semilleros con macetas y brotes.
  for (const x of [38, 70, 98]) post(p, x, G - 30, G - 12, 2, OAK, { kind: 'wood' })
  p.begin()
  p.rect(34, G - 33, 68, 3, tone(PINE, 0.5))
  p.rect(34, G - 31, 68, 1, tone(PINE, -0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (let i = 0; i < 7; i++) {
    const x = 37 + i * 9
    p.begin()
    p.area(x, G - 39, x + 7, G - 33, (a, b) => (Math.abs(a - x - 3) > 3 - (b - G + 39) * 0.16 ? null : tone(TERRA, 0.3 - (a - x) * 0.12 + (b === G - 39 ? 0.4 : 0))))
    p.end({ ink: 0.5, shadow: 0 })
    tuft(p, x + 3, G - 39, 5 + (i * 3) % 6, 4, i % 2 ? LIME : FERN, i + 5, { spread: 0.8 })
  }
  // Vidrio y forja blanca: costillas curvas, imposta y crestería.
  for (let y = GH.top; y < G - 14; y++) for (let x = GH.x0; x < GH.x1; x++) {
    if (y < ghTop(x)) continue
    const sh = (((x + Math.round(y * 0.6)) % 40) + 40) % 40
    p.put(x, y, sh < 5 || (sh > 8 && sh < 10) ? FOAM : rgb('#c4e6e4'), sh < 5 ? 0.26 : sh > 8 && sh < 10 ? 0.18 : 0.06)
  }
  p.begin()
  for (let x = GH.x0; x <= GH.x1; x++) {
    const t = ghTop(x)
    const n = ghTop(x + 1)
    for (let y = Math.min(t, n) - 2; y <= Math.max(t, n) + 1; y++) p.put(x, y, tone(WHITE, y < t ? 0.7 : 0))
  }
  for (let k = 0; k <= 6; k++) {
    const x = GH.x0 + k * 20
    for (let y = Math.round(ghTop(x)); y < G - 12; y++) {
      p.put(x, y, tone(WHITE, 0.6))
      p.put(x + 1, y, tone(WHITE, -0.25))
    }
  }
  for (const y of [GH.eave, GH.eave + 1]) for (let x = GH.x0; x <= GH.x1; x++) p.put(x, y, tone(WHITE, y === GH.eave ? 0.5 : -0.3))
  for (let x = GH.x0; x < GH.x1; x++) {
    const f = ((x - GH.x0) % 20) / 20
    p.put(x, GH.eave + 2 + Math.pow(Math.abs(f - 0.5) * 2, 2.4) * 7, tone(WHITE, 0.15))
  }
  p.end({ ink: 0.45, shadow: 0 })
  for (let x = GH.x0 + 24; x < GH.x1 - 20; x += 5) p.put(x, ghTop(x) - 3, tone(WHITE, 0.5))
  ball(p, GH.cx, GH.top - 3, 2, 3, AMBER, { gloss: 0.8 })
  // Zócalo de piedra con repisa y ventanillo de ventilación.
  wall(p, 2, G - 14, 130, G, 'stone', STONE, { size: 7, seed: 9, dirt: 0.4, dirtRamp: LEAF_D })
  p.begin()
  p.rect(0, G - 17, 132, 3, tone(STONE, 0.6))
  p.rect(0, G - 15, 132, 1, tone(STONE, -0.2))
  p.end({ ink: 0.55, shadow: 0.35 })
  p.life.push(
    motion('drip', 21, 76, 1, G - 96, '#dff8ff', { s: 2 }), motion('drip', 69, 76, 1, G - 116, '#dff8ff', { s: 5 }), motion('drip', 101, 76, 1, G - 116, '#dff8ff', { s: 8 }),
    motion('flit', 24, 46, 84, 26, '#ffb04a', { c2: '#fff4d0', s: 3 }), motion('flit', 40, 56, 60, 26, '#6ab8f0', { c2: '#ffffff', s: 7 }),
  )
}

function greenhouseLight(p: Painter): void {
  p.glow(66, 82, 62, 44, rgb('#ffeaa8'), 0.4)
  p.life.push(motion('glow', 66, 80, 120, 80, '#ffe9a8', { s: 6 }))
}

// ------------------------------------------------------------------ sala de incubación

const WIN = { x: 14, y: 60, w: 142, h: 53 } as const

function hall(p: Painter, on: boolean): void {
  const top = 50
  wall(p, 6, top, 186, G - 12, 'siding', CREAM, { size: 5, eave: 6, seed: 4 })
  for (const x of [7, 160, 184]) post(p, x, top, G - 12, 4, OAK, { kind: 'wood' })
  const { x: wx, y: wy, w: ww, h: wh } = WIN
  p.begin()
  p.rect(wx - 4, wy - 4, ww + 8, wh + 8, tone(OAK, 0))
  p.rect(wx - 4, wy - 4, ww + 8, 1, tone(OAK, 0.6))
  p.rect(wx - 4, wy - 4, 1, wh + 8, tone(OAK, 0.4))
  p.end()
  const air = on ? INDOOR : DAY_GLASS
  const tile = ramp('#7a90a4')
  p.area(wx, wy, wx + ww, wy + wh, (x, y) => {
    const v = (y - wy) / wh
    if (v > 0.86) return tone(tile, 0.3 - (v - 0.86) * 3 + ((x + y * 2) % 15 === 0 ? 0.25 : 0))
    if (v > 0.83) return tone(MEDIC, -0.5)
    return tone(air, 0.42 - v * 0.75 + ((x - wx) % 24 === 0 ? -0.35 : 0) + (y - wy < 3 ? 0.5 : 0))
  })
  // Raíl del techo con el brazo que gira los huevos y las luminarias.
  p.begin()
  p.rect(wx, wy + 1, ww, 2, tone(STEEL, 0.1))
  p.end({ ink: 0.4, shadow: 0 })
  for (const x of [30, 58, 134]) {
    p.begin()
    p.rect(x - 8, wy + 3, 17, 2, rgb('#fffbe0'))
    p.end({ ink: 0.45, shadow: 0 })
  }
  // Dos baldas de huevos en sus cunas, cada una con su piloto.
  for (const [y, n] of [[GROUND_Y - 43, 0], [GROUND_Y - 27, 1]] as const) {
    p.begin()
    p.rect(16, y, 52, 2, tone(PINE, 0.4))
    p.rect(16, y + 2, 52, 1, tone(PINE, -0.5))
    p.end({ ink: 0.55, shadow: 0.3 })
    if (n) for (let i = 0; i < 6; i++) {
      const x = 18 + i * 8
      p.begin()
      p.rect(x, y - 8, 5, 8, tone([TEAL, AMBER, PINK, GREEN, PURPLE, AQUA][i] ?? TEAL, 0.1))
      p.rect(x, y - 8, 1, 8, tone(GLASS, 0.9))
      p.rect(x + 1, y - 10, 3, 2, tone(WHITE, 0))
      p.end({ ink: 0.5, shadow: 0 })
    }
  }
  p.begin()
  p.rect(16, GROUND_Y - 24, 50, 14, tone(WHITE, -0.05))
  p.rect(16, GROUND_Y - 24, 50, 1, tone(WHITE, 0.7))
  for (const x of [32, 49]) p.rect(x, GROUND_Y - 23, 1, 13, tone(WHITE, -0.6))
  for (const x of [29, 46, 62]) p.rect(x, GROUND_Y - 19, 1, 4, tone(DARK_STEEL, 0))
  p.end({ ink: 0.55, shadow: 0.25 })
  // Pedestal de la incubadora con anillo de calor (el huevo se pinta por fotograma encima).
  const ex = LAB_EGG_X - 112
  p.begin()
  p.area(ex - 16, GROUND_Y - 21, ex + 17, GROUND_Y - 10, (x, y) => {
    const u = (x - ex) / 15.5
    const k = y - GROUND_Y + 21
    if (Math.abs(u) > (k < 3 ? 0.94 : 0.72 + k * 0.03)) return null
    if (k === 0) return tone(STEEL, 0.9)
    if (k === 2) return tone(AMBER, 0.5)
    return tone(DARK_STEEL, 0.4 - u * 0.7)
  })
  for (const [d, c] of [[-7, '#4adeb0'], [-4, '#ffcf5a'], [4, '#ff7a5a']] as const) p.rect(ex + d, GROUND_Y - 16, 2, 2, rgb(c))
  p.end()
  if (!on) p.glow(ex, GROUND_Y - 31, 18, 18, rgb('#ffcf7a'), 0.55)
  // Brazo robótico, recogido sobre la incubadora.
  p.begin()
  p.rect(ex + 18, wy + 2, 11, 5, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.5, shadow: 0.2 })
  bar(p, ex + 23, wy + 7, ex + 30, wy + 19, 4, WHITE)
  bar(p, ex + 30, wy + 19, ex + 18, wy + 26, 3, WHITE)
  for (const [x, y] of [[23, 7], [30, 19], [18, 26]] as const) ball(p, ex + x, wy + y, 2.6, 2.6, AMBER)
  for (const d of [-2, 2]) bar(p, ex + 17, wy + 27, ex + 14 + d, wy + 31, 1.2, DARK_STEEL, { ink: 0.4, shadow: 0 })
  // Puesto de control: mesa, dos monitores con las constantes y taburete.
  for (const [x, y, w, h] of [[119, 80, 17, 12], [138, 77, 16, 13]] as const) {
    p.begin()
    p.rect(x - 1, y - 1, w + 2, h + 2, tone(DARK_STEEL, 0.2))
    p.rect(x, y, w, h, rgb('#0e2a36'))
    for (let j = 2; j < h; j += 4) p.rect(x, y + j, w, 1, rgb('#164454'))
    p.rect(x + (w >> 1) - 1, y + h + 1, 3, 4, tone(DARK_STEEL, -0.2))
    p.end({ ink: 0.5, shadow: 0.15 })
    p.life.push(motion('scope', x + 1, y + 1, w - 2, h - 3, x < 130 ? '#5dffb0' : '#ffc85a', { s: x }))
  }
  p.begin()
  p.rect(116, GROUND_Y - 29, 40, 3, tone(WHITE, 0.4))
  p.rect(118, GROUND_Y - 26, 3, 16, tone(STEEL, 0))
  p.rect(150, GROUND_Y - 26, 3, 16, tone(STEEL, -0.2))
  p.rect(126, GROUND_Y - 26, 18, 9, tone(MEDIC, -0.2))
  p.rect(133, GROUND_Y - 23, 4, 1, tone(DARK_STEEL, 0))
  p.end({ ink: 0.55, shadow: 0.25 })
  // Montantes y reflejos del ventanal.
  for (const x of [wx + 53, wx + 97]) {
    p.rect(x, wy, 2, wh, tone(OAK, 0.2))
    p.rect(x + 1, wy, 1, wh, tone(OAK, -0.4))
  }
  for (let j = 0; j < wh; j++) for (const [o, w] of [[6, 6], [15, 2], [66, 4], [112, 7], [122, 2]] as const) {
    const x = wx + o + Math.round((wh - j) * 0.3)
    for (let i = 0; i < w; i++) if (x + i < wx + ww) p.put(x + i, wy + j, rgb('#ffffff'), 0.15)
  }
  // Paño de la derecha: extractor, farol y cuadro de avisos.
  p.begin()
  p.area(164, 60, 182, 78, (x, y) => {
    const d = Math.hypot(x - 172.5, y - 69)
    return d > 8.5 ? null : d > 6.8 ? tone(STEEL, 0.4 - (y - 60) * 0.05) : tone(DARK_STEEL, -0.8)
  })
  p.end()
  p.life.push(motion('fan', 172, 69, 6, 0, '#aab6c2', { c2: '#59667a', s: 1 }))
  board(p, 164, 84, 18, 15, OAK, PINE)
  for (const [x, y, c] of [[166, 86, CREAM], [173, 87, AMBER], [167, 92, AQUA], [174, 93, CREAM]] as const) p.rect(x, y, 5, 5, tone(c, 0.3))
  // Zócalo y jardinera corrida.
  wall(p, 4, G - 14, 188, G, 'stone', STONE, { size: 7, seed: 11, dirt: 0.4, dirtRamp: LEAF_D })
  p.begin()
  p.rect(10, G - 13, 148, 6, tone(OAK, 0.05))
  p.rect(10, G - 13, 148, 1, tone(OAK, 0.6))
  p.end()
  for (let i = 0; i < 13; i++) clump(p, 16 + i * 11.6, G - 14, 7, 4, i % 2 ? LEAF : FERN, i + 30, { leaf: 3, ragged: 0.7, dots: i % 3 ? PINK : AMBER, dotAmount: 0.18 })
  // Cubierta de teja con placas solares, chimenea y parabólica.
  wall(p, 26, 22, 38, 42, 'stone', STONE, { size: 5, seed: 13 })
  p.begin()
  p.rect(24, 20, 16, 3, tone(STONE, 0.5))
  p.end({ ink: 0.55, shadow: 0.3 })
  roof(p, 0, 191, 31, 51, 8, 'shingle', SHINGLE, { seed: 7 })
  for (const x of [58, 86, 114]) poly(p, [[x, 35], [x + 24, 35], [x + 21, 47], [x - 3, 47]], (a, b) => ((a - x + 3) % 8 === 0 || b === 41 ? tone(STEEL, 0.2) : tone(SOLAR, 0.2 + ((a + b) % 19 < 4 ? 0.7 : 0) - (b - 35) * 0.04)))
  post(p, 158, 17, 34, 2, STEEL)
  p.begin()
  p.area(149, 14, 166, 27, (x, y) => (Math.hypot((x - 157) / 8, (y - 20) / 6) < 1 && x - 157 < (y - 20) * 0.9 + 4 ? tone(WHITE, 0.6 - (x - 149) * 0.08) : null))
  p.end({ ink: 0.55, shadow: 0 })
  p.life.push(motion('smoke', 32, 18, 6, 16, '#ffffff', { c2: '#e4ecf4', s: 4 }), motion('beacon', 157, 12, 9, 9, '#ff5a4a', { c2: '#ffffff', s: 1 }))
}

function hallLight(p: Painter): void {
  p.glow(LAB_EGG_X - 112, GROUND_Y - 31, 24, 24, rgb('#ff9a4a'), 0.5)
  p.glow(WIN.x + WIN.w / 2, WIN.y + WIN.h * 0.55, 80, 36, rgb('#ffd890'), 0.42)
  p.life.push(motion('glow', WIN.x + WIN.w / 2, WIN.y + 24, 150, 70, '#ffd890', { s: 2 }))
}

// ------------------------------------------------------------------ torre de entrada

function portal(p: Painter, on: boolean): void {
  const cx = 35
  wall(p, 5, 44, 65, G, 'stone', STONE, { size: 9, eave: 7, seed: 15 })
  for (const x of [7, 63]) post(p, x, 44, G, 5, OAK, { kind: 'wood' })
  p.begin()
  p.rect(4, G - 4, 62, 5, tone(CONCRETE, 0))
  p.rect(4, G - 4, 62, 1, tone(CONCRETE, 0.7))
  p.end({ ink: 0.5, shadow: 0 })
  door(p, cx, G - 3, 34, 66, TEAL, { frame: OAK, double: true, kind: 'panel' })
  for (const x of [cx - 8, cx + 9]) {
    p.begin()
    p.area(x - 5, 70, x + 6, 82, (a, b) => {
      const d = Math.hypot(a - x, b - 76)
      return d > 5 ? null : d > 3.7 ? tone(WHITE, (x - a + 76 - b) * 0.12) : tone(on ? LIT : GLASS, 0.3 + ((a + b) % 5) * 0.1)
    })
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  for (const x of [cx - 4, cx + 3]) p.rect(x, 92, 2, 9, tone(AMBER, x < cx ? 0.5 : 0.1))
  // Chapitel con buhardilla y vidriera de la gota de ámbar.
  roof(p, 0, 70, 13, 46, 31, 'shingle', SHINGLE, { seed: 17 })
  poly(p, [[cx - 15, 46], [cx - 15, 36], [cx, 22], [cx + 15, 36], [cx + 15, 46]], (x, y) => tone(CREAM, 0.2 - (x - cx) * 0.02 + (y < 26 ? -0.4 : 0)))
  bar(p, cx - 18, 39, cx, 21, 3, PINE)
  bar(p, cx + 18, 39, cx, 21, 3, PINE)
  p.begin()
  p.area(cx - 9, 28, cx + 10, 46, (x, y) => {
    const d = Math.hypot(x - cx, y - 37)
    if (d > 8) return null
    if (d > 6.6) return tone(OAK, 0.3)
    const a = Math.floor(((Math.atan2(y - 37, x - cx) + Math.PI) / (Math.PI * 2)) * 8)
    return tone(on ? LIT : a % 2 ? AMBER : TEAL, 0.35 + (a % 3) * 0.14)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  emblem(p, cx, 38, 3)
  board(p, cx - 17, 47, 35, 12, OAK, AMBER)
  p.begin()
  p.area(cx - 6, 48, cx + 7, 58, (x, y) => {
    const v = (y - 53) / 4.8
    const u = (x - cx) / (3.5 + v * 0.7)
    return u * u + v * v > 1 ? null : tone(EGG, 0.4 - u * 0.5 - v * 0.3 - ((x * 3 + y * 5) % 7 === 0 ? 0.5 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  for (const x of [cx - 12, cx + 12]) p.rect(x - 1, 52, 3, 2, tone(AMBER, 0.6))
  post(p, cx, 4, 14, 1, AMBER)
  for (const x of [13, 57]) {
    p.begin()
    p.rect(x - 2, 72, 5, 7, on ? BULB : tone(GLASS, 0.6))
    p.rect(x - 3, 70, 7, 2, tone(DARK_STEEL, 0.3))
    p.rect(x - 3, 79, 7, 1, tone(DARK_STEEL, 0))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  clump(p, 5, 58, 7, 12, LEAF_D, 62, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.14 })
  clump(p, 65, 52, 6, 9, LEAF, 63, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.1 })
  for (const x of [8, 62]) topiary(p, x, G, 30, x, true)
  p.life.push(motion('crest', cx + 1, 4, 1, 8, '#ffffff', { s: 5 }))
}

function portalLight(p: Painter): void {
  for (const x of [13, 57]) p.glow(x, 75, 16, 18, WARM, 0.6)
  p.glow(35, 37, 16, 14, rgb('#ffcf6a'), 0.5)
  p.life.push(motion('glow', 13, 75, 34, 34, '#ffcf6a', { s: 1 }), motion('glow', 57, 75, 34, 34, '#ffcf6a', { s: 3 }))
}

// ------------------------------------------------------------------ rotonda de genética

function genetics(p: Painter, on: boolean): void {
  const cx = 63
  // Alas de panel blanco con ojos de vidrio y bancos de trabajo.
  wall(p, 4, 55, 122, G, 'panel', MEDIC, { size: 17, eave: 5, seed: 21 })
  p.begin()
  p.rect(4, G - 12, 118, 3, tone(TEAL, 0.2))
  p.rect(4, G - 12, 118, 1, tone(TEAL, 0.7))
  p.end({ ink: 0.4, shadow: 0 })
  for (const [x0, k] of [[9, 0], [97, 1]] as const) {
    p.begin()
    p.rect(x0 - 2, 62, 24, 50, tone(STEEL, 0.1))
    p.end({ ink: 0.55, shadow: 0.2 })
    p.area(x0, 64, x0 + 20, 110, (_x, y) => tone(on ? INDOOR : DAY_GLASS, 0.35 - (y - 64) * 0.016))
    p.begin()
    p.rect(x0, 95, 20, 2, tone(WHITE, 0.5))
    p.rect(x0, 97, 20, 13, tone(MEDIC, -0.25))
    p.rect(x0 + 10, 97, 1, 13, tone(MEDIC, -0.8))
    p.end({ ink: 0.5, shadow: 0.2 })
    if (k === 0) {
      // Microscopio binocular y gradilla de muestras.
      poly(p, [[x0 + 4, 95], [x0 + 4, 92], [x0 + 7, 91], [x0 + 6, 84], [x0 + 9, 78], [x0 + 12, 79], [x0 + 10, 85], [x0 + 10, 91], [x0 + 13, 92], [x0 + 13, 95]], DARK_STEEL, { l: 0.2 })
      p.rect(x0 + 8, 76, 3, 3, tone(WHITE, 0.4))
      for (let i = 0; i < 3; i++) p.rect(x0 + 14 + i * 2, 91, 1, 4, tone([AMBER, PINK, AQUA][i] ?? AMBER, 0.4))
    } else {
      // Secuenciador con su pantalla.
      p.begin()
      p.rect(x0 + 2, 78, 16, 17, tone(WHITE, 0.2))
      p.rect(x0 + 4, 80, 12, 8, rgb('#0e2a36'))
      p.rect(x0 + 4, 90, 5, 2, tone(TEAL, 0.4))
      p.end({ ink: 0.5, shadow: 0.2 })
      p.life.push(motion('scope', x0 + 5, 81, 10, 6, '#ff8ad0', { s: 3 }))
    }
    for (let j = 0; j < 46; j++) for (let i = 0; i < 4; i++) {
      const x = x0 + 3 + i + Math.round((46 - j) * 0.26)
      if (x < x0 + 20) p.put(x, 64 + j, FOAM, 0.2)
    }
  }
  // Rotonda de vidrio con la columna de la doble hélice.
  const hw = 29
  p.begin()
  p.area(cx - hw, 54, cx + hw + 1, G - 8, (x, y) => {
    const u = (x - cx) / hw
    const a = Math.asin(clamp(u, -1, 1))
    const k = ((a + Math.PI / 2) / Math.PI) * 7
    if (k - Math.floor(k) < 0.09 || Math.abs(u) > 0.985) return tone(WHITE, 0.5 - u * 0.7)
    if (y > G - 13) return tone(DARK_STEEL, 0.2 - u * 0.5)
    return tone(on ? ramp('#3f8fa0') : ramp('#5fa8b4'), -0.15 - Math.abs(u) * 0.5 + (Math.floor(k) === 1 ? 0.7 : Math.floor(k) === 5 ? 0.25 : 0) + (y - 54) * 0.004)
  })
  p.end({ ink: 0.5, shadow: 0.3 })
  p.glow(cx, 88, 22, 34, rgb('#8ffbe8'), 0.45)
  for (const [y, h, w] of [[G - 20, 9, 15], [57, 5, 13]] as const) {
    p.begin()
    p.area(cx - w, y, cx + w + 1, y + h, (x, yy) => tone(STEEL, 0.5 - ((x - cx) / w) * 0.6 + (yy === y ? 0.5 : 0) - (yy - y) * 0.06))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  for (const d of [-13, 13]) for (let y = 62; y < G - 20; y++) p.put(cx + d, y, FOAM, d < 0 ? 0.8 : 0.4)
  p.life.push(motion('helix', cx, 65, 9, G - 88, '#ffc24a', { c2: '#4ff0d0', s: 0 }))
  // Losa con cubierta ajardinada y lucernario.
  const q = new Painter(126, GAME_HEIGHT)
  dome(q, cx, 50, 24, 19, on ? LIT : GLASS, { ribs: 6, rings: 2, lit: on, frame: WHITE })
  p.over(q)
  p.begin()
  p.rect(0, 49, 126, 7, tone(WHITE, 0.2))
  p.rect(0, 49, 126, 1, tone(WHITE, 0.8))
  p.rect(0, 54, 126, 2, tone(WHITE, -0.55))
  p.end({ ink: 0.55, shadow: 0.45 })
  for (let i = 0; i < 10; i++) {
    const x = i < 5 ? 5 + i * 7.6 : 91 + (i - 5) * 7.8
    clump(p, x, 48, 6, 3.5, i % 3 ? LIME : LEAF, 90 + i, { leaf: 2, ragged: 0.8, dots: i % 2 ? YEL : PINK, dotAmount: 0.2 })
  }
  ball(p, cx, 30, 2, 2.4, AMBER, { gloss: 0.8 })
}

function geneticsLight(p: Painter): void {
  p.glow(63, 90, 40, 42, rgb('#7ffbe8'), 0.42)
  p.life.push(motion('glow', 63, 90, 96, 90, '#6ff0e0', { s: 4 }))
}

// ------------------------------------------------------------------ guardería

function nursery(p: Painter, on: boolean): void {
  // Medio muro trasero: por encima se asoma el público del paseo.
  wall(p, 6, 96, 126, G, 'log', PINE, { size: 7, seed: 31, l: -0.2 })
  p.begin()
  p.rect(4, 93, 124, 3, tone(PINE, 0.6))
  p.end({ ink: 0.55, shadow: 0.35 })
  // Rótulo con la huella y repisa con los biberones.
  for (const x of [26, 48]) cable(p, x, 62, x, 68, 0, [60, 44, 40])
  board(p, 22, 67, 31, 16, OAK, AMBER)
  for (const [dx, dy, r] of [[0, 2, 2.6], [-4, -2, 1.6], [0, -4, 1.7], [4, -2, 1.6]] as const) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (Math.hypot(i, j) < r) p.put(37 + dx + i, 76 + dy + j, tone(CREAM, 0.6))
  p.begin()
  p.rect(92, 104, 28, 2, tone(OAK, 0.6))
  p.end({ ink: 0.5, shadow: 0.3 })
  for (let i = 0; i < 4; i++) {
    p.begin()
    p.rect(94 + i * 6, 97, 4, 7, tone(CREAM, 0.5))
    p.rect(95 + i * 6, 95, 2, 2, tone([PINK, TEAL, AMBER, GREEN][i] ?? PINK, 0.2))
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Paja.
  p.begin()
  p.area(4, G - 9, 130, G + 6, (x, y) => (y < G - 6 + Math.sin(x * 0.13) * 2 ? null : tone(STRAW, 0.2 - (y - G + 6) * 0.05 + (p.noise(x * 1.7, y * 0.7, 3, 26) - 0.5) * 1.5)))
  p.end({ ink: 0.5, shadow: 0.2 })
  // Cascarón gigante para esconderse, comedero y pelota.
  p.begin()
  p.area(8, G - 34, 42, G - 1, (x, y) => {
    const u = (x - 25) / 16
    const v = (y - G + 14) / 20
    if (u * u + v * v > 1) return null
    const rim = G - 21 + ((x + 40) % 8 < 4 ? -((x + 40) % 4) : (x + 40) % 4 - 4)
    if (y < rim) return null
    return tone(EGG, 0.45 - u * 0.5 - v * 0.2 - (hash(x >> 2, y >> 2, 5) > 0.82 ? 0.55 : 0))
  })
  p.end()
  p.begin()
  p.area(84, G - 13, 116, G - 1, (x, y) => (Math.abs(x - 100) > 15 - (y - G + 13) * 0.35 ? null : tone(OAK, 0.3 - (y - G + 13) * 0.06)))
  p.end({ ink: 0.6, shadow: 0.3 })
  clump(p, 100, G - 14, 12, 4, LIME, 33, { leaf: 3, ragged: 0.8, dots: RED, dotAmount: 0.18 })
  // Pérgola: postes, viga y cubierta de paja con lámpara de cría.
  for (const x of [8, 66, 124]) post(p, x, 58, G - 2, 6, PINE, { kind: 'wood' })
  for (const [a, b] of [[8, 1], [66, 1], [66, -1], [124, -1]] as const) bar(p, a + b * 2, 74, a + b * 14, 61, 3, PINE)
  p.begin()
  p.rect(2, 57, 128, 5, tone(OAK, 0.2))
  p.rect(2, 57, 128, 1, tone(OAK, 0.7))
  p.end({ ink: 0.55, shadow: 0.3 })
  roof(p, 0, 129, 34, 58, 15, 'thatch', THATCH, { seed: 35 })
  for (const x of [24, 65, 106]) for (const d of [-1, 1]) bar(p, x, 32, x + d * 4, 40, 2, OAK, { ink: 0.5, shadow: 0 })
  cable(p, 92, 62, 92, 74, 0, [40, 36, 44])
  p.begin()
  p.area(84, 74, 101, 81, (x, y) => (Math.abs(x - 92) > 2 + (y - 74) ? null : tone(RED, 0.4 - (x - 92) * 0.09)))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.rect(89, 81, 7, 1, rgb('#fff2b0'))
  p.glow(92, 86, 20, 16, rgb('#ffb45a'), on ? 0.55 : 0.32)
  p.life.push(
    motion('glow', 92, 92, 60, 46, '#ffb45a', { s: 7 }),
    motion('chick', 44, G - 6, 66, 0, '#8fbf4a', { c2: '#f4e6a8', s: 1 }), motion('chick', 40, G - 3, 74, 0, '#e0924a', { c2: '#fff0c8', s: 4 }), motion('chick', 26, G, 88, 0, '#5fa8b8', { c2: '#f0f4d8', s: 8 }),
  )
}

function nurseryLight(p: Painter): void {
  p.glow(66, 92, 60, 34, WARM, 0.3)
}

/** Cerca baja de tablillas, a la altura de la rodilla. */
function pen(p: Painter, x0: number, x1: number): void {
  for (let x = x0; x < x1; x += 7) {
    p.begin()
    p.rect(x, G, 4, 11, tone(WHITE, 0.3))
    p.rect(x + 1, G - 1, 2, 1, tone(WHITE, 0.7))
    p.rect(x + 3, G, 1, 11, tone(WHITE, -0.4))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  p.begin()
  p.rect(x0 - 2, G + 2, x1 - x0 + 2, 2, tone(WHITE, 0.55))
  p.rect(x0 - 2, G + 7, x1 - x0 + 2, 2, tone(WHITE, 0.2))
  p.end({ ink: 0.45, shadow: 0.2 })
}
