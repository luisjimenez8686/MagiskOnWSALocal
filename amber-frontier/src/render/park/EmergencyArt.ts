import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { AMBER, ball, bar, cable, CONCRETE, DARK_STEEL, LIT, OAK, PINE, post, STEEL, WHITE } from '../art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { hash } from '../sprites/dino/Raster'

/**
 * Arte de las emergencias del Parque: por dónde se ha roto cada recinto, las balizas de su perímetro y el robot de
 * respaldo de las lagunas. Se hornea la primera vez que hace falta y se dibuja a la escala del primer plano (35 px/m).
 */
export type BreachKind = 'log' | 'cable' | 'wall' | 'net' | 'gate'

export const BREACH_W = 104
export const BREACH_H = GAME_HEIGHT - 24
/** Centro del boquete y línea del suelo dentro del lienzo. */
export const BREACH_X = BREACH_W / 2
const G = GROUND_Y - 24 + 6

/** De dónde saltan las chispas de cada una (px desde el centro y desde arriba del lienzo). */
export const SPARKS: Readonly<Record<BreachKind, readonly (readonly [number, number])[]>> = {
  log: [[-27, G - 20], [26, G - 14]],
  cable: [[-24, G - 22], [27, G - 12]],
  wall: [[-22, G - 32], [24, G - 24]],
  net: [[-17, 40], [20, 54]],
  gate: [[-25, G - 34], [24, G - 22]],
}

const ROPE = ramp('#d8bd84')
const YELLOW = ramp('#f0c22e', 1, '#6a3a1c', '#fffbd0')
const COPPER = ramp('#d06a3a')
const SOIL = ramp('#7a5638')
const NET = ramp('#e6ecef', 0.8, '#7a8aa8', '#ffffff')

/** Terrones y polvo por delante, para que la pieza no parezca pegada. */
function rubble(p: Painter, r: Ramp, seed: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const x = BREACH_X + (hash(i, 1, seed) - 0.5) * 74
    const s = 1.6 + hash(i, 2, seed) * 2.6
    ball(p, x, G - s * 0.4 + hash(i, 3, seed) * 4, s, s * 0.72, r, { end: { ink: 0.5, shadow: 0.2 } })
  }
}

/** Tronco partido: astillas claras en la punta. */
function snapped(p: Painter, x: number, h: number, w: number, seed: number): void {
  p.begin()
  p.area(x - w / 2, G - h - 6, x + w / 2 + 1, G + 2, (px, y) => {
    const u = ((px - x) / (w / 2)) || 0
    const cut = G - h + (hash(Math.round(px), 4, seed) - 0.5) * 9
    if (y < cut) return null
    return tone(y < cut + 4 ? PINE : OAK, (y < cut + 4 ? 0.7 : 0.25) - u * 0.6 + (p.noise(px * 3, y * 0.5, 4, seed) - 0.5) * 0.6)
  })
  p.end({ ink: 0.62, shadow: 0.25 })
}

