import { AMBER, ball, bar, crate, DARK_STEEL, GLASS, LIT, OAK, PINE, STEEL } from '../art/build'
import { Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { crest } from '../Crest'
import { CREAM, RED } from '../park/parkKit'
import { JEEP_AXLE_Y, JEEP_DOOR as DOOR, JEEP_H, JEEP_LAMP, JEEP_WHEEL_R } from './JeepArt'
import { bedroll, HIDE, MUD, RUBBER, splash } from './kit'
import { coat, type Livery } from './livery'

/**
 * El todoterreno de frente y por detrás: 1,9 m de ancho, con cada pieza a la misma altura que en su lámina de lado
 * (`JeepArt`). Son simétricos: sirven para dar la vuelta hacia cualquiera de los dos lados (`turn.ts`).
 */
export const JEEP_WIDE = 66
const C = JEEP_WIDE / 2 - 0.5
const NIGHT = ramp('#2a2f3e', 0.7, '#0c0e1a', '#8fa2b8')
const PEOPLE: readonly (readonly [Ramp, Ramp, Ramp])[] = [
  [ramp('#d8902c'), ramp('#b87a4c'), ramp('#e8dcc0')],
  [ramp('#6f8038'), ramp('#e0a878'), ramp('#7a8a3c')],
  [ramp('#1f6f8a'), ramp('#7c4e30'), ramp('#1f8fa0')],
]

/** Copia la mitad izquierda en la derecha. */
export function mirror(p: Painter): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w / 2; x++) {
    const c = p.get(x, y)
    if (c) p.put(p.w - 1 - x, y, c)
  }
}

/** Ruedas de frente: dibujo de tacos, flanco y, entre ellas, el eje con su diferencial. */
function tyres(p: Painter): void {
  p.begin()
  p.area(12, JEEP_AXLE_Y - 3, C + 1, JEEP_AXLE_Y + 2, (_x, y) => tone(DARK_STEEL, 0.3 - (y - JEEP_AXLE_Y + 3) * 0.22))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, C, JEEP_AXLE_Y, 7, 5.5, DARK_STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.begin()
  p.area(1, JEEP_AXLE_Y - JEEP_WHEEL_R, 14, JEEP_AXLE_Y + JEEP_WHEEL_R + 1, (x, y) => {
    const v = (y - JEEP_AXLE_Y) / JEEP_WHEEL_R
    const u = (x - 7) / 6
    if (Math.pow(Math.abs(u), 5) + Math.pow(Math.abs(v), 5) > 1) return null
    // Tacos en espiga: van y vienen a cada lado del surco central.
    const lug = (y + Math.abs(x - 7) * 0.7) % 5
    return tone(RUBBER, 0.35 - v * 0.35 - Math.abs(u) * 0.35 + (Math.abs(x - 7) < 1 ? -0.7 : lug < 1.6 ? -0.65 : 0.1))
  })
  p.end({ ink: 0.6, shadow: 0 })
}

/** Toldo de lona visto de punta, con su bastidor y la carga de la baca. */
function canopy(p: Painter, l: Livery): void {
  p.begin()
  p.area(5, 5, C + 1, 14, (x, y) => {
    const u = (C - x) / 28
    const t = 5 + Math.pow(u, 6) * 3
    if (u > 1 || y < t || y > 11 + (x % 8 > 1 ? 1 : 0)) return null
    return tone(l.cloth, y > 10 ? -0.25 : 0.75 - (y - t) * 0.2)
  })
  p.end({ ink: 0.62, shadow: 0 })
}

