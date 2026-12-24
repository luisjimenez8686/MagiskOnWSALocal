import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, PINE, post, STEEL } from '../art/build'
import { bayer, Painter, rgb, tone } from '../art/Painter'
import { crest } from '../Crest'
import { CREAM, RED } from '../park/parkKit'
import { driverArt, DRIVER_HIP } from '../people/drivers'
import { bedroll, HIDE, jerrycans, MUD, RUBBER, seat, splash } from './kit'
import { coat, type Livery } from './livery'

/**
 * Todoterreno de campo, 4,6 m: carrocería abierta de medias puertas con dos filas de asientos, parabrisas abatible,
 * techo de lona y baca. Son dos láminas (detrás y delante de quien conduce) más las ruedas, que giran aparte.
 * (L4·17) Nivel 1: defensa, cabrestante y faros auxiliares; 2: planchas remachadas y más carga; 3: georradar y antena de satélite.
 */
export const { w: JEEP_W, h: JEEP_H } = FIELD_PROPS.jeep
export const JEEP_AXLES = [35, 130] as const
export const JEEP_AXLE_Y = JEEP_H - 16
export const JEEP_WHEEL_R = 14
/** Faros (principal y auxiliares) y testigo del georradar: puntos de luz de la lámina. */
export const JEEP_LAMP = { x: 157, y: 49 } as const
export const JEEP_AUX = { x: 150, y: 34 } as const
export const JEEP_RADAR = { x: 150, y: 76 } as const
/** Alto de la puerta: por encima se ve a quien va sentado. */
export const JEEP_DOOR = 40
const DOOR = JEEP_DOOR

const inArch = (x: number, y: number, r: number): boolean => JEEP_AXLES.some((a) => Math.hypot(x - a, y - JEEP_AXLE_Y) < r)
/** Perfil superior de la chapa: caja, puertas rebajadas, salpicadero y capó. */
function top(x: number): number {
  if (x < 40) return DOOR
  if (x < 107) {
    // Rebaje curvo de las dos medias puertas.
    const u = x < 74 ? (x - 57) / 17 : (x - 91) / 17
    return DOOR + Math.max(0, 1 - Math.pow(Math.abs(u), 4)) * 3
  }
  return x < 113 ? DOOR - 3 : DOOR - 2 + (x - 113) * 0.055 + Math.max(0, x - 150) * 0.9
}

/** Plaza de quien conduce: eje de la persona y borde superior de su dibujo. */
export const JEEP_HELM = { x: 81, top: DOOR + 8 - DRIVER_HIP.y } as const

/** Detrás: costado lejano, asientos, carga, salpicadero y la persona que conduce (`f`: gesto; negativo = aparcado y vacío). */
export function jeepBack(f: number, level: number, l: Livery): HTMLCanvasElement {
  const p = new Painter(JEEP_W, JEEP_H)
  farSide(p, l)
  cabin(p, level, f)
  return p.canvas()
}

/** Costado lejano, por dentro, y lo que va suelto en la cabina (sin volante: lo lleva quien conduce). Para dar la vuelta. */
export function jeepFar(l: Livery): HTMLCanvasElement {
  const p = new Painter(JEEP_W, JEEP_H)
  farSide(p, l)
  return p.canvas()
}
export function jeepRoom(level: number): HTMLCanvasElement {
  const p = new Painter(JEEP_W, JEEP_H)
  cabin(p, level, null)
  return p.canvas()
}

function farSide(p: Painter, l: Livery): void {
  p.area(14, DOOR - 5, 110, DOOR + 6, (_x, y) => tone(HIDE, -0.75 + (y - DOOR + 5) * 0.03))
  p.begin()
  p.rect(13, DOOR - 7, 97, 3, tone(l.body, -0.15))
  p.end({ ink: 0.55, shadow: 0 })
  for (const x of [22, 62]) post(p, x, 11, DOOR - 5, 2, DARK_STEEL)
}

