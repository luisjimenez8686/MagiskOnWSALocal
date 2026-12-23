import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import {
  AMBER, bar, barrel, board, cable, crate, DARK_STEEL, lamp, LIT, OAK, pane, PINE, post, rail, roof, STEEL, wall, WHITE,
} from '../art/build'
import { cycad, fernBush, treeFern } from '../art/flora'
import { clump, ground, rock, tuft, water } from '../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { emblem } from '../Crest'
import { AQUA, BARK, CORAL, CREAM, FERN, INDOOR, LEAF, LIME, PINK, RED, SHINGLE, SOIL, STONE, TEAL, TURF, WARM, YEL } from '../park/parkKit'
import { rise } from './LandIsland'
import { GATES, track, type Strip } from './islandKit'

/** Casa del Estuario: soporte de kayaks, varadero con la lancha en su foso, mirador y un faro de bocana. */
const G = GROUND_Y + 4
const BASIN = ramp('#3fa6c0', 0.9, '#134a72', '#eafcff')

export function* dockHouse(st: Strip): Generator<void, void> {
  const on = st.lit
  rise(st, GATES[0] - 30, GATES[1] + 30, 'water', 8)
  yield
  st.swing(1, GROUND_Y + 3, 2, 2.4, (p) => {
    treeFern(p, 486, G, 80, FERN, BARK, 31)
    treeFern(p, 800, G, 74, LEAF, BARK, 33)
    treeFern(p, 928, G, 66, FERN, BARK, 35)
  })
  st.still(1, (p) => {
    ground(p, () => 122, GAME_HEIGHT, SOIL, { turf: TURF, blades: 3, turfH: 4, stones: STONE, stoneAmount: 0.05, seed: 9 })
    kayaks(p, 492, 594)
    boatHall(p, 604, 784, on)
    lookout(p, 796, 868, on)
    lighthouse(p, 898, on)
    track(p, st.x0, st.x1)
  }, {
    light: on ? (p) => {
      p.glow(694, 78, 96, 44, WARM, 0.36)
      p.glow(898, 17, 26, 16, rgb('#fff0b0'), 0.7, true)
      p.life.push(motion('glow', 694, 66, 150, 84, '#ffcf6a', { s: 2 }), motion('beam', 898, 17, 130, 30, '#fff2b8', { s: 1 }))
    } : undefined,
  })
  yield
  st.still(1, (p) => {
    lamp(p, 598, G, 58, DARK_STEEL, { lit: on, arm: 6 })
    for (const [x, k] of [[482, 1], [790, 2], [874, 3], [926, 4]] as const) clump(p, x, G - 1, 8, 7, k % 2 ? LEAF : LIME, 70 + k, { leaf: 3, ragged: 0.8, dots: k % 2 ? PINK : YEL, dotAmount: 0.2 })
    fernBush(p, 604, G, 10, FERN, 6)
    cycad(p, 788, G, 15, LEAF, BARK, 4)
    crate(p, 880, G, 17, 14, PINE, 5)
    barrel(p, 921, G, 14, 19, TEAL, { hoops: STEEL })
    tuft(p, 508, G, 9, 7, LIME, 9, { spread: 0.7 })
  })
}

/** Tres kayaks (4 m) en su soporte, con las palas y los chalecos. */
function kayaks(p: Painter, x0: number, x1: number): void {
  for (const x of [x0 + 12, x1 - 16]) {
    post(p, x, 46, G, 5, OAK, { kind: 'wood', cap: true })
    for (const y of [66, 87, 108]) bar(p, x, y + 3, x + 9, y - 1, 3, OAK)
  }
  for (const [i, r] of ([CORAL, AMBER, TEAL] as readonly Ramp[]).entries()) {
    const y = 58 + i * 21
    p.begin()
    p.area(x0 - 14, y - 7, x1 + 16, y + 8, (x, yy) => {
      const u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2 + 15)
      const lift = Math.pow(Math.abs(u), 3) * 4
      const hw = 6.4 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.8)
      const v = yy - y + lift
      if (Math.abs(v) > hw) return null
      if (Math.abs(u + 0.06) < 0.17 && v < -1.5) return tone(DARK_STEEL, -0.5)
      return tone(Math.abs(v + 0.5) < 0.8 ? WHITE : r, 0.45 - v * 0.13 - Math.abs(u) * 0.3)
    })
    p.end({ ink: 0.6, shadow: 0.35 })
  }
  roof(p, x0 - 4, x1 + 8, 30, 47, 8, 'thatch', ramp('#c8a058', 1, '#4e3030', '#fff0c0'), { seed: 41 })
  for (const [i, r] of ([RED, AMBER, RED] as readonly Ramp[]).entries()) {
    p.begin()
    p.area(x0 + 34 + i * 17, 49, x0 + 45 + i * 17, 60, (x, y) => {
      const u = x - x0 - 34 - i * 17
      return (y < 52 && u > 3 && u < 8) || u < 0 ? null : tone(r, 0.4 - u * 0.06 - (y === 55 ? 0.6 : 0))
    })
    p.end({ ink: 0.5, shadow: 0.2 })
  }
}

