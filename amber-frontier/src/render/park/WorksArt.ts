import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { AMBER, awning, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, door, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, STEEL, truss, wall, WHITE } from '../art/build'
import { fernBush } from '../art/flora'
import { clump, mass, rock } from '../art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type RGB, type Ramp } from '../art/Painter'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { emblem } from '../Crest'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { buoy, openSea } from './HarborArt'
import {
  backTrees, BONE, BULB, CLIFF, CORAL, CREAM, deck, EDGE, edged, EGG, FEET, FERN, FLAG, FOAM, GREEN, INDOOR, isLit, LEAF, LEAF_D, LIGHTS, paving, PINK, RED, STONE, streetLamp, TEAL, topiary, TURF, WARM, WATER, YEL,
} from './parkKit'
import { landDivider } from './LandArt'
import type { PlotBuilder, PlotSpec } from './PlotArt'
import { fan, lookOf, shade } from './people'

/**
 * (L4·71–72) Centro de I+D y Muelle de Suministros, a la escala del público (9 px por metro).
 *
 * El centro tiene una nave por rama —Infraestructura, Biotecnología y Campo— con cinco módulos de 4,4 m cada
 * una. Un módulo sin investigar está cerrado; el siguiente, en obras; el investigado abre la persiana y enseña
 * el invento funcionando, y muchos ponen además algo en el tejado. El tablero del vestíbulo lleva la cuenta.
 */
const BAY = 40
const WING = BAY * 5
/** Alto libre de un módulo (3,4 m). */
const OPEN = 31
const BRICK = ramp('#b8674a', 1, '#4a1c34', '#ffd8b0')
const PEARL = ramp('#e6ecec', 0.9, '#5a6f9a', '#ffffff')
const TIN = ramp('#7fa39a', 0.95, '#22394f', '#eafff6')
const PANEL = ramp('#2f5aa8', 1, '#101c50', '#bfe4ff')
const ICE = ramp('#9fe4f4', 0.9, '#2f6ab0', '#ffffff')
const HEAT = ramp('#f2783c', 1, '#6a1a30', '#ffe9a0')
const DAY_IN: RGB = [70, 96, 116]
const NIGHT_IN: RGB = [104, 70, 62]
const NAVY = ramp('#2f5f8c', 1, '#13224a', '#b8e4ff')
const HULL = ramp('#f4efe2', 0.9, '#5a6a90', '#ffffff')

type Bay = (p: Painter, x: number, B: number, on: boolean) => void

// ------------------------------------------------------------------ Centro de I+D

