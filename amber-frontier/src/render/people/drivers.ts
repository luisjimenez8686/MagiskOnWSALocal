import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { AMBER, DARK_STEEL, STEEL, WHITE } from '../art/build'
import { arm, bones, CELL_H, CELL_W, hairCap, head, leg, nape, revolve, skinRamp, slide, trunk, type Bones, type Face, type Pose, type Pt } from './Figure'
import { LEATHER } from './gear'

/** Quien conduce: va sentado, con las manos en el volante o en la palanca. Solo se pinta de cintura para arriba. */
export type Driver = 'jeep' | 'mate' | 'truck' | 'sub'
/** Cadera del conductor dentro de su celda. */
export const DRIVER_HIP = { x: 48, y: 57 } as const
/** 0 mira al frente, 1 parpadea, 2 comenta algo por radio. */
export const DRIVER_FRAMES = 3

export interface Garb {
  readonly skin: Ramp
  readonly hair: Ramp
  readonly iris: Ramp
  readonly shirt: Ramp
  readonly vest: Ramp
  readonly cap: Ramp
  /** Alcance de las manos desde el hombro. */
  readonly grip: readonly [number, number]
  /** De cara, dónde quedan las manos respecto del centro del cuerpo y de los hombros (volante o palanca). */
  readonly hold: readonly [number, number]
}

const cloth = (c: string): Ramp => ramp(c, 1, '#1d1c44', '#fff4d2')
const GARB: Readonly<Record<Exclude<Driver, 'mate'>, Garb>> = {
  jeep: { skin: skinRamp('#b87a4c'), hair: ramp('#2c2430', 1, '#0c0818', '#8a7a9c'), iris: ramp('#5a3a20'), shirt: cloth('#e8dcc0'), vest: cloth('#d8902c'), cap: cloth('#d8902c'), grip: [14.6, -1], hold: [6.4, 6.4] },
  truck: { skin: skinRamp('#f0c49a'), hair: ramp('#8a5a34', 1, '#2c1420', '#f0c890'), iris: ramp('#3a6a9a'), shirt: cloth('#b8543c'), vest: cloth('#7a8a3c'), cap: cloth('#6f8038'), grip: [12.4, 8.6], hold: [6.4, 8] },
  sub: { skin: skinRamp('#7c4e30'), hair: ramp('#241c24', 1, '#08060e', '#7c6c84'), iris: ramp('#3a2a1e'), shirt: cloth('#eef2f4'), vest: cloth('#1f8fa0'), cap: cloth('#1f6f8a'), grip: [11.6, 11], hold: [5, 12.6] },
}
/** El conductor del todoterreno, cuando el líder toma el volante: en el otro asiento y con las manos en el regazo. */
const garbOf = (who: Driver): Garb => (who === 'mate' ? { ...GARB.jeep, grip: [7, 13.6], hold: [3, 13.6] } : GARB[who])
const FACES: readonly Face[] = ['calm', 'blink', 'talk']
const blend = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]

/** Centro y radio del volante respecto de la cadera del conductor del todoterreno. */
export const HELM = { x: 10.5, y: -17.5, r: 6.4 } as const

/**
 * `turn`: el ángulo cuando el vehículo da la vuelta (0 de lado, 1 de cara, −1 de espaldas). Es siempre la misma persona,
 * con la misma gorra, los mismos auriculares y las manos en el mismo sitio.
 */
