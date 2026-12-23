import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, PINE, post, STEEL, WHITE } from '../art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { CREAM, emblem, RED, TEAL } from '../park/parkKit'

/**
 * Los dos vehículos del Safari, de ocho metros y seis plazas en hilera: el Ámbar Rover (camión de tres ejes con
 * toldo) y el Ámbar Nautilo (submarino de cúpula panorámica). Cada uno son dos láminas, una detrás y otra delante
 * de quienes van sentados; las ruedas y la hélice van aparte porque giran.
 */
export const { w: ROVER_W, h: ROVER_H } = FIELD_PROPS.rover
export const { w: NAUTILUS_W, h: NAUTILUS_H } = FIELD_PROPS.nautilus
/** Centro de cada asiento (de atrás adelante) y altura del borde de la puerta y de la cúpula. */
export const SEATS = [36, 69, 102, 135, 168, 201] as const
export const ROVER_DOOR = 58
export const NAUTILUS_RIM = 58
/** Ejes: centro de cada rueda. */
export const AXLES = [42, 78, 246] as const
export const AXLE_Y = 84
export const WHEEL = 32
/** Eje de la hélice del submarino. */
export const PROP_X = 9
export const PROP_Y = 74

const SAND = ramp('#efc070', 1, '#7a3f34', '#fff6d0')
const LEATHER = ramp('#a8623a', 1, '#3e1c26', '#ffd9a8')
const RUBBER = ramp('#4a4d5e', 1, '#191a28', '#a8b0c4')
const CANVAS = ramp('#f2e6c8', 0.9, '#7a6478', '#ffffff')
const HULL = ramp('#f5b23c', 1, '#8a3a24', '#fff6c4')
const MUD = ramp('#9a6a40')

