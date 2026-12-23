import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, DARK_STEEL, GLASS, LIT, STEEL } from '../art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { RED } from '../park/parkKit'
import { RUBBER } from './kit'

const { w: TW, h: TH } = FIELD_PROPS.turret
const { w: DW, h: DH } = FIELD_PROPS.drone
const GREEN = ramp('#2aa870', 1, '#0c3446', '#d8ffd8')

/** (L4·12) Torreta Bio-Sónica de 1,24 m: trípode, batería y bocina que retrocede al disparar (`f` = 1). */
export function turretArt(f: number): HTMLCanvasElement {
  const p = new Painter(TW, TH)
  const k = f === 1 ? -1 : 0
  // Trípode con riostra y zapatas de goma.
  bar(p, 13, 22, 23, TH - 4, 2, STEEL)
  bar(p, 12, 22, 3, TH - 4, 2, STEEL)
  bar(p, 12.5, 22, 13, TH - 4, 2.6, STEEL)
  p.line(7, 34, 19, 34, 1, tone(DARK_STEEL, 0.1))
  for (const x of [1, 11, 21]) {
    p.begin()
    p.rect(x, TH - 4, 5, 3, tone(RUBBER, 0.3))
    p.end({ ink: 0.55, shadow: 0 })
  }
  // Batería colgada, con testigo de carga.
  p.begin()
  p.area(8, 24, 18, 32, (x, y) => tone(DARK_STEEL, 0.5 - (y - 24) * 0.1 - (x === 13 ? 0.3 : 0)))
  p.end({ ink: 0.55, shadow: 0 })
  for (let i = 0; i < 3; i++) p.rect(10 + i * 2, 28, 1, 2, tone(f === 1 && i === 2 ? AMBER : GREEN, 0.9))
  // Cabezal blindado con visor y asa.
  bar(p, 6 + k, 8, 15 + k, 8, 1.4, STEEL)
  p.begin()
  p.area(3 + k, 10, 19 + k, 22, (x, y) => {
    const u = x - 3 - k
    if ((u < 2 || u > 14) && (y < 12 || y > 19)) return null
    return tone(GREEN, 0.65 - (y - 10) * 0.09 - (u === 5 ? 0.6 : 0))
  })
  p.end({ ink: 0.62, shadow: 0.2 })
  p.rect(4 + k, 19, 14, 1, tone(AMBER, 0.6))
  ball(p, 12 + k, 15, 2.6, 2.6, GLASS, { gloss: 1, end: { ink: 0.55, shadow: 0 } })
  for (const y of [13, 15, 17]) p.rect(4 + k, y, 3, 1, tone(DARK_STEEL, 0))
  // Bocina de acero con membrana.
  p.begin()
  p.area(18 + k, 5, 28 + k, 26, (x, y) => {
    const u = x - 18 - k
    return Math.abs(y - 15) > 2 + u * 0.92 ? null : tone(STEEL, 0.75 - (y - 6) * 0.08)
  })
  p.end({ ink: 0.62, shadow: 0 })
  p.begin()
  p.area(25 + k, 4, 30 + k, 27, (x, y) => {
    const d = Math.hypot((x - 27 - k) / 1.9, (y - 15) / 10)
    return d > 1 ? null : d > 0.8 ? tone(STEEL, 0.6) : tone(f === 1 ? LIT : DARK_STEEL, f === 1 ? 0.8 - d * 0.6 : -0.5 - d * 0.3)
  })
  p.end({ ink: 0.55, shadow: 0 })
  // Antena con baliza.
  p.rect(5 + k, 2, 1, 8, tone(STEEL, 0.5))
  p.rect(4 + k, 0, 3, 3, tone(f === 1 ? AMBER : RED, 0.8))
  return p.canvas()
}

