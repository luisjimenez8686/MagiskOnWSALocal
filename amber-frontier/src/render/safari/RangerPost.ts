import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import {
  AMBER, ball, bar, barrel, board, cable, crate, DARK_STEEL, door, lamp, OAK, pane, PINE, post, rail, roof, STEEL, truss, wall, WHITE,
} from '../art/build'
import { broadleaf, cycad, fernBush, treeFern } from '../art/flora'
import { clump, ground, limb, rock, tuft } from '../art/nature'
import { ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { emblem } from '../Crest'
import { BARK, BULB, CREAM, FERN, GREEN, INDOOR, LEAF, LEAF_D, LIME, PINK, RED, SHINGLE, SOIL, STONE, TEAL, TURF, WARM, YEL } from '../park/parkKit'
import { rise } from './LandIsland'
import { GATES, track, type Strip } from './islandKit'

/**
 * Estación de guardaparques, catorce metros de troncos y piedra: taller con dos vanos para el Rover, oficina
 * de radio con porche y una torre vigía. Todo a 35 px por metro: por las puertas cabe una persona de 62 px.
 */
const G = GROUND_Y + 4
const PEG = ramp('#c79a63', 0.95)
const SOLAR = ramp('#2f5a9a', 1, '#101a44', '#cfe8ff')
const TYRE = ramp('#3c4152', 0.9, '#10131f', '#aeb8cc')

export function* rangerPost(st: Strip): Generator<void, void> {
  const on = st.lit
  rise(st, GATES[0] - 30, GATES[1] + 30, 'forest', 5)
  yield
  st.swing(1, GROUND_Y + 3, 2, 3.1, (p) => {
    broadleaf(p, 490, G, 74, 40, LEAF_D, BARK, 21)
    treeFern(p, 925, G, 62, FERN, BARK, 23)
    broadleaf(p, 716, G - 6, 92, 48, LEAF, BARK, 25, { dots: PINK, dotAmount: 0.06 })
  })
  st.still(1, (p) => {
    ground(p, () => 122, GAME_HEIGHT, SOIL, { turf: TURF, blades: 3, turfH: 4, stones: STONE, stoneAmount: 0.05, seed: 7 })
    lookout(p, 512, on)
    workshop(p, 534, 712, on)
    office(p, 722, 912, on)
    track(p, st.x0, st.x1)
  }, { light: on ? light : undefined })
  yield
  st.still(1, yardStuff, { light: on ? (p) => p.life.push(motion('glow', 705, 71, 40, 36, '#ffcf6a', { s: 5 })) : undefined })
}

/** Torre vigía de rollizos con caseta, prismáticos y farol. */
function lookout(p: Painter, cx: number, on: boolean): void {
  truss(p, cx - 13, 50, cx - 21, G, 4, 5, BARK, 90)
  truss(p, cx + 13, 50, cx + 21, G, 4, 5, BARK, 90)
  for (const [y0, y1] of [[52, 84], [84, 118]] as const) {
    const w = (y: number): number => 14 + ((y - 50) / (G - 50)) * 8
    bar(p, cx - w(y0), y0, cx + w(y1), y1, 2, BARK)
    bar(p, cx + w(y0), y0, cx - w(y1), y1, 2, BARK)
    bar(p, cx - w(y1), y1, cx + w(y1), y1, 3, BARK)
  }
  // Escala de mano.
  for (const d of [-4, 4]) bar(p, cx + d, 52, cx + d, G, 1.6, PINE)
  for (let y = 56; y < G; y += 7) p.rect(cx - 4, y, 9, 1, tone(PINE, 0.5))
  p.begin()
  p.rect(cx - 25, 47, 51, 5, tone(PINE, 0.1))
  p.rect(cx - 25, 47, 51, 1, tone(PINE, 0.8))
  p.end({ ink: 0.6, shadow: 0.4 })
  wall(p, cx - 20, 33, cx + 21, 47, 'log', PINE, { size: 5, seed: 9 })
  for (const d of [-20, 20]) post(p, cx + d, 13, 47, 3, BARK, { kind: 'wood' })
  p.area(cx - 18, 17, cx + 19, 33, (_, y) => tone(on ? INDOOR : ramp('#5a6a60'), on ? 0.5 - (y - 17) * 0.04 : -0.4))
  p.rect(cx + 6, 24, 9, 3, tone(DARK_STEEL, 0.4))
  p.rect(cx + 9, 27, 1, 6, tone(DARK_STEEL, 0))
  roof(p, cx - 27, cx + 28, 3, 17, 13, 'shingle', SHINGLE, { seed: 11 })
}

/** Taller: dos vanos abiertos entre pilares de tronco, con el banco, los neumáticos y el bidón a la vista. */
function workshop(p: Painter, x0: number, x1: number, on: boolean): void {
  const eave = 49
  const mid = (x0 + x1) / 2
  // Interior en penumbra con panel de herramientas.
  p.area(x0 + 4, eave, x1 - 4, G, (x, y) => tone(on ? INDOOR : ramp('#8a6a4a'), on ? (x % 11 === 0 ? 0 : 0.55) : -0.35 - (y - eave) * 0.006 + (x % 11 === 0 ? -0.25 : 0) + (p.noise(x, y, 6, 3) - 0.5) * 0.25))
  for (const [bx, w] of [[x0 + 14, 62], [mid + 12, 58]] as const) {
    p.begin()
    p.rect(bx, 58, w, 24, tone(PEG, 0.1))
    for (let y = 60; y < 81; y += 4) for (let x = bx + 2; x < bx + w - 1; x += 4) p.put(x, y, tone(PEG, -0.5))
    p.end({ ink: 0.55, shadow: 0.2 })
    // Llaves, martillo, sierra y cuerda enrollada.
    for (let i = 0; i < 4; i++) {
      p.rect(bx + 5 + i * 5, 63, 2, 9 + i * 2, tone(STEEL, 0.6 - i * 0.1))
      p.rect(bx + 4 + i * 5, 62, 4, 2, tone(STEEL, 0.8))
    }
    p.rect(bx + 27, 64, 9, 4, tone(DARK_STEEL, 0.5))
    p.rect(bx + 31, 68, 2, 11, tone(OAK, 0.3))
    ball(p, bx + 47, 70, 6, 6, ramp('#d8b070'), { tex: (_x, _y, dx, dy) => (Math.hypot(dx, dy) < 0.45 ? -1.2 : Math.sin(Math.hypot(dx, dy) * 16) * 0.35), end: { ink: 0.5, shadow: 0.2 } })
  }
  // Banco de trabajo con tornillo, compresor y pila de neumáticos.
  p.begin()
  p.rect(x0 + 10, 92, 70, 5, tone(PINE, 0.5))
  p.rect(x0 + 13, 97, 5, G - 97, tone(OAK, 0))
  p.rect(x0 + 71, 97, 5, G - 97, tone(OAK, -0.2))
  p.rect(x0 + 18, 110, 53, 3, tone(OAK, 0.2))
  p.end({ ink: 0.6, shadow: 0.35 })
  p.begin()
  p.rect(x0 + 60, 85, 12, 4, tone(TEAL, 0.3))
  p.rect(x0 + 64, 89, 4, 3, tone(TEAL, -0.2))
  p.rect(x0 + 57, 84, 3, 6, tone(STEEL, 0.6))
  p.end({ ink: 0.5, shadow: 0.2 })
  crate(p, x0 + 21, 110, 20, 13, PINE, 3)
  barrel(p, x0 + 52, G, 18, 25, RED, { hoops: DARK_STEEL })
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.area(mid + 10, G - 11 - i * 11, mid + 40, G - i * 11, (x, y) => {
      const u = (x - mid - 25) / 14.5
      const v = (y - G + 5.5 + i * 11) / 5.5
      return u * u * u * u + v * v * v * v > 1 ? null : tone(TYRE, 0.35 - u * 0.6 - v * 0.3 - (x % 4 === 0 ? 0.4 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.2 })
  }
  barrel(p, mid + 58, G, 20, 31, TEAL, { hoops: STEEL })
  barrel(p, mid + 77, G, 17, 26, YEL, { hoops: DARK_STEEL })
  // Pilares, viga y tejado a un agua con placas solares.
  for (const x of [x0, mid, x1]) {
    post(p, x, eave - 2, G, 8, BARK, { kind: 'wood' })
    rock(p, x, G + 2, 9, 10, STONE, x, { facet: 5, cap: x === mid ? undefined : LEAF })
    if (x > x0) bar(p, x - 3, eave + 15, x - 16, eave + 1, 4, BARK)
    if (x < x1) bar(p, x + 3, eave + 15, x + 16, eave + 1, 4, BARK)
  }
  p.begin()
  p.rect(x0 - 8, eave - 4, x1 - x0 + 16, 6, tone(BARK, 0.35))
  p.rect(x0 - 8, eave - 4, x1 - x0 + 16, 1, tone(BARK, 0.9))
  p.end({ ink: 0.6, shadow: 0.45 })
  roof(p, x0 - 14, x1 + 12, 21, eave - 2, 9, 'shingle', SHINGLE, { seed: 13, cap: LEAF, capAmount: 0.16 })
  for (let i = 0; i < 3; i++) {
    const x = x0 + 26 + i * 44
    p.begin()
    p.area(x, 25, x + 42, 43, (px, y) => {
      const k = Math.round((43 - y) * 0.28)
      const u = px - x - k
      if (u < 0 || u > 36) return null
      return u % 9 === 0 || (y - 25) % 6 === 0 ? tone(STEEL, 0.4) : tone(SOLAR, 0.1 + ((u + y) % 23 < 5 ? 0.7 : 0) - (y - 25) * 0.02)
    })
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  // Rótulo con la llave cruzada, colgado de la viga.
  for (const d of [-14, 14]) cable(p, mid + d, eave + 2, mid + d, eave + 7, 0, [60, 44, 40])
  board(p, mid - 21, eave + 6, 42, 15, OAK, AMBER)
  emblem(p, mid, eave + 14, 4)
  for (const s of [-1, 1]) {
    p.line(mid + s * 9, eave + 17, mid + s * 16, eave + 10, 2, tone(CREAM, 0.5))
    p.rect(mid + s * 16 - 1, eave + 9, 3, 2, tone(CREAM, 0.9))
  }
}

/** Oficina de radio: zócalo de piedra, troncos, ventanal con el mapa del archipiélago y porche con mecedora. */
function office(p: Painter, x0: number, x1: number, on: boolean): void {
  const eave = 47
  wall(p, x0 + 6, eave, x1 - 6, G - 12, 'log', PINE, { size: 8, eave: 5, seed: 17 })
  wall(p, x0 + 3, G - 16, x1 - 3, G, 'stone', STONE, { size: 7, seed: 18 })
  // Puerta (74 px) con farol y buzón.
  door(p, x0 + 31, G, 29, 71, TEAL, { frame: OAK, glass: 0.42, lit: on })
  lamp(p, x0 + 54, 74, 9, DARK_STEEL, { lit: on, arm: 4 })
  // Ventanal: dentro, el mapa del archipiélago con chinchetas y la emisora.
  const wx = x0 + 66
  p.begin()
  p.rect(wx - 3, 56, 86, 39, tone(OAK, 0.1))
  p.end({ ink: 0.6, shadow: 0.3 })
  p.area(wx, 59, wx + 80, 92, (_, y) => tone(on ? INDOOR : ramp('#a89070'), on ? 0.45 - (y - 59) * 0.02 : -0.05 - (y - 59) * 0.012))
  p.begin()
  p.area(wx + 6, 62, wx + 45, 85, (x, y) => {
    const u = x - wx - 6
    const land = [[8, 6, 5], [20, 13, 6], [31, 6, 4], [12, 17, 3], [33, 17, 4]].some(([a, b, r]) => Math.hypot((u - (a ?? 0)) / 1.4, y - 62 - (b ?? 0)) < (r ?? 0))
    return land ? tone(GREEN, 0.4) : tone(ramp('#7cc4d8', 0.8), 0.3)
  })
  p.end({ ink: 0.45, shadow: 0 })
  for (const [a, b] of [[14, 68], [26, 75], [37, 68]] as const) p.rect(wx + a, b, 2, 2, tone(RED, 0.3))
  p.begin()
  p.rect(wx + 52, 77, 24, 15, tone(DARK_STEEL, 0.1))
  p.rect(wx + 54, 79, 9, 6, rgb('#0e2a36'))
  for (const d of [66, 70]) p.rect(wx + d, 80, 3, 3, tone(AMBER, 0.4))
  p.rect(wx + 54, 87, 20, 1, tone(STEEL, 0.4))
  p.end({ ink: 0.5, shadow: 0.2 })
  p.life.push(motion('scope', wx + 55, 80, 7, 4, '#7fffb0', { s: 1 }))
  p.line(wx + 74, 77, wx + 77, 62, 1, tone(STEEL, 0.5))
  p.rect(wx + 40, 58, 1, 35, tone(OAK, 0.4))
  for (let j = 0; j < 30; j++) for (let i = 0; i < 5; i++) p.put(wx + 14 + i + Math.round((30 - j) * 0.4), 60 + j, [255, 255, 255], 0.13)
  // Jardinera con flores bajo el ventanal.
  p.begin()
  p.rect(wx - 4, 97, 88, 7, tone(OAK, 0.2))
  p.rect(wx - 4, 97, 88, 1, tone(OAK, 0.8))
  p.end({ ink: 0.6, shadow: 0.35 })
  for (let i = 0; i < 9; i++) clump(p, wx + 2 + i * 9.5, 96, 6, 4, i % 2 ? LEAF : LIME, 40 + i, { leaf: 3, ragged: 0.9, dots: i % 3 ? PINK : YEL, dotAmount: 0.35 })
  // Tejado con chimenea, buhardilla y mástil de radio.
  post(p, x1 - 34, 9, 32, 11, STONE)
  p.rect(x1 - 41, 7, 14, 3, tone(STONE, 0.6))
  p.life.push(motion('smoke', x1 - 34, 6, 12, 18, '#eae6e2', { c2: '#d2ccc8', s: 4 }))
  roof(p, x0 - 6, x1 + 7, 17, eave + 1, 16, 'shingle', SHINGLE, { seed: 19, cap: LEAF, capAmount: 0.12 })
  wall(p, x0 + 58, 23, x0 + 84, 40, 'log', PINE, { size: 5, seed: 23 })
  pane(p, x0 + 64, 27, 14, 11, { lit: on, frame: WHITE, cols: 2, rows: 2 })
  roof(p, x0 + 52, x0 + 90, 11, 25, 15, 'shingle', SHINGLE, { seed: 24 })
  truss(p, x1 - 62, 24, x1 - 62, 2, 7, 3, STEEL, 5)
  p.life.push(motion('beacon', x1 - 62, 2, 14, 12, '#ff5a4a', { s: 1 }))
  // Parabólica.
  p.begin()
  p.area(x1 - 26, 12, x1 - 6, 30, (x, y) => (Math.hypot((x - x1 + 16) / 9, (y - 21) / 8) > 1 ? null : tone(WHITE, 0.5 - (x - x1 + 16) * 0.05 - (y - 21) * 0.05)))
  p.end({ ink: 0.55, shadow: 0.3 })
  bar(p, x1 - 16, 21, x1 - 9, 16, 1.4, DARK_STEEL)
}

/** Patio: tablón de avisos, bidones, leña, mochilas y cantos. */
function yardStuff(p: Painter): void {
  // Tablón de avistamientos.
  for (const x of [890, 922]) post(p, x, 78, G, 3, OAK, { kind: 'wood', cap: true })
  p.begin()
  p.rect(886, 82, 40, 25, tone(PEG, 0.2))
  p.end({ ink: 0.6, shadow: 0.35 })
  for (const [x, y, w, h, r] of [[889, 85, 10, 8, CREAM], [902, 84, 9, 11, YEL], [914, 86, 9, 8, CREAM], [890, 96, 13, 8, TEAL], [907, 97, 15, 7, CREAM]] as const) {
    p.rect(x, y, w, h, tone(r, 0.4))
    p.rect(x + 2, y + 2, w - 4, 1, tone(OAK, -0.2))
    p.rect(x + 2, y + 4, w - 5, 1, tone(OAK, 0))
    p.put(x + w / 2, y, tone(RED, 0.3))
  }
  roof(p, 881, 931, 73, 82, 8, 'shingle', SHINGLE, { seed: 31 })
  // Leña apilada y hacha.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5 - r; i++) ball(p, 803 + i * 9 + r * 4.5, G - 4 - r * 8, 4.4, 4.2, PINE, { bare: false, tex: (_a, _b, dx, dy) => (Math.hypot(dx, dy) > 0.8 ? -0.9 : Math.sin(Math.hypot(dx, dy) * 11) * 0.3), end: { ink: 0.55, shadow: 0 } })
  limb(p, [[852, G - 2], [860, G - 26]], 2, 2, OAK, 3, { bark: 0.2 })
  p.begin()
  p.rect(856, G - 29, 10, 6, tone(STEEL, 0.5))
  p.end({ ink: 0.55, shadow: 0 })
  // Farola de entrada y mastil con la bandera del parque.
  lamp(p, 705, G, 58, DARK_STEEL, { lit: false, arm: 6 })
  for (const [x, r, h, k] of [[730, 7, 6, 1], [797, 6, 5, 2], [934, 9, 8, 3]] as const) rock(p, x, G + 1, r, h, STONE, k, { facet: 4, cap: LEAF })
  fernBush(p, 876, G, 11, FERN, 5)
  cycad(p, 790, G - 1, 15, LEAF, BARK, 7)
  tuft(p, 740, G, 9, 7, LIME, 9, { spread: 0.7 })
  rail(p, 868, 884, G - 1, 1, OAK)
  p.rect(704, 68, 4, 4, tone(AMBER, 0.4))
}

function light(p: Painter): void {
  p.glow(512, 26, 34, 20, WARM, 0.4, true)
  p.glow(620, 74, 90, 42, WARM, 0.35)
  p.glow(828, 76, 56, 34, WARM, 0.4)
  p.rect(618, 52, 9, 2, BULB)
  p.life.push(motion('glow', 780, 68, 46, 40, '#ffcf6a', { s: 2 }), motion('glow', 622, 58, 110, 70, '#ffcf6a', { s: 4 }))
}
