import type { SkyGood } from '../../game/world/Sky'
import { AMBER, ball, bar, DARK_STEEL, dome, OAK, poly, STEEL, WHITE } from '../art/build'
import { clamp, Painter, ramp, rgb, tone } from '../art/Painter'

/** Piezas sueltas del cielo, a la escala del equipo (35 px por metro): ala delta, globo sonda, puentes y lo que se recoge. */

const TEAL = ramp('#2fa39a', 1, '#12304a', '#e4fff4')
const CREAM = ramp('#f6ead0', 0.85, '#8a7a90', '#ffffff')
const SCARLET = ramp('#d8523a', 1, '#4a1430', '#ffd8b8')
const ROPE = ramp('#c9a468', 1, '#5a3a34', '#fff0c8')

/** Ala delta de 3,8 m de quilla, vista de lado y volando hacia la derecha; `WING_BAR` = centro de la barra que se agarra. */
export const WING_W = 136
export const WING_H = 48
export const WING_BAR = { x: 86, y: 43 } as const
export function wingArt(): HTMLCanvasElement {
  const p = new Painter(WING_W, WING_H)
  // Media vela del otro lado, a contraluz.
  poly(p, [[131, 12], [70, 4], [22, 3], [34, 9]], (x) => tone(x > 92 ? TEAL : CREAM, -0.75), { end: { ink: 0.4, shadow: 0 } })
  // Quilla, montante y trapecio de control con sus cables.
  bar(p, 10, 13, 132, 12, 1.6, STEEL)
  for (const [a, b, c, d] of [[74, 12, 130, 12], [74, 1, 131, 12], [74, 1, 16, 13], [86, 43, 129, 13], [86, 43, 22, 14]] as const) p.line(a, b, c, d, 1, tone(DARK_STEEL, 0.5), 0.7)
  p.line(74, 1, 74, 12, 1, tone(STEEL, 0.4))
  bar(p, 77, 13, 72, 42, 1.6, STEEL)
  bar(p, 79, 13, 100, 42, 1.6, STEEL)
  bar(p, 71, 43, 101, 43, 2.2, DARK_STEEL)
  // Media vela cercana: paños de color, nervios y el borde que bate.
  poly(p, [[133, 12], [104, 14], [66, 21], [20, 32], [6, 31], [13, 25], [9, 15], [60, 9]], (x, y) => {
    const u = (133 - x) / 127
    const rib = (x + y * 0.8) % 21
    const r = u < 0.24 ? TEAL : u < 0.34 ? AMBER : u > 0.86 ? SCARLET : CREAM
    return tone(r, 0.62 - (y - 9) * 0.036 - (rib < 1 ? 0.45 : rib < 2.2 ? -0.18 : 0) + (p.noise(x, y, 6, 3) - 0.5) * 0.25)
  }, { end: { ink: 0.55, shadow: 0.2 } })
  return p.canvas()
}

