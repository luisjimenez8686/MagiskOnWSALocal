import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import { AMBER, ball, bar, board, CONCRETE, DARK_STEEL, GLASS, LIT, OAK, PINE, post, rail, roof, STEEL, wall, WHITE } from '../art/build'
import { fernBush } from '../art/flora'
import { clump, rock, tuft } from '../art/nature'
import { ramp, rgb, tone, type Painter } from '../art/Painter'
import { motion } from '../Motion'
import { emblem } from '../Crest'
import { BARK, CREAM, FERN, LEAF, LIME, PINK, RED, SHINGLE, STONE, TEAL, WARM } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { LANDING, planks, REACH, type Strip } from './islandKit'

/**
 * Puente de madera y piedra entre dos islas (13 m) y, donde empieza una isla submarina, la esclusa: un
 * edificio de lado a lado de la franja que el vehículo atraviesa por dentro, seco por una puerta y bajo el
 * agua por la otra.
 */
const W = SAFARI.islandW
const END = W + SAFARI.bridgeW
const DECK = GROUND_Y + 1
const FOAM = rgb('#f6feff')
const HULL = ramp('#5d7f9a', 1, '#152848', '#eaf6ff')
const PIPE = ramp('#d0823c', 0.95)

export function* causeway(st: Strip): Generator<void, void> {
  const { s } = st
  const wetL = s.env === 'aquatic'
  const wetR = s.next === 'aquatic'
  if (wetL && wetR) return
  const sea = W + REACH
  const a = wetL ? sea : W - LANDING
  const b = wetR ? sea : END + LANDING
  st.still(1, (p) => bridge(p, a, b, st.lit), {
    light: st.lit ? (p) => {
      for (let x = W + 40; x < END; x += 95) if (x > a + 20 && x < b - 20) p.life.push(motion('glow', x + 8, 84, 60, 50, '#ffcf6a', { s: x % 7 }))
    } : undefined,
  })
  yield
  // Baranda y farolas del lado de acá: por delante del vehículo, muy bajas para no taparlo.
  st.still(3, (p) => {
    for (let x = Math.ceil(a / 38) * 38; x < b; x += 38) post(p, x, 130, GAME_HEIGHT, 4, BARK, { kind: 'wood', cap: true })
    for (let x = Math.ceil(a / 38) * 38; x < b - 38; x += 38) for (let k = 0; k <= 38; k++) {
      const y = 132 + Math.sin((k / 38) * Math.PI) * 3
      p.put(x + k, y, tone(CREAM, 0.3 - (k % 4 === 0 ? 0.6 : 0)))
      p.put(x + k, y + 1, tone(OAK, 0))
    }
  })
  yield
  if (wetL !== wetR) st.still(3, (p) => lock(p, sea, wetL ? -1 : 1, st.lit), {
    light: st.lit ? (p) => p.glow(sea, 84, 90, 40, WARM, 0.24) : undefined,
  })
}