export function driverArt(who: Driver, f: number, turn = 0): HTMLCanvasElement {
  const g = garbOf(who)
  const p = new Painter(CELL_W, CELL_H)
  const k = Math.max(0, turn)
  const away = Math.max(0, -turn)
  const open = k + away
  const behind = away >= 0.5
  const pose: Pose = { hip: [0, -0.6], lean: 0.6 * (1 - open), sink: 0, head: [f === 2 ? 0.6 : 0, 0], footN: [0, 0, 0], footF: [4, 0, 0], handN: g.grip, handF: [g.grip[0] - 1, g.grip[1] - 1], face: FACES[f] ?? 'calm', beat: f, turn }
  const b = facing(bones(pose), g, open)
  const sleeve = { sleeve: g.shirt, len: 11, skin: g.skin, cuff: g.shirt, glove: who === 'sub' ? null : LEATHER }
  const layer = (fn: (q: Painter) => void, move: (q: Painter) => void): void => {
    if (turn === 0) return fn(p)
    const q = new Painter(p.w, p.h)
    fn(q)
    move(q)
  }
  if (who === 'sub') {
    // Bajo el vidrio se le ve entero: muslos al frente y pies en el pedal.
    const o = { pants: g.cap, boot: DARK_STEEL, shaft: 3, trim: null, sole: DARK_STEEL, front: turn }
    const s = 1 - open
    leg(p, b.hiF, [51.6 + 8.4 * s, 57 + open * 3], [51.4 + 10.6 * s, 65 + open], 0, { ...o, l: -0.35 })
    leg(p, b.hiN, [44.6 + 12.4 * s, 59 + open], [44.8 + 13.2 * s, 67 - open], 0, o)
  }
  if (who === 'jeep' && away > 0) helm(p, 1 - away)
  arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.3 })
  if (behind) arm(p, b.shN, b.elN, b.haN, sleeve)
  layer((q) => trunk(q, b, (v, d, l) => {
    // De espaldas, la botonadura se va por el borde lejano.
    const u = v - away * 1.7
    const off = Math.abs(u - 0.32)
    if (d < 1.4 && off < 0.12) return tone(g.skin, -0.2)
    if (off < 0.22 + Math.max(0, 5 - d) * 0.04) return off < 0.06 ? tone(g.shirt, l - 0.4) : tone(g.shirt, l + 0.2)
    if (off < 0.36 && d < 14) return tone(g.vest, l + 0.5)
    if (u > -0.68 && u < -0.1 && d >= 5 && d < 9) return tone(g.vest, l + (d < 6 ? 0.6 : 0.12))
    if (behind) return tone(g.vest, l - (d >= 3 && d < 4 ? 0.35 : 0))
    // Cinturón de seguridad cruzado.
    if (Math.abs(u + 0.25 - (d - 8) * 0.09) < 0.13) return tone(DARK_STEEL, l + 0.2)
    return tone(g.vest, l)
  }), (q) => (away > 0 ? slide(p, q, 0) : revolve(p, q, b.chest[0], b.chest[0], k * 2.2, false)))
  if (behind) backHead(p, b, g, who)
  else {
    layer((q) => sideHead(q, b, g, who, pose.face, turn === 0), (q) => revolve(p, q, b.head[0], b.head[0], k * 3.3 - away * 9, k >= 1))
    if (turn !== 0) headset(p, b, who, turn)
    if (k > 0) peak(p, b, g.cap, k)
    else if (away > 0) brimAway(p, b, g.cap, away)
  }
  if (who === 'jeep' && k > 0) helm(p, 1 - k)
  if (!behind) arm(p, b.shN, b.elN, b.haN, sleeve)
  if (k > 0.5) arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.12 })
  return p.canvas()
}

/** Codos y manos a medida que se le ve de cara: los antebrazos vienen hacia quien mira y las manos quedan a los lados del volante. */
function facing(b: Bones, g: Garb, k: number): Bones {
  if (k === 0) return b
  const [cx, cy] = [b.chest[0], b.shN[1]]
  const [hx, hy] = g.hold
  return {
    ...b,
    haN: blend(b.haN, [cx - hx, cy + hy], k),
    haF: blend(b.haF, [cx + hx, cy + hy], k),
    elN: blend(b.elN, [cx - 9.4, cy + 8.6], k),
    elF: blend(b.elF, [cx + 9.4, cy + 8.6], k),
  }
}

/** Pelo corto y gorra de servicio; de lado (`still`), también la visera y los auriculares, que al girar van por su cuenta. */
function sideHead(p: Painter, b: Bones, g: Garb, who: Driver, face: Face, still: boolean): void {
  head(p, b, { skin: g.skin, hair: g.hair, iris: g.iris, face, brim: -3 })
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  hairCap(p, b, g.hair, (dx) => (dx < -2 ? 3 : dx < 1 ? -1 : -5), { seed: 5 })
  hairCap(p, b, g.cap, (dx) => (dx < -4 ? -3 : -4), { grow: 1.7, seed: 9 })
  if (still) {
    p.begin()
    p.area(x + 1, y - 5, x + 14, y - 2, (px, py) => (px > x + 12 - (py - y + 4) * 2 ? null : tone(g.cap, py === y - 5 ? 0.5 : -0.35)))
    p.end({ ink: 0.55, shadow: 0.25 })
  }
  if (!still) return
  p.rect(x + 4, y - 7, 2, 2, tone(AMBER, 0.7))
  p.begin()
  p.area(x - 5, y - 3, x, y + 3, (px, py) => (Math.hypot(px - x + 2.5, py - y) < 2.8 ? tone(who === 'sub' ? STEEL : DARK_STEEL, 0.4 - (py - y) * 0.2) : null))
  p.end({ ink: 0.5, shadow: 0 })
  p.line(x - 1, y + 3, x + 5, y + 6, 1, tone(DARK_STEEL, 0.1))
  p.put(x + 6, y + 6, tone(WHITE, 0.4))
}