/** `f`: gesto de quien conduce; negativo = vacío; null = sin nadie y sin volante. */
function cabin(p: Painter, level: number, f: number | null): void {
  // Fila trasera: nevera de muestras, trípode de topografía y red enrollada.
  seat(p, 24, DOOR + 1, HIDE, true)
  crate(p, 46, DOOR + 1, 16, 12, CREAM, 3)
  p.rect(39, DOOR - 9, 14, 2, tone(RED, 0.5))
  bar(p, 57, DOOR + 1, 53, 15, 1.8, PINE)
  bar(p, 60, DOOR + 1, 54, 15, 1.6, PINE)
  p.begin()
  p.rect(51, 13, 6, 4, tone(AMBER, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  if (level >= 2) {
    crate(p, 46, DOOR - 10, 14, 9, OAK, 6)
    p.rect(45, DOOR - 16, 2, 3, tone(AMBER, 0.7))
  }
  // Conductor en su asiento, volante y salpicadero.
  seat(p, 68, DOOR + 1)
  if (f !== null && f >= 0) p.paste(driverArt('jeep', f), JEEP_HELM.x - DRIVER_HIP.x, JEEP_HELM.top)
  p.begin()
  p.area(98, DOOR - 9, 111, DOOR + 4, (x, y) => (x < 100 + (y - DOOR) * -0.3 ? null : tone(DARK_STEEL, 0.3 - (y - DOOR + 9) * 0.06)))
  p.end({ ink: 0.55, shadow: 0 })
  for (const [x, y, r] of [[103, DOOR - 6, LIT], [106, DOOR - 6, GLASS], [104, DOOR - 3, RED]] as const) p.rect(x, y, 2, 2, tone(r, 0.8))
  if (f === null) return
  p.line(98, DOOR - 5, 93, DOOR - 9, 1, tone(DARK_STEEL, 0.2))
  p.begin()
  p.area(87, DOOR - 17, 97, DOOR - 2, (x, y) => (Math.abs(Math.hypot((x - 91.5 - (y - DOOR + 9) * -0.18) / 2.4, (y - DOOR + 9.5) / 6.4) - 0.84) < 0.3 ? tone(DARK_STEEL, 0.3) : null))
  p.end({ ink: 0.5, shadow: 0 })
}

/** Delante: chapa, parabrisas, techo, baca y mejoras. */
export function jeepFront(level: number, lit: boolean, l: Livery): HTMLCanvasElement {
  const p = new Painter(JEEP_W, JEEP_H)
  // Rueda de repuesto con funda y soporte.
  p.begin()
  p.area(1, 34, 11, 62, (x, y) => {
    const d = Math.pow(Math.abs(x - 6) / 4.8, 3) + Math.pow(Math.abs(y - 48) / 13, 4)
    return d > 1 ? null : d > 0.5 ? tone(RUBBER, 0.4 - (y - 48) * 0.03) : tone(l.cloth, 0.45 - (y - 48) * 0.04)
  })
  p.end({ ink: 0.6, shadow: 0 })
  // Bastidor, ballestas y pasos de rueda en sombra.
  for (const a of JEEP_AXLES) p.area(a - 18, JEEP_AXLE_Y - 18, a + 19, JEEP_AXLE_Y + 4, (x, y) => (Math.hypot(x - a, y - JEEP_AXLE_Y) < 18 ? tone(DARK_STEEL, -0.95) : null))
  p.begin()
  p.area(14, 60, 152, 67, (x, y) => (inArch(x, y, 16) ? null : tone(DARK_STEEL, y < 62 ? 0.25 : -0.25)))
  p.end({ ink: 0.55, shadow: 0 })
  for (const a of JEEP_AXLES) p.rect(a - 11, JEEP_AXLE_Y - 3, 23, 2, tone(STEEL, 0.1))
  // Chapa de una pieza.
  p.begin()
  p.area(11, DOOR - 2, 158, 63, (x, y) => {
    const t = top(x)
    if (y < t || inArch(x, y, 17)) return null
    if (x < 13 && y > 60) return null
    const v = y - t
    const s = splash(p, x, y, 62 - y)
    if (s !== null) return tone(MUD, s)
    if (y >= 51 && y < 54) return tone(l.trim, 0.6 - (y - 51) * 0.22)
    if (y === 54) return tone(CREAM, 0.8)
    // Capó más claro por arriba; costados algo abombados.
    return coat(l, l.body, p, x, y, (v < 1.6 ? 1 : 0.62 - v * 0.03) - (y > 58 ? 0.3 : 0) + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Juntas, bisagras y tiradores de las medias puertas; tapa del depósito.
  for (const x of [39, 74, 108]) for (let y = DOOR + 1; y < 61; y++) if (!inArch(x, y, 18)) p.put(x, y, tone(l.body, -0.8))
  for (const x of [66, 100]) {
    p.rect(x, DOOR + 7, 5, 2, tone(DARK_STEEL, 0.15))
    p.rect(x, DOOR + 6, 5, 1, tone(l.body, -0.6))
  }
  for (const x of [40, 75]) for (const y of [DOOR + 5, DOOR + 16]) p.rect(x, y, 3, 2, tone(l.body, -0.45))
  p.begin()
  p.area(18, DOOR + 3, 25, DOOR + 10, (x, y) => (Math.hypot(x - 21, y - DOOR - 6) < 3 ? tone(l.body, 0.3 - (y - DOOR - 6) * 0.2) : null))
  p.end({ ink: 0.45, shadow: 0 })
  if (level >= 2) {
    // Planchas de refuerzo remachadas.
    for (const [x0, x1] of [[42, 73], [77, 107], [113, 126]] as const) {
      p.begin()
      p.area(x0, DOOR + 5, x1, 59, (x, y) => (inArch(x, y, 20) ? null : tone(STEEL, 0.5 - (y - DOOR - 5) * 0.05 + ((x + y) % 11 === 0 ? 0.2 : 0))))
      p.end({ ink: 0.5, shadow: 0 })
      for (let x = x0 + 2; x < x1 - 1; x += 6) for (const y of [DOOR + 7, 57]) if (!inArch(x, y, 22)) p.put(x, y, tone(DARK_STEEL, -0.2))
    }
  }
  // Emblema de la reserva en la puerta de quien conduce.
  crest(p, 91, 51, 8)
  // Pala y hacha sujetas al costado trasero.
  if (level < 2) {
    bar(p, 44, 57, 63, 57, 1.6, PINE)
    p.begin()
    p.area(62, 54, 70, 61, (x, y) => (Math.abs(y - 57) > 3 - (x - 66) * 0.4 ? null : tone(STEEL, 0.7 - (y - 54) * 0.1)))
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Aletas de goma.
  for (const a of JEEP_AXLES) {
    p.begin()
    p.area(a - 21, JEEP_AXLE_Y - 21, a + 22, JEEP_AXLE_Y + 1, (x, y) => {
      const d = Math.hypot(x - a, y - JEEP_AXLE_Y)
      return d > 19.6 || d < 16 ? null : tone(RUBBER, 0.5 - (d - 16) * 0.2 - (x - a) * 0.012)
    })
    p.end({ ink: 0.55, shadow: 0 })
  }
  // Estribo de rejilla.
  p.begin()
  p.area(56, 64, 110, 68, (x, y) => tone(STEEL, y === 64 ? 0.8 : x % 4 === 0 ? -0.6 : 0))
  p.end({ ink: 0.55, shadow: 0 })
  // Capó: rejillas de ventilación, cierre y correa.
  for (let i = 0; i < 5; i++) p.rect(122 + i * 4, DOOR + 1, 2, 3, tone(l.body, -0.85))
  p.rect(145, DOOR + 1, 2, 4, tone(DARK_STEEL, 0.2))
  // Morro: calandra, faro con aro y parachoques con cabrestante.
  p.begin()
  p.area(155, DOOR + 5, 160, 62, (x, y) => tone(DARK_STEEL, y % 3 === 0 ? 0.6 : -0.35 - (x - 154) * 0.03))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, JEEP_LAMP.x - 2, JEEP_LAMP.y, 4, 4.4, STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.area(JEEP_LAMP.x - 7, JEEP_LAMP.y - 5, JEEP_LAMP.x + 4, JEEP_LAMP.y + 6, (x, y) => (Math.hypot(x - JEEP_LAMP.x + 2, y - JEEP_LAMP.y) < 3 ? tone(lit ? LIT : GLASS, lit ? 0.95 : 0.65 - (y - JEEP_LAMP.y) * 0.16) : null))
  p.rect(JEEP_LAMP.x - 3, JEEP_LAMP.y - 2, 1, 1, rgb('#ffffff'))
  p.rect(148, DOOR + 14, 4, 2, tone(AMBER, lit ? 0.9 : 0.5))
  p.begin()
  p.area(148, 61, 163, 67, (x, y) => tone(STEEL, 0.75 - (y - 61) * 0.2 - (x > 161 ? 0.3 : 0)))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(150, 57, 160, 62, (x, y) => tone(DARK_STEEL, x % 2 ? 0.4 : -0.1 - (y - 57) * 0.05))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.rect(160, 63, 3, 3, tone(RED, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  // Trasera: parachoques, piloto y gancho.
  p.begin()
  p.rect(5, 62, 12, 4, tone(STEEL, 0.3))
  p.rect(5, 62, 12, 1, tone(STEEL, 0.9))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.rect(10, DOOR + 5, 3, 6, tone(RED, lit ? 1 : 0.4))
  p.end({ ink: 0.5, shadow: 0 })
  // Parabrisas inclinado con reflejo, limpiaparabrisas y retrovisor.
  for (let y = 11; y < DOOR; y++) for (let x = 0; x < 16; x++) {
    const u = x - (y - 11) * 0.26
    if (u >= 0 && u < 6) p.put(100 + x, y, rgb('#d4f4ff'), (x + y) % 13 < 4 ? 0.6 : 0.3)
  }
  bar(p, 100, 10, 108, DOOR + 1, 2.2, DARK_STEEL)
  bar(p, 106, 11, 113, DOOR + 1, 1.4, STEEL)
  p.line(110, DOOR - 2, 105, DOOR - 13, 1, tone(DARK_STEEL, 0))
  p.begin()
  p.rect(111, DOOR - 12, 5, 7, tone(DARK_STEEL, 0.4))
  p.rect(112, DOOR - 11, 1, 5, tone(GLASS, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  // Esnórquel: sube pegado al montante y mira hacia delante.
  bar(p, 118, DOOR + 1, 116, 17, 2, DARK_STEEL)
  p.begin()
  p.area(114, 12, 121, 17, (x, y) => tone(DARK_STEEL, x > 119 ? -0.7 : 0.5 - (y - 12) * 0.12))
  p.end({ ink: 0.55, shadow: 0 })
  // Montantes cercanos y techo de lona tensada, con costuras y faldón.
  for (const x of [15, 57]) post(p, x, 10, DOOR, 3, STEEL)
  p.begin()
  p.area(10, 5, 106, 14, (x, y) => {
    const u = (x - 10) / 95
    const t = 6 + Math.pow(Math.abs(u * 2 - 1), 8) * 2 + (Math.abs(((x - 10) % 24) - 12) > 10 ? 0 : 0.4)
    const b = 11 + (((x - 10) % 8) > 1 && x < 100 ? 1 : 0)
    if (y < t || y > b) return null
    return tone(l.cloth, y > 10 ? -0.25 : 0.8 - (y - t) * 0.2 - ((x - 10) % 24 === 0 ? 0.6 : 0))
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Lateral trasero enrollado con correas.
  bedroll(p, 18, 12, 36, 4, l.cloth)
  // Baca: petate, cajas de muestras y barra de luces.
  bedroll(p, 20, 0, 27, 6, l.cloth)
  crate(p, 57, 6, 15, 6, PINE, 4)
  if (level >= 2) jerrycans(p, 67, 0, 2, RED, 6)
  else {
    p.begin()
    p.rect(68, 3, 14, 3, tone(HIDE, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
  }
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.rect(86 + i * 6, 1, 5, 5, tone(DARK_STEEL, 0.3))
    p.rect(89 + i * 6, 2, 2, 3, tone(lit ? LIT : GLASS, 0.85))
    p.end({ ink: 0.5, shadow: 0 })
  }
  if (level >= 1) {
    // Defensa tubular y dos faros auxiliares redondos sobre el capó.
    bar(p, 161, DOOR - 1, 161, 62, 2.4, STEEL)
    bar(p, 151, DOOR + 1, 161, DOOR - 1, 2, STEEL)
    bar(p, 157, 55, 162, 55, 1.8, STEEL)
    for (const x of [JEEP_AUX.x - 14, JEEP_AUX.x - 2]) {
      p.rect(x - 1, JEEP_AUX.y + 3, 2, 3, tone(DARK_STEEL, -0.2))
      ball(p, x, JEEP_AUX.y, 3.4, 3.4, DARK_STEEL, { end: { ink: 0.55, shadow: 0 } })
      p.area(x, JEEP_AUX.y - 3, x + 5, JEEP_AUX.y + 4, (px, y) => (Math.hypot(px - x, y - JEEP_AUX.y) < 3 ? tone(lit ? LIT : GLASS, 0.9 - (y - JEEP_AUX.y) * 0.12) : null))
    }
  }
  if (level >= 3) {
    // Georradar en un brazo bajo el morro.
    bar(p, 146, 67, 150, 73, 2.4, AMBER)
    p.begin()
    p.area(140, 72, 163, 78, (x, y) => tone(DARK_STEEL, y === 72 ? 0.7 : x % 5 === 0 ? -0.5 : 0))
    p.end({ ink: 0.6, shadow: 0 })
    p.rect(142, 77, 19, 1, rgb('#3ce0f0'))
    // Antena de satélite bajo su radomo.
    ball(p, 14, 6, 5, 5.4, CREAM, { base: 6, end: { ink: 0.55, shadow: 0 } })
    p.rect(9, 5, 11, 1, tone(RED, 0.4))
  }
  return p.canvas()
}
