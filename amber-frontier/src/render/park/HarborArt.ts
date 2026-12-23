import { AMBER, awning, ball, bar, barrel, board, CONCRETE, crate, DARK_STEEL, door, GLASS, LIT, OAK, pane, PINE, poly, post, roof, STEEL, truss, wall, WHITE } from '../art/build'
import { clump } from '../art/nature'
import { Painter, ramp, tone, type RGB, type Ramp } from '../art/Painter'
import { emblem } from '../Crest'
import { BULB, CORAL, CREAM, GREEN, INDOOR, LEAF, LEAF_D, LIME, PINK, RED, SHINGLE, STONE, TEAL, WATER, YEL } from './parkKit'
import { fan, lookOf, shade } from './people'

/**
 * Puerto y estación de guardaparques del final del paseo (16 px por persona, 9 px por metro): casetas de
 * playa, taquilla de paseos en barca, cobertizo con dos gradas, casa del farero, estación con radar y garaje,
 * y el aeródromo con hangar y cabina de control. En primer plano (35 px por metro), el bote de remos.
 */
const HULL = ramp('#f4efe2', 0.9, '#5a6a90', '#ffffff')
const NAVY = ramp('#2f5f8c', 1, '#13224a', '#b8e4ff')
const TIN = ramp('#8fa8b0', 0.9, '#2c3c54', '#f0fbff')
const HOLE: RGB = [44, 40, 58]

/** Mar abierto al fondo, con el horizonte claro y su franja de espuma en la orilla. */
export function openSea(p: Painter, x0: number, x1: number, B: number, seed: number): void {
  p.area(x0, B - 17, x1, B + 1, (x, y) => {
    const t = (y - B + 17) / 17
    const l = 0.95 - t * 0.9 + (Math.abs(p.noise(x, y * 3, 12, seed) - 0.5) < 0.045 + t * 0.02 ? 0.45 : 0)
    if (x < x0 + 14 && (x - x0) / 14 < p.noise(x, y, 5, seed + 1)) return null
    return y < B - 15 ? tone(WATER, 1.1) : tone(WATER, l)
  })
}