/** Bulto de una persona sentada, de frente o de espaldas: hombros, cabeza y gorra. */
export function sitter(p: Painter, x: number, y: number, who: 0 | 1 | 2, back: boolean): void {
  const [cap, face, shirt] = PEOPLE[who] ?? PEOPLE[0] as readonly [Ramp, Ramp, Ramp]
  p.begin()
  p.area(x - 8, y + 7, x + 9, y + 20, (px, py) => {
    const u = (px - x) / 8
    return Math.pow(Math.abs(u), 3) > (py - y - 6) / 4 ? null : tone(shirt, 0.25 - (py - y - 7) * 0.05 - (Math.abs(u) > 0.7 ? 0.3 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(x - 6, y - 6, x + 7, y + 9, (px, py) => {
    const d = Math.pow((px - x) / 5.4, 2) + Math.pow((py - y) / 6.6, 2)
    if (d > 1) return null
    if (py < y - 1) return tone(cap, 0.5 - (py - y + 6) * 0.08)
    if (back) return tone(NIGHT, 0.1 - (py - y) * 0.04)
    return py === y - 1 ? tone(cap, -0.4) : (py === y + 1 && (px === x - 2 || px === x + 2)) ? rgb('#241a22') : tone(face, 0.3 - (py - y) * 0.06)
  })
  p.end({ ink: 0.55, shadow: 0 })
}

/** Chapa de una cara: laterales algo metidos hacia arriba, franja, filete y barro en los bajos. */
function panel(p: Painter, l: Livery, y0: number, y1: number): void {
  p.begin()
  p.area(2, y0, C + 1, y1, (x, y) => {
    const edge = 4 + Math.max(0, DOOR + 5 - y) * 0.35 + Math.max(0, 1.5 - (y - y0))
    if (x < edge) return null
    const s = splash(p, x, y, 62 - y)
    if (s !== null) return tone(MUD, s)
    if (y >= 51 && y < 54) return tone(l.trim, 0.6 - (y - 51) * 0.22)
    if (y === 54) return tone(CREAM, 0.8)
    return coat(l, l.body, p, x, y, (y - y0 < 1.6 ? 1 : 0.55 - (y - y0) * 0.028) - (x < edge + 2 ? 0.35 : 0))
  })
  p.end({ ink: 0.62, shadow: 0 })
}

/** Aletas de goma que asoman a los lados, por encima de cada rueda. */
function flares(p: Painter): void {
  p.begin()
  p.area(0, 44, 15, 54, (x, y) => (Math.hypot((x - 7) / 8, (y - 53) / 8) > 1 ? null : tone(RUBBER, 0.45 - (y - 45) * 0.1)))
  p.end({ ink: 0.55, shadow: 0 })
}

export function jeepFace(level: number, lit: boolean, l: Livery): HTMLCanvasElement {
  const p = new Painter(JEEP_WIDE, JEEP_H)
  tyres(p)
  // Parabrisas: marco, dos plazas detrás del vidrio y su brillo.
  p.area(8, 11, C + 1, DOOR + 1, (x, y) => (x < 9 - (y - 11) * 0.07 ? null : tone(NIGHT, -0.1 + (y - 11) * 0.015)))
  sitter(p, 21, 25, 0, false)
  for (let y = 12; y < DOOR; y++) for (let x = 8; x <= C; x++) if (p.has(x, y)) p.put(x, y, rgb('#cdeef8'), (x + y) % 17 < 4 ? 0.5 : 0.2)
  bar(p, 8, 10, 5, DOOR + 1, 2.4, DARK_STEEL)
  p.begin()
  p.rect(6, DOOR - 1, C - 5, 2, tone(DARK_STEEL, 0.35))
  p.rect(7, 11, C - 6, 2, tone(DARK_STEEL, 0.5))
  p.end({ ink: 0.5, shadow: 0 })
  p.line(26, DOOR - 2, 14, DOOR - 8, 1, tone(DARK_STEEL, 0))
  // Retrovisor.
  p.begin()
  p.rect(0, DOOR - 12, 5, 7, tone(DARK_STEEL, 0.4))
  p.rect(1, DOOR - 11, 3, 5, tone(GLASS, 0.5))
  p.end({ ink: 0.5, shadow: 0 })
  canopy(p, l)
  // Capó y frente: calandra de siete ranuras y faro redondo.
  panel(p, l, DOOR, 62)
  p.area(6, DOOR + 5, C + 1, DOOR + 6, () => tone(l.body, -0.75))
  p.begin()
  p.area(18, DOOR + 7, C + 1, 61, (x, y) => (Math.abs(C - x) > 15 - Math.max(0, DOOR + 9 - y) ? null : (Math.round(C - x) + 1) % 4 < 2 ? tone(DARK_STEEL, -0.75) : tone(l.body, 0.55 - (y - DOOR - 7) * 0.04)))
  p.end({ ink: 0.5, shadow: 0 })
  flares(p)
  ball(p, 12, JEEP_LAMP.y, 4.8, 4.8, STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.area(7, JEEP_LAMP.y - 5, 18, JEEP_LAMP.y + 6, (x, y) => (Math.hypot(x - 12, y - JEEP_LAMP.y) < 3.7 ? tone(lit ? LIT : GLASS, lit ? 1 : 0.7 - (y - JEEP_LAMP.y) * 0.13) : null))
  p.rect(10, JEEP_LAMP.y - 2, 2, 2, rgb('#ffffff'))
  p.rect(6, DOOR + 14, 2, 3, tone(AMBER, lit ? 0.9 : 0.5))
  // Parachoques con cabrestante y ganchos.
  p.begin()
  p.area(2, 61, C + 1, 67, (_x, y) => tone(STEEL, 0.75 - (y - 61) * 0.2))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(24, 57, C + 1, 62, (x, y) => tone(DARK_STEEL, x % 2 ? 0.4 : -0.1 - (y - 57) * 0.05))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.rect(17, 63, 3, 4, tone(RED, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  // Barra de luces de la baca, con el petate asomando detrás.
  p.begin()
  p.rect(16, 0, C - 15, 5, tone(l.cloth, 0.4))
  p.end({ ink: 0.55, shadow: 0 })
  for (const x of [13, 20, 27]) {
    p.begin()
    p.rect(x, 1, 6, 5, tone(DARK_STEEL, 0.3))
    p.rect(x + 1, 2, 4, 3, tone(lit ? LIT : GLASS, 0.9))
    p.end({ ink: 0.5, shadow: 0 })
  }
  if (level >= 1) {
    // Defensa tubular y dos auxiliares.
    bar(p, 19, DOOR + 1, 19, 62, 2.4, STEEL)
    bar(p, 19, DOOR + 1, C + 1, DOOR + 1, 2.4, STEEL)
    ball(p, 25, 34, 4.4, 4.4, DARK_STEEL, { end: { ink: 0.55, shadow: 0 } })
    p.area(20, 29, 31, 40, (x, y) => (Math.hypot(x - 25, y - 34) < 3.4 ? tone(lit ? LIT : GLASS, 0.95 - (y - 34) * 0.1) : null))
  }
  if (level >= 3) {
    p.begin()
    p.area(17, 72, C + 1, 78, (x, y) => tone(DARK_STEEL, y === 72 ? 0.7 : x % 5 === 0 ? -0.5 : 0))
    p.end({ ink: 0.6, shadow: 0 })
    p.rect(18, 77, C - 17, 1, rgb('#3ce0f0'))
  }
  mirror(p)
  return p.canvas()
}

export function jeepTail(level: number, lit: boolean, l: Livery): HTMLCanvasElement {
  const p = new Painter(JEEP_WIDE, JEEP_H)
  tyres(p)
  // Interior en sombra, respaldos y la gente de espaldas.
  p.area(8, 11, C + 1, DOOR + 1, (x, y) => (x < 9 - (y - 11) * 0.07 ? null : tone(NIGHT, -0.35 + (y - 11) * 0.012)))
  sitter(p, 21, 24, 1, true)
  p.begin()
  p.area(12, DOOR - 9, 30, DOOR + 1, (x, y) => (y < DOOR - 6 && (x < 14 || x > 27) ? null : tone(HIDE, 0.35 - (y - DOOR + 9) * 0.07)))
  p.end({ ink: 0.55, shadow: 0 })
  bar(p, 8, 10, 6, DOOR + 1, 2.6, STEEL)
  canopy(p, l)
  bedroll(p, 14, 0, 38, 6, l.cloth)
  // Portón, pilotos y parachoques.
  panel(p, l, DOOR, 62)
  for (let y = DOOR + 2; y < 61; y++) p.put(11, y, tone(l.body, -0.7))
  flares(p)
  p.begin()
  p.rect(6, DOOR + 4, 4, 8, tone(RED, lit ? 1 : 0.45))
  p.rect(6, DOOR + 9, 4, 2, tone(AMBER, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(3, 62, C + 1, 66, (_x, y) => tone(STEEL, y === 62 ? 0.9 : 0.3))
  p.end({ ink: 0.55, shadow: 0 })
  if (level >= 2) crate(p, 13, DOOR + 1, 12, 10, OAK, 6)
  else crate(p, 13, DOOR + 1, 11, 7, PINE, 4)
  mirror(p)
  // Rueda de repuesto con funda y el emblema.
  p.begin()
  p.area(C - 14, 33, C + 15, 63, (x, y) => {
    const d = Math.hypot(x - C, y - 48)
    return d > 13.6 ? null : d > 11 ? tone(RUBBER, 0.4 - (y - 48) * 0.03) : tone(l.cloth, 0.5 - (y - 48) * 0.035)
  })
  p.end({ ink: 0.6, shadow: 0.25 })
  crest(p, Math.round(C), 48, 8)
  if (level >= 3) {
    ball(p, C, 5, 5.5, 5.4, CREAM, { base: 6, end: { ink: 0.55, shadow: 0 } })
    p.rect(C - 5, 5, 12, 1, tone(RED, 0.4))
  }
  return p.canvas()
}

/** Lo que va más metido que la chapa: quien viaja, sus asientos, la carga de la baca, la rueda de repuesto y el radomo. */
export function jeepHalf(x: number, y: number): number {
  if (y < 6) return x < 20 ? 6 : 21
  // Entre el techo y la puerta, sin contar los cuatro montantes.
  if (y >= 14 && y < DOOR - 7 && x > 19 && x < 99 && (x < 55 || x > 60)) return 21
  if (x < 11 && y > 33 && y < 63) return Math.sqrt(Math.max(0, 185 - (y - 48) * (y - 48)))
  // Una rueda no llega de lado a lado: la vista de frente ya deja el hueco.
  return -1
}
