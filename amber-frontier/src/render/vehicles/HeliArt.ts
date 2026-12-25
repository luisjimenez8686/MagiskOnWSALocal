import { FIELD_PROPS } from '../../game/config'
import { AMBER, ball, bar, DARK_STEEL, GLASS, LIT, poly, STEEL } from '../art/build'
import { bayer, clamp, Painter, rgb, tone } from '../art/Painter'
import { crest } from '../Crest'
import { CREAM, RED } from '../park/parkKit'
import { HIDE } from './kit'
import { coat, type Livery } from './livery'

/**
 * Helicóptero ligero, 7,5 m de largo y 2,5 m de alto, siempre mirando a la derecha: cabina de burbuja con seis plazas,
 * puerta corredera abierta, larguero de cola con deriva y patines. Se pinta en dos capas, con el equipo sentado en medio;
 * los rotores van aparte porque giran.
 */
export const { w: HELI_W, h: HELI_H } = FIELD_PROPS.heli
/** Centro de la cabina en la lámina: es lo que se posa en la diana. */
export const HELI_CX = 176
const CY = 51
const RX = 57
/** Ejes de los rotores y mitad de lo que barren. */
export const ROTOR = { x: 176, y: 7, half: 138, h: 11 } as const
export const TAIL_ROTOR = { x: 13, y: 30, r: 14 } as const
export const HELI_LAMP = { x: 219, y: 73 } as const
export const HELI_BEACON = { x: 27, y: 9 } as const
/** Plazas: eje de cada persona, fila de su cadera y si van en la hilera de dentro. La primera es la de quien pilota. */
export const HELI_SEATS = [
  { x: 199, y: 63, far: false }, { x: 178, y: 64, far: false }, { x: 158, y: 64, far: false }, { x: 139, y: 64, far: false }, { x: 187, y: 62, far: true }, { x: 167, y: 62, far: true },
] as const

const nose = (x: number): number => clamp((x - HELI_CX) / RX, -1, 1)
const roofAt = (x: number): number => CY - 29 * Math.pow(1 - Math.pow(Math.abs(nose(x)), x > HELI_CX ? 2.1 : 2.8), 0.52)
const bellyAt = (x: number): number => CY + 26 * Math.pow(1 - Math.pow(Math.abs(nose(x)), x > HELI_CX ? 2.9 : 3.2), 0.5)
const inCabin = (x: number, y: number): boolean => x > HELI_CX - RX && x < HELI_CX + RX && y >= roofAt(x) && y <= bellyAt(x)

/** Los huecos por los que se ve el interior: burbuja delantera, puerta y ventanilla de atrás. */
function opening(x: number, y: number): 'bubble' | 'door' | 'rear' | null {
  if (!inCabin(x, y)) return null
  const top = roofAt(x) + 5
  // La burbuja baja hasta los pies de quien pilota.
  if (x > 191 && y > top - (x > 214 ? 3 : 0)) {
    const sill = 61 + Math.pow(clamp((x - 191) / 42, 0, 1), 1.5) * 8
    if (y < sill && x < 232 && y < bellyAt(x) - 3) return 'bubble'
    return null
  }
  if (x > 149 && x < 187 && y > top && y < 68) return Math.min(x - 149, 187 - x) + Math.min(y - top, 68 - y) < 4 ? null : 'door'
  if (x > 127 && x < 145 && y > top + 2 && y < 59) return Math.min(x - 127, 145 - x) + Math.min(y - top - 2, 59 - y) < 5 ? null : 'rear'
  return null
}