const BAKE: Readonly<Record<BreachKind, (p: Painter) => void>> = {
  // Empalizada reventada: troncos partidos a los lados y dos tumbados en medio.
  log(p) {
    snapped(p, 14, 44, 9, 3)
    snapped(p, 24, 24, 9, 5)
    snapped(p, 80, 20, 9, 8)
    snapped(p, 90, 40, 9, 11)
    for (const y of [G - 30, G - 17]) for (const [a, b, d] of [[9, 27, 9], [77, 95, 7]] as const) cable(p, a, y, b, y + d * 0.4, 2, tone(ROPE, 0.4))
    cable(p, 27, G - 14, 38, G - 2, 5, tone(ROPE, 0.1))
    bar(p, 30, G + 1, 70, G - 7, 8, OAK)
    bar(p, 66, G - 9.5, 71.5, G - 6.5, 6, PINE)
    bar(p, 44, G + 4, 84, G + 2, 7, OAK)
    ball(p, 85, G + 2, 2.4, 3.4, PINE, { end: { ink: 0.5, shadow: 0 } })
    for (let i = 0; i < 9; i++) p.line(34 + i * 5, G + 5 + (i % 3), 38 + i * 5, G + 3 + (i % 2) * 2, 1, tone(PINE, 0.5))
    rubble(p, SOIL, 4, 7)
  },
  // Cerca electrificada: un poste vencido, los aisladores al aire y los cables por el suelo.
  cable(p) {
    post(p, 12, G - 60, G + 2, 6, STEEL, { bands: 11, cap: true })
    bar(p, 84, G + 1, 100, G - 50, 6, STEEL)
    for (let i = 0; i < 5; i++) {
      const y = G - 54 + i * 11
      p.rect(15, y - 1, 3, 3, tone(COPPER, 0.2))
      const x1 = 88 + (G - y) * 0.27
      p.rect(x1 - 4, y + 5, 3, 3, tone(COPPER, -0.1))
      // Cada cable se partió por un sitio y cuelga enroscado.
      const c = tone(YELLOW, i % 2 ? 0.1 : 0.5)
      const reach = 11 + hash(i, 7, 2) * 9
      cable(p, 17, y, 17 + reach, Math.min(G + 2, y + 17 + i * 3), 4, c)
      cable(p, x1 - 4, y + 6, x1 - 6 - reach, Math.min(G + 3, y + 24 + i * 2), 5, c)
    }
    for (const [a, b] of [[30, 58], [48, 80]] as const) cable(p, a, G + 1, b, G + 3, -3, tone(YELLOW, 0))
    // Placa de aviso doblada, colgando de un tornillo.
    p.begin()
    p.area(6, G - 40, 20, G - 28, (x, y) => (y - (G - 40) < (x - 6) * 0.34 || y - (G - 30) > (x - 6) * 0.34 ? null : tone(YELLOW, 0.5 - (x - 6) * 0.05)))
    p.end({ ink: 0.6, shadow: 0.25 })
    p.line(13, G - 36, 11, G - 32, 1, tone(DARK_STEEL, -0.6))
    p.line(11, G - 32, 14, G - 32, 1, tone(DARK_STEEL, -0.6))
    p.line(14, G - 32, 12, G - 28, 1, tone(DARK_STEEL, -0.6))
    rubble(p, CONCRETE, 9, 6)
  },
  // Muro blindado: boquete con las planchas dobladas hacia fuera y la armadura al aire.
  wall(p) {
    const cx = BREACH_X
    const hole = (x: number, y: number): number => Math.hypot((x - cx) / 27, (y - G + 6) / 42) + (p.noise(x, y, 6, 3) - 0.5) * 0.34
    p.begin()
    p.area(4, G - 62, 100, G + 3, (x, y) => {
      if (hole(x, y) < 1) return null
      const k = y - (G - 62)
      const l = (cx - x) * 0.006 + p.relief(x, y, 6, 3) * 0.55 - (k % 18 === 0 ? 0.6 : 0) - (x % 24 === 4 ? 0.5 : 0) + (hole(x, y) < 1.12 ? 0.5 : 0)
      if (k >= 8 && k < 13) return tone(AMBER, (x + y) % 10 < 5 ? 0.35 : -0.95)
      return tone(k < 3 ? STEEL : CONCRETE, l)
    })
    p.end({ ink: 0.62, shadow: 0.3 })
    for (const [x0, y0, x1, y1] of [[29, G - 34, 41, G - 24], [30, G - 18, 43, G - 14], [77, G - 32, 66, G - 21], [78, G - 16, 64, G - 12], [48, G - 50, 50, G - 37], [59, G - 49, 56, G - 36]] as const) bar(p, x0, y0, x1, y1, 1.6, STEEL, { ink: 0.5, shadow: 0 })
    bar(p, 27, G - 40, 40, G - 47, 5, DARK_STEEL)
    bar(p, 78, G - 38, 67, G - 46, 5, DARK_STEEL)
    rubble(p, CONCRETE, 12, 11)
  },
  // Aviario: la malla rajada de arriba abajo, con los jirones colgando y un tirante suelto.
  net(p) {
    const cx = BREACH_X
    const edge = (y: number, s: number): number => 7 + Math.sin(y * 0.09) * 9 + (hash(Math.round(y / 3), 5, s) - 0.5) * 6
    for (let y = 4; y < 84; y++) for (let x = 10; x < 95; x++) {
      const d = x - cx
      const a = edge(y, d < 0 ? 1 : 2)
      if (Math.abs(d) < a) continue
      const fade = Math.min(1, (y - 3) / 10, (84 - y) / 16, (42 - Math.abs(d)) / 12)
      const warp = Math.round(Math.max(0, 14 - (Math.abs(d) - a)) * 0.4)
      if ((x + y + warp) % 7 !== 0 && (x - y + 700 - warp) % 7 !== 0 && Math.abs(d) - a > 1) continue
      if (fade < bayer(x, y)) continue
      p.put(x, y, tone(NET, Math.abs(d) - a < 1.4 ? 0.8 : 0.1), 0.95)
    }
    for (const [x, y, l, s] of [[34, 40, 22, -1], [40, 58, 19, -1], [66, 34, 24, 1], [70, 60, 17, 1]] as const) for (let i = 0; i < 3; i++) cable(p, x + i * 3 * s, y + i * 3, x + i * 3 * s + s * (4 - i), y + l + i * 5, 2 * s, tone(NET, 0.5 - i * 0.3))
    bar(p, 18, 8, 48, 34, 3, WHITE)
    cable(p, 48, 34, 53, 62, 4, tone(STEEL, 0.2))
    ball(p, 53, 63, 2, 2, STEEL, { end: { ink: 0.5, shadow: 0 } })
  },
  // Compuerta de la laguna: marco de acero en pie y las rejas abiertas a la fuerza.
  gate(p) {
    for (const x of [12, 92]) post(p, x, G - 66, G + 4, 7, DARK_STEEL, { bands: 13, cap: true })
    bar(p, 8, G - 64, 96, G - 64, 6, DARK_STEEL)
    for (let i = 0; i < 7; i++) {
      const x = 22 + i * 10
      const mid = i > 1 && i < 5
      if (!mid) {
        const b = i < 3 ? -5 : 5
        for (let y = G - 60; y < G + 3; y++) {
          const u = (y - (G - 60)) / 63
          p.rect(x + Math.sin(u * Math.PI) * b - 1, y, 3, 1, tone(STEEL, 0.2 - u * 0.4))
        }
      } else {
        bar(p, x, G - 60, x + (i - 3) * 6 - 2, G - 46 - (i === 3 ? 0 : 5), 3, STEEL)
        bar(p, x + (i - 3) * 5, G + 3, x + (i - 3) * 9 + 2, G - 10 - (i % 2) * 5, 3, STEEL)
      }
    }
    bar(p, 16, G - 34, 27, G - 30, 3, STEEL)
    bar(p, 88, G - 32, 77, G - 27, 3, STEEL)
    for (const [x, y] of [[12, G - 40], [92, G - 22], [30, G - 64]] as const) ball(p, x, y, 4, 2.4, ramp('#3f8f7a'), { end: { ink: 0.4, shadow: 0 } })
  },
}

