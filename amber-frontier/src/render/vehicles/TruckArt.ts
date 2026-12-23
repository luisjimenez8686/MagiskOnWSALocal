import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, PINE, post, STEEL } from '../art/build'
import { bayer, Painter, ramp, rgb, tone } from '../art/Painter'
import { CREAM, emblem, RED } from '../park/parkKit'
import { driverArt, DRIVER_HIP } from '../people/drivers'
import { bedroll, HIDE, jerrycans, MUD, OLIVE, RUBBER, seat, splash } from './kit'

/** Camión de suministros del convoy, 6 m y tres ejes: cabina a la altura de una persona y caja con toldo. */
export const { w: TRUCK_W, h: TRUCK_H } = FIELD_PROPS.truck
export const TRUCK_AXLES = [32, 68, 178] as const
export const TRUCK_AXLE_Y = TRUCK_H - 18
export const TRUCK_WHEEL_R = 16
const BED = 60
const CAB = 138
const PAINT = ramp('#86a05a', 1, '#26344a', '#f2f8c0')
const TARP = ramp('#d8c08a', 0.95, '#5a4058', '#fffbe2')

const inArch = (x: number, y: number, r: number): boolean => TRUCK_AXLES.some((a) => Math.hypot(x - a, y - TRUCK_AXLE_Y) < r)