/** Cuatro casetas de baño a rayas, de tablas y con tejadillo. */
export function beachHuts(p: Painter, x: number, B: number): void {
  for (const [i, r] of [CORAL, AMBER, TEAL, PINK].entries()) {
    const x0 = x + i * 23
    p.begin()
    p.area(x0, B - 21, x0 + 19, B, (px, y) => {
      const k = px - x0
      if (k === 0 || k === 18) return tone(WHITE, k ? -0.2 : 0.6)
      return tone(k % 6 < 3 ? r : CREAM, 0.3 - k * 0.02 + (p.relief(px, y, 3, i) - 0.5) * 0.3)
    })
    p.end({ ink: 0.55, shadow: 0.25 })
    door(p, x0 + 9, B, 8, 16, CREAM, { frame: r, kind: 'plank' })
    for (let j = 0; j < 3; j++) p.rect(x0 + 7, B - 13 + j * 2, 5, 1, tone(r, -0.3))
    poly(p, [[x0 - 3, B - 20], [x0 + 9, B - 31], [x0 + 22, B - 20]], (px, y) => tone(y > B - 23 || Math.abs(px - x0 - 9) > (y - B + 31) * 1.05 - 1 ? WHITE : r, 0.45))
    p.rect(x0 + 8, B - 25, 3, 3, tone(WHITE, 0.7))
  }
  // Tablas de surf y flotador apoyados en la última.
  for (const [d, r] of [[92, YEL], [97, NAVY]] as const) {
    p.begin()
    p.area(x + d, B - 22, x + d + 5, B, (px, y) => (Math.hypot((px - x - d - 2) / 2.6, (y - B + 11) / 11.4) > 1 ? null : tone(px === x + d + 2 ? CREAM : r, 0.4 - (px - x - d) * 0.12)))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
}

/** Taquilla de los paseos en barca: garita octogonal con salvavidas, horario y remos. */
export function boatKiosk(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x, B - 25, x + 34, B, 'plank', NAVY, { size: 4, eave: 4, seed: 4 })
  pane(p, x + 5, B - 20, 17, 10, { lit: on, frame: WHITE, cols: 2 })
  p.rect(x + 11, B - 16, 4, 4, tone(ramp('#c68a56', 0.8), 0.3))
  p.rect(x + 10, B - 18, 6, 2, tone(WHITE, 0.6))
  p.rect(x + 9, B - 12, 8, 2, tone(RED, 0.2))
  p.begin()
  p.rect(x + 3, B - 10, 21, 2, tone(PINE, 0.6))
  p.end({ ink: 0.5, shadow: 0.3 })
  roof(p, x - 5, x + 39, B - 37, B - 24, 10, 'shingle', CORAL, { seed: 8 })
  // Salvavidas.
  p.begin()
  p.area(x + 25, B - 20, x + 34, B - 11, (px, y) => {
    const d = Math.hypot(px - x - 29, y - B + 15.5)
    return d > 4.4 || d < 1.8 ? null : tone(Math.abs(px - x - 29) > Math.abs(y - B + 15.5) ? RED : WHITE, 0.4)
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  for (const d of [36, 39]) {
    p.line(x + d, B, x + d + 2, B - 27, 1, tone(PINE, 0.4))
    p.rect(x + d + 1, B - 33, 3, 8, tone(PINE, 0.7))
  }
}

/** Cobertizo de barcas: dos gradas en arco sobre el agua, desván con polea y tejado de teja. */
export function boathouse(p: Painter, x: number, B: number, on: boolean): void {
  const w = 104
  wall(p, x, B - 40, x + w, B, 'siding', RED, { size: 4, eave: 5, seed: 6 })
  wall(p, x - 1, B - 5, x + w + 1, B + 1, 'stone', STONE, { size: 5, seed: 7 })
  for (const [i, r] of [TEAL, AMBER].entries()) {
    const c = x + 24 + i * 40
    p.begin()
    p.area(c - 17, B - 29, c + 18, B + 1, (px, y) => {
      const u = (px - c) / 16
      const top = B - 27 + (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 9
      if (Math.abs(u) > 1.06 || y < top - 2) return null
      if (Math.abs(u) > 0.94 || y < top) return tone(WHITE, 0.5)
      if (y > B - 5) return tone(WATER, 0.1 + (Math.abs(p.noise(px, y * 3, 6, 4) - 0.5) < 0.08 ? 0.6 : 0))
      return on ? tone(INDOOR, 0.1 - (y - B + 28) * 0.03 - ((px - c + 40) % 7 === 0 ? 0.4 : 0)) : tone(OAK, -0.6 + ((px - c + 40) % 7 === 0 ? -0.3 : 0))
    })
    p.end({ ink: 0.55, shadow: 0 })
    // Barca vista de proa.
    p.begin()
    p.area(c - 9, B - 13, c + 10, B - 3, (px, y) => {
      const v = (y - B + 13) / 9
      const u = (px - c) / (9 * (1 - v * v * 0.75))
      if (Math.abs(u) > 1) return null
      return v < 0.16 ? tone(PINE, 0.7) : tone(v < 0.55 ? HULL : r, 0.35 - u * 0.5)
    })
    p.end({ ink: 0.55, shadow: 0 })
    p.rect(c, B - 12, 1, 9, tone(PINE, 0.2))
  }
  door(p, x + 91, B, 11, 20, OAK, { frame: WHITE })
  pane(p, x + 87, B - 32, 8, 8, { lit: on, frame: WHITE, cols: 2 })
  roof(p, x - 6, x + w + 6, B - 57, B - 38, 8, 'shingle', ramp('#5a7488', 1, '#1e2c4a', '#e0f2ff'), { seed: 14 })
  // Hastial central con la polea de izar.
  poly(p, [[x + 24, B - 38], [x + 44, B - 63], [x + 64, B - 38]], (px, y) => tone(Math.abs(px - x - 44) > (y - B + 63) * 0.8 - 2 ? WHITE : RED, 0.4 - ((y - B + 63) % 4 === 0 ? 0.5 : 0)))
  pane(p, x + 40, B - 52, 8, 9, { lit: on, frame: WHITE, cols: 2, arched: true })
  bar(p, x + 44, B - 60, x + 44, B - 57, 2, OAK)
  board(p, x + 32, B - 38, 25, 7, OAK, AMBER, { ink: 0.5, shadow: 0.2 })
  for (let i = 0; i < 4; i++) p.rect(x + 36 + i * 5, B - 35, 3, 1, tone(CREAM, 0.6))
  // Redes tendidas y flotadores.
  for (const d of [2, 82]) for (let i = 0; i < 4; i++) p.rect(x + d + (i % 2) * 2, B - 20 + i * 4, 2, 3, tone(i % 2 ? AMBER : CORAL, 0.4))
}

/** Casa del farero, de dos plantas, con porche y huerto; el faro la remata a la derecha. */
export function keeperHouse(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x + 12, B - 62, x + 20, B - 46, 'brick', RED, { size: 3, seed: 2 })
  wall(p, x + 4, B - 42, x + 62, B, 'plaster', CREAM, { seed: 3, eave: 4 })
  wall(p, x + 3, B - 6, x + 63, B, 'stone', STONE, { size: 5, seed: 5 })
  for (const d of [11, 28, 45]) {
    pane(p, x + d, B - 37, 9, 11, { lit: on, frame: NAVY, cols: 2, sill: true })
    for (const s of [-3, 11]) p.rect(x + d + s, B - 37, 2, 11, tone(NAVY, 0.1))
  }
  pane(p, x + 10, B - 18, 12, 10, { lit: on, frame: NAVY, cols: 2, sill: true })
  door(p, x + 34, B, 10, 18, NAVY, { frame: WHITE, lit: on })
  pane(p, x + 47, B - 18, 11, 10, { lit: on, frame: NAVY, cols: 2, sill: true })
  roof(p, x - 1, x + 67, B - 58, B - 40, 11, 'shingle', SHINGLE, { seed: 4 })
  // Porche con enredadera.
  for (const d of [3, 24, 44, 64]) post(p, x + d, B - 21, B, 1, WHITE)
  roof(p, x, x + 68, B - 27, B - 21, 3, 'shingle', SHINGLE, { seed: 9 })
  for (const [d, r] of [[4, PINK], [16, PINK], [56, YEL], [64, CORAL]] as const) clump(p, x + d, B - 23, 6, 3.4, LEAF, d, { leaf: 3, ragged: 0.8, dots: r, dotAmount: 0.3 })
  for (const d of [13, 52]) clump(p, x + d, B - 6, 6, 3, LEAF, d + 7, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.4 })
}

/** Estación de guardaparques: oficina, antenas y garaje abierto con el todoterreno. La torre va detrás. */
export function rangerStation(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x, B - 29, x + 46, B, 'log', PINE, { size: 4, eave: 4, seed: 5 })
  wall(p, x + 46, B - 25, x + 92, B, 'plank', GREEN, { size: 4, eave: 4, seed: 9 })
  wall(p, x - 1, B - 5, x + 47, B, 'stone', STONE, { size: 5, seed: 7 })
  pane(p, x + 5, B - 22, 14, 11, { lit: on, frame: CREAM, cols: 3, sill: true })
  shadeOf(p, x + 10, B - 12, on)
  door(p, x + 34, B, 10, 18, OAK, { frame: CREAM, lit: on })
  // Mapa del parque y tablón junto a la puerta.
  board(p, x + 21, B - 21, 7, 9, OAK, PINE, { ink: 0.45, shadow: 0.15 })
  p.rect(x + 22, B - 20, 5, 7, tone(LIME, 0.3))
  p.rect(x + 24, B - 18, 2, 3, tone(WATER, 0.4))
  // Garaje con el 4×4 dentro.
  p.begin()
  p.area(x + 50, B - 21, x + 90, B, (px, y) => (y < B - 19 || px < x + 52 || px > x + 87 ? tone(CREAM, 0.3) : on ? tone(INDOOR, -0.1 - (y - B + 19) * 0.02) : HOLE))
  p.end({ ink: 0.55, shadow: 0.15 })
  smallRover(p, x + 53, B)
  roof(p, x - 5, x + 50, B - 45, B - 28, 9, 'shingle', LEAF_D, { seed: 6 })
  roof(p, x + 44, x + 97, B - 35, B - 24, 4, 'metal', TIN, { seed: 7 })
  // Placa solar, antena de rejilla con su plato y anemómetro.
  p.begin()
  p.area(x + 60, B - 34, x + 84, B - 27, (px, y) => ((px - x - 60) % 6 === 0 || (y - B + 34) % 4 === 0 ? tone(STEEL, 0.4) : tone(NAVY, 0.2 + ((px + y) % 9 < 2 ? 0.7 : 0))))
  p.end({ ink: 0.5, shadow: 0.2 })
  truss(p, x + 12, B - 74, x + 12, B - 41, 3, 6, STEEL, 6)
  ball(p, x + 17, B - 62, 6, 6, WHITE, { gloss: 0.4 })
  ball(p, x + 19, B - 62, 3, 4, TIN, { bare: true })
  emblem(p, x + 34, B - 33, 3)
}
function shadeOf(p: Painter, x: number, base: number, on: boolean): void {
  p.rect(x + 1, base - 8, 3, 3, tone(ramp('#c68a56', 0.8), on ? 0 : 0.3))
  p.rect(x, base - 9, 5, 1, tone(OAK, 0.3))
  p.rect(x, base - 5, 5, 4, tone(GREEN, -0.1))
}