/** Dron de reconocimiento de 68 cm: brazos, rotores en dos posiciones, cámara estabilizada y LED del módulo. */
export function droneArt(f: number, led: string, lost: boolean): HTMLCanvasElement {
  const p = new Painter(DW, DH)
  const body: Ramp = lost ? ramp('#8a8f94', 1, '#2c2a3a', '#ffffff') : ramp('#c9d3dc', 1, '#2a3458', '#ffffff')
  const glow = ramp(led, 0.8, led, '#ffffff')
  for (const s of [0, 1]) {
    const x = s ? DW - 4 : 3
    // Brazo, motor y pala: en una posición se ve larga y en la otra, corta y borrosa.
    p.line(x, 4, s ? 14 : 9, 6, 1, tone(body, s ? -0.2 : 0.3))
    p.begin()
    p.rect(x - 1, 3, 3, 2, tone(body, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
    const long = (f + s) % 2 === 0
    p.rect(x - (long ? 3 : 2), 2, long ? 7 : 5, 1, tone(STEEL, long ? 0.9 : 0.2), long ? 0.95 : 0.6)
  }
  p.begin()
  p.area(7, 3, 17, 9, (x, y) => (Math.pow(Math.abs((x - 11.5) / 5), 4) + Math.pow(Math.abs((y - 5.5) / 2.8), 3) > 1 ? null : tone(body, 0.8 - (y - 3) * 0.3)))
  p.end({ ink: 0.62, shadow: 0 })
  p.rect(9, 6, 5, 1, tone(glow, 0.7))
  p.begin()
  p.area(10, 9, 15, 13, (x, y) => (Math.hypot(x - 12, y - 10.4) < 2 ? tone(DARK_STEEL, 0.3 - (y - 9) * 0.2) : null))
  p.end({ ink: 0.55, shadow: 0 })
  p.put(13, 10, tone(lost ? GLASS : glow, 0.9))
  if (lost) {
    // Abollado: un cable suelto y la tapa torcida.
    p.line(8, 8, 7, 11, 1, tone(RED, 0.4))
    p.put(15, 4, tone(AMBER, 0.6))
  }
  return p.canvas()
}

export const CONE_W = 76
/** Barrido del escáner: abanico inclinado que se deshace en trama al llegar al suelo. */
export function coneArt(color: string, h: number): HTMLCanvasElement {
  const p = new Painter(CONE_W, h)
  const c = rgb(color)
  for (let y = 0; y < h; y++) for (let x = 0; x < CONE_W; x++) {
    const v = y / h
    const a = 11 - v * 10
    const b = 13 + v * 61
    if (x < a || x > b) continue
    const e = Math.min((x - a) / 5, (b - x) / 5, 1)
    const line = (y + Math.round(x * 0.2)) % 9 === 0 ? 0.16 : 0
    const q = Math.floor(((0.16 + line + v * 0.2) * (0.4 + e * 0.6)) * 16 + bayer(x, y)) / 16
    if (q > 0) p.put(x, y, c, q)
  }
  return p.canvas()
}

/** Robot submarino perdido (la versión de la Laguna del dron): flotador, jaula, propulsores y foco. */
export function rovArt(f: number): HTMLCanvasElement {
  const p = new Painter(DW, DH)
  p.begin()
  p.area(2, 5, 21, 12, (x, y) => (y === 5 || y === 11 || (x - 2) % 6 === 0 ? tone(STEEL, 0.6 - (y - 5) * 0.08) : tone(DARK_STEEL, -0.7)))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(1, 0, 22, 6, (x, y) => (Math.pow(Math.abs((x - 11.5) / 10), 5) + Math.pow(Math.abs((y - 3) / 3), 4) > 1 ? null : tone(AMBER, 0.85 - y * 0.2 - (x === 8 || x === 15 ? 0.5 : 0))))
  p.end({ ink: 0.6, shadow: 0 })
  for (const x of [4, 10]) {
    ball(p, x + 1, 8, 2, 2, DARK_STEEL, { end: { ink: 0.5, shadow: 0 } })
    if (f === 0) p.rect(x, 8, 3, 1, tone(STEEL, 0.9))
    else p.rect(x + 1, 7, 1, 3, tone(STEEL, 0.9))
  }
  p.rect(20, 7, 3, 3, tone(LIT, 0.95))
  p.line(1, 6, 0, 11, 1, tone(RED, 0.4))
  return p.canvas()
}