/** Rueda todoterreno en cuatro posiciones de giro. */
export function wheelArt(k: number): HTMLCanvasElement {
  const p = new Painter(WHEEL, WHEEL)
  const c = WHEEL / 2 - 0.5
  p.begin()
  p.area(0, 0, WHEEL, WHEEL, (x, y) => {
    const d = Math.hypot(x - c, y - c)
    const a = Math.atan2(y - c, x - c) + (k * Math.PI) / 20
    if (d > 15 || (d > 13.8 && Math.abs(((a / Math.PI) * 10 + 20) % 1) < 0.36)) return null
    const l = 0.15 - (x - c + y - c) * 0.035
    if (d > 9.6) return tone(RUBBER, l + (d > 12.4 && Math.abs(((a / Math.PI) * 10 + 20) % 1) < 0.5 ? 0.35 : 0) - (Math.abs(d - 10.4) < 0.5 ? 0.5 : 0))
    if (d > 8.2) return tone(STEEL, l + 0.6)
    if (d < 2.8) return tone(AMBER, 0.6)
    // Llanta de seis radios con sus huecos.
    return Math.abs(((a / Math.PI) * 3 + 6) % 1 - 0.5) < 0.24 && d > 3.8 ? tone(DARK_STEEL, -0.7) : tone(STEEL, l + 0.35)
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p.canvas()
}

function seat(p: Painter, x: number, base: number): void {
  p.begin()
  p.area(x - 14, base - 24, x + 2, base + 4, (px, y) => {
    const u = px - x + 12 + (y - base) * 0.18
    if (y < base - 6) return u < 0 || u > 7 ? null : tone(LEATHER, 0.55 - u * 0.09 - ((y - base) % 6 === 0 ? 0.4 : 0))
    return tone(LEATHER, 0.35 - (y - base + 6) * 0.08)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Lo que queda detrás del pasaje: costado lejano, asientos, volante y montantes del otro lado. */
export function roverBack(): HTMLCanvasElement {
  const p = new Painter(ROVER_W, ROVER_H)
  const D = ROVER_DOOR
  p.area(16, D - 6, 224, D + 6, (_x, y) => tone(LEATHER, -0.7 + (y - D + 6) * 0.04))
  p.begin()
  p.rect(14, D - 9, 210, 4, tone(SAND, -0.1))
  p.end({ ink: 0.55, shadow: 0 })
  for (const x of [24, 88, 152, 216]) post(p, x, 18, D - 6, 2, DARK_STEEL)
  for (const x of SEATS) seat(p, x, D)
  p.line(219, D - 4, 213, D - 14, 1, tone(DARK_STEEL, 0.2))
  p.begin()
  p.area(207, D - 22, 217, D - 8, (x, y) => (Math.abs(Math.hypot((x - 212) / 3, (y - D + 15) / 6.5) - 0.85) < 0.28 ? tone(DARK_STEEL, 0.1) : null))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}

/** Por delante del pasaje: carrocería, toldo con su baca cargada, parabrisas y faros. */
export function roverFront(lit: boolean): HTMLCanvasElement {
  const p = new Painter(ROVER_W, ROVER_H)
  const D = ROVER_DOOR
  const arch = (x: number, y: number, r: number): boolean => AXLES.some((a) => Math.hypot(x - a, y - AXLE_Y) < r)
  // Bastidor y estribo.
  p.begin()
  p.area(18, 82, 276, 90, (x, y) => (arch(x, y, 17) ? null : tone(DARK_STEEL, y < 84 ? 0.3 : -0.2)))
  p.rect(100, 90, 122, 3, tone(STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0 })
  for (const x of [112, 160, 208]) p.rect(x, 86, 2, 5, tone(DARK_STEEL, 0.1))
  // Carrocería de una pieza: caja, puertas y capó.
  const top = (x: number): number => (x < 226 ? D : D + 4 + (x - 226) * 0.055 + Math.max(0, x - 276) * 0.5)
  p.begin()
  p.area(8, D, 284, 86, (x, y) => {
    const t = top(x)
    if (y < t || arch(x, y, 19)) return null
    if (x < 11 && (y < D + 2 || y > 83)) return null
    const v = y - t
    if (y >= 72 && y < 77) return tone(TEAL, 0.35 - (y - 72) * 0.16)
    if (y === 77) return tone(AMBER, 0.7)
    const n = p.noise(x, y, 5, 3)
    if (y > 78 && n > 0.62 - (y - 78) * 0.035) return tone(MUD, 0.2)
    return tone(SAND, (v < 2 ? 0.95 : 0.5 - v * 0.022) - (y > 80 ? 0.35 : 0) + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Juntas, tiradores y bisagras de las puertas.
  for (const [i, x] of [20, 53, 86, 119, 152, 185, 218].entries()) {
    for (let y = D + 2; y < 82; y++) if (!arch(x, y, 20)) p.put(x, y, tone(SAND, -0.75))
    if (i > 1 && i < 6) {
      p.rect(x + 5, D + 6, 7, 2, tone(DARK_STEEL, 0.1))
      p.rect(x + 5, D + 5, 7, 1, tone(SAND, -0.6))
    }
  }
  // Emblema de la reserva en la puerta central.
  p.begin()
  p.area(125, D + 2, 147, D + 24, (x, y) => (Math.hypot(x - 135.5, y - D - 12.5) < 10 ? tone(CREAM, 0.6) : null))
  p.end({ ink: 0.55, shadow: 0 })
  emblem(p, 135, D + 12, 5)
  // Aletas de goma sobre cada rueda.
  for (const a of AXLES) {
    p.begin()
    p.area(a - 24, AXLE_Y - 24, a + 25, AXLE_Y + 1, (x, y) => {
      const d = Math.hypot(x - a, y - AXLE_Y)
      return d > 22 || d < 18 ? null : tone(RUBBER, 0.45 - (d - 18) * 0.2 - (x - a) * 0.01)
    })
    p.end({ ink: 0.55, shadow: 0 })
  }
  // Capó: rejillas, cierre y matrícula; morro con calandra, faros y defensa con cabrestante.
  for (let i = 0; i < 5; i++) p.rect(232 + i * 4, 66, 2, 4, tone(SAND, -0.8))
  p.rect(256, 64, 3, 3, tone(DARK_STEEL, 0.2))
  p.begin()
  p.area(277, 65, 285, 84, (x, y) => tone(DARK_STEEL, y % 3 === 0 ? 0.5 : -0.4 - (x - 277) * 0.03))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, 274, 70, 5.5, 5.5, STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.area(270, 66, 279, 75, (x, y) => (Math.hypot(x - 274, y - 70) < 4 ? tone(lit ? LIT : GLASS, lit ? 0.9 : 0.5 - (y - 70) * 0.12) : null))
  p.begin()
  p.rect(268, 84, 22, 6, tone(STEEL, 0.4))
  p.rect(268, 84, 22, 1, tone(STEEL, 0.95))
  p.rect(284, 60, 3, 25, tone(DARK_STEEL, 0.3))
  p.end({ ink: 0.6, shadow: 0 })
  ball(p, 279, 88, 4, 3, RED, { end: { ink: 0.5, shadow: 0 } })
  p.begin()
  p.rect(8, 84, 13, 5, tone(STEEL, 0.2))
  p.rect(7, D + 6, 3, 6, tone(RED, 0.7))
  p.end({ ink: 0.55, shadow: 0 })
  // Parabrisas abatible, retrovisor y esnórquel.
  for (let y = 19; y < D + 3; y++) for (let x = 0; x < 20; x++) {
    const u = x - (y - 19) * 0.22
    if (u >= 0 && u < 9) p.put(217 + x, y, rgb('#d4f4ff'), (x + y) % 15 < 4 ? 0.55 : 0.3)
  }
  bar(p, 218, 18, 227, D + 3, 2.4, DARK_STEEL)
  bar(p, 226, 20, 235, D + 4, 1.6, STEEL)
  p.begin()
  p.rect(229, D - 13, 6, 8, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  bar(p, 244, 63, 244, 40, 3, DARK_STEEL)
  p.rect(243, 36, 6, 5, tone(DARK_STEEL, 0.3))
  // Montantes cercanos y toldo de lona a rayas con faldón ondulado.
  for (const x of [14, 119]) post(p, x, 17, D, 3, STEEL)
  p.begin()
  p.area(6, 9, 226, 22, (x, y) => {
    const u = (x - 6) / 220
    const t = 9 + Math.pow(Math.abs(u * 2 - 1), 6) * 3
    const b = 17 + (Math.abs(((x - 6) % 11) - 5) < 4 ? 2 : 0)
    if (y < t || y > b) return null
    const r: Ramp = Math.floor((x - 6) / 22) % 2 ? TEAL : CANVAS
    return tone(r, y > 15 ? -0.1 : 0.75 - (y - t) * 0.12)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Baca: tienda enrollada, cajas, bidones, pala y rueda de repuesto.
  p.begin()
  p.rect(20, 8, 184, 2, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(26, 1, 68, 9, (x, y) => tone(ramp('#7f9a4a'), 0.6 - Math.abs(y - 3) * 0.2 - (x % 13 === 0 ? 0.8 : 0)))
  p.end({ ink: 0.55, shadow: 0 })
  crate(p, 74, 9, 20, 8, PINE, 3)
  crate(p, 97, 9, 14, 7, OAK, 4)
  for (const x of [116, 125]) {
    p.begin()
    p.rect(x, 1, 7, 8, tone(RED, 0.3))
    p.rect(x + 1, 1, 2, 7, tone(RED, 0.8))
    p.end({ ink: 0.55, shadow: 0 })
  }
  p.begin()
  p.area(138, 3, 170, 9, (x, y) => (Math.pow(Math.abs((x - 154) / 16), 4) + Math.pow((y - 6) / 3.4, 4) > 1 ? null : tone(RUBBER, 0.4 - (y - 3) * 0.14)))
  p.end({ ink: 0.55, shadow: 0 })
  bar(p, 174, 7, 198, 6, 1.6, PINE)
  p.rect(197, 4, 6, 4, tone(STEEL, 0.5))
  // Barra de luces y antena con banderín.
  for (let i = 0; i < 4; i++) {
    p.begin()
    p.rect(207 + i * 6, 4, 5, 5, tone(DARK_STEEL, 0.3))
    p.rect(209 + i * 6, 5, 2, 3, tone(lit ? LIT : GLASS, 0.8))
    p.end({ ink: 0.5, shadow: 0 })
  }
  return p.canvas()
}

const inDome = (x: number, y: number): number => {
  const u = (x - 122) / 112
  const v = (NAUTILUS_RIM - y) / 47
  return Math.pow(Math.abs(u), 2.6) + Math.pow(Math.max(0, v), 2.3)
}

/** Interior de la cúpula: aire claro, cuadernas del fondo, asientos y puente de mando. */
export function nautilusBack(): HTMLCanvasElement {
  const p = new Painter(NAUTILUS_W, NAUTILUS_H)
  const R = NAUTILUS_RIM
  p.area(8, 8, 238, R + 4, (x, y) => (inDome(x, y) > 1 ? null : tone(GLASS, 0.35 - (R - y) * 0.004 + (bayer(x, y) - 0.5) * 0.12)))
  for (const x of [68, 122, 176]) for (let y = 11; y < R; y++) if (inDome(x, y) < 1) p.rect(x, y, 2, 1, tone(STEEL, 0.3))
  p.area(14, R - 5, 232, R + 6, (_x, y) => tone(LEATHER, -0.6 + (y - R) * 0.03))
  for (const x of SEATS) seat(p, x, R)
  p.begin()
  p.area(210, R - 14, 226, R + 2, (x, y) => (x < 214 + (y - R) * -0.2 ? null : tone(DARK_STEEL, 0.2)))
  p.end({ ink: 0.5, shadow: 0 })
  for (const [x, y, r] of [[217, R - 11, TEAL], [221, R - 10, AMBER], [218, R - 7, RED]] as const) p.rect(x, y, 2, 2, tone(r, 0.8))
  return p.canvas()
}

/** Casco, reflejos de la cúpula, lastres, brazos y focos. */
export function nautilusFront(): HTMLCanvasElement {
  const p = new Painter(NAUTILUS_W, NAUTILUS_H)
  const R = NAUTILUS_RIM
  // Vidrio: velo, brillos largos y borde claro.
  for (let y = 8; y < R; y++) for (let x = 8; x < 238; x++) {
    const d = inDome(x, y)
    if (d > 1) continue
    const s = x + (y - 10) * 0.8
    p.put(x, y, rgb('#e8fbff'), d > 0.93 ? 0.8 : (s > 40 && s < 48) || (s > 52 && s < 55) || (s > 150 && s < 156) ? 0.42 : 0.07)
  }
  p.begin()
  for (let y = 8; y < R; y++) for (let x = 8; x < 238; x++) if (inDome(x, y) <= 1 && (inDome(x - 1, y) > 1 || inDome(x + 1, y) > 1 || inDome(x, y - 1) > 1)) p.put(x, y, tone(STEEL, 0.5))
  p.end({ ink: 0.55, shadow: 0 })
  // Timones y anillo de la hélice.
  for (const s of [-1, 1]) {
    p.begin()
    p.area(14, PROP_Y - 26, 52, PROP_Y + 27, (x, y) => {
      const v = (y - PROP_Y) * s
      return v < 6 || v > 25 || x < 17 + v * 0.1 || x > 52 - v * 0.95 ? null : tone(TEAL, 0.5 - v * 0.02 * s - (x === 30 ? 0.6 : 0))
    })
    p.end({ ink: 0.6, shadow: 0 })
  }
  // Casco en gota, con franja, remaches y panza más oscura.
  const half = (x: number): number => (x < 13 || x > 282 ? -1 : 23 * Math.pow(Math.max(0, Math.sin(Math.pow((x - 8) / 276, 0.8) * Math.PI)), 0.5))
  p.begin()
  p.area(12, R - 6, 284, 98, (x, y) => {
    const h = half(x)
    const v = (y - PROP_Y) / 23
    if (Math.abs(y - PROP_Y) > h || (y < R && x < 236)) return null
    if (y >= PROP_Y + 1 && y < PROP_Y + 6) return tone(TEAL, 0.4 - (y - PROP_Y) * 0.14)
    if (y === PROP_Y + 6) return tone(CREAM, 0.7)
    const seam = x % 44 === 10 ? -0.45 : x % 44 === 13 && y % 6 === 0 ? 0.5 : 0
    return tone(HULL, 0.5 - v * 0.7 + seam + (bayer(x, y) - 0.5) * 0.14)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Aro de la cúpula.
  p.begin()
  p.rect(9, R - 1, 228, 4, tone(STEEL, 0.45))
  p.rect(9, R - 1, 228, 1, tone(STEEL, 0.95))
  p.end({ ink: 0.55, shadow: 0 })
  for (let x = 14; x < 234; x += 12) p.rect(x, R + 1, 2, 1, tone(DARK_STEEL, 0.2))
  // Emblema y ojos de buey de la bodega.
  p.begin()
  p.area(112, 64, 134, 86, (x, y) => (Math.hypot(x - 122.5, y - 74.5) < 10 ? tone(CREAM, 0.6) : null))
  p.end({ ink: 0.55, shadow: 0 })
  emblem(p, 122, 74, 5)
  for (const x of [60, 88, 157, 185]) {
    ball(p, x, 70, 5.4, 5.4, STEEL, { end: { ink: 0.55, shadow: 0 } })
    p.area(x - 4, 66, x + 5, 75, (px, y) => (Math.hypot(px - x, y - 70) < 3.6 ? tone(GLASS, 0.7 - (y - 67) * 0.2) : null))
  }
  // Lastres y patines.
  p.begin()
  p.area(66, 91, 214, 100, (x, y) => (Math.pow(Math.abs((x - 140) / 73), 8) + Math.pow((y - 95) / 4.4, 2) > 1 ? null : tone(WHITE, 0.6 - (y - 91) * 0.13 - (x % 37 === 0 ? 0.6 : 0))))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.rect(56, 100, 168, 3, tone(DARK_STEEL, 0.2))
  p.end({ ink: 0.55, shadow: 0 })
  // Morro: mirador de vidrio, focos y brazo plegado con su pinza.
  ball(p, 262, 70, 13, 13, STEEL, { end: { ink: 0.6, shadow: 0 } })
  p.area(250, 58, 275, 83, (x, y) => (Math.hypot(x - 262, y - 70) < 10.5 ? tone(GLASS, 0.55 - (x - 262 + y - 70) * 0.05 + (Math.abs(x - y - 188) < 1.4 ? 0.5 : 0)) : null))
  for (const y of [52, 90]) {
    p.begin()
    p.area(262, y - 4, 274, y + 5, (x, yy) => (Math.abs(yy - y) > 1.5 + (x - 262) * 0.24 ? null : tone(DARK_STEEL, 0.4)))
    p.rect(273, y - 4, 2, 8, tone(LIT, 0.9))
    p.end({ ink: 0.55, shadow: 0 })
  }
  bar(p, 226, 88, 246, 96, 3.4, STEEL)
  bar(p, 246, 96, 264, 97, 3, STEEL)
  ball(p, 246, 96, 3, 3, AMBER, { end: { ink: 0.5, shadow: 0 } })
  p.line(264, 97, 271, 94, 1, tone(DARK_STEEL, 0.4))
  p.line(264, 98, 271, 101, 1, tone(DARK_STEEL, 0.4))
  // Periscopio.
  bar(p, 122, 10, 122, 2, 3, STEEL)
  p.begin()
  p.rect(121, 1, 9, 4, tone(STEEL, 0.6))
  p.end({ ink: 0.55, shadow: 0 })
  return p.canvas()
}

export const BEAM_W = 190
export const BEAM_H = 66
/** Haz de los faros: abre hacia delante y se deshace en trama. */
export function beamArt(color: string): HTMLCanvasElement {
  const p = new Painter(BEAM_W, BEAM_H)
  const c = rgb(color)
  for (let x = 0; x < BEAM_W; x++) for (let y = 0; y < BEAM_H; y++) {
    const u = x / BEAM_W
    const d = Math.abs(y - 26 - u * 10) / (4 + u * 26)
    if (d >= 1) continue
    const a = (1 - u) * (1 - d * d) * 0.5
    const q = Math.floor(a * 14 + bayer(x, y)) / 14
    if (q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}