export function breachArt(k: BreachKind): HTMLCanvasElement {
  const p = new Painter(BREACH_W, BREACH_H)
  BAKE[k](p)
  return p.canvas()
}

export const BEACON_W = 16
export const BEACON_H = 46
/** Centro de la lámpara, desde arriba. */
export const BEACON_LAMP = 6
/** Baliza de perímetro de 1,3 m que sale del suelo: mástil con franjas y lámpara giratoria (`f` = cara encendida). */
export function beaconArt(red: boolean, f: number): HTMLCanvasElement {
  const p = new Painter(BEACON_W, BEACON_H)
  p.begin()
  p.area(5, 13, 11, BEACON_H - 3, (x, y) => tone(Math.floor((y - 13) / 6) % 2 ? DARK_STEEL : YELLOW, 0.45 - (x - 5) * 0.2))
  p.end({ ink: 0.62, shadow: 0 })
  p.begin()
  p.rect(2, BEACON_H - 5, 12, 4, tone(DARK_STEEL, 0.2))
  p.rect(2, BEACON_H - 5, 12, 1, tone(DARK_STEEL, 0.7))
  p.end({ ink: 0.6, shadow: 0 })
  lens(p, 8, BEACON_LAMP, red, f)
  p.begin()
  p.rect(4, 11, 8, 2, tone(STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0 })
  return p.canvas()
}

