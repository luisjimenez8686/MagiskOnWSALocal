import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import {
  AMBER, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, door, GLASS, lamp, LIT, OAK, pane, PINE, post, roof, STEEL, wall, WHITE,
} from '../art/build'
import { broadleaf, cycad, fernBush, treeFern } from '../art/flora'
import { clump, ground, rock, tuft } from '../art/nature'
import { bayer, ramp, tone, type Painter, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { emblem } from '../Crest'
import { AQUA, BARK, CREAM, EGG, FERN, GREEN, INDOOR, LEAF, LEAF_D, LIME, PINK, PURPLE, RED, SHINGLE, SOIL, STONE, TEAL, TERRA, topiary, TURF, WARM, YEL } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { rise } from './LandIsland'
import { beach, GATES, track, type Strip } from './islandKit'

/**
 * Isla del Laboratorio, un campus de cuarenta metros: la nave de incubación con sus cuatro cápsulas, el centro
 * de investigación y la granja que surte la despensa.
 */
const G = GROUND_Y + 4
const HALL = SAFARI.labStops[0]
const FARM = SAFARI.labStops[1]
const LABWALL = ramp('#dfe8ea', 0.8, '#5a7a9a', '#ffffff')
const STRAW = ramp('#e0b860', 0.95, '#7a4a30', '#fff4c8')
const DUSKY = ramp('#7f97a4', 1, '#22344e', '#f0fbff')
const SOLAR = ramp('#2f5a9a', 1, '#101a44', '#cfe8ff')

const lawn = (p: Painter): void => ground(p, () => 122, GAME_HEIGHT, SOIL, { turf: TURF, blades: 3, turfH: 4, stones: STONE, stoneAmount: 0.05, seed: 11 })

export function* labSection(st: Strip, part: 0 | 1 | 2): Generator<void, void> {
  const on = st.lit
  const [a, b] = part === 0 ? [14, GATES[0] + 30] : part === 1 ? [GATES[0] - 30, GATES[1] + 30] : [GATES[1] - 30, SAFARI.islandW - 14]
  rise(st, a, b, part === 2 ? 'plains' : 'forest', 40 + part)
  yield
  st.swing(1, GROUND_Y + 3, 2, 1.1 + part, (p) => {
    if (part === 0) {
      treeFern(p, 34, G, 76, FERN, BARK, 1)
      broadleaf(p, 462, G, 84, 44, LEAF, BARK, 2, { dots: PINK, dotAmount: 0.07 })
    } else if (part === 1) {
      broadleaf(p, 640, G, 92, 48, LEAF_D, BARK, 3)
      treeFern(p, 484, G, 78, FERN, BARK, 4)
      treeFern(p, 926, G, 74, LEAF, BARK, 5)
    } else {
      broadleaf(p, 950, G, 80, 44, LEAF, BARK, 6, { dots: YEL, dotAmount: 0.09 })
      broadleaf(p, 1372, G, 72, 44, LEAF_D, BARK, 7, { dots: RED, dotAmount: 0.08 })
    }
  })
  st.still(1, (p) => {
    if (part === 1) lawn(p)
    else {
      const [l, r] = part === 0 ? [8, st.x1] : [st.x0, SAFARI.islandW - 8]
      p.area(l, 122, r, GAME_HEIGHT, (x, y) => tone(y < 126 ? TURF : SOIL, 0.4 - (y - 122) * 0.05 + (hash(x, y, 3) - 0.5) * 0.5))
      beach(p, part === 0 ? -1 : 1, 5 + part)
    }
    if (part === 0) hatchery(p, on)
    else if (part === 1) research(p, on)
    else farm(p, on)
    track(p, part === 0 ? 4 : st.x0, part === 2 ? SAFARI.islandW - 5 : st.x1)
  }, { light: on ? (p) => lights(p, part) : undefined })
  yield
  st.still(1, (p) => {
    const beds = part === 0 ? [30, 122, 354, 456] : part === 1 ? [478, 636, 768, 928] : [952, 1062, 1270]
    for (const [i, x] of beds.entries()) clump(p, x, G - 1, 9, 7, i % 2 ? LEAF : LIME, 30 + x, { leaf: 3, ragged: 0.8, dots: i % 2 ? PINK : YEL, dotAmount: 0.22 })
    if (part === 0) topiary(p, 466, G, 30, 3, true)
    if (part === 1) for (const x of [640, 765]) lamp(p, x, G, 58, STEEL, { lit: on, arm: 6 })
  })
}

function lights(p: Painter, part: 0 | 1 | 2): void {
  const spots: readonly (readonly [number, number, number, number])[] = part === 0 ? [[HALL, 76, 118, 46], [70, 82, 40, 28], [406, 82, 40, 28]] : part === 1 ? [[552, 80, 72, 36], [702, 66, 62, 56], [846, 80, 68, 36]] : [[FARM, 78, 92, 44], [1320, 90, 30, 20]]
  for (const [x, y, rx, ry] of spots) {
    p.glow(x, y, rx, ry, WARM, 0.32)
    p.life.push(motion('glow', x, y, rx * 1.7, ry * 1.8, '#ffcf6a', { s: x % 9 }))
  }
}

// ------------------------------------------------------------------ nave de incubación

/** Nave de bóveda: sala de cápsulas abierta al frente entre la recepción de huevos y la sala de eclosión. */
function hatchery(p: Painter, on: boolean): void {
  const x0 = 24
  const x1 = 452
  const a = HALL - 116
  const b = HALL + 116
  // Interior de la sala: paneles, tuberías de vapor tibio, ventanas al vivero y los puestos de control.
  p.area(a, 34, b, G, (x, y) => tone(on ? INDOOR : DUSKY, (on ? ((x - a) % 29 === 0 ? 0 : 0.5) : 0.2 - (y - 34) * 0.006 - ((x - a) % 29 === 0 ? 0.6 : 0)) + (bayer(x, y) - 0.5) * 0.2))
  for (const x of [a + 24, HALL - 26, b - 76]) {
    p.begin()
    p.rect(x, 43, 52, 24, tone(WHITE, 0.4))
    p.end({ ink: 0.5, shadow: 0.2 })
    p.area(x + 2, 45, x + 50, 65, (_x, y) => tone(on ? INDOOR : GLASS, on ? 0.8 : 0.5 - (y - 45) * 0.03))
    for (let i = 0; i < 4; i++) clump(p, x + 8 + i * 12, 63, 6, 5, i % 2 ? LEAF : FERN, x + i, { leaf: 3, ragged: 0.8 })
    p.rect(x + 26, 45, 1, 20, tone(WHITE, 0.4))
  }
  for (const [y, r] of [[37, TERRA], [70, TEAL]] as const) {
    p.begin()
    p.rect(a, y, b - a, 3, tone(r, 0.4))
    p.rect(a, y + 2, b - a, 1, tone(r, -0.5))
    for (let x = a + 14; x < b; x += 40) p.rect(x, y - 1, 3, 5, tone(STEEL, 0.4))
    p.end({ ink: 0.5, shadow: 0.25 })
  }
  // Tarima de las cápsulas, con su franja de seguridad.
  p.begin()
  p.area(HALL - 108, G - 5, HALL + 109, G + 1, (x, y) => (y < G - 3 ? tone(WHITE, 0.7) : (x + y) % 12 < 6 ? tone(AMBER, 0.3) : tone(DARK_STEEL, -0.3)))
  p.end({ ink: 0.55, shadow: 0.3 })
  // Cuerpos laterales: ladrillo claro y zócalo de piedra.
  for (const [l, r] of [[x0, a], [b, x1]] as const) {
    wall(p, l, 48, r, G - 10, 'panel', LABWALL, { size: 23, eave: 5, seed: l })
    wall(p, l - 2, G - 12, r + 1, G, 'stone', STONE, { size: 6, seed: l + 1 })
  }
  door(p, x0 + 23, G, 28, 70, TEAL, { frame: WHITE, glass: 0.45, lit: on })
  windowOf(p, x0 + 44, 60, 46, 40, on)
  for (let r = 0; r < 2; r++) {
    p.rect(x0 + 45, 77 + r * 18, 44, 2, tone(OAK, 0.2))
    for (let i = 0; i < 4; i++) ball(p, x0 + 51 + i * 10, 73 + r * 18, 3.6, 4.6, [CREAM, EGG, LIME, AQUA][(i + r) % 4] ?? CREAM, { end: { ink: 0.5, shadow: 0 } })
  }
  windowOf(p, b + 8, 60, 58, 40, on)
  p.begin()
  p.area(b + 14, 88, b + 60, 99, (x, y) => (Math.hypot((x - b - 37) / 23, (y - 88) / 11) > 1 ? null : tone(STRAW, 0.3 + (hash(x, y, 9) - 0.5) * 1.6)))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.life.push(motion('chick', b + 24, 88, 6, 6, '#a8c85a', { c2: '#5a3a20', s: 1 }), motion('chick', b + 37, 87, 6, 6, '#e0a85a', { c2: '#5a3a20', s: 3 }), motion('chick', b + 49, 88, 6, 6, '#7fb8c8', { c2: '#5a3a20', s: 6 }))
  door(p, x1 - 15, G, 24, 66, TEAL, { frame: WHITE, lit: on })
  for (const [l, r, s] of [[x0 - 7, a + 2, 1], [b - 2, x1 + 7, 2]] as const) roof(p, l, r, 28, 49, 9, 'tile', TEAL, { seed: s })
  // Pórtico de la sala: pilares blancos y bóveda de vidrio con nervios.
  const top = (x: number): number => {
    const u = Math.abs(x - HALL) / (b - HALL + 6)
    return u >= 1 ? 999 : 36 - 27 * Math.pow(1 - Math.pow(u, 2.3), 0.6)
  }
  p.begin()
  p.area(a - 6, 8, b + 7, 36, (x, y) => {
    const t = top(x)
    if (y < t) return null
    if (y < t + 2) return tone(WHITE, 0.9)
    if (Math.abs(((x - HALL + 400) % 23) - 11) < 1) return tone(WHITE, 0.4)
    return tone(GLASS, (on ? 0.5 : 0.2) - (y - 8) * 0.03 + ((x + y) % 29 < 6 ? 0.45 : 0))
  })
  p.rect(a - 8, 33, b - a + 16, 4, tone(WHITE, 0.55))
  p.rect(a - 8, 36, b - a + 16, 1, tone(WHITE, -0.4))
  p.end({ ink: 0.6, shadow: 0.45 })
  for (const x of [a, b]) {
    post(p, x, 36, G, 7, WHITE)
    rock(p, x, G + 2, 8, 7, STONE, x, { facet: 4, cap: LEAF })
  }
  board(p, HALL - 30, 23, 60, 15, TEAL, AMBER)
  for (const d of [-14, 0, 14]) ball(p, HALL + d, 30, 3.4, 4.4, d ? EGG : CREAM, { end: { ink: 0.5, shadow: 0 } })
  p.life.push(motion('smoke', a - 60, 26, 8, 16, '#eef4f6', { c2: '#d8e2e6', s: 2 }))
  post(p, a - 60, 24, 34, 6, STEEL)
}

function windowOf(p: Painter, x: number, y: number, w: number, h: number, on: boolean): void {
  p.begin()
  p.rect(x - 3, y - 3, w + 6, h + 6, tone(WHITE, 0.45))
  p.rect(x - 4, y + h + 2, w + 8, 3, tone(WHITE, 0.8))
  p.end({ ink: 0.55, shadow: 0.3 })
  p.area(x, y, x + w, y + h, (px, py) => tone(on ? INDOOR : DUSKY, on ? 0.55 : 0.1 - (py - y) * 0.012 + ((px + py) % 37 < 7 ? 0.3 : 0)))
}

// ------------------------------------------------------------------ centro de investigación

function research(p: Painter, on: boolean): void {
  genetics(p, 486, 640, on)
  observatory(p, 762, 922, on)
  atrium(p, 702, on)
}

/** Ala de genética: muro cortina con mesas, microscopio, secuenciador y la doble hélice en su tubo. */
function genetics(p: Painter, x0: number, x1: number, on: boolean): void {
  wall(p, x0, 44, x1, G, 'panel', LABWALL, { size: 26, eave: 4, seed: 3 })
  const a = x0 + 10
  const b = x1 - 14
  windowOf(p, a, 56, b - a, 58, on)
  // Dentro: tubo de la hélice, mesa con instrumental y nevera de muestras.
  p.area(a + 6, 60, a + 28, 112, (x, y) => tone(ramp('#2f7fa8', 0.9, '#123a5e', '#d8fbff'), 0.2 - Math.abs(x - a - 17) * 0.05 + (y % 9 === 0 ? 0.15 : 0)))
  p.life.push(motion('helix', a + 17, 63, 8, 46, '#7fffe0', { c2: '#ff9fd0', s: 1 }))
  for (const y of [58, 111]) {
    p.begin()
    p.rect(a + 4, y, 26, 4, tone(STEEL, 0.4))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  p.begin()
  p.rect(a + 36, 93, 66, 4, tone(WHITE, 0.8))
  p.rect(a + 38, 97, 62, 17, tone(TEAL, -0.1))
  for (let i = 1; i < 4; i++) p.rect(a + 38 + i * 15, 98, 1, 16, tone(TEAL, -0.7))
  p.end({ ink: 0.5, shadow: 0.25 })
  bar(p, a + 46, 92, a + 51, 78, 3, DARK_STEEL)
  p.rect(a + 47, 75, 9, 4, tone(WHITE, 0.6))
  p.rect(a + 42, 90, 14, 2, tone(DARK_STEEL, 0.2))
  for (const [d, r] of [[62, PINK], [68, AMBER], [74, LEAF], [80, PURPLE]] as readonly (readonly [number, Ramp])[]) {
    p.begin()
    p.rect(a + d, 84, 4, 9, tone(GLASS, 0.6))
    p.rect(a + d, 88, 4, 5, tone(r, 0.5))
    p.end({ ink: 0.45, shadow: 0 })
  }
  p.begin()
  p.rect(a + 58, 60, 40, 19, tone(DARK_STEEL, 0.1))
  p.rect(a + 60, 62, 36, 15, tone(ramp('#143a4a'), 0))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.life.push(motion('scope', a + 62, 65, 32, 9, '#7fffb0', { s: 2 }))
  p.begin()
  p.rect(a + 108, 68, 20, 46, tone(WHITE, 0.2))
  p.rect(a + 110, 71, 16, 26, tone(ramp('#9fe0f4', 0.7), 0.5))
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) p.rect(a + 111 + i * 4, 75 + r * 8, 2, 4, tone([PINK, AMBER, LEAF, PURPLE][(i + r) % 4] ?? PINK, 0.4))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (let x = a + 32; x < b; x += 34) p.rect(x, 56, 2, 58, tone(WHITE, 0.5))
  if (!on) for (const o of [40, 104]) for (let y = 56; y < 114; y++) for (let k = 0; k < 6; k++) p.put(Math.min(b - 1, a + o + k + (114 - y) * 0.25), y, [255, 255, 255], 0.13)
  wall(p, x0 - 1, G - 9, x1 + 1, G, 'stone', STONE, { size: 6, seed: 4 })
  // Cubierta plana con placas solares y extractores.
  slab(p, x0 - 5, x1 + 5, 40)
  for (let i = 0; i < 3; i++) solar(p, x0 + 10 + i * 40, 39)
  for (const x of [x1 - 24, x1 - 9]) {
    post(p, x, 28, 40, 8, STEEL)
    p.life.push(motion('fan', x, 27, 10, 4, '#dfe8f0', { c2: '#5a6a80', s: x % 5 }))
  }
}

function slab(p: Painter, x0: number, x1: number, y: number): void {
  p.begin()
  p.rect(x0, y, x1 - x0, 6, tone(WHITE, 0.4))
  p.rect(x0, y, x1 - x0, 1, tone(WHITE, 0.95))
  p.rect(x0, y + 4, x1 - x0, 2, tone(TEAL, 0.2))
  p.end({ ink: 0.6, shadow: 0.45 })
}

function solar(p: Painter, x: number, base: number): void {
  for (const d of [6, 28]) p.line(x + d, base - 8, x + d, base, 1, tone(DARK_STEEL, 0.2))
  p.begin()
  p.area(x, base - 17, x + 38, base - 3, (px, y) => {
    const u = px - x - (base - 3 - y) * 0.5
    return u < 0 || u > 31 ? null : Math.floor(u) % 8 === 0 || (y - base) % 5 === 0 ? tone(STEEL, 0.4) : tone(SOLAR, 0.1 + ((Math.floor(u) + y) % 19 < 4 ? 0.7 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Atrio de vidrio a dos aguas, con la escultura del cráneo de ámbar, el mostrador y la puerta doble. */
function atrium(p: Painter, cx: number, on: boolean): void {
  const top = (x: number): number => 9 + Math.abs(x - cx) * 0.42
  const hw = 58
  const air = ramp('#b8dce0', 0.9, '#2a5670', '#ffffff')
  p.area(cx - hw, 8, cx + hw + 1, G, (x, y) => (y < top(x) ? null : tone(on ? INDOOR : air, on ? 0.55 : 0.4 - (y - 10) * 0.008 + (p.noise(x, y, 13, 3) - 0.5) * 0.5)))
  treeFern(p, cx - 41, G - 4, 62, FERN, BARK, 11)
  cycad(p, cx + 42, G - 4, 34, LEAF, BARK, 12)
  // Gran gota de ámbar colgante con un insecto dentro.
  cable(p, cx, 12, cx, 23, 0, [90, 100, 116])
  p.begin()
  p.area(cx - 14, 21, cx + 15, 53, (x, y) => {
    // Punta arriba y panza abajo; dentro, la libélula con las alas abiertas.
    const v = (y - 21) / 31
    const w = 13.5 * Math.pow(Math.max(0, Math.sin(Math.pow(v, 1.5) * Math.PI)), 0.62)
    const dx = Math.abs(x - cx)
    if (dx > w) return null
    const r = on ? LIT : AMBER
    if (dx < 1 && y > 33 && y < 47) return tone(r, -1.1)
    if (dx < 9 && dx > 0 && (Math.abs(y - 36 + dx * 0.25) < 0.8 || Math.abs(y - 39 - dx * 0.2) < 0.8)) return tone(r, dx > 7 ? -0.5 : 1)
    return tone(r, 0.55 - (x - cx) * 0.05 - v * 0.35 + (Math.hypot(x - cx + 6, y - 43) < 2.4 ? 0.7 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  p.life.push(motion('twinkle', cx - 5, 32, 8, 8, '#fff4c0', { s: 3 }))
  // Estructura blanca: aleros, montantes y travesaños.
  p.begin()
  for (let x = cx - hw - 7; x <= cx + hw + 7; x++) for (let k = 0; k < 4; k++) p.put(x, Math.round(top(x)) - 2 + k, tone(WHITE, k === 0 ? 0.95 : 0.3 - k * 0.2))
  for (const d of [-58, -38, -19, 19, 38, 58]) for (let y = Math.round(top(cx + d)); y < G; y++) p.rect(cx + d - (d > 0 ? 1 : 0), y, 2, 1, tone(WHITE, 0.55 - (d + 58) * 0.005))
  for (const y of [54, 88]) for (let x = cx - hw; x <= cx + hw; x++) if (y < 60 || Math.abs(x - cx) > 19) p.put(x, y, tone(WHITE, 0.7))
  p.end({ ink: 0.55, shadow: 0 })
  if (!on) for (const [o, ww, a] of [[-48, 6, 0.2], [24, 4, 0.18], [31, 2, 0.24]] as const) for (let y = 34; y < G - 10; y++) for (let k = 0; k < ww; k++) p.put(cx + o + k + (80 - y) * 0.16, y, [255, 255, 255], a)
  wall(p, cx - hw - 2, G - 8, cx + hw + 3, G, 'stone', STONE, { size: 6, seed: 21 })
  door(p, cx, G, 36, 68, TEAL, { frame: WHITE, glass: 0.72, lit: on, double: true })
  p.begin()
  p.rect(cx - 24, 55, 49, 4, tone(TEAL, 0.5))
  p.rect(cx - 24, 58, 49, 1, tone(TEAL, -0.5))
  p.end({ ink: 0.55, shadow: 0.35 })
  emblem(p, cx, 55, 3)
}

/** Observatorio: sala de servidores y cúpula con el telescopio; al lado, la antena que sigue a los collares. */
function observatory(p: Painter, x0: number, x1: number, on: boolean): void {
  wall(p, x0, 58, x1, G, 'panel', LABWALL, { size: 26, eave: 4, seed: 31 })
  const a = x0 + 12
  windowOf(p, a, 68, 74, 44, on)
  // Sala de control: mapa mural con las señales de los collares y consolas.
  p.begin()
  p.rect(a + 5, 71, 50, 21, tone(ramp('#143a4a'), 0.1))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (const [d, e, r] of [[12, 78, 5], [24, 84, 7], [40, 77, 6]] as const) p.area(a + d - r, e - 4, a + d + r + 5, e + 5, (x, y) => (Math.hypot((x - a - d - 2) / r, (y - e) / (r * 0.6)) < 1 ? tone(GREEN, 0.4) : null))
  for (const [i, d] of [14, 27, 42].entries()) p.life.push(motion('beacon', a + d, 78 + (i % 2) * 5, 8, 7, '#ffcf5a', { s: i * 2 }))
  p.begin()
  p.rect(a + 2, 97, 58, 4, tone(WHITE, 0.6))
  p.rect(a + 5, 101, 52, 11, tone(DARK_STEEL, 0.2))
  for (let i = 0; i < 8; i++) p.rect(a + 8 + i * 6, 104, 3, 2, tone([AMBER, TEAL, RED, LIME][i % 4] ?? AMBER, 0.7))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.begin()
  p.rect(a + 62, 71, 11, 41, tone(DARK_STEEL, -0.1))
  for (let y = 74; y < 110; y += 5) p.rect(a + 64, y, 7, 2, tone(y % 3 ? TEAL : LIME, 0.7))
  p.end({ ink: 0.5, shadow: 0.2 })
  door(p, x1 - 44, G, 28, 62, TEAL, { frame: WHITE, glass: 0.4, lit: on })
  pane(p, x1 - 22, 78, 14, 20, { lit: on, frame: WHITE, cols: 1, rows: 2 })
  wall(p, x0 - 1, G - 9, x1 + 1, G, 'stone', STONE, { size: 6, seed: 32 })
  slab(p, x0 - 5, x1 + 5, 54)
  // Cúpula con la ranura abierta y el tubo asomado.
  const c = x0 + 50
  wall(p, c - 32, 42, c + 33, 54, 'panel', LABWALL, { size: 13, seed: 33 })
  ball(p, c, 42, 34, 32, ramp('#c6d2dc', 0.9, '#3a4c74', '#ffffff'), { base: 42, gloss: 0.4, tex: (_x, _y, dx) => (Math.abs(((dx + 2) * 4) % 1) < 0.05 ? -0.5 : 0) })
  p.begin()
  p.area(c + 3, 9, c + 21, 42, (x, y) => (Math.abs(x - c - 12 - (y - 26) * 0.13) < 6 && y > 12 + Math.abs(x - c - 9) * 0.4 ? tone(DARK_STEEL, -0.6) : null))
  p.end({ ink: 0.55, shadow: 0 })
  bar(p, c + 8, 34, c + 20, 9, 7, WHITE)
  p.rect(c + 17, 7, 7, 3, tone(AMBER, 0.4))
  // Antena de seguimiento.
  const d = x1 - 34
  bar(p, d - 9, 54, d, 36, 3, STEEL)
  bar(p, d + 9, 54, d, 36, 3, STEEL)
  p.begin()
  p.area(d - 24, 8, d + 20, 44, (x, y) => {
    const u = (x - d) * 0.86 + (y - 27) * 0.5
    const v = (y - 27) * 0.86 - (x - d) * 0.5
    if (Math.hypot(u / 20, v / 11) > 1) return null
    return tone(WHITE, 0.4 - u * 0.03 - v * 0.05 - (Math.abs(u % 7) < 0.6 ? 0.3 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
  bar(p, d, 27, d - 9, 12, 1.5, DARK_STEEL)
  ball(p, d - 9, 11, 2.6, 2.6, RED)
  p.life.push(motion('beacon', d - 9, 11, 13, 11, '#ff6a5a', { s: 4 }))
}

// ------------------------------------------------------------------ granja y despensa

function farm(p: Painter, on: boolean): void {
  silo(p, 988)
  barn(p, FARM, on)
  garden(p, 1284, 1382)
}

function silo(p: Painter, cx: number): void {
  p.begin()
  p.area(cx - 25, 30, cx + 26, G, (x, y) => {
    const u = (x - cx) / 25
    return tone(CONCRETE, 0.55 - u * 0.75 - (y % 11 === 0 ? 0.5 : 0) + (p.noise(x, y, 7, 3) - 0.5) * 0.3)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  ball(p, cx, 31, 27, 24, RED, { base: 31, gloss: 0.35, tex: (_x, _y, dx) => (Math.abs(((dx + 2) * 3.5) % 1) < 0.06 ? -0.6 : 0) })
  for (const d of [-4, 5]) bar(p, cx + 14 + d, 32, cx + 14 + d, G, 1.4, STEEL)
  for (let y = 38; y < G; y += 7) p.rect(cx + 10, y, 9, 1, tone(STEEL, 0.6))
  board(p, cx - 18, 58, 24, 24, CREAM, OAK)
  for (let i = 0; i < 5; i++) {
    p.line(cx - 6, 78, cx - 6 + (i - 2) * 4, 64 + Math.abs(i - 2) * 2, 1, tone(STRAW, -0.2))
    p.rect(cx - 7 + (i - 2) * 4, 62 + Math.abs(i - 2) * 2, 3, 5, tone(STRAW, 0.4))
  }
  // Tolva de descarga hacia el granero.
  bar(p, cx + 22, 44, cx + 48, 62, 6, STEEL)
}

/** Granero rojo de tejado quebrado: pajar arriba y, abierta al frente, la despensa con las raciones por dieta. */
function barn(p: Painter, cx: number, on: boolean): void {
  const hw = 112
  const eave = 58
  const top = (x: number): number => {
    const d = Math.abs(x - cx)
    return d < 62 ? 15 + d * 0.27 : 31.7 + (d - 62) * 0.56
  }
  // Hastial de tablas verticales.
  p.begin()
  p.area(cx - hw, 8, cx + hw + 1, G, (x, y) => (y < top(x) ? null : tone(RED, ((x - cx + 200) % 9 === 0 ? -0.6 : 0.15) + (hash(Math.floor((x - cx + 200) / 9), 3) - 0.5) * 0.35 + (p.noise(x * 2, y * 0.2, 5, 4) - 0.5) * 0.5 - (y - 8) * 0.002)))
  p.end({ ink: 0.6, shadow: 0.3 })
  // Boca del pajar con balas, polea y gancho.
  p.begin()
  p.rect(cx - 27, 26, 55, 25, tone(CREAM, 0.4))
  p.end({ ink: 0.55, shadow: 0.25 })
  p.area(cx - 24, 29, cx + 25, 51, (_, y) => tone(on ? INDOOR : ramp('#6a4a34'), on ? 0.4 : -0.5 + (y - 27) * 0.01))
  for (const [x, y] of [[-24, 39], [-7, 39], [10, 39], [-15, 29], [3, 29]] as const) {
    p.begin()
    p.area(cx + x, y, cx + x + 16, y + 12, (px, py) => tone(STRAW, 0.35 + (hash(px, py, 7) - 0.5) * 1.1 - ((px - cx - x) === 5 || (px - cx - x) === 11 ? 0.9 : 0)))
    p.end({ ink: 0.5, shadow: 0.1 })
  }
  bar(p, cx, 18, cx, 24, 4, OAK)
  cable(p, cx, 20, cx, 33, 0, [70, 60, 60])
  // Despensa abierta: estantes con cajas de colores, sacos, cámara fría y el pesaje.
  const a = cx - 78
  const b = cx + 78
  p.area(a, eave, b, G, (x, y) => tone(on ? INDOOR : ramp('#7a5a40'), on ? ((x - a) % 13 === 0 ? 0 : 0.55) : -0.3 - (y - eave) * 0.004 - ((x - a) % 13 === 0 ? 0.35 : 0)))
  for (let r = 0; r < 3; r++) {
    const y = 77 + r * 18
    p.begin()
    p.rect(a + 5, y, 88, 3, tone(PINE, 0.6))
    p.rect(a + 5, y + 2, 88, 1, tone(OAK, -0.5))
    p.end({ ink: 0.55, shadow: 0.3 })
    for (let i = 0; i < 6; i++) {
      const c = [LEAF, RED, AQUA, AMBER, PURPLE, TERRA][(i + r * 2) % 6] ?? LEAF
      const x = a + 8 + i * 14
      if ((i + r) % 3 === 2) {
        ball(p, x + 6, y - 5, 5.4, 5.4, c === RED ? TERRA : c, { end: { ink: 0.5, shadow: 0.2 } })
        p.rect(x + 3, y - 11, 6, 2, tone(CREAM, 0.6))
      } else {
        crate(p, x, y, 12, 11, c, i + r)
        p.rect(x + 3, y - 7, 6, 3, tone(CREAM, 0.7))
      }
    }
  }
  p.begin()
  p.rect(b - 54, 72, 25, G - 74, tone(LABWALL, 0.4))
  p.rect(b - 52, 75, 21, 25, tone(ramp('#7fc8e8', 0.8), 0.4))
  for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) p.area(b - 50 + k * 10, 78 + i * 8, b - 42 + k * 10, 83 + i * 8, (x, y) => (Math.abs(y - 80 - i * 8) > 2 - Math.max(0, x - b + 45 - k * 10) * 0.6 ? null : tone(i % 2 ? AQUA : ramp('#e08a78'), 0.5)))
  p.rect(b - 33, 78, 2, 14, tone(STEEL, 0.5))
  p.end({ ink: 0.55, shadow: 0.3 })
  p.life.push(motion('mist', b - 52, 98, 22, 8, '#e8fbff', { s: 2 }))
  for (const [x, h] of [[b - 25, 17], [b - 13, 14], [b - 19, 29]] as const) ball(p, x + 5, G - h + 6, 7.5, 7.5, ramp('#d8c098'), { gloss: 0.1, end: { ink: 0.55, shadow: 0.25 } })
  // Marco blanco y portones corredizos abiertos a los lados.
  for (const x of [a - 1, b + 1]) post(p, x, eave - 2, G, 5, CREAM, { kind: 'wood' })
  p.begin()
  p.rect(cx - hw + 3, eave - 5, hw * 2 - 5, 4, tone(DARK_STEEL, 0.3))
  p.end({ ink: 0.55, shadow: 0.35 })
  for (const s of [-1, 1]) {
    const x = s < 0 ? cx - hw + 3 : b + 4
    p.begin()
    p.rect(x, eave, 28, G - eave - 1, tone(RED, 0.4))
    for (let k = 0; k < 28; k += 7) p.rect(x + k, eave, 1, G - eave - 1, tone(RED, -0.5))
    p.rect(x, eave, 28, 4, tone(CREAM, 0.5))
    p.rect(x, G - 6, 28, 4, tone(CREAM, 0.3))
    p.rect(x, eave, 3, G - eave - 2, tone(CREAM, 0.5))
    p.rect(x + 25, eave, 3, G - eave - 2, tone(CREAM, 0.2))
    p.end({ ink: 0.55, shadow: 0.35 })
    bar(p, x + 3, eave + 5, x + 25, G - 7, 3, CREAM)
    bar(p, x + 25, eave + 5, x + 3, G - 7, 3, CREAM)
  }
  // Faldones del tejado, cumbrera y veleta con forma de saurópodo.
  p.begin()
  for (let x = cx - hw - 9; x <= cx + hw + 9; x++) for (let k = 0; k < 6; k++) p.put(x, Math.round(top(x)) - 4 + k, tone(k > 3 ? CREAM : DUSKY, 0.6 - k * 0.2 - (x % 8 === 0 ? 0.3 : 0)))
  p.end({ ink: 0.6, shadow: 0.45 })
  bar(p, cx, 6, cx, 13, 1.6, DARK_STEEL)
  p.life.push(motion('vane', cx, 5, 13, 8, '#d8a03c', { c2: '#6a4218', s: 5 }))
  board(p, cx - 21, 52, 42, 13, SHINGLE, AMBER)
  for (const d of [-9, 9]) ball(p, cx + d, 58, 3, 3.6, d < 0 ? LEAF : RED, { end: { ink: 0.45, shadow: 0 } })
}

/** Huerta: bancales con coles, calabazas y maíz, espantapájaros, molino de agua y depósito. */
function garden(p: Painter, x0: number, x1: number): void {
  // Molino de viento con su depósito.
  for (const s of [-1, 1]) bar(p, x0 + 50 + s * 3, 26, x0 + 50 + s * 15, G, 2.4, STEEL)
  for (let i = 0; i < 4; i++) p.line(x0 + 46 - i * 3, 46 + i * 20, x0 + 54 + i * 3, 46 + i * 20, 1, tone(STEEL, 0.3))
  p.life.push(motion('fan', x0 + 50, 25, 19, 19, '#eef4f8', { c2: '#9aaac0', s: 2 }))
  barrel(p, x0 + 82, G, 27, 38, PINE, { hoops: STEEL, wood: true })
  for (let r = 0; r < 2; r++) {
    const y = G - 13 + r * 11
    p.begin()
    p.rect(x0 - 2, y, x1 - x0 - 32 + r * 8, 6, tone(OAK, 0.3 - r * 0.2))
    p.rect(x0 - 2, y, x1 - x0 - 32 + r * 8, 1, tone(OAK, 0.9))
    p.end({ ink: 0.55, shadow: 0.3 })
    for (let i = 0; i < 6; i++) {
      const x = x0 + 5 + i * 11
      if (r === 0) {
        for (let k = 0; k < 24; k++) p.put(x + Math.sin(k * 0.3) * 0.6, y - k, tone(LEAF, 0.3))
        for (const [k, s] of [[6, -1], [11, 1], [16, -1], [21, 1]] as const) for (let j = 0; j < 7; j++) p.put(x + s * j, y - k - Math.sin(j * 0.45) * 4, tone(LEAF, 0.7 - j * 0.12))
        p.rect(x + 1, y - 14, 3, 6, tone(STRAW, 0.6))
      } else if (i % 2) ball(p, x, y - 4, 6, 5, TERRA, { tex: (_x, _y, dx) => (Math.abs(((dx + 2) * 2.2) % 1) < 0.14 ? -0.6 : 0), end: { ink: 0.55, shadow: 0.2 } })
      else clump(p, x, y - 3, 6, 5, i % 4 ? PURPLE : LIME, 60 + i, { leaf: 4, ragged: 0.5 })
    }
  }
  tuft(p, x1 - 6, G, 10, 7, LIME, 3, { spread: 0.7 })
  fernBush(p, x0 + 74, G + 1, 9, FERN, 4)
}