/** Globo sonda: 1,3 m de látex blanco, su paracaídas y el instrumento colgando. */
export const BALLOON_W = 50
export const BALLOON_H = 104
export const BALLOON_CY = 26
export function balloonArt(): HTMLCanvasElement {
  const p = new Painter(BALLOON_W, BALLOON_H)
  const c = 25
  p.begin()
  p.area(1, 2, 49, 56, (x, y) => {
    const v = (y - BALLOON_CY) / (y < BALLOON_CY ? 23 : 28)
    const u = (x - c) / (22.5 * (y > BALLOON_CY ? 1 - v * v * 0.24 : 1))
    const d = u * u + v * v
    if (d > 1) return null
    const shine = Math.hypot(u + 0.42, v + 0.45)
    return tone(CREAM, 0.42 - u * 0.5 - v * 0.42 + (shine < 0.2 ? 0.5 : 0) - (Math.abs(u) > 0.82 ? 0.2 : 0))
  })
  p.end({ ink: 0.5, shadow: 0.1 })
  poly(p, [[c - 2, 54], [c + 2, 54], [c + 3, 58], [c - 3, 58]], SCARLET)
  p.line(c, 58, c, 66, 1, tone(OAK, 0.4))
  p.begin()
  p.area(c - 8, 64, c + 9, 74, (x, y) => {
    const w = 8 * Math.sin(clamp((y - 63) / 9, 0, 1) * 1.57)
    return Math.abs(x - c) > w ? null : tone(Math.floor((x - c + 16) / 4) % 2 ? SCARLET : WHITE, 0.4 - (x - c) * 0.05)
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  p.line(c - 7, 74, c, 88, 1, tone(OAK, 0.3))
  p.line(c + 7, 74, c, 88, 1, tone(OAK, 0.3))
  p.begin()
  p.rect(c - 5, 88, 11, 12, tone(WHITE, 0.3))
  p.rect(c - 5, 88, 11, 2, tone(WHITE, 0.7))
  p.rect(c - 5, 94, 11, 2, tone(AMBER, 0.5))
  p.rect(c + 2, 97, 2, 2, rgb('#8ff0c0'))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.line(c + 5, 90, c + 10, 101, 1, tone(DARK_STEEL, 0.4))
  return p.canvas()
}

/** Poste de un puente colgante: dos palos cruzados con amarre. `POST_TOP` = altura del pasamanos. */
export const POST_W = 16
export const POST_H = 42
export const POST_TOP = 34
export function bridgePost(): HTMLCanvasElement {
  const p = new Painter(POST_W, POST_H)
  bar(p, 5, POST_H, 7, 3, 4.4, OAK, { ink: 0.55, shadow: 0.2 })
  ball(p, 7, 3, 3, 2.4, OAK)
  for (const y of [POST_H - POST_TOP, POST_H - 6] as const) {
    p.begin()
    for (let k = 0; k < 4; k++) p.rect(3, y - 2 + k, 8, 1, tone(ROPE, k % 2 ? -0.1 : 0.55))
    p.end({ ink: 0.5, shadow: 0.1 })
  }
  // Viento que lo sujeta al suelo.
  p.line(8, 8, 15, POST_H - 1, 1, tone(ROPE, 0))
  return p.canvas()
}
export const ROPES = ROPE
export const PLANKS = OAK

/** Cúpula de aire de la Laguna: por ella se sale con el helicóptero en seco. Se abre por la mitad. */
export const DOME_W = 344
export const DOME_H = 128
export function domeArt(): { glass: HTMLCanvasElement; ring: HTMLCanvasElement } {
  const p = new Painter(DOME_W, DOME_H)
  dome(p, DOME_W / 2, DOME_H, DOME_W / 2 - 3, DOME_H - 4, ramp('#9fe6f0', 0.9, '#2a7aa8', '#ffffff'), { ribs: 10, rings: 4, frame: STEEL })
  // Cristal: casi todo transparente, con el brillo y las varillas enteras.
  const g = new Painter(DOME_W, DOME_H)
  for (let y = 0; y < DOME_H; y++) for (let x = 0; x < DOME_W; x++) {
    const c = p.get(x, y)
    if (!c) continue
    const metal = Math.abs(c[0] - c[2]) < 34
    g.put(x, y, c, metal ? 0.8 : 0.17 + (c[0] > 200 ? 0.25 : 0))
  }
  const r = new Painter(DOME_W, 12)
  r.begin()
  r.area(0, 0, DOME_W, 11, (x, y) => (Math.min(x, DOME_W - 1 - x) < (y > 5 ? y - 5 : 0) * 1.6 ? null : tone(x % 34 < 3 ? DARK_STEEL : y < 3 ? STEEL : AMBER, 0.5 - y * 0.09 - (x % 34 === 3 ? 0.3 : 0))))
  r.end({ ink: 0.6, shadow: 0.2 })
  return { glass: g.canvas(), ring: r.canvas() }
}

/** Lo que brilla en las cimas: fibra de liana, orquídea y piedra del cielo. */
export const GOOD = 20
export function goodArt(id: SkyGood): HTMLCanvasElement {
  const p = new Painter(GOOD, GOOD)
  if (id === 'fiber') {
    const g = ramp('#9ac63e', 1, '#244a30', '#f6ffc8')
    p.begin()
    p.area(1, 3, 19, 18, (x, y) => {
      const d = Math.hypot((x - 9.5) / 8.4, (y - 10.5) / 6.6)
      return d > 1 || d < 0.36 ? null : tone(g, (Math.floor(d * 11 + (x > 10 ? 0.4 : 0)) % 2 ? -0.35 : 0.5) - (y - 10) * 0.05)
    })
    p.end({ ink: 0.6, shadow: 0.2 })
    p.rect(7, 2, 4, 6, tone(ROPE, 0.4))
    p.rect(7, 4, 4, 1, tone(ROPE, -0.4))
  } else if (id === 'orchid') {
    const v = ramp('#d77af0', 1, '#5a1f7a', '#fff0ff')
    p.line(10, 11, 8, 19, 1, tone(ramp('#5a9a3e'), 0))
    p.begin()
    for (const [a, w, l] of [[-1.57, 3.2, 0.6], [-0.35, 3.4, 0.2], [3.49, 3.4, 0.5], [0.85, 2.7, -0.1], [2.3, 2.7, 0.2]] as const) for (let k = 1; k < 8; k++) for (let j = -4; j <= 4; j++) {
      if (Math.abs(j) > w * Math.sin((k / 8) * Math.PI)) continue
      p.put(10 + Math.cos(a) * k - Math.sin(a) * j, 9 + Math.sin(a) * k + Math.cos(a) * j, tone(v, l + 0.3 - Math.abs(j) * 0.12 - k * 0.03))
    }
    p.end({ ink: 0.55, shadow: 0.15 })
    p.rect(9, 9, 3, 3, tone(AMBER, 0.6))
    p.rect(9, 11, 3, 2, tone(SCARLET, 0.3))
  } else {
    const s = ramp('#8fa8f4', 1, '#252a78', '#f4f8ff')
    poly(p, [[10, 0], [17, 7], [14, 16], [9, 19], [3, 13], [4, 5]], (x, y) => tone(s, (x < 9 ? 0.55 : -0.1) - (y - 8) * 0.05 + (Math.abs(x - 9 - (y - 8) * 0.12) < 0.8 ? 0.5 : 0)))
  }
  return p.canvas()
}

/** Tabla de un puente y saco del arnés de quien vuela. */
export const PLANK_W = 8
export function plankArt(k: number): HTMLCanvasElement {
  const p = new Painter(PLANK_W, 5)
  p.rect(0, 0, PLANK_W, 4, tone(OAK, 0.05))
  p.rect(0, 0, PLANK_W, 1, tone(OAK, 0.75 - k * 0.12))
  p.rect(0, 1, PLANK_W, 1, tone(OAK, 0.3 - k * 0.1))
  p.rect(PLANK_W - 1, 0, 1, 4, tone(OAK, -0.8))
  p.rect(0, 4, PLANK_W, 1, rgb('#1c1a2a'), 0.55)
  p.put(1 + k * 2, 1, tone(OAK, -0.5))
  return p.canvas()
}
export const BAG_W = 40
export function bagArt(): HTMLCanvasElement {
  const p = new Painter(BAG_W, 16)
  p.begin()
  p.area(1, 2, BAG_W, 15, (x, y) => {
    const u = x / BAG_W
    const half = 5.4 - Math.pow(1 - u, 3) * 3.4
    const v = (y - 8.5) / half
    return Math.abs(v) > 1 ? null : tone(x > 30 ? AMBER : TEAL, 0.45 - v * 0.6 - (x % 9 === 0 ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.15 })
  return p.canvas()
}