export function* rndSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 6, w - 6, seed + 5, Math.round(w / 40))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const X = Math.round((w - WING * 3 - 74) / 2)
  const hall = X + WING + 31
  const at = [X, X + WING + 62, X + WING * 2 + 74] as const
  const back = new Painter(w, GAME_HEIGHT)
  brickWorks(back, at[0], FEET, on, seed)
  yield
  glassVault(back, at[1], FEET, on, seed)
  yield
  fieldHangar(back, at[2], FEET, on, seed)
  yield
  for (let b = 0; b < 3; b++) {
    const have = count(s.tech, b)
    for (let i = 0; i < 5; i++) {
      const x = (at[b] ?? 0) + i * BAY
      const has = (s.tech & (1 << (b * 5 + i))) !== 0
      if (has) {
        inside(back, x, FEET, on)
        BAYS[b * 5 + i]?.(back, x, FEET, on)
        lintel(back, x, FEET, BRANCH[b] ?? TEAL, i, true)
      } else {
        shutter(back, x, FEET, b === 0 ? OAK : b === 1 ? PEARL : TIN)
        if (i === have) works(back, x, FEET, seed + i + b * 7)
        lintel(back, x, FEET, BRANCH[b] ?? TEAL, i, false)
      }
    }
    yield
  }
  vestibule(back, hall, FEET, on, s.tech)
  link(back, at[2] - 12, FEET, on)
  deck(back, 0, w, FEET)
  gradeLit(back, s.phase, LIGHTS)
  if (on) for (let b = 0; b < 3; b++) for (let i = 0; i < count(s.tech, b); i++) back.glow((at[b] ?? 0) + i * BAY + 20, FEET - 13, 24, 24, WARM, 0.28)
  back.life.push(motion('glow', hall, FEET - 44, 70, 60, on ? '#62e0ff' : '#c8f4ff', { s: 2, z: 0 }), motion('beacon', hall, FEET - 82, 14, 0, '#5affd0', { c2: '#ffffff', s: 1, z: 0 }))
  out.still(back, 0)
  yield
  const fore = new Painter(w, GAME_HEIGHT)
  paving(fore, 0, w, FLAG, { seed, mosaic: ramp('#e2b872', 0.8), joint: ramp('#9a8a90'), cx: hall })
  yield
  dronePad(fore, at[1] + 60, GROUND_Y + 8, on, (s.tech & 2) !== 0)
  prototypeBench(fore, at[2] + 66, GROUND_Y + 13)
  growBed(fore, at[0] + 92, GROUND_Y + 12, seed)
  gradeLit(fore, s.phase, LIGHTS)
  out.still(fore, 1)
  yield
  const front = edged(w)
  const G = GAME_HEIGHT - 3
  for (const [k, x] of [hall - 44, hall + 44, at[2] - 6, w - 14].entries()) streetLamp(front, EDGE + x, G, on, seed + k)
  topiary(front, EDGE + at[0] + 14, G, 40, seed + 5)
  topiary(front, EDGE + at[2] + 168, G, 40, seed + 6, true)
  fernBush(front, EDGE + w - 34, GAME_HEIGHT + 1, 11, FERN, seed + 8)
  clump(front, EDGE + 4, GAME_HEIGHT, 13, 7, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** Colores de rama, los mismos que en la tableta. */
const BRANCH: readonly Ramp[] = [AMBER, GREEN, NAVY]

function count(mask: number, b: number): number {
  let n = 0
  for (let i = 0; i < 5; i++) if (mask & (1 << (b * 5 + i))) n++
  return n
}

/** Infraestructura: nave de ladrillo con cubierta en diente de sierra y lucernarios al norte. */
function brickWorks(p: Painter, x: number, B: number, on: boolean, seed: number): void {
  wall(p, x - 3, B - 44, x + WING + 3, B, 'brick', BRICK, { size: 5, seed, eave: 3, dirt: 0.3 })
  for (let i = 0; i < 5; i++) {
    const a = x + i * BAY - 2
    poly(p, [[a, B - 43], [a, B - 57], [a + BAY + 3, B - 43]], (px, y) => (px < a + 3 ? tone(on ? LIT : GLASS, on ? 0.4 : 0.3 - (y - B + 57) * 0.05) : tone(DARK_STEEL, 0.5 - (px - a) * 0.012 + ((px - a) % 6 === 0 ? -0.4 : 0))))
  }
  p.begin()
  p.rect(x - 5, B - 44, WING + 10, 2, tone(STONE, 0.6))
  p.rect(x - 5, B - 42, WING + 10, 1, tone(STONE, -0.3))
  p.end({ ink: 0.5, shadow: 0.3 })
  // Bajantes entre módulos.
  for (let i = 0; i <= 5; i++) post(p, x + i * BAY, B - 42, B, 2, STONE)
}

/** Biotecnología: bóveda de cristal con costillas blancas, sobre un zócalo de paneles claros. */
function glassVault(p: Painter, x: number, B: number, on: boolean, seed: number): void {
  const mid = x + WING / 2
  const top = (px: number): number => B - 44 - 20 * Math.sqrt(Math.max(0, 1 - Math.pow((px - mid) / (WING / 2 + 4), 2)))
  const air = on ? ramp('#5a8a6a', 0.9, '#1a3a4a', '#fff4c0') : ramp('#a8e0d8', 0.9, '#2f7a84', '#ffffff')
  p.begin()
  p.area(x - 4, B - 66, x + WING + 5, B - 41, (px, y) => {
    const t = top(px)
    if (y < t) return null
    const u = (px - x) / WING
    if (y < t + 2 || (px - x) % 20 === 0 || (px - x) % 20 === 1) return tone(WHITE, 0.6 - u * 0.4)
    if ((y - B + 100) % 9 === 0) return tone(WHITE, 0.15)
    // Selva de invernadero al trasluz.
    const leaf = p.noise(px, y * 1.3, 6, seed) + (y - B + 66) / 40
    return leaf > 0.95 ? tone(on ? LEAF_D : LEAF, 0.1 + p.relief(px, y, 5, seed) * 0.6) : tone(air, 0.4 - u * 0.4 + ((px + y) % 37 < 6 ? 0.5 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  wall(p, x - 3, B - 42, x + WING + 3, B, 'panel', PEARL, { size: 10, seed, eave: 3 })
  p.rect(x - 3, B - 40, WING + 6, 1, tone(GREEN, 0.5))
}

/** Campo: hangar de chapa con cubierta curva de celosía y pasarela con baranda. */
function fieldHangar(p: Painter, x: number, B: number, on: boolean, seed: number): void {
  wall(p, x - 3, B - 44, x + WING + 3, B, 'sheet', TIN, { size: 4, seed, eave: 4 })
  p.begin()
  p.area(x - 6, B - 56, x + WING + 7, B - 42, (px, y) => {
    const u = ((px - x) / WING) * 2 - 1
    if (y < B - 44 - 11 * Math.sqrt(Math.max(0, 1 - u * u * 0.94))) return null
    return tone(TIN, 0.7 - (y - B + 56) * 0.06 - u * 0.25 + ((px - x + 60) % 10 === 0 ? -0.5 : (px - x + 60) % 10 === 1 ? 0.3 : 0))
  })
  p.end({ ink: 0.58, shadow: 0.35 })
  for (let i = 0; i <= 5; i++) post(p, x + i * BAY, B - 42, B, 3, DARK_STEEL, { bands: 9 })
  if (on) for (let i = 0; i < 5; i++) p.rect(x + i * BAY + 18, B - 41, 5, 2, BULB)
}

/** Dintel del módulo: número de escalón en puntos y piloto encendido si está investigado. */
function lintel(p: Painter, x: number, B: number, r: Ramp, tier: number, has: boolean): void {
  p.begin()
  p.rect(x + 3, B - 37, BAY - 5, 5, tone(has ? r : DARK_STEEL, 0.2))
  p.rect(x + 3, B - 37, BAY - 5, 1, tone(has ? r : DARK_STEEL, 0.75))
  p.end({ ink: 0.5, shadow: 0.3 })
  for (let k = 0; k <= tier; k++) p.rect(x + 6 + k * 4, B - 35, 2, 2, tone(CREAM, has ? 0.8 : -0.1))
  p.rect(x + BAY - 7, B - 35, 2, 2, has ? rgb('#8affb0') : tone(RED, -0.4))
}

/** Persiana echada, con su tirador. */
function shutter(p: Painter, x: number, B: number, r: Ramp): void {
  p.begin()
  p.area(x + 3, B - OPEN - 1, x + BAY - 2, B, (px, y) => tone(r, (y % 3 === 0 ? -0.5 : y % 3 === 1 ? 0.3 : 0) - 0.12 - (px - x) * 0.006))
  p.end({ ink: 0.5, shadow: 0.3 })
  p.rect(x + 17, B - 4, 7, 1, tone(DARK_STEEL, -0.4))
}

/** El siguiente módulo de la rama está en obras: andamio, lona, vallas y dos obreros. */
function works(p: Painter, x: number, B: number, seed: number): void {
  p.begin()
  p.area(x + 5, B - 30, x + 22, B - 3, (px, y) => (y > B - 5 + p.noise(px, 1, 3, seed) * 3 ? null : tone(TEAL, 0.25 + Math.sin(px * 0.9 + p.noise(px, y, 7, seed) * 3) * 0.3 - (y - B + 30) * 0.01)))
  p.end({ ink: 0.45, shadow: 0.2 })
  for (const d of [4, 20, 36]) post(p, x + d, B - 38, B, 1, AMBER)
  for (const y of [B - 13, B - 26]) {
    p.begin()
    p.rect(x + 2, y, 37, 2, tone(PINE, 0.5))
    p.end({ ink: 0.5, shadow: 0.3 })
  }
  bar(p, x + 4, B, x + 20, B - 13, 1, AMBER)
  bar(p, x + 36, B - 13, x + 20, B - 26, 1, AMBER)
  hardHat(p, x + 25, B - 13, seed)
  hardHat(p, x + 10, B - 26, seed + 3)
  for (let i = 0; i < 12; i++) p.rect(x + 23 + i, B - 6, 1, 3, tone(i % 4 < 2 ? AMBER : DARK_STEEL, i % 4 < 2 ? 0.4 : -0.6))
  p.life.push(motion('spark', x + 30, B - 18, 8, 9, '#ffe08a', { s: seed, z: 0 }))
}

function hardHat(p: Painter, x: number, y: number, seed: number): void {
  const l = lookOf(seed, 71)
  shade(p, x, y, 5, [92, 78, 70])
  p.rect(x, y - 13, 5, 6, tone(CORAL, 0.35))
  p.rect(x + 1, y - 11, 3, 1, tone(CREAM, 0.8))
  p.rect(x + 1, y - 16, 3, 3, tone(l.skin, 0.2))
  p.rect(x, y - 18, 5, 2, tone(YEL, 0.5))
}

/** Interior de un módulo abierto. */
function inside(p: Painter, x: number, B: number, on: boolean): void {
  p.area(x + 3, B - OPEN - 1, x + BAY - 2, B, (px, y) => {
    const v = (y - B + OPEN) / OPEN
    if (y >= B - 3) return tone(CONCRETE, 0.35 - (px % 9 === 0 ? 0.4 : 0))
    if (on) return tone(INDOOR, 0.45 - v * 0.7 - ((px - x) % 12 === 0 ? 0.25 : 0))
    return mix(DAY_IN, [150, 196, 206], 0.12 + (1 - v) * 0.5 + ((px - x) % 12 === 0 ? -0.1 : 0))
  })
  // Tubo de luz del techo y jambas.
  p.rect(x + 9, B - OPEN + 1, 22, 1, on ? BULB : tone(WHITE, 0.8))
  p.rect(x + 3, B - OPEN - 1, 1, OPEN + 1, tone(DARK_STEEL, 0.2))
  p.rect(x + BAY - 3, B - OPEN - 1, 1, OPEN + 1, tone(DARK_STEEL, -0.4))
}

const lab = (p: Painter, x: number, B: number, seed: number, on: boolean): void => shade(p, x, B - 1, seed, on ? NIGHT_IN : [44, 62, 84])

/** Vestíbulo: torre redonda de vidrio con el tablero de las quince tecnologías. */
function vestibule(p: Painter, x: number, B: number, on: boolean, tech: number): void {
  const R = 28
  const top = B - 66
  p.begin()
  p.area(x - R, top, x + R + 1, B, (px, y) => {
    const u = (px - x) / R
    const a = Math.asin(clamp(u, -1, 1)) / (Math.PI / 2)
    if (Math.abs(u) > 0.96 || Math.abs(a * 4 - Math.round(a * 4)) < 0.09) return tone(WHITE, 0.5 - u * 0.5)
    if ((y - top) % 20 < 2) return tone(WHITE, 0.25 - u * 0.4)
    return tone(on ? LIT : GLASS, on ? 0.35 - Math.abs(u) * 0.5 : 0.2 - u * 0.4 + (a > -0.62 && a < -0.44 ? 0.6 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.35 })
  // Tablero: una hilera por rama y una luz por tecnología.
  p.begin()
  p.rect(x - 19, B - 60, 39, 26, tone(DARK_STEEL, -0.5))
  p.rect(x - 18, B - 59, 37, 24, [16, 30, 46])
  p.end({ ink: 0.6, shadow: 0.3 })
  for (let b = 0; b < 3; b++) for (let i = 0; i < 5; i++) {
    const has = (tech & (1 << (b * 5 + i))) !== 0
    const px = x - 16 + i * 7
    const y = B - 56 + b * 7
    if (i < 4) p.rect(px + 4, y + 1, 3, 1, has ? tone(BRANCH[b] ?? AMBER, 0.3) : [52, 68, 86])
    p.rect(px, y, 4, 4, has ? (on ? BULB : tone(BRANCH[b] ?? AMBER, 0.75)) : [44, 58, 76])
    if (has) p.put(px + 1, y + 1, on ? rgb('#fffbe0') : [255, 255, 240])
  }
  door(p, x, B, 18, 19, TEAL, { frame: WHITE, double: true, glass: 0.8, lit: on })
  awning(p, x - 16, x + 16, B - 26, 5, AMBER, CREAM, { stripe: 6, flare: 3 })
  dome(p, x, top, R + 2, 12, on ? ramp('#c89a4a') : GLASS, { ribs: 7, rings: 2, frame: WHITE })
  p.begin()
  p.rect(x - R - 3, top - 2, R * 2 + 7, 4, tone(AMBER, 0.3))
  p.rect(x - R - 3, top - 2, R * 2 + 7, 1, tone(AMBER, 0.8))
  p.end({ ink: 0.55, shadow: 0.35 })
  post(p, x, B - 82, B - 77, 1, DARK_STEEL)
}

/** Pasillo acristalado entre dos naves. */
function link(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x + 1, B - 30, x + 12, B, (px, y) => (y < B - 27 || y > B - 6 ? tone(WHITE, 0.4 - (px - x) * 0.04) : tone(on ? LIT : GLASS, 0.2 + ((px + y) % 9 < 2 ? 0.5 : 0))))
  p.end({ ink: 0.5, shadow: 0.2 })
}

// ------------------------------------------------------------------ los quince inventos

/** Paneles solares del tejado, orientados al sol, e inversor con su contador. */
const solar: Bay = (p, x, B, on) => {
  for (const [dx, dy] of [[3, 0], [21, 6]] as const) {
    post(p, x + dx + 8, B - 62 + dy, B - 48 + dy * 0.4, 1, STEEL)
    p.begin()
    for (let j = 0; j < 10; j++) for (let i = 0; i < 17; i++) p.put(x + dx + i + (9 - j) * 0.6, B - 68 + dy + j, i % 6 === 0 || j === 0 || j === 5 ? tone(STEEL, 0.7) : tone(PANEL, 0.35 - j * 0.08 + ((i + j) % 9 < 2 ? 0.8 : 0)))
    p.end({ ink: 0.58, shadow: 0.2 })
  }
  for (const d of [8, 19]) {
    p.begin()
    p.rect(x + d, B - 24, 8, 20, tone(PEARL, 0.4))
    p.rect(x + d + 7, B - 24, 1, 20, tone(PEARL, -0.5))
    p.end({ ink: 0.5, shadow: 0.25 })
    for (let k = 0; k < 4; k++) p.rect(x + d + 2, B - 21 + k * 4, 4, 2, k < 3 ? rgb('#7affa0') : tone(DARK_STEEL, 0))
  }
  lab(p, x + 30, B, 4, on)
  p.life.push(motion('glint', x + 4, B - 66, 32, 12, '#ffffff', { s: 1, z: 0 }))
}

/** Drones alimentadores: percha de carga, sacos de pienso y dos drones de reparto sobre el tejado. */
const feeders: Bay = (p, x, B, on) => {
  p.begin()
  p.rect(x + 5, B - 61, 30, 3, tone(CONCRETE, 0.5))
  for (let i = 0; i < 30; i += 6) p.rect(x + 5 + i, B - 59, 3, 1, tone(AMBER, 0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const d of [9, 30]) post(p, x + d, B - 58, B - 46, 2, DARK_STEEL)
  for (const [i, c] of [CORAL, TURF, YEL].entries()) for (let k = 0; k < 3 - i; k++) {
    p.begin()
    p.rect(x + 6 + i * 7 + k * 3, B - 7 - k * 4, 8, 4, tone(c, 0.2))
    p.rect(x + 6 + i * 7 + k * 3, B - 7 - k * 4, 8, 1, tone(c, 0.7))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  lab(p, x + 29, B, 6, on)
  p.life.push(motion('drone', x - 34, B - 86, 104, 14, '#e8eef4', { c2: '#e0913c', s: 1.2, z: 0 }), motion('drone', x + 4, B - 78, 74, 8, '#5fc8b8', { c2: '#7fb04a', s: 4.1, z: 0 }))
}

/** Reciclaje de agua: dos depósitos con mirilla, tuberías y el agua que sale limpia. */
const recycler: Bay = (p, x, B) => {
  for (const [d, h] of [[10, 25], [23, 21]] as const) {
    p.begin()
    p.area(x + d - 6, B - 2 - h, x + d + 7, B - 2, (px, y) => {
      const u = (px - x - d) / 6.4
      if (Math.abs(u) > (y < B - h + 1 ? 0.75 : 1)) return null
      return Math.abs(u) < 0.42 && y > B - h + 3 && y < B - 6 ? tone(WATER, 0.6 - (y - B + h) * 0.03 + (y === B - h + 6 ? 0.6 : 0)) : tone(STEEL, 0.4 - u * 0.7)
    })
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  for (const [y, r] of [[B - 28, TEAL], [B - 5, NAVY]] as const) bar(p, x + 5, y, x + 35, y, 2, r)
  post(p, x + 34, B - 28, B - 8, 2, TEAL)
  p.rect(x + 31, B - 5, 6, 3, tone(WATER, 0.7))
  p.life.push(motion('bubbles', x + 10, B - 8, 5, 14, '#f2fdff', { s: 2, z: 0 }), motion('bubbles', x + 23, B - 8, 5, 11, '#f2fdff', { s: 5, z: 0 }), motion('drip', x + 34, B - 8, 2, 5, '#d8f6ff', { s: 1, z: 0 }))
}

/** Cerca inteligente: tramo de ensayo entre aisladores, con su arco eléctrico y el bastón de pruebas. */
const fenceLab: Bay = (p, x, B, on) => {
  for (const d of [8, 28]) {
    post(p, x + d, B - 25, B - 2, 3, DARK_STEEL, { cap: true })
    for (const h of [21, 15, 9]) p.rect(x + d - 2, B - h, 5, 2, tone(CORAL, 0.3))
  }
  for (const h of [20, 14, 8]) cable(p, x + 10, B - h, x + 27, B - h, 0.8, on ? rgb('#bff6ff') : tone(STEEL, 0.7))
  board(p, x + 13, B - 29, 11, 6, YEL, DARK_STEEL)
  p.line(x + 19, B - 28, x + 17, B - 26, 1, tone(DARK_STEEL, -0.8))
  p.line(x + 17, B - 26, x + 19, B - 25, 1, tone(DARK_STEEL, -0.8))
  lab(p, x + 32, B, 9, on)
  p.life.push(motion('zap', x + 18, B - 14, 6, 11, '#7fe8ff', { c2: '#5ab8ff', s: 1, z: 0 }))
}

/** Red geotérmica: turbina a la vista y torre de vapor de nueve metros sobre la cubierta. */
const geothermal: Bay = (p, x, B) => {
  p.begin()
  p.area(x + 8, B - 76, x + 33, B - 44, (px, y) => {
    const v = (y - B + 76) / 32
    const hw = 7.4 + Math.pow(Math.abs(v - 0.32), 1.6) * 11
    const u = (px - x - 20) / hw
    if (Math.abs(u) > 1) return null
    return tone(y < B - 74 ? DARK_STEEL : v > 0.12 && v < 0.24 ? HEAT : CONCRETE, 0.45 - u * 0.75 + p.relief(px, y, 6, 3) * 0.35)
  })
  p.end({ ink: 0.58, shadow: 0.3 })
  ball(p, x + 16, B - 13, 11, 10, STEEL, { gloss: 0.4 })
  ball(p, x + 16, B - 13, 6, 5.5, HEAT, { gloss: 0.4 })
  for (const h of [6, 20]) bar(p, x + 24, B - h, x + 37, B - h, 2.4, HEAT)
  p.rect(x + 8, B - 4, 17, 3, tone(DARK_STEEL, 0.1))
  p.life.push(
    motion('smoke', x + 16, B - 78, 9, 26, '#ffffff', { c2: '#dfe6f0', s: 1, z: 0 }), motion('smoke', x + 24, B - 78, 8, 22, '#ffffff', { c2: '#dfe6f0', s: 4, z: 0 }),
    motion('fan', x + 16, B - 13, 5, 5, '#ffe08a', { c2: '#ffffff', s: 2, z: 0 }), motion('glow', x + 16, B - 13, 34, 30, '#ff9a4a', { s: 3, z: 0 }),
  )
}

/** Cápsulas criogénicas: tres cilindros escarchados con su embrión y la niebla fría por el suelo. */
const cryo: Bay = (p, x, B) => {
  for (const [k, d] of [9, 20, 31].entries()) {
    p.begin()
    p.area(x + d - 5, B - 27, x + d + 5, B - 2, (px, y) => {
      const u = (px - x - d + 0.5) / 5
      if (y < B - 24 || y > B - 6) return tone(PEARL, 0.4 - u * 0.6)
      if (Math.abs(u) > 0.8) return tone(PEARL, 0.2 - u * 0.4)
      return tone(ICE, 0.45 - u * 0.4 + (p.noise(px, y, 3, k) > 0.7 ? 0.5 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.25 })
    ball(p, x + d, B - 14, 2.4, 3.4, k === 1 ? EGG : CORAL, { bare: true })
  }
  p.life.push(motion('smoke', x + 14, B - 3, 12, 8, '#ffffff', { c2: '#d8f4ff', s: 1, z: 0 }), motion('smoke', x + 27, B - 3, 12, 7, '#ffffff', { c2: '#d8f4ff', s: 3, z: 0 }), motion('twinkle', x + 8, B - 26, 24, 16, '#ffffff', { s: 4, z: 0 }))
}

/** Incubación térmica: nidal de huevos bajo tres lámparas de calor. */
const thermal: Bay = (p, x, B, on) => {
  mass(p, x + 5, x + 30, (px) => B - 8 + Math.abs(px - x - 17) * 0.14, B - 2, ramp('#c89a5a'), { relief: 3, seed: 4 })
  for (const [d, h] of [[10, 9], [17, 11], [24, 9]] as const) ball(p, x + d, B - h, 3.4, 4.4, EGG, { gloss: 0.4 })
  for (const d of [10, 17, 24]) {
    cable(p, x + d, B - 30, x + d, B - 23, 0, tone(DARK_STEEL, 0))
    poly(p, [[x + d - 1, B - 24], [x + d + 1, B - 24], [x + d + 4, B - 20], [x + d - 4, B - 20]], RED)
    p.rect(x + d - 2, B - 19, 5, 1, rgb('#ffe9a0'))
    p.life.push(motion('glow', x + d, B - 14, 16, 18, '#ff9a4a', { s: d, z: 0 }))
  }
  lab(p, x + 31, B, 12, on)
}

/** Biobanco: estantería de muestras por colores y el brazo que las ordena. */
const biobank: Bay = (p, x, B) => {
  for (let r = 0; r < 4; r++) {
    p.rect(x + 5, B - 24 + r * 6, 30, 1, tone(STEEL, 0.6))
    for (let i = 0; i < 10; i++) {
      const c = [TEAL, CORAL, PINK, YEL, GREEN][Math.floor(hash(i, r, 7) * 5)] ?? TEAL
      p.rect(x + 6 + i * 3, B - 28 + r * 6, 2, 4, tone(c, 0.45))
      p.rect(x + 6 + i * 3, B - 28 + r * 6, 2, 1, tone(WHITE, 0.7))
    }
  }
  bar(p, x + 5, B - 30, x + 35, B - 30, 1.4, DARK_STEEL)
  post(p, x + 24, B - 30, B - 14, 2, AMBER)
  p.begin()
  p.rect(x + 21, B - 14, 7, 3, tone(AMBER, 0.3))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.life.push(motion('twinkle', x + 6, B - 27, 28, 22, '#ffffff', { s: 8, z: 0 }))
}

/** Telemetría: pared de pantallas con las constantes y la antena parabólica en la bóveda. */
const telemetry: Bay = (p, x, B, on) => {
  post(p, x + 20, B - 74, B - 60, 3, STEEL)
  p.begin()
  for (let i = -11; i <= 11; i++) {
    const h = Math.round(6 * (1 - (i / 11.5) ** 2))
    for (let j = 0; j <= h; j++) p.put(x + 20 + i * 0.9 + j * 0.5, B - 78 - i * 0.5 + j, tone(WHITE, 0.6 - j * 0.12 - i * 0.02))
  }
  p.end({ ink: 0.6, shadow: 0.2 })
  bar(p, x + 21, B - 79, x + 28, B - 87, 1, DARK_STEEL)
  for (const [k, d] of [5, 20].entries()) for (const h of [28, 17]) {
    p.begin()
    p.rect(x + d, B - h, 14, 9, tone(DARK_STEEL, -0.3))
    p.rect(x + d + 1, B - h + 1, 12, 7, [14, 34, 48])
    p.end({ ink: 0.45, shadow: 0 })
    p.life.push(motion('scope', x + d + 1, B - h + 2, 12, 5, k === (h > 20 ? 0 : 1) ? '#7affc0' : '#ffd27a', { s: d + h, z: 0 }))
  }
  p.rect(x + 5, B - 6, 24, 2, tone(PEARL, 0.5))
  lab(p, x + 13, B, 14, on)
  p.life.push(motion('beacon', x + 28, B - 88, 12, 0, '#ff6a4a', { c2: '#ffe0b0', s: 5, z: 0 }))
}

/** Nidos activos: crianza con paja, bebedero y tres polluelos que corretean. */
const nests: Bay = (p, x, B) => {
  p.area(x + 4, B - 5, x + BAY - 3, B - 1, (px, y) => tone(ramp('#d8b468'), 0.4 + (p.noise(px * 2, y, 2, 5) - 0.5) * 1.1))
  mass(p, x + 6, x + 19, (px) => B - 9 + Math.abs(px - x - 12) * 0.2, B - 3, ramp('#a87a44'), { relief: 3, seed: 8 })
  for (const d of [10, 14]) ball(p, x + d, B - 9, 2.4, 3, EGG, { gloss: 0.3 })
  barrel(p, x + 32, B - 3, 6, 5, TEAL)
  clump(p, x + 7, B - 24, 7, 4, FERN, 6, { leaf: 3, ragged: 0.9 })
  clump(p, x + 32, B - 25, 7, 4, LEAF, 7, { leaf: 3, ragged: 0.9 })
  p.life.push(motion('chick', x + 9, B - 2, 22, 0, '#e8b04a', { c2: '#fff0c8', s: 2, z: 0 }), motion('chick', x + 9, B - 1, 20, 0, '#7fb86a', { c2: '#f0ffd8', s: 5, z: 0 }))
}

/** Cartografía aérea: mesa con el relieve de la isla proyectado y el dron cartógrafo en vuelo. */
const mapping: Bay = (p, x, B, on) => {
  p.begin()
  p.rect(x + 6, B - 9, 24, 3, tone(DARK_STEEL, 0.4))
  p.rect(x + 8, B - 6, 2, 5, tone(DARK_STEEL, 0))
  p.rect(x + 26, B - 6, 2, 5, tone(DARK_STEEL, 0))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (let i = 0; i < 22; i++) {
    const h = Math.round(2 + p.noise(i, 3, 5, 9) * 9 * Math.sin((i / 21) * Math.PI))
    for (let j = 0; j < h; j++) p.put(x + 7 + i, B - 10 - j, tone(ICE, 0.1 + j * 0.09), j % 2 ? 0.75 : 1)
  }
  p.begin()
  p.rect(x + 7, B - 30, 21, 11, tone(CREAM, 0.3))
  p.end({ ink: 0.45, shadow: 0.15 })
  p.area(x + 8, B - 29, x + 27, B - 20, (px, y) => (p.noise(px, y, 4, 12) > 0.5 ? tone(GREEN, 0.3) : tone(WATER, 0.6)))
  lab(p, x + 31, B, 17, on)
  p.life.push(motion('drone', x - 10, B - 82, 90, 16, '#f0b84a', { c2: '#59667a', s: 2.6, z: 0 }))
}

/** Depósito avanzado: estanterías de carga hasta el techo y una carretilla. */
const depot: Bay = (p, x, B) => {
  for (const d of [4, 21, 36]) p.rect(x + d, B - 29, 1, 28, tone(CORAL, 0.2))
  for (const [r, y] of [B - 2, B - 11, B - 20].entries()) {
    p.rect(x + 4, y, 33, 1, tone(CORAL, 0.5))
    for (let i = 0; i < 4; i++) if (hash(i, r, 21) > 0.12) crate(p, x + 5 + i * 8, y, 7, 6 + Math.round(hash(i, r, 4) * 2), [PINE, TEAL, AMBER, STONE][(i + r) % 4], i + r)
  }
}

/** Balística sedante: galería de tiro con diana, trazadoras y dardos en su bandeja. */
const ballistics: Bay = (p, x, B, on) => {
  for (const [r, c] of [[7, WHITE], [5, RED], [3, WHITE], [1.4, RED]] as const) ball(p, x + 30, B - 14, r * 0.55, r, c, { bare: true })
  post(p, x + 30, B - 6, B - 1, 2, OAK)
  p.begin()
  p.rect(x + 5, B - 10, 12, 2, tone(PINE, 0.5))
  p.rect(x + 6, B - 8, 1, 7, tone(PINE, 0))
  p.rect(x + 15, B - 8, 1, 7, tone(PINE, -0.3))
  p.end({ ink: 0.5, shadow: 0.2 })
  lab(p, x + 6, B, 21, on)
  p.begin()
  p.rect(x + 10, B - 14, 9, 2, tone(DARK_STEEL, 0.2))
  p.end({ ink: 0.5, shadow: 0 })
  for (const d of [24, 27]) p.rect(x + d, B - 27, 9, 3, tone(d === 24 ? TEAL : AMBER, 0.4))
  p.life.push(motion('ember', x + 21, B - 14, 12, 3, '#5affc0', { s: 3, z: 0 }))
}

/** Medicina de campo: camilla, gotero y botiquín con la cruz verde. */
const medic: Bay = (p, x, B, on) => {
  p.area(x + 4, B - 30, x + BAY - 3, B - 3, (px, y) => (y < B - 12 + Math.sin(px * 0.8) && (px < x + 12 || px > x + 30) ? tone(WHITE, 0.4 + Math.sin(px * 1.4) * 0.35) : null))
  p.begin()
  p.rect(x + 11, B - 9, 19, 3, tone(WHITE, 0.6))
  p.rect(x + 11, B - 11, 5, 2, tone(ICE, 0.6))
  p.rect(x + 16, B - 10, 14, 1, tone(GREEN, 0.4))
  p.rect(x + 13, B - 6, 1, 5, tone(STEEL, 0.2))
  p.rect(x + 27, B - 6, 1, 5, tone(STEEL, 0))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.begin()
  p.rect(x + 15, B - 28, 11, 11, tone(WHITE, 0.6))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.rect(x + 19, B - 26, 3, 7, tone(GREEN, 0.2))
  p.rect(x + 17, B - 24, 7, 3, tone(GREEN, 0.2))
  lab(p, x + 31, B, 24, on)
  p.life.push(motion('glow', x + 20, B - 22, 22, 22, '#7affb0', { s: 6, z: 0 }))
}

/** Transporte aéreo: plataforma de cubierta con el helicóptero de carga (10 m) y su eslinga. */
const airlift: Bay = (p, x, B, on) => {
  for (const d of [-18, 6, 30]) truss(p, x + d, B - 56, x + d, B - 46, 3, 3, DARK_STEEL, 5)
  p.begin()
  p.rect(x - 28, B - 59, 66, 3, tone(CONCRETE, 0.5))
  for (let i = 0; i < 66; i += 7) p.rect(x - 28 + i, B - 57, 4, 1, tone(AMBER, 0.4))
  p.end({ ink: 0.55, shadow: 0.35 })
  const y = B - 70
  bar(p, x - 16, B - 61, x + 12, B - 61, 1.3, DARK_STEEL)
  for (const d of [-9, 5]) bar(p, x + d, B - 61, x + d + 1, y + 5, 1.1, DARK_STEEL, { ink: 0.4, shadow: 0 })
  poly(p, [[x + 8, y - 4], [x + 36, y - 6], [x + 37, y - 4], [x + 8, y + 3]], NAVY)
  poly(p, [[x + 32, y - 5], [x + 37, y - 14], [x + 41, y - 14], [x + 38, y - 4]], CORAL)
  ball(p, x - 3, y, 16, 8.4, NAVY, { gloss: 0.4 })
  p.begin()
  p.area(x - 19, y - 7, x - 5, y + 4, (px, yy) => (Math.hypot((px - x + 3) / 15.6, (yy - y) / 7.6) > 1 || px > x - 7 + (yy - y) * 0.3 ? null : tone(on ? LIT : GLASS, 0.35 - (yy - y) * 0.05 + ((px + yy) % 9 < 2 ? 0.5 : 0))))
  p.end({ ink: 0.5, shadow: 0 })
  p.rect(x - 4, y - 5, 8, 6, tone(WHITE, 0.4))
  p.rect(x - 2, y - 3, 4, 2, tone(CORAL, 0.3))
  post(p, x - 2, y - 13, y - 8, 2, STEEL)
  // Taller: motor en su bancada y mecánico.
  ball(p, x + 14, B - 12, 8, 5, STEEL, { gloss: 0.5 })
  p.rect(x + 7, B - 6, 15, 2, tone(CORAL, 0.2))
  for (const d of [8, 19]) p.rect(x + d, B - 4, 2, 3, tone(CORAL, -0.3))
  hardHat(p, x + 27, B - 1, 9)
  p.life.push(motion('rotor', x - 2, y - 14, 33, 0, '#4a5870', { c2: '#8a9ab0', s: 0, z: 0 }))
}

const BAYS: readonly Bay[] = [solar, feeders, recycler, fenceLab, geothermal, cryo, thermal, biobank, telemetry, nests, mapping, depot, ballistics, medic, airlift]

// ------------------------------------------------------------------ primer plano del centro (35 px por metro)

/** Pista de drones: disco pintado y, con los Drones Alimentadores, un dron de reparto de 1,6 m posado. */
function dronePad(p: Painter, x: number, B: number, on: boolean, drone: boolean): void {
  p.begin()
  p.area(x - 52, B - 14, x + 53, B + 2, (px, y) => {
    const u = Math.hypot((px - x) / 52, (y - B + 6) / 7.6)
    if (u > 1) return null
    return tone(u > 0.86 ? AMBER : u > 0.5 && u < 0.6 ? CREAM : DARK_STEEL, u > 0.86 ? (Math.floor(Math.atan2(y - B + 6, (px - x) / 7) * 6) % 2 ? 0.3 : -0.7) : 0.15 - (px - x) * 0.004)
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  for (const d of [-47, 47]) p.rect(x + d - 1, B - 7, 3, 3, on ? BULB : tone(TEAL, 0.6))
  if (!drone) return
  const y = B - 22
  for (const d of [-13, 13]) bar(p, x + d * 0.7, y + 2, x + d, B - 7, 1.8, DARK_STEEL)
  crateSmall(p, x - 9, B - 8)
  for (const d of [-1, 1] as const) {
    bar(p, x + d * 6, y, x + d * 26, y - 5, 2.4, PEARL)
    post(p, x + d * 26, y - 10, y - 3, 4, DARK_STEEL, { cap: true })
    p.begin()
    p.area(x + d * 26 - 15, y - 13, x + d * 26 + 16, y - 10, (px, yy) => tone(DARK_STEEL, yy === y - 13 ? 0.6 : -0.1 - Math.abs(px - x - d * 26) * 0.02))
    p.end({ ink: 0.55, shadow: 0 })
  }
  ball(p, x, y - 1, 13, 7, PEARL, { gloss: 0.5 })
  p.begin()
  p.rect(x - 8, y - 1, 9, 4, tone(DARK_STEEL, -0.5))
  p.rect(x - 6, y, 3, 2, rgb('#5ae0ff'))
  p.end({ ink: 0.4, shadow: 0 })
  p.rect(x + 3, y - 4, 7, 2, tone(AMBER, 0.4))
  if (on) p.life.push(motion('glow', x, y, 60, 40, '#7fe4ff', { s: 3 }))
}

function crateSmall(p: Painter, x: number, B: number): void {
  crate(p, x, B, 18, 10, PINE, 5)
}

/** Banco de prototipos al aire libre: tablero de roble, plano, collar de telemetría, lupa y taladro. */
function prototypeBench(p: Painter, x: number, B: number): void {
  for (const d of [4, 66]) post(p, x + d, B - 28, B, 4, OAK, { kind: 'wood' })
  bar(p, x + 5, B - 9, x + 66, B - 9, 2.4, OAK)
  p.begin()
  p.area(x - 2, B - 32, x + 74, B - 27, (px, y) => tone(PINE, (y === B - 32 ? 0.75 : 0.1) + (p.noise(px * 0.5, y, 4, 2) - 0.5) * 0.5))
  p.end({ ink: 0.58, shadow: 0.35 })
  // Plano azul enrollado por una punta, collar con antena y maletín abierto.
  poly(p, [[x + 3, B - 33], [x + 7, B - 37], [x + 27, B - 37], [x + 25, B - 33]], (px, y) => tone(PANEL, (px + y * 2) % 7 === 0 ? 0.9 : 0.35))
  p.begin()
  p.area(x + 30, B - 45, x + 45, B - 32, (px, y) => {
    const d = Math.hypot((px - x - 37) / 7, (y - B + 38) / 5.6)
    return d > 1 || d < 0.62 ? null : tone(y > B - 36 ? CORAL : OAK, 0.4 - (px - x - 37) * 0.05)
  })
  p.rect(x + 36, B - 48, 1, 5, tone(DARK_STEEL, 0.3))
  p.rect(x + 35, B - 50, 3, 2, rgb('#7affa0'))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.begin()
  p.rect(x + 50, B - 41, 20, 9, tone(TEAL, 0.2))
  p.rect(x + 50, B - 41, 20, 2, tone(TEAL, 0.7))
  p.rect(x + 57, B - 43, 6, 2, tone(DARK_STEEL, 0))
  p.rect(x + 58, B - 37, 4, 2, tone(AMBER, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
  // Caja de herramientas en el travesaño.
  p.begin()
  p.rect(x + 20, B - 19, 26, 10, tone(RED, 0.15))
  p.rect(x + 20, B - 19, 26, 2, tone(RED, 0.7))
  p.end({ ink: 0.55, shadow: 0.25 })
  p.life.push(motion('beacon', x + 36, B - 49, 16, 0, '#7affa0', { c2: '#ffffff', s: 2 }))
}

/** Bancal de ensayo: helechos en hidroponía, con el agua a la vista. */
function growBed(p: Painter, x: number, B: number, seed: number): void {
  for (let i = 0; i < 5; i++) fernBush(p, x + 12 + i * 14, B - 13, 9 + (i % 2) * 3, i % 2 ? FERN : LEAF, seed + i)
  p.begin()
  p.area(x + 3, B - 15, x + 78, B - 1, (px, y) => (y < B - 13 ? tone(WHITE, 0.7) : y > B - 9 && y < B - 5 && px > x + 9 && px < x + 72 ? tone(WATER, 0.5 + ((px + y) % 11 < 2 ? 0.4 : 0)) : tone(PEARL, 0.25 - (px - x) * 0.004)))
  p.end({ ink: 0.55, shadow: 0.35 })
  p.life.push(motion('bubbles', x + 40, B - 5, 56, 5, '#ffffff', { s: seed }))
}

// ------------------------------------------------------------------ Muelle de Suministros

/**
 * El barco (24 m) atraca detrás del muelle con lo que ofrece a la vista; cuando se han hecho los tres trueques,
 * zarpa: queda el amarre vacío y su silueta cruzando el horizonte hasta el bloque siguiente.
 */
export function* wharfSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const sea = new Painter(w, GAME_HEIGHT)
  openSea(sea, -20, w, FEET, seed + 1)
  gradePhase(sea, s.phase)
  sea.life.push(motion('glint', 10, FEET - 15, w - 20, 12, '#f4feff', { s: seed, z: 0 }), motion('bird', 20, 36, w - 60, 12, '#ffffff', { s: 7, z: 0 }))
  if (!s.docked) sea.life.push(motion('ship', 0, FEET - 13, w, 0, '#5f86a8', { c2: '#e0673c', s: 3, z: 0 }))
  out.still(sea, 0)
  yield
  if (s.docked) {
    const ship = new Painter(w, GAME_HEIGHT)
    supplyShip(ship, 172, FEET - 2, on)
    gradeLit(ship, s.phase, LIGHTS)
    if (on) ship.life.push(motion('glow', 356, FEET - 40, 60, 34, '#ffe9a8', { s: 2, z: 0 }), motion('glow', 190, FEET - 26, 30, 26, '#ff9a6a', { s: 5, z: 0 }))
    ship.life.push(motion('smoke', 367, FEET - 68, 7, 20, '#ffffff', { c2: '#c8d0dc', s: 1, z: 0 }), motion('flag', 377, FEET - 62, 13, 6, '#f2a72c', { c2: '#c8641c', s: 4, z: 0 }))
    out.swing(ship, 0, FEET - 2, 0.8, seed + 3)
    out.add(...ship.life)
    yield
  }
  const back = new Painter(w, GAME_HEIGHT)
  customsHouse(back, 8, FEET, on, s.docked)
  portalCrane(back, 404, FEET, on)
  yield
  containers(back, 434, FEET, seed)
  for (const d of [162, 210, 330, 384]) mooring(back, d, FEET)
  deck(back, 0, w, FEET)
  gradeLit(back, s.phase, LIGHTS)
  back.life.push(motion('beacon', 404, FEET - 72, 14, 0, '#ff5a3c', { c2: '#ffe0b0', s: 2, z: 0 }))
  if (on) back.life.push(motion('glow', 40, FEET - 14, 80, 36, '#ffcf7a', { s: 3, z: 0 }), motion('glow', 414, FEET - 52, 50, 34, '#ffe9a8', { s: 2, z: 0 }))
  out.still(back, 0)
  // Carga colgada del gancho: se balancea desde la pluma.
  const load = new Painter(w, GAME_HEIGHT)
  hookLoad(load, 322, FEET, s.docked)
  gradePhase(load, s.phase)
  out.swing(load, 0, FEET - 60, 2.2, seed + 6)
  yield
  const truck = new Painter(w, GAME_HEIGHT)
  caravan(truck, 86, FEET, on)
  gradeLit(truck, s.phase, LIGHTS)
  if (on) truck.life.push(motion('glow', 85, FEET - 5, 34, 18, '#ffe9a8', { s: 4, z: 0 }))
  out.still(truck, 0)
  yield
  quay(out, s, on)
  yield
  const front = edged(w)
  for (const [k, x] of [80, 166, 396].entries()) streetLamp(front, EDGE + x, GAME_HEIGHT - 3, on, seed + k)
  for (const [dx, ww, h] of [[4, 17, 15], [30, 13, 10], [54, 8, 6]] as const) rock(front, EDGE + w - dx, GAME_HEIGHT + 1, ww, h, CLIFF, seed + dx, { facet: 6, cap: dx === 4 ? LEAF : undefined })
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** Barco de suministros: casco azul y blanco, bodega con contenedores y puente a popa. */
function supplyShip(p: Painter, x: number, B: number, on: boolean): void {
  const L = 216
  // Contenedores y mercancía a la vista: madera, piedra, fósiles y ámbar.
  for (const [i, r] of [TEAL, CORAL, AMBER, NAVY, GREEN].entries()) for (let k = 0; k < (i === 2 ? 1 : 2); k++) {
    const a = x + 34 + i * 25
    p.begin()
    p.area(a, B - 26 - k * 10, a + 24, B - 16 - k * 10, (px, y) => tone((k ? [CORAL, NAVY, TEAL, AMBER, RED][i] : r) ?? r, (y === B - 26 - k * 10 ? 0.7 : 0.1) + ((px - a) % 4 === 0 ? -0.4 : 0.1) - (px - a) * 0.008))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  // Troncos y sacos sobre el contenedor bajo del centro.
  for (const [d, h] of [[4, 29], [10, 29], [16, 29], [7, 33], [13, 33]] as const) ball(p, x + 85 + d, B - h, 2.6, 2.6, PINE, { bare: true, tex: (_, __, dx, dy) => (Math.hypot(dx, dy) < 0.45 ? 0.6 : 0) })
  // Puente: tres cubiertas, chimenea y mástil con radar.
  wall(p, x + 164, B - 34, x + 204, B - 14, 'panel', HULL, { size: 8, seed: 2 })
  wall(p, x + 168, B - 47, x + 200, B - 34, 'panel', HULL, { size: 8, seed: 3 })
  p.begin()
  p.area(x + 165, B - 45, x + 199, B - 38, (px, y) => ((px - x) % 6 === 0 ? tone(WHITE, 0.4) : tone(on ? LIT : GLASS, 0.45 - (y - B + 45) * 0.07)))
  p.end({ ink: 0.5, shadow: 0 })
  for (const d of [170, 180, 190]) pane(p, x + d, B - 29, 6, 6, { lit: on, frame: WHITE })
  rail(p, x + 162, x + 205, B - 34, 4, WHITE, 5, { ink: 0.35, shadow: 0 })
  p.begin()
  p.rect(x + 164, B - 49, 40, 2, tone(NAVY, 0.4))
  p.end({ ink: 0.5, shadow: 0.25 })
  p.begin()
  p.area(x + 190, B - 63, x + 200, B - 49, (px, y) => tone(y < B - 59 ? DARK_STEEL : y < B - 54 ? AMBER : NAVY, 0.4 - (px - x - 190) * 0.1))
  p.end({ ink: 0.55, shadow: 0.2 })
  post(p, x + 176, B - 64, B - 49, 1, STEEL)
  p.rect(x + 171, B - 62, 11, 1, tone(STEEL, 0.5))
  post(p, x + 204, B - 62, B - 34, 1, STEEL)
  // Casco con amura lanzada, obra viva roja y nombre en puntos.
  p.begin()
  p.area(x - 6, B - 24, x + L, B + 1, (px, y) => {
    const k = px - x
    const v = (y - B + 17) / 17
    const bow = -5 + Math.pow(clamp(v, 0, 1), 0.8) * 13
    if (k < bow || k > L - 5 - clamp(v, 0, 1) * 4) return null
    if (y < B - 17 + (k < 28 ? -((28 - k) / 34) * 7 : 0)) return null
    const r = v > 0.76 ? RED : v > 0.6 && v < 0.68 ? AMBER : v < 0.12 ? HULL : NAVY
    return tone(r, 0.4 - v * 0.55 + (k < bow + 3 ? 0.35 : 0) + ((k + 60) % 24 === 0 ? -0.2 : 0))
  })
  p.end({ ink: 0.6, shadow: 0 })
  emblem(p, x + 24, B - 11, 3.4)
  for (let i = 0; i < 12; i++) p.rect(x + 36 + i * 4, B - 12, hash(i, 5) > 0.4 ? 3 : 2, 2, tone(CREAM, 0.7))
  for (const d of [118, 130, 142, 154]) ball(p, x + d, B - 10, 2.4, 2.4, on ? LIT : GLASS, { gloss: 0.4 })
  rail(p, x + 2, x + 30, B - 19, 5, WHITE, 6, { ink: 0.35, shadow: 0 })
  // Tripulante en la proa.
  fan(p, x + 14, B - 17, lookOf(4, 33), false)
}

/** Aduana del muelle: caseta de madera azul con la pizarra de los tres trueques y el toldo. */
function customsHouse(p: Painter, x: number, B: number, on: boolean, docked: boolean): void {
  wall(p, x, B - 30, x + 66, B, 'siding', TEAL, { size: 4, eave: 4, seed: 3 })
  wall(p, x - 1, B - 4, x + 67, B + 1, 'stone', STONE, { size: 5, seed: 5 })
  roof(p, x - 5, x + 71, B - 47, B - 29, 12, 'shingle', CORAL, { seed: 6 })
  door(p, x + 13, B, 11, 19, CREAM, { frame: WHITE, glass: 0.5, lit: on })
  pane(p, x + 25, B - 22, 11, 9, { lit: on, frame: WHITE, cols: 2, sill: true })
  // Pizarra: tres intercambios con su flecha; se apaga cuando el barco se ha ido.
  p.begin()
  p.rect(x + 40, B - 25, 23, 19, tone(OAK, 0.2))
  p.rect(x + 42, B - 23, 19, 15, docked ? [34, 58, 60] : [52, 56, 66])
  p.end({ ink: 0.55, shadow: 0.25 })
  for (const [i, [a, b]] of ([[PINE, STONE], [BONE, AMBER], [YEL, TEAL]] as const).entries()) {
    const y = B - 21 + i * 5
    p.rect(x + 44, y, 3, 3, tone(docked ? a : DARK_STEEL, 0.4))
    p.rect(x + 49, y + 1, 5, 1, tone(CREAM, docked ? 0.6 : -0.6))
    p.rect(x + 52, y, 1, 3, tone(CREAM, docked ? 0.6 : -0.6))
    p.rect(x + 56, y, 3, 3, tone(docked ? b : DARK_STEEL, 0.4))
  }
  board(p, x + 22, B - 42, 24, 8, NAVY, CREAM)
  emblem(p, x + 34, B - 38, 2.6)
  post(p, x + 62, B - 58, B - 40, 1, STEEL)
  p.life.push(motion('flag', x + 63, B - 58, 12, 6, '#f2a72c', { c2: '#c8641c', s: 2, z: 0 }))
}

/** Grúa de pórtico: cuatro patas en celosía, cabina con gruista y pluma sobre el barco. */
function portalCrane(p: Painter, x: number, B: number, on: boolean): void {
  for (const d of [-16, 16]) truss(p, x + d * 0.6, B - 46, x + d, B, 4, 6, AMBER, 7)
  p.begin()
  p.rect(x - 14, B - 48, 29, 4, tone(AMBER, 0.3))
  p.rect(x - 14, B - 48, 29, 1, tone(AMBER, 0.8))
  p.end({ ink: 0.55, shadow: 0.35 })
  truss(p, x, B - 70, x, B - 48, 5, 6, AMBER, 6)
  truss(p, x + 28, B - 61, x - 92, B - 61, 5, 4, AMBER, 7)
  cable(p, x, B - 71, x - 90, B - 63, 0, tone(DARK_STEEL, 0.1))
  cable(p, x, B - 71, x + 26, B - 63, 0, tone(DARK_STEEL, 0.1))
  // Contrapeso y cabina.
  p.begin()
  p.rect(x + 21, B - 60, 10, 9, tone(CONCRETE, 0.1))
  p.rect(x + 21, B - 60, 10, 2, tone(CONCRETE, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.begin()
  p.area(x + 5, B - 58, x + 17, B - 47, (px, y) => (y < B - 56 || y > B - 50 || px === x + 5 || px === x + 16 ? tone(WHITE, 0.3) : tone(on ? LIT : GLASS, 0.3)))
  p.end({ ink: 0.55, shadow: 0.2 })
  shade(p, x + 9, B - 44, 9, on ? NIGHT_IN : DAY_IN)
  p.rect(x + 5, B - 50, 12, 3, tone(WHITE, 0.2))
  for (const d of [-20, 12]) p.rect(x + d, B - 3, 9, 3, tone(DARK_STEEL, 0.1))
}

/** Lo que cuelga del gancho: una red con troncos o, sin barco, solo el gancho. */
function hookLoad(p: Painter, x: number, B: number, docked: boolean): void {
  cable(p, x, B - 59, x, B - (docked ? 47 : 40), 0, tone(DARK_STEEL, 0))
  if (!docked) {
    p.begin()
    p.rect(x - 1, B - 41, 3, 4, tone(AMBER, 0.3))
    p.rect(x + 1, B - 38, 2, 3, tone(DARK_STEEL, 0.2))
    p.end({ ink: 0.55, shadow: 0 })
    return
  }
  for (const d of [-10, 10]) cable(p, x, B - 47, x + d, B - 41, 0, tone(DARK_STEEL, 0))
  p.begin()
  p.area(x - 12, B - 42, x + 13, B - 33, (px, y) => tone(CORAL, (y === B - 42 ? 0.7 : 0.1) + ((px - x + 12) % 4 === 0 ? -0.45 : 0.1)))
  p.end({ ink: 0.58, shadow: 0.2 })
}

/** Contenedores del patio y pila de mercancía con su operario. */
function containers(p: Painter, x: number, B: number, seed: number): void {
  for (const [d, k, r] of [[0, 0, NAVY], [28, 0, CORAL], [8, 1, GREEN], [30, 1, AMBER]] as const) {
    p.begin()
    p.area(x + d, B - 11 - k * 11, x + d + 27, B - k * 11, (px, y) => tone(r, (y === B - 11 - k * 11 ? 0.75 : 0.1) + ((px - x - d) % 4 === 0 ? -0.45 : 0.1) - (px - x - d) * 0.008))
    p.end({ ink: 0.58, shadow: 0.3 })
    p.rect(x + d + 21, B - 9 - k * 11, 1, 7, tone(STEEL, 0.5))
    p.rect(x + d + 24, B - 9 - k * 11, 1, 7, tone(STEEL, 0.3))
  }
  hardHat(p, x - 8, B, seed)
}

/** Noray con su estacha. */
function mooring(p: Painter, x: number, B: number): void {
  p.begin()
  p.rect(x - 2, B - 5, 5, 5, tone(DARK_STEEL, 0.2))
  p.rect(x - 3, B - 6, 7, 2, tone(DARK_STEEL, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.rect(x - 2, B - 3, 5, 1, tone(CREAM, 0.2))
}

/** Camión de la caravana (7,5 m): cabina verde, caja con toldo y mercancía asomando por detrás. */
function caravan(p: Painter, x: number, B: number, on: boolean): void {
  // Caja con lona arqueada.
  p.begin()
  p.area(x + 22, B - 29, x + 68, B - 9, (px, y) => {
    const top = B - 25 - Math.sqrt(Math.max(0, 1 - Math.pow((px - x - 45) / 26, 2))) * 4
    return y < top ? null : tone(CREAM, 0.45 - (y - B + 29) * 0.03 + ((px - x) % 9 === 0 ? -0.5 : (px - x) % 9 === 1 ? 0.3 : 0))
  })
  p.end({ ink: 0.58, shadow: 0.3 })
  emblem(p, x + 45, B - 18, 4)
  p.begin()
  p.rect(x + 20, B - 9, 50, 3, tone(OAK, 0.3))
  p.end({ ink: 0.55, shadow: 0.2 })
  // Cabina.
  p.begin()
  p.area(x, B - 22, x + 21, B - 5, (px, y) => {
    const k = px - x
    if (y < B - 13 && k < 6 - (y - B + 22) * 0.3) return null
    if (y > B - 20 && y < B - 13 && k > 6 && k < 17) return tone(on ? LIT : GLASS, 0.3 + ((px + y) % 8 < 2 ? 0.5 : 0))
    return tone(GREEN, 0.45 - (y - B + 22) * 0.045)
  })
  p.end({ ink: 0.6, shadow: 0.25 })
  p.rect(x, B - 11, 2, 3, on ? BULB : tone(CREAM, 0.8))
  p.rect(x - 1, B - 6, 5, 2, tone(STEEL, 0.4))
  p.rect(x + 14, B - 11, 3, 1, tone(STEEL, 0.8))
  for (const d of [8, 40, 58]) {
    ball(p, x + d, B - 4.5, 4.4, 4.4, DARK_STEEL, { l: -0.5 })
    ball(p, x + d, B - 4.5, 1.8, 1.8, STEEL, { bare: true, l: 0.3 })
  }
  // Conductor con sombrero y farolillo trasero.
  p.rect(x + 9, B - 17, 3, 3, tone(ramp('#c68a56', 0.8), 0.3))
  p.rect(x + 8, B - 18, 5, 1, tone(CREAM, 0.6))
  p.rect(x + 69, B - 14, 2, 3, on ? rgb('#ff8a6a') : tone(RED, 0.2))
}

/** Primer plano: muelle de sillería con norays, y mercancía a tamaño real sobre las losas. */
function quay(out: PlotBuilder, s: PlotSpec, on: boolean): void {
  const { w, seed } = s
  const p = edged(w)
  const E = EDGE
  const lip = GROUND_Y - 1
  paving(p, E, E + w + EDGE, STONE, { seed, joint: ramp('#7a6e72'), size: 30 })
  // Canto de sillería y paramento con argollas, sobre el agua.
  p.begin()
  p.area(E - 2, lip, p.w, lip + 11, (px, y) => {
    const k = y - lip
    const b = Math.floor((px + (k > 6 ? 14 : 0)) / 28)
    if (k < 3) return tone(STONE, 0.75 - k * 0.2 + (hash(b, 2) - 0.5) * 0.3 + (px % 28 === 0 ? -0.6 : 0))
    return tone(CONCRETE, -0.25 - k * 0.04 + (hash(b, 5) - 0.5) * 0.4 + ((px + (k > 6 ? 14 : 0)) % 28 === 0 || k === 6 ? -0.4 : 0) + p.relief(px, y, 5, seed) * 0.3)
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  p.area(E - 2, lip + 10, p.w, GAME_HEIGHT, (px, y) => {
    const k = y - lip - 10
    return k < 1 ? FOAM : tone(WATER, 0.35 - k * 0.07 + (Math.abs(p.noise(px, y * 2.6, 12, seed + 5) - 0.5) < 0.06 ? 0.5 : 0))
  })
  // Defensas de neumático y norays de hierro (60 cm) con el cabo enrollado.
  for (const d of [30, 146, 262, 372]) {
    p.begin()
    p.area(E + d - 9, lip + 1, E + d + 10, lip + 13, (px, y) => {
      const u = Math.hypot((px - E - d) / 9, (y - lip - 7) / 6)
      return u > 1 || u < 0.4 ? null : tone(DARK_STEEL, -0.7 + (1 - Math.abs(u - 0.7) * 3) * 0.5)
    })
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  for (const d of [196, 318]) {
    post(p, E + d, lip - 15, lip + 1, 11, DARK_STEEL)
    ball(p, E + d, lip - 17, 10, 4.6, DARK_STEEL, { gloss: 0.4 })
    for (let k = 0; k < 3; k++) p.rect(E + d - 7, lip - 9 + k * 3, 15, 2, tone(ramp('#d8bd84'), 0.45 - k * 0.2))
  }
  const G = lip - 2
  // Lote de troncos aserrados.
  for (const [i, h] of [0, 0, 0, 1, 1, 2].entries()) {
    const at = [0, 16, 32, 8, 24, 16][i] ?? 0
    ball(p, E + 104 + at, G - 8 - h * 13, 8, 8, OAK, { tex: (_, __, dx, dy) => (Math.hypot(dx, dy) < 0.82 ? 0.7 - Math.abs((Math.hypot(dx, dy) * 4) % 1 - 0.5) * 0.7 : -0.2) })
  }
  // Cajas de fósiles y de ámbar, y bala de provisiones.
  crate(p, E + 412, G, 38, 30, PINE, seed)
  fossilTop(p, E + 431, G - 31)
  crate(p, E + 454, G + 1, 30, 24, OAK, seed + 2)
  for (const [d, h, r] of [[460, 28, 5], [469, 30, 6], [478, 28, 4]] as const) ball(p, E + d, G - h + 2, r, r * 0.9, AMBER, { gloss: 0.8 })
  barrel(p, E + 372, G, 22, 27, TEAL, { hoops: STEEL })
  // Bloques de piedra en su palé, junto a la escalera de la playa.
  p.begin()
  p.rect(E + 18, G - 4, 40, 4, tone(PINE, 0.1))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const [d, h, ww] of [[19, 4, 19], [39, 4, 18], [26, 16, 22]] as const) wall(p, E + d, G - h - 12, E + d + ww, G - h, 'stone', STONE, { size: 9, seed: seed + d })
  buoy(p, E + w - 196, GAME_HEIGHT - 2, CORAL)
  gradeLit(p, s.phase, LIGHTS)
  p.life.push(motion('foam', E, lip + 10, w, 2, '#f4feff', { s: seed }), motion('glint', E + 8, lip + 12, w - 20, 5, '#f4feff', { s: seed + 3 }), motion('sparkle', E + 458, G - 36, 26, 14, '#fff2a8', { s: 5 }))
  if (on) p.life.push(motion('glow', E + 469, G - 26, 40, 30, '#ffb84a', { s: 3 }))
  out.still(p, 1, -E)
}

/** Cráneo fósil entre paja, asomando de su caja. */
function fossilTop(p: Painter, x: number, y: number): void {
  p.area(x - 17, y - 2, x + 18, y + 3, (px, yy) => (p.noise(px * 2, yy * 2, 2, 5) > 0.35 ? tone(ramp('#d8b468'), 0.3 + (p.noise(px, yy, 2, 8) - 0.5)) : null))
  p.begin()
  p.area(x - 13, y - 13, x + 13, y + 1, (px, yy) => {
    const u = (px - x) / 12
    const v = (yy - y + 6) / 6.4
    if (Math.hypot(u, v) > 1 && !(px < x && Math.abs(v - 0.35) < 0.45 && u > -1.05)) return null
    if (Math.hypot((px - x - 3) / 2.8, (yy - y + 8) / 2.6) < 1) return tone(BONE, -0.95)
    if (yy > y - 4 && px < x + 2 && (px + 40) % 3 === 0) return tone(BONE, -0.6)
    return tone(BONE, 0.4 - v * 0.35 - u * 0.15)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}