/** Interior: mamparo, asientos y tablero; lo que queda por detrás de quienes viajan. */
export function heliBack(): HTMLCanvasElement {
  const p = new Painter(HELI_W, HELI_H)
  p.area(HELI_CX - RX, 18, HELI_CX + RX + 1, HELI_H, (x, y) => {
    if (!inCabin(x, y)) return null
    if (y > 66) return tone(DARK_STEEL, 0.05 - (y - 66) * 0.05)
    // Al otro lado se ve el cielo por la ventanilla de enfrente.
    if (y > 32 && y < 50 && ((x > 152 && x < 184) || x > 197 || (x > 130 && x < 143))) return tone(GLASS, 0.55 - (y - 32) * 0.03 + (bayer(x, y) - 0.5) * 0.1)
    return tone(DARK_STEEL, -0.35 - (y - 40) * 0.008 + (bayer(x, y) - 0.5) * 0.08)
  })
  for (const s of HELI_SEATS) {
    if (s.far) continue
    p.begin()
    p.area(s.x - 14, 34, s.x + 6, 70, (x, y) => {
      const back = x - (s.x - 13) + (y - 60) * 0.16
      if (y < 60) return back >= 0 && back < 5 && y > 37 ? tone(HIDE, 0.25 - back * 0.12 - (y % 7 === 0 ? 0.3 : 0)) : null
      return y < 66 ? tone(HIDE, 0.35 - (y - 60) * 0.12) : null
    })
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Tablero y palanca de quien pilota.
  p.begin()
  poly(p, [[215, 56], [224, 54], [227, 70], [217, 70]], DARK_STEEL, { l: 0.25, bare: true })
  p.end({ ink: 0.5, shadow: 0 })
  p.rect(216, 58, 5, 3, tone(GLASS, 0.7))
  p.rect(222, 58, 2, 2, tone(AMBER, 0.6))
  p.rect(217, 63, 2, 1, tone(RED, 0.7))
  p.rect(220, 63, 2, 1, tone(LIT, 0.8))
  p.line(212, 68, 210, 58, 1, tone(STEEL, 0.4))
  p.rect(209, 56, 3, 3, tone(DARK_STEEL, -0.4))
  return p.canvas()
}

/** Fuselaje con sus huecos, cola, mástil, patines y el vidrio de la burbuja. */
export function heliFront(l: Livery): HTMLCanvasElement {
  const p = new Painter(HELI_W, HELI_H)
  tail(p, l)
  // Patines: dos tubos curvados con sus patas y el estribo.
  for (const far of [true, false]) {
    const y = far ? 84 : 86
    const r = far ? DARK_STEEL : STEEL
    bar(p, 152, 74, 146, y, 2, r, { ink: 0.5, shadow: 0 }, true)
    bar(p, 202, 74, 208, y, 2, r, { ink: 0.5, shadow: 0 }, true)
    p.begin()
    for (let x = 124; x < 236; x++) {
      const up = x > 226 ? ((x - 226) / 9) ** 2 * 7 : 0
      for (let k = 0; k < 2; k++) p.put(x, y - up + k - 1, tone(r, (k === 0 ? 0.6 : -0.1) - (far ? 0.4 : 0)))
    }
    p.end({ ink: 0.5, shadow: 0 })
  }
  // Carenado del motor y mástil.
  p.begin()
  p.area(128, 13, 206, 32, (x, y) => {
    const u = (x - 166) / 39
    const top = 30 - 15 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), u > 0 ? 1.7 : 2.6)), 0.6)
    if (y < top) return null
    const grille = x > 141 && x < 157 && y > 20 && y < 27
    if (grille) return tone(DARK_STEEL, (x + y) % 3 === 0 ? 0.4 : -0.6)
    return coat(l, l.body, p, x, y, 0.62 - (y - top) * 0.05 - u * 0.12 + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.6, shadow: 0 })
  bar(p, 118, 29, 131, 27, 4, DARK_STEEL, { ink: 0.5, shadow: 0 })
  p.begin()
  p.area(172, 7, 181, 17, (x, y) => tone(STEEL, 0.6 - Math.abs(x - 175) * 0.16 - (y > 12 && y < 14 ? 0.5 : 0)))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, ROTOR.x, 7, 7, 3.4, DARK_STEEL, { end: { ink: 0.5, shadow: 0 } })
  // Cabina.
  p.begin()
  p.area(HELI_CX - RX, 18, HELI_CX + RX + 1, HELI_H, (x, y) => {
    if (!inCabin(x, y) || opening(x, y)) return null
    const v = (y - CY) / 27
    const li = 0.42 - v * 0.62 + (y < roofAt(x) + 3 ? 0.3 : 0) + (bayer(x, y) - 0.5) * 0.12
    // Franja que sube hacia la cola, con su filete.
    const s = y - (68 + (HELI_CX - x) * -0.03 - Math.pow(clamp((HELI_CX - x) / RX, 0, 1), 2) * 22)
    if (s >= 0 && s < 5) return tone(l.stripe, li + 0.15)
    if (s >= -1 && s < 0) return tone(l.trim, 0.6)
    const seam = x === 148 || x === 188 || (y === 69 && x > 148 && x < 188) ? -0.55 : 0
    return coat(l, l.body, p, x, y, li + seam)
  })
  p.end({ ink: 0.62, shadow: 0 })
  // Tirador, carril de la puerta y emblema.
  p.rect(150, 30, 42, 1, tone(STEEL, 0.5))
  crest(p, 137, 66, 5)
  p.rect(183, 60, 3, 1, tone(STEEL, 0.9))
  // Toma de aire y remaches.
  for (let x = 128; x < 226; x += 7) if (!opening(x, 73) && inCabin(x, 74)) p.put(x, 73, tone(l.body, 0.75), 0.6)
  glass(p)
  // Faro de búsqueda bajo el morro.
  ball(p, HELI_LAMP.x, HELI_LAMP.y + 2, 4.4, 3.6, STEEL, { end: { ink: 0.55, shadow: 0 } })
  p.rect(HELI_LAMP.x + 1, HELI_LAMP.y + 1, 3, 3, tone(LIT, 0.7))
  return p.canvas()
}

