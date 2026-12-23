import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { AMBER, DARK_STEEL, STEEL, WHITE } from '../art/build'
import { arm, bones, CELL_H, CELL_W, hairCap, head, leg, skinRamp, trunk, type Face, type Pose } from './Figure'
import { LEATHER } from './gear'

/** Quien conduce: va sentado, con las manos en el volante o en la palanca. Solo se pinta de cintura para arriba. */
export type Driver = 'jeep' | 'truck' | 'sub'
/** Cadera del conductor dentro de su celda. */
export const DRIVER_HIP = { x: 48, y: 57 } as const
/** 0 mira al frente, 1 parpadea, 2 comenta algo por radio. */
export const DRIVER_FRAMES = 3

interface Garb {
  readonly skin: Ramp
  readonly hair: Ramp
  readonly iris: Ramp
  readonly shirt: Ramp
  readonly vest: Ramp
  readonly cap: Ramp
  /** Alcance de las manos desde el hombro. */
  readonly grip: readonly [number, number]
}

const cloth = (c: string): Ramp => ramp(c, 1, '#1d1c44', '#fff4d2')
const GARB: Readonly<Record<Driver, Garb>> = {
  jeep: { skin: skinRamp('#b87a4c'), hair: ramp('#2c2430', 1, '#0c0818', '#8a7a9c'), iris: ramp('#5a3a20'), shirt: cloth('#e8dcc0'), vest: cloth('#d8902c'), cap: cloth('#d8902c'), grip: [14.6, -1] },
  truck: { skin: skinRamp('#f0c49a'), hair: ramp('#8a5a34', 1, '#2c1420', '#f0c890'), iris: ramp('#3a6a9a'), shirt: cloth('#b8543c'), vest: cloth('#7a8a3c'), cap: cloth('#6f8038'), grip: [12.4, 8.6] },
  sub: { skin: skinRamp('#7c4e30'), hair: ramp('#241c24', 1, '#08060e', '#7c6c84'), iris: ramp('#3a2a1e'), shirt: cloth('#eef2f4'), vest: cloth('#1f8fa0'), cap: cloth('#1f6f8a'), grip: [11.6, 11] },
}
const FACES: readonly Face[] = ['calm', 'blink', 'talk']

export function driverArt(who: Driver, f: number): HTMLCanvasElement {
  const g = GARB[who]
  const p = new Painter(CELL_W, CELL_H)
  const pose: Pose = { hip: [0, -0.6], lean: 0.6, sink: 0, head: [f === 2 ? 0.6 : 0, 0], footN: [0, 0, 0], footF: [4, 0, 0], handN: g.grip, handF: [g.grip[0] - 1, g.grip[1] - 1], face: FACES[f] ?? 'calm', beat: f }
  const b = bones(pose)
  const sleeve = { sleeve: g.shirt, len: 11, skin: g.skin, cuff: g.shirt, glove: who === 'sub' ? null : LEATHER }
  if (who === 'sub') {
    // Bajo el vidrio se le ve entero: muslos al frente y pies en el pedal.
    const o = { pants: g.cap, boot: DARK_STEEL, shaft: 3, trim: null, sole: DARK_STEEL }
    leg(p, b.hiF, [60, 57], [62, 65], 0, { ...o, l: -0.35 })
    leg(p, b.hiN, [57, 59], [58, 67], 0, o)
  }
  arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.3 })
  trunk(p, b, (u, d, l) => {
    const off = Math.abs(u - 0.32)
    if (d < 1.4 && off < 0.12) return tone(g.skin, -0.2)
    if (off < 0.22 + Math.max(0, 5 - d) * 0.04) return off < 0.06 ? tone(g.shirt, l - 0.4) : tone(g.shirt, l + 0.2)
    if (off < 0.36 && d < 14) return tone(g.vest, l + 0.5)
    if (u > -0.68 && u < -0.1 && d >= 5 && d < 9) return tone(g.vest, l + (d < 6 ? 0.6 : 0.12))
    // Cinturón de seguridad cruzado.
    if (Math.abs(u + 0.25 - (d - 8) * 0.09) < 0.13) return tone(DARK_STEEL, l + 0.2)
    return tone(g.vest, l)
  })
  head(p, b, { skin: g.skin, hair: g.hair, iris: g.iris, face: pose.face, brim: -3 })
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  // Pelo corto, gorra de servicio con visera y auriculares con micrófono.
  hairCap(p, b, g.hair, (dx) => (dx < -2 ? 3 : dx < 1 ? -1 : -5), { seed: 5 })
  hairCap(p, b, g.cap, (dx) => (dx < -4 ? -3 : -4), { grow: 1.7, seed: 9 })
  p.begin()
  p.area(x + 1, y - 5, x + 14, y - 2, (px, py) => (px > x + 12 - (py - y + 4) * 2 ? null : tone(g.cap, py === y - 5 ? 0.5 : -0.35)))
  p.end({ ink: 0.55, shadow: 0.25 })
  p.rect(x + 4, y - 7, 2, 2, tone(AMBER, 0.7))
  p.begin()
  p.area(x - 5, y - 3, x, y + 3, (px, py) => (Math.hypot(px - x + 2.5, py - y) < 2.8 ? tone(who === 'sub' ? STEEL : DARK_STEEL, 0.4 - (py - y) * 0.2) : null))
  p.end({ ink: 0.5, shadow: 0 })
  p.line(x - 1, y + 3, x + 5, y + 6, 1, tone(DARK_STEEL, 0.1))
  p.put(x + 6, y + 6, tone(WHITE, 0.4))
  arm(p, b.shN, b.elN, b.haN, sleeve)
  return p.canvas()
}