/** La visera de la gorra casi de cara: un arco sobre la frente, con la insignia de ámbar encima. */
function peak(p: Painter, b: Bones, r: Ramp, k: number): void {
  const x = Math.round(b.head[0] + (1 - k) * 5)
  const y = Math.round(b.head[1])
  p.begin()
  for (let dx = -7; dx <= 7; dx++) for (let j = 0; j < 3; j++) p.put(x + dx, y - 5 + Math.round((1 - (dx * dx) / 49) * 0.9) + j, tone(r, j === 0 ? 0.55 : j === 1 ? 0.1 : -0.4))
  p.end({ ink: 0.58, shadow: 0.35 })
  p.rect(x - 1, y - 8, 2, 2, tone(AMBER, 0.7))
}

/** Auriculares girando con la cabeza: el cercano se va hacia el borde, el otro asoma, y el micrófono sigue junto a la boca. */
function headset(p: Painter, b: Bones, who: Driver, turn: number): void {
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  const cup = who === 'sub' ? STEEL : DARK_STEEL
  const k = Math.max(0, turn)
  // De cara queda en la oreja; de espaldas a medias, hacia delante.
  const near = turn > 0 ? -2.5 - k * 5 : -2.5 - turn * 8
  const w = 2.8 - Math.abs(turn) * 1.3
  const one = (cx: number, l: number): void => {
    p.begin()
    p.area(x + cx - 3, y - 3, x + cx + 4, y + 4, (px, py) => (Math.hypot((px - x - cx) / w, (py - y) / 2.8) > 1.05 ? null : tone(cup, 0.4 - (py - y) * 0.2 + l)))
    p.end({ ink: 0.5, shadow: 0 })
  }
  if (k > 0.4) one(7.5 + (1 - k) * 0.8, -0.25)
  one(near, 0)
  if (turn <= 0) return
  p.line(x + Math.round(near) + 1, y + 3, x + 4 - Math.round(k * 6), y + 6, 1, tone(DARK_STEEL, 0.1))
  p.put(x + 5 - Math.round(k * 6), y + 6, tone(WHITE, 0.4))
}

/** La visera alejándose: cada vez más corta. */
function brimAway(p: Painter, b: Bones, r: Ramp, away: number): void {
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  const len = 13 - away * 10
  p.begin()
  p.area(x + 3, y - 5, x + len, y - 2, (px, py) => (px > x + len - 2 - (py - y + 4) * 2 ? null : tone(r, py === y - 5 ? 0.5 : -0.35)))
  p.end({ ink: 0.55, shadow: 0.25 })
}

/** De espaldas: nuca, gorra con su ajuste y los dos auriculares con la diadema. */
function backHead(p: Painter, b: Bones, g: Garb, who: Driver): void {
  nape(p, b, g.skin)
  hairCap(p, b, g.hair, () => 3, { seed: 5 })
  hairCap(p, b, g.cap, () => -3, { grow: 1.7, seed: 9 })
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  p.rect(x - 2, y - 4, 5, 1, tone(g.cap, -0.6))
  p.rect(x - 2, y - 3, 5, 1, tone(DARK_STEEL, 0.1))
  const cup = who === 'sub' ? STEEL : DARK_STEEL
  for (const s of [-1, 1] as const) {
    p.begin()
    p.area(x + s * 8 - 2, y - 3, x + s * 8 + 2, y + 4, (px, py) => (Math.hypot((px - x - s * 8 + 0.5) / 2, (py - y) / 3) > 1.1 ? null : tone(cup, 0.4 - (py - y) * 0.15 - (s > 0 ? 0.2 : 0))))
    p.end({ ink: 0.5, shadow: 0 })
  }
}

/** Volante del todoterreno: de lado, un óvalo de canto (`c` = 1); de cara, el aro entero con sus radios. */
export function helm(p: Painter, c: number): void {
  const x = DRIVER_HIP.x + HELM.x * c
  // De cara se ve algo más abajo: la cara queda libre.
  const y = DRIVER_HIP.y + HELM.y + (1 - c) * 5
  const w = 2.4 + (HELM.r + 0.8 - 2.4) * (1 - c)
  p.begin()
  p.area(x - w - 2, y - 8, x + w + 3, y + 9, (px, py) => {
    const u = (px - x - (py - y) * -0.18 * c) / w
    const v = (py - y) / HELM.r
    if (Math.abs(Math.hypot(u, v) - 0.88) < 0.2) return tone(DARK_STEEL, 0.35 - v * 0.2)
    if (c < 0.6 && Math.hypot(px - x, py - y) < 2) return tone(AMBER, 0.4)
    return c < 0.6 && Math.abs(py - y - 1) < 0.8 && Math.abs(u) < 0.8 ? tone(DARK_STEEL, 0.1) : null
  })
  p.end({ ink: 0.5, shadow: 0 })
}