/** Larguero con su franja, estabilizador y deriva. */
function tail(p: Painter, l: Livery): void {
  p.begin()
  p.area(16, 22, 138, 62, (x, y) => {
    const k = (x - 16) / 122
    const mid = 30 + k * 14
    const half = 3.4 + Math.pow(k, 1.7) * 13
    const v = (y - mid) / half
    if (Math.abs(v) > 1) return null
    const li = 0.45 - v * 0.62 + (bayer(x, y) - 0.5) * 0.12
    if (v > 0.1 && v < 0.52) return tone(l.stripe, li + 0.2)
    if (v > 0.02 && v <= 0.1) return tone(l.trim, 0.6)
    return coat(l, l.body, p, x, y, li - (x === 64 || x === 100 ? 0.5 : 0))
  })
  p.end({ ink: 0.6, shadow: 0 })
  // Deriva en flecha, arriba y abajo, y plano horizontal.
  p.begin()
  poly(p, [[14, 32], [26, 8], [35, 8], [34, 30]], (x, y) => tone(y < 13 ? l.trim : l.fin, 0.45 - (x - 14) * 0.012 - (x === 27 ? 0.4 : 0)), { bare: true })
  poly(p, [[16, 31], [30, 33], [25, 49], [18, 49]], (x, y) => tone(l.fin, 0.1 - (y - 31) * 0.02 - (x === 24 ? 0.3 : 0)), { bare: true })
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  p.area(34, 27, 60, 31, (x, y) => (x < 37 && y > 28 ? null : tone(l.fin, y < 29 ? 0.6 : -0.1)))
  p.end({ ink: 0.55, shadow: 0 })
  ball(p, HELI_BEACON.x + 3, HELI_BEACON.y - 2, 2, 2, RED, { end: { ink: 0.5, shadow: 0 } })
  ball(p, TAIL_ROTOR.x, TAIL_ROTOR.y, 3, 3, STEEL, { end: { ink: 0.5, shadow: 0 } })
}