/** Varadero: nave de tablas abierta al frente con el foso de agua, la lancha en eslingas y el altillo de velas. */
function boatHall(p: Painter, x0: number, x1: number, on: boolean): void {
  const eave = 46
  p.area(x0 + 6, eave, x1 - 6, G, (x, y) => tone(on ? INDOOR : ramp('#8f7458'), on ? (x % 10 === 0 ? 0 : 0.55) : -0.3 - (y - eave) * 0.005 - (x % 10 === 0 ? 0.35 : 0) + (p.noise(x, y * 0.3, 4, 3) - 0.5) * 0.4))
  // Altillo con velas enrolladas, remos y salvavidas.
  p.begin()
  p.rect(x0 + 8, 63, x1 - x0 - 16, 3, tone(PINE, 0.5))
  p.rect(x0 + 8, 66, x1 - x0 - 16, 2, tone(OAK, -0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const [x, w, r] of [[14, 40, CREAM], [60, 34, CORAL], [128, 34, CREAM]] as const) {
    p.begin()
    p.area(x0 + x, 55, x0 + x + w, 63, (px, y) => (Math.pow((px - x0 - x - w / 2) / (w / 2), 8) + Math.pow((y - 59) / 4, 2) > 1 ? null : tone(r, 0.5 - (y - 56) * 0.14 - ((px - x0 - x) % 11 === 0 ? 0.7 : 0))))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  p.area(x0 + 100, 50, x0 + 113, 63, (x, y) => {
    const d = Math.hypot(x - x0 - 106, y - 57)
    return d > 5.8 || d < 2.8 ? null : tone(Math.floor((Math.atan2(y - 57, x - x0 - 106) / Math.PI + 1) * 4) % 2 ? WHITE : RED, 0.3)
  })
  // Foso con agua y su defensa de neumáticos.
  const a = x0 + 20
  const b = x1 - 20
  water(p, a, b, 112, G + 1, BASIN, 6, { glint: rgb('#f4ffff') })
  p.life.push(motion('glint', a, 114, b - a, 11, '#f4ffff', { s: 3 }))
  motorLaunchBig(p, (a + b) / 2, 113)
  for (const x of [a - 3, b]) {
    p.begin()
    p.rect(x, 108, 4, G - 108, tone(STONE, 0.2))
    p.end({ ink: 0.55, shadow: 0.25 })
  }
  // Grúa con eslingas.
  p.begin()
  p.rect(x0 + 6, 69, x1 - x0 - 12, 4, tone(AMBER, 0.3))
  p.rect(x0 + 6, 72, x1 - x0 - 12, 1, tone(AMBER, -0.7))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const x of [(a + b) / 2 - 34, (a + b) / 2 + 26]) {
    p.begin()
    p.rect(x - 5, 71, 11, 5, tone(DARK_STEEL, 0.3))
    p.end({ ink: 0.5, shadow: 0 })
    cable(p, x, 76, x, 92, 0, [70, 66, 72])
  }
  // Estructura: pilares, arriostres y piñón con respiradero.
  for (const x of [x0 + 3, x1 - 4]) {
    post(p, x, eave - 2, G, 9, BARK, { kind: 'wood' })
    rock(p, x, G + 2, 9, 9, STONE, x, { facet: 5, cap: LEAF })
  }
  bar(p, x0 + 7, eave + 16, x0 + 22, eave + 1, 4, BARK)
  bar(p, x1 - 8, eave + 16, x1 - 23, eave + 1, 4, BARK)
  roof(p, x0 - 11, x1 + 10, 15, eave, 14, 'tile', TEAL, { seed: 43 })
  wall(p, x0 + 66, 16, x1 - 66, 36, 'siding', CREAM, { size: 4, seed: 44 })
  pane(p, x0 + 74, 20, x1 - x0 - 148, 12, { lit: on, frame: WHITE, cols: 4 })
  roof(p, x0 + 58, x1 - 58, 3, 18, 15, 'tile', TEAL, { seed: 45 })
  board(p, (x0 + x1) / 2 - 27, 39, 54, 13, OAK, AMBER)
  emblem(p, (x0 + x1) / 2 - 15, 45, 4)
  for (let i = 0; i < 3; i++) for (let k = 0; k < 24; k++) p.put((x0 + x1) / 2 - 5 + k, 43 + i * 3 + Math.round(Math.sin(k * 0.8 + i) * 1), tone(AQUA, 0.7))
}

/** Lancha a escala del primer plano (4,6 m), izada un palmo sobre el agua. */
function motorLaunchBig(p: Painter, cx: number, y: number): void {
  const L = 118
  const x0 = Math.round(cx - L / 2)
  p.begin()
  p.area(x0, y - 21, x0 + L, y + 1, (x, yy) => {
    const u = (x - x0) / L
    const v = (yy - y + 21) / 21
    const sheer = Math.pow(u, 3) * 0.16
    if (v < 0.2 - sheer || u > 1 - Math.pow(v, 1.5) * 0.2 || u < v * 0.03) return null
    if (v < 0.32 - sheer) return tone(PINE, 0.6)
    if (Math.abs(v - 0.56) < 0.05) return tone(AMBER, 0.4)
    return v > 0.76 ? tone(RED, 0.2 - (v - 0.76)) : tone(WHITE, 0.55 - v * 0.7)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  // Parabrisas, volante, asientos y fueraborda.
  p.begin()
  p.line(x0 + 58, y - 32, x0 + 67, y - 17, 2, tone(STEEL, 0.6))
  p.line(x0 + 59, y - 32, x0 + 66, y - 32, 1, tone(WHITE, 0.6))
  p.rect(x0 + 55, y - 24, 2, 7, tone(DARK_STEEL, 0))
  for (const [x, w] of [[22, 13], [40, 13]] as const) {
    p.rect(x0 + x, y - 27, 4, 11, tone(TEAL, 0.4))
    p.rect(x0 + x, y - 20, w, 4, tone(TEAL, 0.1))
  }
  p.rect(x0 - 7, y - 25, 10, 11, tone(DARK_STEEL, 0.3))
  p.rect(x0 - 7, y - 25, 10, 2, tone(RED, 0.3))
  p.rect(x0 - 4, y - 14, 4, 16, tone(DARK_STEEL, 0))
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Mirador de la ría: tarima con telescopio, regla de mareas y banco. */
function lookout(p: Painter, x0: number, x1: number, on: boolean): void {
  for (let x = x0 + 4; x <= x1; x += 21) post(p, x, G - 24, G, 5, BARK, { kind: 'wood' })
  p.begin()
  p.rect(x0 - 3, G - 28, x1 - x0 + 7, 5, tone(PINE, 0.3))
  p.rect(x0 - 3, G - 28, x1 - x0 + 7, 1, tone(PINE, 0.9))
  for (let x = x0; x < x1; x += 7) p.rect(x, G - 27, 1, 4, tone(OAK, -0.5))
  p.end({ ink: 0.6, shadow: 0.35 })
  rail(p, x0 - 2, x1 + 2, G - 28, 27, WHITE, 11)
  // Telescopio de monedas.
  post(p, x0 + 24, G - 62, G - 28, 4, STEEL)
  bar(p, x0 + 14, G - 68, x0 + 38, G - 62, 7, TEAL)
  p.rect(x0 + 38, G - 64, 3, 5, tone(AMBER, 0.5))
  // Regla de mareas con su manómetro iluminado.
  p.begin()
  p.rect(x1 - 17, 58, 9, G - 28 - 58, tone(WHITE, 0.5))
  for (let y = 62; y < G - 32; y += 4) p.rect(x1 - 17, y, y % 8 === 2 ? 6 : 3, 1, tone(DARK_STEEL, 0))
  p.rect(x1 - 17, 72, 9, 3, tone(RED, 0.3))
  p.rect(x1 - 19, 54, 13, 5, on ? tone(LIT, 0.6) : tone(AMBER, 0.4))
  p.end({ ink: 0.55, shadow: 0.3 })
  // Escalones.
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.rect(x1 + 2 + i * 7, G - 21 + i * 8, 9, 4, tone(PINE, 0.4))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
}

/** Faro de bocana, de 3,5 m: torre a franjas, balconcillo y linterna. */
function lighthouse(p: Painter, cx: number, on: boolean): void {
  p.begin()
  p.area(cx - 18, 26, cx + 19, G, (x, y) => {
    const v = (y - 26) / (G - 26)
    const hw = 10 + v * 7
    const u = (x - cx) / hw
    if (Math.abs(u) > 1) return null
    return tone(Math.floor(v * 4.6) % 2 ? RED : CREAM, 0.6 - u * 0.75 - (Math.abs((v * 4.6) % 1) < 0.05 ? 0.4 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.4 })
  wall(p, cx - 20, G - 10, cx + 21, G, 'stone', STONE, { size: 5, seed: 51 })
  pane(p, cx - 4, 46, 8, 12, { lit: on, frame: WHITE, arched: true, cols: 1 })
  pane(p, cx - 4, 82, 8, 12, { lit: on, frame: WHITE, arched: true, cols: 1 })
  p.begin()
  p.rect(cx - 15, 25, 31, 3, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0.4 })
  rail(p, cx - 15, cx + 16, 19, 6, WHITE, 5)
  p.begin()
  p.rect(cx - 8, 10, 17, 15, on ? tone(LIT, 0.9) : tone(BASIN, 0.6))
  for (const d of [-8, -3, 3, 8]) p.rect(cx + d, 10, 1, 15, tone(DARK_STEEL, 0))
  p.end({ ink: 0.55, shadow: 0 })
  roof(p, cx - 12, cx + 13, 2, 11, 10, 'metal', SHINGLE, { seed: 53 })
}