function bridge(p: Painter, a: number, b: number, on: boolean): void {
  // Pilas de piedra con su rompiente, y celosía de madera.
  for (let x = W + 20; x < END; x += 84) {
    if (x < a - 10 || x > b + 10) continue
    p.begin()
    p.area(x - 9, DECK + 6, x + 10, GAME_HEIGHT, (px, y) => tone(STONE, 0.35 - (px - x) * 0.06 + p.relief(px, y, 5, 3) * 0.6 - (y % 6 === 0 ? 0.5 : 0)))
    p.end({ ink: 0.55, shadow: 0.2 })
    p.rect(x - 13, 137, 27, 1, FOAM, 0.8)
  }
  // Baranda del fondo y farolas.
  rail(p, a, b, DECK - 27, 26, OAK, 14)
  p.begin()
  p.rect(a, DECK - 29, b - a, 3, tone(PINE, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
  for (let x = W + 40; x < END; x += 95) {
    if (x < a + 20 || x > b - 20) continue
    post(p, x, 76, DECK, 4, BARK, { kind: 'wood' })
    bar(p, x, 82, x + 9, 78, 2, DARK_STEEL)
    p.begin()
    p.rect(x + 5, 79, 7, 2, tone(DARK_STEEL, 0.2))
    p.rect(x + 6, 81, 5, 7, on ? tone(LIT, 0.9) : tone(AMBER, 0.6))
    p.rect(x + 6, 88, 5, 1, tone(DARK_STEEL, 0))
    p.end({ ink: 0.55, shadow: 0 })
    clump(p, x - 6, 98, 6, 4, x % 2 ? LEAF : LIME, x, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: 0.3 })
  }
  // Tablero de tablones con su canto y las rodadas de hierro.
  planks(p, a, b, DECK, 13)
  // Pórticos de bienvenida en cada cabecera, con el emblema.
  for (const x of [W + 8, END - 8]) {
    if (x < a || x > b) continue
    post(p, x, 24, DECK, 8, BARK, { kind: 'wood', cap: true })
    rock(p, x - 5, DECK + 4, 9, 10, STONE, x, { facet: 5, cap: LEAF })
    rock(p, x + 7, DECK + 5, 8, 7, STONE, x + 1, { facet: 5 })
    const s = x < (W + END) / 2 ? -1 : 1
    bar(p, x, 36, x + s * 22, 27, 4, BARK)
    p.line(x + s * 17, 29, x + s * 17, 35, 1, tone(DARK_STEEL, 0))
    board(p, x + (s < 0 ? -27 : 7), 35, 21, 24, SHINGLE, AMBER)
    emblem(p, x + s * 17, 46, 5)
    fernBush(p, x + s * 16, DECK + 5, 10, FERN, x)
    tuft(p, x - s * 12, DECK + 5, 9, 7, LIME, x, { spread: 0.7 })
  }
}

/** Esclusa: 300 px de ancho y toda la altura. `dir` = lado por el que se sale al puente (−1: el mar queda a la izquierda). */
function lock(p: Painter, cx: number, dir: -1 | 1, on: boolean): void {
  const h = 140
  const x0 = cx - h
  const x1 = cx + h
  // Cuerpo: hormigón abajo, planchas remachadas arriba y contrafuertes.
  wall(p, x0 + 6, 28, x1 - 6, GAME_HEIGHT, 'panel', HULL, { size: 28, seed: 61, wear: RED, wearAmount: 0.05 })
  wall(p, x0 + 2, 106, x1 - 2, GAME_HEIGHT, 'concrete', CONCRETE, { size: 24, seed: 62 })
  for (const x of [x0 + 9, cx - 72, cx + 72, x1 - 10]) {
    p.begin()
    p.area(x - 8, 22, x + 9, GAME_HEIGHT, (px, y) => {
      const u = (px - x) / 8
      if (y % 18 < 2 && Math.abs(u) < 0.8) return tone(HULL, 0.8 - (px % 4 === 0 ? 0.9 : 0))
      return tone(HULL, 0.5 - u * 0.65 - (y - 22) * 0.003)
    })
    p.end({ ink: 0.6, shadow: 0.45 })
  }
  // Franja de peligro en el arranque de los muros.
  p.begin()
  p.area(x0 + 1, 122, x1 - 1, 128, (x, y) => (Math.floor((x + y) / 7) % 2 ? tone(AMBER, 0.45) : tone(DARK_STEEL, -0.5)))
  p.end({ ink: 0.55, shadow: 0.2 })
  // Compuerta central: disco acorazado con volante.
  ball(p, cx, 80, 37, 37, HULL, { gloss: 0.3, base: 84, tex: (_x, _y, dx, dy) => (Math.abs(Math.hypot(dx, dy) - 0.74) < 0.035 ? -0.9 : Math.hypot(dx, dy) > 0.78 && Math.abs(((Math.atan2(dy, dx) / Math.PI) * 9) % 1) < 0.2 ? 0.7 : 0) })
  p.begin()
  p.area(cx - 15, 65, cx + 16, 96, (x, y) => {
    const d = Math.hypot(x - cx, y - 80)
    const ang = Math.atan2(y - 80, x - cx)
    if (d > 14.5) return null
    if (d > 11 || d < 3.6) return tone(RED, 0.5 - (x - cx + y - 80) * 0.03)
    return Math.abs(Math.sin(ang * 1.5)) < 0.17 ? tone(RED, 0.1) : null
  })
  p.end({ ink: 0.6, shadow: 0.45 })
  // Ojos de buey: agua a un lado, bosque al otro.
  for (const s of [-1, 1] as const) {
    const wet = s === dir * -1
    const x = cx + s * 105
    ball(p, x, 72, 19, 19, STEEL, { gloss: 0.2 })
    p.area(x - 15, 57, x + 16, 88, (px, y) => {
      if (Math.hypot(px - x, y - 72) > 14.5) return null
      if (on) return tone(LIT, 0.7 - (y - 58) * 0.02)
      return tone(wet ? ramp('#2f9fd0') : GLASS, 0.6 - (y - 58) * 0.03 + ((px + y) % 17 < 4 ? 0.35 : 0))
    })
    if (wet) p.life.push(motion('bubbles', x - 9, 82, 18, 22, '#e8fbff', { s: 4 }))
    // Rótulo: gota o rueda.
    board(p, x - 13, 96, 26, 12, wet ? TEAL : SHINGLE, WHITE)
    for (let k = -8; k <= 8; k++) for (const j of [0, 4]) if (wet) p.put(x + k, 100 + j + Math.round(Math.sin(k * 0.9)), tone(CREAM, 0.7))
    if (!wet) for (const d of [-5, 5]) p.area(x + d - 3, 99, x + d + 4, 106, (px, y) => (Math.abs(Math.hypot(px - x - d, y - 102) - 2.4) < 0.9 ? tone(CREAM, 0.7) : null))
  }
  // Manómetro de nivel, tuberías con válvula y escalera.
  for (const [x, top, r] of [[cx - 52, 34, PIPE], [cx + 52, 34, TEAL]] as const) {
    post(p, x, top, 122, 6, r, { bands: 26 })
    bar(p, x, 50, x + (x < cx ? -12 : 12), 50, 5, r)
    ball(p, x, 62, 5, 5, RED, { end: { ink: 0.55, shadow: 0.2 } })
  }
  // Sala de control en la azotea, con su ventanal corrido, semáforos y sirena.
  wall(p, cx - 66, 8, cx + 67, 30, 'panel', CREAM, { size: 20, seed: 65 })
  p.begin()
  p.rect(cx - 58, 12, 117, 12, tone(DARK_STEEL, -0.2))
  p.area(cx - 56, 14, cx + 57, 23, (x, y) => ((x - cx) % 19 === 0 ? tone(DARK_STEEL, 0.3) : on ? tone(LIT, 0.8 - (y - 14) * 0.05) : tone(GLASS, 0.6 - (y - 14) * 0.06 + ((x + y) % 21 < 5 ? 0.4 : 0))))
  p.end({ ink: 0.55, shadow: 0.2 })
  roof(p, cx - 74, cx + 75, 2, 9, 5, 'metal', TEAL, { seed: 66 })
  p.begin()
  p.rect(x0, 26, x1 - x0, 5, tone(CONCRETE, 0.5))
  p.rect(x0, 30, x1 - x0, 1, tone(CONCRETE, -0.6))
  p.end({ ink: 0.6, shadow: 0.5 })
  rail(p, x0 + 2, cx - 68, 17, 9, WHITE, 9)
  rail(p, cx + 69, x1 - 2, 17, 9, WHITE, 9)
  for (const s of [-1, 1]) {
    const x = cx + s * 105
    p.begin()
    p.rect(x - 8, 36, 17, 9, tone(DARK_STEEL, 0))
    p.rect(x - 6, 38, 5, 5, tone(RED, s === dir ? -0.7 : 0.6))
    p.rect(x + 2, 38, 5, 5, tone(LEAF, s === dir ? 0.9 : -0.7))
    p.end({ ink: 0.55, shadow: 0.35 })
  }
  p.life.push(motion('beacon', cx - 88, 16, 16, 12, '#ffb03a', { s: 2 }), motion('beacon', cx + 88, 16, 16, 12, '#ffb03a', { s: 5 }))
  // Bocas a cada lado: marco grueso; del lado del mar rezuma agua, del lado del puente crece hiedra.
  for (const s of [-1, 1] as const) {
    const x = cx + s * (h - 3)
    p.begin()
    p.area(x - 6, 26, x + 7, GAME_HEIGHT, (px, y) => (Math.floor(y / 9) % 2 && Math.abs(px - x) < 3 ? tone(AMBER, 0.4) : tone(DARK_STEEL, 0.4 - (px - x) * 0.09)))
    p.end({ ink: 0.6, shadow: 0.4 })
    if (s === dir) for (let i = 0; i < 9; i++) clump(p, x - s * (5 + hash(i, 7) * 16), 34 + i * 9, 6 + hash(i, 5) * 4, 5, i % 3 ? LEAF : LIME, 80 + i, { leaf: 3, ragged: 0.9, dots: PINK, dotAmount: i % 4 === 0 ? 0.25 : 0 })
    else p.life.push(motion('drip', x - s * 9, 44, 8, 70, '#bfe9ff', { s: 3 }))
  }
}