export function truckArt(f: number): HTMLCanvasElement {
  const p = new Painter(TRUCK_W, TRUCK_H)
  // Dentro de la cabina: fondo, asiento, conductor y volante.
  p.area(CAB + 2, 22, 184, BED + 6, (_x, y) => tone(HIDE, -0.7 + (y - 22) * 0.008))
  seat(p, CAB + 6, BED + 1)
  p.paste(driverArt('truck', f), CAB + 19 - DRIVER_HIP.x, BED - 1 - DRIVER_HIP.y)
  p.begin()
  p.area(CAB + 26, BED - 24, CAB + 38, BED - 7, (x, y) => (Math.abs(Math.hypot((x - CAB - 32) / 2.6, (y - BED + 15) / 6.8) - 0.84) < 0.28 ? tone(DARK_STEEL, 0.3) : null))
  p.end({ ink: 0.5, shadow: 0 })
  p.clear((x, y) => x < CAB || x > 186 || y > BED + 6)
  // Chasis, depósito, caja de herramientas y pasos de rueda.
  for (const a of TRUCK_AXLES) p.area(a - 20, TRUCK_AXLE_Y - 20, a + 21, TRUCK_AXLE_Y + 3, (x, y) => (Math.hypot(x - a, y - TRUCK_AXLE_Y) < 20 && y > BED + 5 ? tone(DARK_STEEL, -0.95) : null))
  p.begin()
  p.area(5, BED + 8, 204, BED + 15, (x, y) => (inArch(x, y, 18) ? null : tone(DARK_STEEL, y < BED + 10 ? 0.3 : -0.2)))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(92, BED + 11, 128, BED + 25, (x, y) => (Math.pow(Math.abs((x - 110) / 17.5), 8) + Math.pow(Math.abs((y - BED - 18) / 7), 4) > 1 ? null : tone(STEEL, 0.75 - (y - BED - 11) * 0.1 - (x === 101 || x === 119 ? 0.7 : 0))))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(131, BED + 12, 154, BED + 25, (x, y) => tone(PAINT, 0.4 - (y - BED - 12) * 0.05 - (x === 142 ? 0.6 : 0)))
  p.end({ ink: 0.55, shadow: 0 })
  p.rect(135, BED + 17, 4, 2, tone(DARK_STEEL, 0.2))
  // Toldo sobre arcos: tela tensa que se hunde un poco entre costillas, con la lona delantera recogida.
  p.begin()
  p.area(5, 2, 134, BED + 1, (x, y) => {
    const u = ((x - 5) % 25.6) / 25.6
    const sag = Math.sin(u * Math.PI)
    const t = 4 + sag * 1.6 + Math.pow(Math.abs((x - 69) / 65), 14) * 8
    if (y < t) return null
    const v = y - t
    const rib = u < 0.045 ? 0.35 : u < 0.09 ? -0.55 : 0
    const l = v < 6 ? 0.95 - v * 0.09 : 0.36 - (v - 6) * 0.012 - sag * 0.2 + (Math.abs(y - 22 - u * 16) < 1.2 || Math.abs(y - 48 + u * 10) < 1 ? -0.22 : 0)
    return tone(TARP, l + rib + (bayer(x, y) - 0.5) * 0.1)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Ventana trasera de la lona con cajas dentro.
  p.begin()
  p.area(12, 20, 32, 46, (x, y) => (Math.pow(Math.abs((x - 21.5) / 9.6), 5) + Math.pow(Math.abs((y - 33) / 12.6), 5) > 1 ? null : tone(HIDE, -0.8)))
  p.end({ ink: 0.55, shadow: 0 })
  crate(p, 20, 46, 13, 11, PINE, 2)
  crate(p, 24, 35, 9, 8, OAK, 5)
  bedroll(p, 12, 17, 20, 4, TARP)
  // Distintivo de suministros.
  p.begin()
  p.area(62, 16, 96, 50, (x, y) => (Math.hypot(x - 79, y - 33) < 14.4 ? tone(CREAM, 0.85 - (y - 33) * 0.012) : null))
  p.end({ ink: 0.5, shadow: 0 })
  p.area(64, 18, 95, 49, (x, y) => (Math.abs(Math.hypot(x - 79, y - 33) - 12) < 0.8 ? tone(AMBER, 0.4) : null))
  crate(p, 79, 40, 14, 12, AMBER, 1)
  p.rect(78, 28, 2, 12, tone(HIDE, -0.2))
  // Amarres de la lona y cartola de tablas con herrajes.
  p.begin()
  p.area(3, BED, 136, BED + 9, (x, y) => tone(OAK, (y === BED ? 0.8 : y === BED + 4 ? -0.7 : 0.3) + (p.noise(x * 0.15, y, 2, 9) - 0.5) * 0.7))
  p.end({ ink: 0.6, shadow: 0 })
  for (let x = 11; x < 134; x += 12) {
    p.line(x, BED - 5, x + 2, BED + 2, 1, tone(CREAM, 0.7))
    p.rect(x + 1, BED + 2, 3, 3, tone(DARK_STEEL, 0.1))
  }
  for (const x of [28, 70, 112]) p.rect(x, BED, 2, 9, tone(STEEL, 0.4))
  // Faldones y pilotos traseros.
  p.begin()
  p.rect(2, BED + 9, 4, 5, tone(RED, 0.6))
  p.end({ ink: 0.55, shadow: 0 })
  // Cabina: chapa con hueco de ventana, puerta a la altura de quien sube y peldaño.
  const nose = (x: number): number => (x < 185 ? 18 : 44 + (x - 185) * 0.1 + Math.max(0, x - 201) * 0.8)
  const glassL = (y: number): number => 187 - Math.max(0, 44 - y) * 0.24
  p.begin()
  p.area(CAB, 17, 207, BED + 12, (x, y) => {
    if (y < nose(x) || x > glassL(y) + (y >= 44 ? 40 : 0) || inArch(x, y, 19)) return null
    // Ventana de la puerta y parabrisas.
    if (y > 24 && y < 48 && x > CAB + 5 && x < CAB + 33 && !(y < 27 && (x < CAB + 7 || x > CAB + 31))) return null
    if (y > 23 && y < 44 && x > CAB + 37 && x < glassL(y) - 1) return null
    const s = splash(p, x, y, BED + 11 - y)
    if (s !== null) return tone(MUD, s)
    if (y >= 55 && y < 58) return tone(AMBER, 0.6 - (y - 55) * 0.2)
    if (y === 58) return tone(CREAM, 0.8)
    const v = y - nose(x)
    return tone(PAINT, (v < 2 ? 0.95 : 0.5 - v * 0.014) + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Vidrios: velo claro con brillo inclinado.
  for (let y = 24; y < 48; y++) for (let x = CAB + 5; x < 188; x++) {
    const side = x > CAB + 5 && x < CAB + 33
    const front = x > CAB + 37 && x < glassL(y) - 1 && y < 44
    if (side || front) p.put(x, y, rgb('#dcf6ff'), (x + y) % 23 < 5 ? 0.42 : 0.14)
  }
  for (const x of [CAB + 2, CAB + 35]) for (let y = 21; y < BED + 11; y++) if (!inArch(x, y, 20)) p.put(x, y, tone(PAINT, -0.8))
  p.rect(CAB + 27, 52, 6, 2, tone(DARK_STEEL, 0.2))
  p.rect(CAB + 27, 51, 6, 1, tone(PAINT, -0.7))
  p.begin()
  p.area(CAB + 7, 50, CAB + 26, 70, (x, y) => (Math.hypot(x - CAB - 16, y - 59.5) < 7 ? tone(CREAM, 0.7) : null))
  p.end({ ink: 0.55, shadow: 0 })
  emblem(p, CAB + 16, 59, 4)
  p.begin()
  p.rect(CAB + 6, BED + 14, 12, 3, tone(STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0 })
  // Techo de la cabina: visera, balizas y petate.
  p.begin()
  p.area(CAB - 1, 14, 190, 20, (x, y) => (x > 186 && y < 17 ? null : tone(PAINT, 0.95 - (y - 14) * 0.22)))
  p.end({ ink: 0.6, shadow: 0 })
  bedroll(p, CAB + 3, 8, 24, 7, OLIVE)
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.rect(CAB + 31 + i * 7, 11, 5, 3, tone(AMBER, 0.75))
    p.end({ ink: 0.5, shadow: 0 })
  }
  post(p, CAB - 3, 6, BED - 2, 4, STEEL, { cap: true })
  // Capó: rejillas, calandra, faro, parachoques y retrovisor.
  for (let i = 0; i < 4; i++) p.rect(188 + i * 4, 49, 2, 4, tone(PAINT, -0.8))
  p.begin()
  p.area(202, 47, 208, 70, (_x, y) => tone(DARK_STEEL, y % 3 === 0 ? 0.6 : -0.35))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, 201, 62, 4.6, 4.6, STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.area(196, 57, 207, 68, (x, y) => (Math.hypot(x - 201, y - 62) < 3.4 ? tone(LIT, 0.85 - (y - 62) * 0.1) : null))
  p.begin()
  p.area(197, 69, 211, 76, (_x, y) => tone(STEEL, 0.75 - (y - 69) * 0.2))
  p.end({ ink: 0.6, shadow: 0 })
  p.line(186, 40, 191, 33, 1, tone(DARK_STEEL, 0.1))
  p.begin()
  p.rect(189, 27, 5, 11, tone(DARK_STEEL, 0.4))
  p.rect(190, 28, 1, 9, tone(GLASS, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  jerrycans(p, 158, BED + 13, 1, RED, 9)
  // Aletas de goma.
  for (const a of TRUCK_AXLES) {
    p.begin()
    p.area(a - 24, TRUCK_AXLE_Y - 24, a + 25, TRUCK_AXLE_Y - 4, (x, y) => {
      const d = Math.hypot(x - a, y - TRUCK_AXLE_Y)
      return d > 21.4 || d < 18 || (a < 100 && y < BED + 9) ? null : tone(RUBBER, 0.5 - (d - 18) * 0.2 - (x - a) * 0.012)
    })
    p.end({ ink: 0.55, shadow: 0 })
  }
  bar(p, 24, TRUCK_AXLE_Y - 2, 76, TRUCK_AXLE_Y - 2, 2, STEEL)
  return p.canvas()
}