/** Todoterreno del parque a la escala del paseo (4,4 m). */
function smallRover(p: Painter, x: number, B: number): void {
  p.begin()
  p.area(x, B - 16, x + 33, B - 3, (px, y) => {
    const k = px - x
    const v = y - B + 16
    if (v < 7 && (k < 9 || k > 28 - (7 - v) * 0.2)) return null
    if (v < 7 && v > 0 && k > 10 && k < 27 && k !== 18) return tone(GLASS, 0.4 - v * 0.1 + ((k + v) % 8 < 2 ? 0.5 : 0))
    return tone(v === 9 || v === 10 ? CREAM : GREEN, 0.4 - v * 0.05)
  })
  p.end({ ink: 0.58, shadow: 0 })
  p.rect(x, B - 9, 2, 2, BULB)
  for (const d of [7, 26]) {
    ball(p, x + d, B - 3, 3.8, 3.8, DARK_STEEL, { l: -0.5, end: { ink: 0.6, shadow: 0 } })
    p.rect(x + d - 1, B - 4, 2, 2, tone(STEEL, 0.5))
  }
}

/** Hangar de chapa curva con las hojas corridas: dentro, el segundo helicóptero en revisión. */
export function hangar(p: Painter, x: number, B: number, on: boolean): void {
  const c = x + 52
  const hw = 51
  const top = (px: number): number => B - 47 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(px - c) / (hw + 1), 2.3)), 1 / 2.3)
  p.begin()
  p.area(c - hw, B - 48, c + hw + 1, B, (px, y) => {
    const t = top(px)
    if (y < t) return null
    if (y < t + 5) return tone(TIN, 0.75 - (px - c) * 0.012 + ((px - c + 60) % 8 === 0 ? -0.5 : 0))
    const u = Math.abs(px - c)
    if (u > 34) return tone(TIN, 0.2 - (px - c) * 0.006 + ((px - c + 60) % 5 === 0 ? -0.4 : 0.1))
    if (y < B - 34) return tone(TIN, 0.35 + ((y - B + 60) % 5 === 0 ? -0.35 : 0))
    if (y < B - 31) return tone(AMBER, (px + y + 200) % 8 < 4 ? 0.4 : -0.95)
    return on ? tone(INDOOR, 0.35 - (y - B + 31) * 0.03 - ((px - c + 60) % 14 === 0 ? 0.4 : 0)) : tone(DARK_STEEL, -0.55 + ((px - c + 60) % 14 === 0 ? 0.3 : 0) - (y - B + 31) * 0.01)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  // Helicóptero de frente: burbuja, patines y palas plegadas.
  bar(p, c - 25, B - 25, c + 25, B - 25, 1.2, STEEL)
  post(p, c, B - 25, B - 20, 2, STEEL)
  ball(p, c, B - 12, 11, 9, TEAL, { gloss: 0.4 })
  p.begin()
  p.area(c - 9, B - 19, c + 10, B - 8, (px, y) => (Math.hypot((px - c) / 9, (y - B + 13) / 6) > 1 || px === c ? null : tone(GLASS, 0.5 - (px - c) * 0.05 + ((px + y) % 9 < 2 ? 0.5 : 0))))
  p.end({ ink: 0.5, shadow: 0 })
  for (const d of [-10, 10]) bar(p, c + d * 0.6, B - 5, c + d, B - 1, 1.2, DARK_STEEL, { ink: 0.4, shadow: 0 })
  // Mecánico con su escalera, bidones y banco de herramientas.
  fan(p, c + 17, B - 1, lookOf(11, 4), false)
  for (const [d, r] of [[-30, RED], [-23, TEAL]] as const) barrel(p, c + d, B, 6, 8, r)
  crate(p, c + 25, B, 9, 7, PINE, 3)
  // Emblema alado del frontón y focos.
  for (const s of [-1, 1] as const) for (let i = 0; i < 3; i++) p.rect(s < 0 ? c - 6 - (11 - i * 3) : c + 6, B - 41 + i * 2, 12 - i * 3, 1, tone(WHITE, 0.6))
  emblem(p, c, B - 38, 3)
  for (const d of [-26, 26]) p.rect(c + d - 1, B - 35, 4, 2, on ? BULB : tone(CREAM, 0.6))
}

/** Cabina de control del aeródromo: planta baja de obra y fanal acristalado con el controlador. */
export function controlCabin(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x + 4, B - 26, x + 28, B, 'panel', CREAM, { size: 8, seed: 4 })
  door(p, x + 11, B, 9, 17, TEAL, { frame: WHITE, lit: on })
  pane(p, x + 19, B - 16, 7, 7, { lit: on, frame: WHITE, cols: 2 })
  poly(p, [[x + 4, B - 26], [x + 28, B - 26], [x + 32, B - 30], [x, B - 30]], CONCRETE)
  p.begin()
  p.area(x, B - 43, x + 33, B - 30, (px, y) => {
    if ((px - x) % 8 === 0) return tone(WHITE, 0.3)
    return tone(on ? LIT : GLASS, on ? 0.6 - (y - B + 43) * 0.05 : 0.1 + ((px + y) % 13 < 4 ? 0.6 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
  shade(p, x + 9, B - 30, 5, on ? [92, 58, 62] : [52, 84, 104])
  shade(p, x + 19, B - 30, 8, on ? [92, 58, 62] : [52, 84, 104])
  roof(p, x - 3, x + 36, B - 49, B - 42, 5, 'metal', TEAL, { seed: 5 })
  post(p, x + 7, B - 62, B - 49, 1, STEEL)
  post(p, x + 25, B - 58, B - 49, 1, STEEL)
}

/** Lancha de paseo del parque (7,5 m): casco blanco y azul, toldo a rayas y patrón al timón. */
export function motorLaunch(p: Painter, x: number, B: number): void {
  p.begin()
  p.area(x, B - 11, x + 70, B, (px, y) => {
    const k = px - x
    const v = (y - B + 11) / 10
    const bow = 69 - Math.pow(v, 1.3) * 13
    if (k > bow || k < v * 3 || y < B - 10 + Math.max(0, 1 - Math.pow(k / 60, 5) * 1.6) * 2) return null
    return tone(v > 0.72 ? NAVY : v > 0.44 && v < 0.58 ? CORAL : HULL, 0.5 - v * 0.5 + (k > bow - 3 ? 0.3 : 0))
  })
  p.end({ ink: 0.58, shadow: 0 })
  // Pasaje, toldo y parabrisas.
  for (const [d, k] of [[7, 2], [16, 5], [25, 8], [34, 13]] as const) fan(p, x + d, B - 7, lookOf(k, 21), false)
  p.begin()
  p.area(x + 1, B - 11, x + 44, B - 7, (px, y) => tone(HULL, y === B - 11 ? 0.8 : 0.2 - (px - x) * 0.004))
  p.end({ ink: 0.5, shadow: 0 })
  for (const d of [3, 23, 42]) post(p, x + d, B - 26, B - 11, 1, WHITE)
  awning(p, x, x + 47, B - 29, 4, NAVY, WHITE, { stripe: 5, flare: 0 })
  poly(p, [[x + 46, B - 9], [x + 49, B - 17], [x + 51, B - 17], [x + 50, B - 9]], GLASS)
  p.rect(x + 60, B - 14, 1, 4, tone(STEEL, 0.6))
  p.rect(x + 52, B - 13, 9, 1, tone(STEEL, 0.6))
}

/** Bote de remos del primer plano (3,4 m): tingladillo de pino, bancadas, remos y chaleco. */
export function rowboat(p: Painter, x: number, B: number, r: Ramp): void {
  const L = 118
  const sheer = (k: number): number => B - 22 - Math.pow(Math.abs(k - L * 0.46) / (L * 0.54), 2.4) * 9
  // Interior y bancadas.
  p.begin()
  p.area(x, B - 34, x + L, B - 14, (px, y) => {
    const k = px - x
    return y < sheer(k) - 4 || y > sheer(k) + 4 || k < 7 || k > L - 9 ? null : tone(OAK, (k % 9 === 0 ? -0.6 : -0.15) - (y - sheer(k)) * 0.05)
  })
  p.end({ ink: 0.5, shadow: 0 })
  for (const d of [30, 62, 90]) {
    p.begin()
    p.rect(x + d, B - 27, 12, 3, tone(PINE, 0.6))
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Remo cruzado y chaleco salvavidas.
  bar(p, x + 24, B - 33, x + 96, B - 26, 2, PINE)
  p.begin()
  p.area(x + 92, B - 30, x + 110, B - 23, (px, y) => (Math.hypot((px - x - 101) / 9, (y - B + 26.5) / 3.6) > 1 ? null : tone(PINE, 0.6)))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.rect(x + 64, B - 35, 9, 9, tone(CORAL, 0.3))
  p.rect(x + 67, B - 35, 3, 9, tone(AMBER, 0.6))
  p.end({ ink: 0.55, shadow: 0.2 })
  // Costado de tingladillo: cuatro tracas y la regala.
  p.begin()
  p.area(x, B - 34, x + L, B + 1, (px, y) => {
    const k = px - x
    const top = sheer(k)
    const v = (y - top) / (B - top)
    if (v < 0 || v > 1) return null
    const l = Math.pow(v, 2) * 11
    const q = Math.pow(v, 1.6) * 20
    if (k < l || k > L - q - 1) return null
    if (y < top + 3) return tone(PINE, 0.75 - (y - top) * 0.25)
    const s = v * 4.2
    return tone(v < 0.42 ? r : HULL, 0.35 - (s - Math.floor(s)) * 0.55 - k * 0.002 + (p.noise(px * 0.4, y, 6, 3) - 0.5) * 0.35)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Escálamo, argolla y cabo.
  p.rect(x + 47, sheer(47) - 3, 3, 4, tone(STEEL, 0.4))
  p.rect(x + L - 12, B - 21, 3, 3, tone(STEEL, 0.6))
}

/** Boya de amarre del primer plano. */
export function buoy(p: Painter, x: number, B: number, r: Ramp): void {
  ball(p, x, B - 5, 8, 7, r, { gloss: 0.7, tex: (_, __, ___, dy) => (Math.abs(dy) < 0.22 ? 0.9 : 0) })
  post(p, x, B - 17, B - 11, 2, STEEL)
}