export const BUOY_W = 26
export const BUOY_H = 34
/** Boya de la laguna: flotador rojo y blanco con la misma lámpara. */
export function buoyArt(red: boolean, f: number): HTMLCanvasElement {
  const p = new Painter(BUOY_W, BUOY_H)
  bar(p, 9, 22, 12, 12, 1.6, STEEL)
  bar(p, 17, 22, 14, 12, 1.6, STEEL)
  ball(p, 13, 26, 11, 6, ramp('#d8433a'), { color: (_x, y) => (y > 23 && y < 27 ? WHITE : null), end: { ink: 0.6, shadow: 0 } })
  lens(p, 13, BEACON_LAMP, red, f)
  return p.canvas()
}

function lens(p: Painter, cx: number, cy: number, red: boolean, f: number): void {
  const c = red ? ramp('#e23b2e', 1, '#5a0f1c', '#ffe0c8') : ramp('#f59e0b', 1, '#7a2c10', '#fffbe0')
  p.begin()
  p.area(cx - 4, cy - 5, cx + 5, cy + 5, (x, y) => {
    const u = (x - cx) / 4
    if (y < cy - 2 && Math.hypot(u, (y - cy + 2) / 3) > 1.05) return null
    // La cara encendida va girando dentro de la tulipa.
    const lit = f === 0 ? -9 : f === 1 ? -0.5 : f === 2 ? 0 : 0.5
    return tone(c, Math.abs(u - lit) < 0.4 ? 1 : 0.15 - Math.abs(u) * 0.3)
  })
  p.end({ ink: 0.62, shadow: 0 })
}

/** Resplandor redondo en trama, para las lámparas y las chispas. */
export function haloArt(color: string, r: number, k: number): HTMLCanvasElement {
  const p = new Painter(r * 2, r * 2)
  const c = rgb(color)
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r
    const q = Math.floor(k * (1 - d) * (1 - d) * 14 + bayer(x, y)) / 14
    if (d < 1 && q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}

export const SWEEP_W = 60
export const SWEEP_H = 26
/** Haz de la lámpara hacia la derecha; al girar se encoge y cambia de lado. */
export function sweepArt(color: string): HTMLCanvasElement {
  const p = new Painter(SWEEP_W, SWEEP_H)
  const c = rgb(color)
  for (let x = 0; x < SWEEP_W; x++) for (let y = 0; y < SWEEP_H; y++) {
    const u = x / SWEEP_W
    const d = Math.abs(y + 0.5 - SWEEP_H / 2) / (2 + u * 11)
    if (d > 1) continue
    const q = Math.floor(0.62 * (1 - u) * (1 - d * 0.7) * 12 + bayer(x, y)) / 12
    if (q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}

export const ROV_W = 34
export const ROV_H = 22
/** Robot de respaldo de las lagunas (1 m): flotador amarillo, jaula, dos propulsores y emisor calmante. */
export function rescueRov(f: number): HTMLCanvasElement {
  const p = new Painter(ROV_W, ROV_H)
  p.begin()
  p.area(4, 8, 30, 18, (x, y) => (y === 8 || y === 17 || (x - 4) % 8 === 0 || x === 29 ? tone(STEEL, 0.6 - (y - 8) * 0.07) : tone(DARK_STEEL, -0.6)))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(2, 0, 32, 10, (x, y) => (Math.pow(Math.abs((x - 16.5) / 14.5), 5) + Math.pow(Math.abs((y - 4.5) / 4.5), 4) > 1 ? null : tone(AMBER, 0.85 - y * 0.13 - (x === 11 || x === 22 ? 0.5 : 0))))
  p.end({ ink: 0.62, shadow: 0 })
  p.rect(14, 3, 6, 2, tone(WHITE, 0.8))
  for (const x of [8, 25]) {
    ball(p, x, 13, 3, 3, DARK_STEEL, { end: { ink: 0.5, shadow: 0 } })
    if (f === 0) p.rect(x - 2, 13, 5, 1, tone(STEEL, 0.9))
    else p.rect(x, 11, 1, 5, tone(STEEL, 0.9))
  }
  ball(p, 16.5, 17, 4, 3, ramp('#2fbf8f'), { gloss: 1, end: { ink: 0.55, shadow: 0 } })
  p.rect(30, 11, 3, 3, tone(LIT, 0.95))
  return p.canvas()
}