/** Vidrio: velo muy ligero, brillos en diagonal y los montantes de la burbuja. */
function glass(p: Painter): void {
  p.area(HELI_CX - RX, 18, HELI_CX + RX + 1, HELI_H, (x, y) => {
    const o = opening(x, y)
    if (!o || o === 'door') return null
    const d = x + y * 0.8
    const shine = o === 'bubble' ? (d > 236 && d < 243) || (d > 247 && d < 249) : d > 166 && d < 170
    p.put(x, y, rgb('#e8fbff'), shine ? 0.5 : 0.12)
    return null
  })
  // Canto de la burbuja y montante central.
  for (let y = 22; y < 74; y++) for (let x = 190; x < 234; x++) if (opening(x, y) === 'bubble' && opening(x + 1, y) !== 'bubble') p.put(x, y, rgb('#ffffff'), 0.55)
  p.line(212, 29, 218, 68, 1, tone(CREAM, 0.2), 0.75)
}

/** Pasos del rotor principal: 0–7 las palas nítidas (arrancando) y 8–11 el disco borroso. */
export const ROTOR_SHARP = 8
export const ROTOR_BLUR = 4
export function rotorArt(k: number): HTMLCanvasElement {
  const { half, h } = ROTOR
  const p = new Painter(half * 2 + 2, h)
  const cx = half + 1
  const cy = Math.floor(h / 2)
  if (k < ROTOR_SHARP) {
    const a0 = (k / ROTOR_SHARP) * (Math.PI / 2)
    for (let b = 0; b < 4; b++) {
      const a = a0 + (b * Math.PI) / 2
      const x = Math.cos(a) * half
      const y = Math.sin(a) * 3.2
      // Las palas en reposo caen un poco hacia la punta.
      const n = Math.max(1, Math.round(Math.abs(x)))
      for (let i = 4; i <= n; i++) {
        const u = i / n
        const py = cy + y * u + u * u * 1.4
        const l = y > 0 ? 0.35 : -0.15
        p.put(cx + Math.sign(x) * i, py, tone(DARK_STEEL, u > 0.93 ? 1 : l + 0.2))
        if (n > 20) p.put(cx + Math.sign(x) * i, py + 1, tone(DARK_STEEL, l - 0.5))
      }
    }
    return p.canvas()
  }
  const f = k - ROTOR_SHARP
  p.area(0, 0, half * 2 + 2, h, (x, y) => {
    const u = (x - cx) / half
    const v = (y - cy) / 3.6
    const r = u * u + v * v
    if (r > 1) return null
    const a = Math.atan2(v, u) * 2 + f * 0.8
    const streak = Math.pow(Math.abs(Math.sin(a)), 6)
    p.put(x, y, rgb(r > 0.9 ? '#fff3c4' : '#dfe8f4'), 0.13 + streak * 0.3 + (r > 0.92 ? 0.22 : 0))
    return null
  })
  return p.canvas()
}

export function tailRotorArt(k: number): HTMLCanvasElement {
  const r = TAIL_ROTOR.r
  const p = new Painter(r * 2 + 2, r * 2 + 2)
  if (k < ROTOR_SHARP) {
    const a = (k / ROTOR_SHARP) * Math.PI
    p.line(r + 0.5 - Math.cos(a) * r, r + 0.5 - Math.sin(a) * r, r + 0.5 + Math.cos(a) * r, r + 0.5 + Math.sin(a) * r, 2, tone(DARK_STEEL, 0.3))
    return p.canvas()
  }
  p.area(0, 0, r * 2 + 2, r * 2 + 2, (x, y) => {
    const d = Math.hypot(x - r, y - r) / r
    if (d > 1) return null
    const s = Math.pow(Math.abs(Math.sin(Math.atan2(y - r, x - r) + (k - ROTOR_SHARP) * 0.8)), 8)
    p.put(x, y, rgb(d > 0.88 ? '#fff3c4' : '#dfe8f4'), 0.12 + s * 0.3 + (d > 0.9 ? 0.2 : 0))
    return null
  })
  return p.canvas()
}
