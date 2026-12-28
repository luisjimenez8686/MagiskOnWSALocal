import { AMBER, ball, STEEL } from '../art/build'
import { Painter, ramp, tone, type Ramp, type RGB } from '../art/Painter'
import { arm, AXIS, bones, hairCap, hand, head, leg, part, revolve, skinRamp, slide, SOLE, trunk, tube, type Bones, type Pose, type Pt } from './Figure'
import { airTanks, BLACK, LEATHER } from './gear'
import { goggles } from './headwear'
import { NEOPRENE } from './kits'
import { poseOf } from './moves'

/**
 * (L5·33) Quienes cuidan a los animales del Parque: cuatro personas de uniforme (camisa arena, peto verde y botas de
 * agua) y, en la laguna, las mismas con traje de buceo. Cada una sabe hacer los gestos de cada familia de animales. Se
 * hornean de fotograma en fotograma, la primera vez que salen.
 */
export const KEEPER_W = 124
export const KEEPER_H = 150
/** Suelo y eje de la persona dentro de su celda. */
export const KEEPER_SOLE = 146
export const KEEPER_AXIS = 50
const LIFT = KEEPER_SOLE - SOLE
const SHIFT = KEEPER_AXIS - AXIS

/** Andar, empujar un aparato, y lo que hace con las manos. */
export type KeeperAct = 'walk' | 'push' | 'turn' | 'pole' | 'reach' | 'kneel' | 'crank' | 'dive'
export type KeeperTool = 'none' | 'broom' | 'rake' | 'ball' | 'bar0' | 'bar1' | 'bar2' | 'bar3' | 'cloth' | 'sponge' | 'soft' | 'scraper'
export const KEEPERS = 4
/** Fotogramas de cada postura. */
export const KEEPER_FRAMES: Readonly<Record<KeeperAct, number>> = { walk: 12, push: 12, turn: 3, pole: 8, reach: 8, kneel: 8, crank: 8, dive: 8 }

interface Look {
  readonly skin: Ramp
  readonly hair: Ramp
  readonly cap: Ramp
  /** Recogido, barba o pelo corto. */
  readonly style: 'tail' | 'short' | 'beard' | 'braid'
}
const LOOKS: readonly Look[] = [
  { skin: skinRamp('#dba274'), hair: ramp('#5a3622', 1, '#1c0e14', '#c89a6a'), cap: ramp('#e0932a', 1, '#5a2420', '#fff0b8'), style: 'tail' },
  { skin: skinRamp('#8a5a3c'), hair: ramp('#221a24', 1, '#0c0812', '#7a6a80'), cap: ramp('#efe6d0', 0.9, '#7a6a72', '#ffffff'), style: 'short' },
  { skin: skinRamp('#eec09a'), hair: ramp('#b8642c', 1, '#4a1c18', '#ffd09a'), cap: ramp('#4f7a46', 1, '#1a2a30', '#d4f0a8'), style: 'beard' },
  { skin: skinRamp('#b57a50'), hair: ramp('#2c1e26', 1, '#100a14', '#94788c'), cap: ramp('#2f8f8a', 1, '#12304a', '#c0fff0'), style: 'braid' },
]
const IRIS = ramp('#5a3a20')
const SHIRT = ramp('#ecdcb4', 0.9, '#7a6070', '#fffdf0')
const CUFF = ramp('#cdb98c', 0.9, '#5a4452', '#fff6da')
const BIB = ramp('#5f8a52', 1, '#1c3036', '#d8f2b0')
const RUBBER = ramp('#3f5a4a', 1, '#121e2a', '#b8dcc0')
const SOLE_R = ramp('#d8a24c', 1, '#4a2a24', '#fff0c0')
const FIN = ramp('#f2b233', 1, '#7a2c1c', '#fff4b4')
const MASK = ramp('#a8e4ee', 1, '#2a6a88', '#ffffff')
const WOOD = ramp('#b98452', 1, '#45242a', '#ffe0ac')
const BRISTLE = ramp('#e8c880', 0.9, '#6a4438', '#fff4cc')
const ROPE = ramp('#d8bc88', 0.9, '#6a4c44', '#fff2cc')
const RED = ramp('#d8433c', 1, '#4a1024', '#ffc0a0')
const CREAM = ramp('#fff3d6', 0.8, '#9a7a6c', '#ffffff')
const MUD = ramp('#8a5f40', 1, '#33202a', '#d8ac7c')

/** Medio largo de la percha para cada talla. */
export const BAR_HALF = [12, 18, 24, 30] as const
const BAR: Readonly<Partial<Record<KeeperTool, number>>> = { bar0: BAR_HALF[0], bar1: BAR_HALF[1], bar2: BAR_HALF[2], bar3: BAR_HALF[3] }

/** Lo que adelanta la punta de la herramienta respecto de quien la lleva. */
export const REACH: Readonly<Record<Exclude<KeeperAct, 'walk' | 'push' | 'turn'>, number>> = { pole: 24, reach: 17, kneel: 15, crank: 13, dive: 18 }
/** Alturas (px sobre el suelo) que alcanza cada postura con la punta. */
export const SPAN: Readonly<Record<'pole' | 'reach' | 'kneel', readonly [number, number]>> = { pole: [16, 138], reach: [30, 60], kneel: [8, 34] }

const SMALL: Pose = { hip: [0, 0], lean: 0, sink: 0, head: [0, 0], footN: [-3.4, 0, 0], footF: [2.6, 0, 0], handN: [-1.5, 19], handF: [2.6, 18.6], face: 'calm', beat: 0 }

const from = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]]

interface Stand {
  readonly pose: Pose
  /** Punta de la herramienta y hacia dónde apunta, en px de la figura (sin desplazar). */
  readonly tip: Pt
  readonly dir: Pt
}

/** Postura del fotograma `i` con la punta de la herramienta a `h` px del suelo; `still`, sin moverla. */
function stand(act: KeeperAct, h: number, i: number, still: boolean): Stand {
  const a = (i / KEEPER_FRAMES[act]) * Math.PI * 2
  const s = Math.sin(a)
  const c = Math.cos(a)
  const face = i === KEEPER_FRAMES[act] - 1 ? 'blink' : i >= 3 && i <= 5 ? 'happy' : 'focus'
  switch (act) {
    case 'walk':
      return { pose: poseOf('ranger', 'walk', i), tip: [0, 0], dir: [1, 0] }
    case 'turn':
      return { pose: poseOf('ranger', 'turn', i), tip: [0, 0], dir: [1, 0] }
    case 'push':
      return { pose: poseOf('ranger', 'push', i), tip: [0, 0], dir: [1, 0] }
    case 'pole': {
      const base: Pose = { ...SMALL, hip: [-0.8 + s * (still ? 0.2 : 0.4), 0.9], lean: 1.4 + s * (still ? 0.3 : 0.8), footN: [-6, 0, 0], footF: [5.4, 0, 0], head: [-0.4, h > 80 ? -0.6 : 0], face, beat: i }
      const b = bones(base)
      // Cepillan de lado a lado; la percha, en cambio, quieta.
      const tip: Pt = [AXIS + REACH.pole + (still ? 0 : s * 3.4), SOLE - h + (still ? 0 : Math.abs(s) * 0.8)]
      const m: Pt = [b.chest[0] + 8 + s * 1.2, b.chest[1] + 8 - Math.min(9, Math.max(0, (h - 50) * 0.16))]
      const d = Math.hypot(tip[0] - m[0], tip[1] - m[1]) || 1
      const u: Pt = [(tip[0] - m[0]) / d, (tip[1] - m[1]) / d]
      return {
        pose: { ...base, handF: from([m[0] + u[0] * 6, m[1] + u[1] * 6], b.shF), handN: from([m[0] - u[0] * 7, m[1] - u[1] * 7], b.shN) },
        tip, dir: u,
      }
    }
    case 'reach': {
      const base: Pose = { ...SMALL, hip: [0.4, 0.7], lean: 3 + s * 0.5, footN: [-5.4, 0, 0.12], footF: [5, 0, 0], head: [0.6, h > 48 ? -0.4 : 0.5], face, beat: i }
      const b = bones(base)
      // Frota en pequeños círculos; en la otra mano, la lata.
      const tip: Pt = [AXIS + REACH.reach + s * 2, SOLE - h + c * 1.8]
      return { pose: { ...base, handN: from([tip[0] - 2, tip[1] + 1], b.shN), handF: [5.4, 12.6] }, tip, dir: [1, 0] }
    }
    case 'kneel': {
      const base: Pose = { ...SMALL, hip: [-1, 10.8], lean: 5, sink: 0.8, footN: [-12, 0, 0.9], footF: [7, 0, 0], head: [0.8, 0.8], face, beat: i }
      const b = bones(base)
      const tip: Pt = [AXIS + REACH.kneel + s * 3.4, SOLE - h - Math.abs(c) * 0.8]
      return { pose: { ...base, handN: from([tip[0] - 2, tip[1] + 1], b.shN), handF: [7.4, 15.4] }, tip, dir: [1, 0] }
    }
    case 'crank': {
      const base: Pose = { ...SMALL, hip: [-1.4 + s * 0.5, 1.4], lean: 3.6 + c * 1.1, sink: 0.5 + s * 0.5, footN: [-6.4, 0, 0.1], footF: [5, 0, 0], head: [0, -0.8], face, beat: i }
      const b = bones(base)
      const tip: Pt = [AXIS + REACH.crank + c * 4.6, SOLE - 34 + s * 4.6]
      return { pose: { ...base, handN: from(tip, b.shN), handF: from([AXIS + REACH.crank - 3, SOLE - 44], b.shF) }, tip, dir: [1, 0] }
    }
    case 'dive': {
      const base: Pose = { ...SMALL, hip: [-3, -2 + c * 0.6], lean: 5.4, footN: [-20 + s * 1.6, 3 + s * 3.4, 1.1], footF: [-15 - s * 1.6, 1 - s * 3.4, 1.1], head: [1.2, 0.6], face: 'focus', beat: i }
      const b = bones(base)
      const tip: Pt = [AXIS + REACH.dive + s * 2.4, SOLE - 36 + c]
      return { pose: { ...base, handN: from([tip[0] - 3, tip[1] - 1], b.shN), handF: [9 - s * 1.6, 5 + s * 1.6] }, tip, dir: [1, 0] }
    }
  }
}

const move = (q: Pt): Pt => [q[0] + SHIFT, q[1] + LIFT]
function lifted(b: Bones): Bones {
  return {
    hip: move(b.hip), chest: move(b.chest), head: move(b.head), shN: move(b.shN), elN: move(b.elN), haN: move(b.haN), shF: move(b.shF), elF: move(b.elF), haF: move(b.haF),
    hiN: move(b.hiN), knN: move(b.knN), anN: move(b.anN), hiF: move(b.hiF), knF: move(b.knF), anF: move(b.anF),
  }
}

/** Aleta larga que prolonga la pierna. */
function fin(p: Painter, kn: Pt, an: Pt, l: number): void {
  const d = Math.hypot(an[0] - kn[0], an[1] - kn[1]) || 1
  const u: Pt = [(an[0] - kn[0]) / d, (an[1] - kn[1]) / d]
  part(p, an[0], an[1], Math.atan2(u[1], u[0]), 19, (a, b) => {
    if (a < -1 || a > 17) return null
    const half = a < 4 ? 2.4 : 2.2 + (a - 4) * 0.2
    if (Math.abs(b) > half || (a > 15.4 && Math.abs(b) < 1)) return null
    return tone(FIN, 0.45 - b * 0.16 - (a > 4 && Math.abs(Math.abs(b) - half * 0.5) < 0.5 ? 0.5 : 0) + l)
  }, { ink: 0.6, shadow: 0.1 })
}

function headdress(p: Painter, l: Look, b: Bones, who: number): void {
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  if (who === 1) {
    // Sombrero de ala ancha contra el sol.
    hairCap(p, b, l.cap, () => -4, { grow: 1.9, seed: 5 })
    p.begin()
    p.area(x - 13, y - 7, x + 15, y - 1, (i, j) => (Math.hypot((i - x - 1) / 13, (j - y + 4) / 2.6) > 1 ? null : tone(l.cap, 0.5 - (j - y + 4) * 0.24 - (i - x) * 0.02)))
    p.end({ ink: 0.62, shadow: 0.24 })
    p.rect(x - 7, y - 6, 14, 1, tone(BIB, 0.2))
    return
  }
  // Gorra con el emblema de ámbar.
  hairCap(p, b, l.cap, (dx) => (dx < 5 ? -3 : -4), { grow: 2, seed: 5 })
  p.begin()
  p.area(x + 3, y - 5, x + 13, y - 2, (i, j) => (j === y - 5 && i > x + 11 ? null : tone(l.cap, 0.3 - (j - y + 5) * 0.4)))
  p.end({ ink: 0.62, shadow: 0.3 })
  p.rect(x + 3, y - 8, 2, 2, tone(AMBER, 0.6))
}

function hairOf(p: Painter, l: Look, b: Bones, sway: number): void {
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  if (l.style === 'tail') tube(p, [[x - 7, y - 1, 2.4], [x - 11 - sway, y + 4, 2.6], [x - 11 - sway * 1.6, y + 11, 1.2]], l.hair, { fold: 0.8, seed: 7 })
  if (l.style === 'braid') tube(p, [[x - 6, y + 4, 2.4], [x - 8 - sway, y + 11, 2.2], [x - 8 - sway * 1.5, y + 18, 1.6]], (s) => (s > 13 && s < 15 ? AMBER : l.hair), { fold: 1, seed: 9 })
}

/** Punta de la herramienta, en px de la celda. `u`: hacia dónde apunta el mango. */
function toolHead(p: Painter, tool: KeeperTool, x: number, y: number, u: Pt): void {
  const ang = Math.atan2(u[1], u[0])
  const half = BAR[tool]
  if (half !== undefined) {
    // Percha forrada de cuerda, con cascabeles.
    p.begin()
    p.area(Math.floor(x - half), Math.floor(y - 1), Math.ceil(x + half) + 1, Math.ceil(y + 4), (i, j) => {
      const e = Math.abs(i - x)
      if (e > half || (e > half - 1 && (j <= y - 1 || j >= y + 3))) return null
      return tone(e > half - 3 ? WOOD : ROPE, 0.6 - (j - y) * 0.3 - (((i + j) % 4 + 4) % 4 === 0 ? 0.6 : 0))
    })
    p.end({ ink: 0.62, shadow: 0.2 })
    for (const k of [-0.72, 0.72]) ball(p, x + half * k, y + 6, 1.8, 1.8, AMBER, { gloss: 1 })
    return
  }
  switch (tool) {
    case 'broom':
      // Cepillo de raíz, de cabeza ancha.
      part(p, x, y, ang, 13, (a, b) => {
        if (Math.abs(b) > 9.4 || a < -3 || a > 5) return null
        return a < 0 ? tone(WOOD, 0.4 - b * 0.05) : tone(BRISTLE, 0.45 - a * 0.1 - (Math.round(b) % 2 === 0 ? 0.4 : 0))
      })
      return
    case 'rake':
      // Mano de madera con púas romas.
      part(p, x, y, ang, 13, (a, b) => {
        if (Math.abs(b) > 8 || a < -3 || a > 6) return null
        if (a < 0) return tone(WOOD, 0.45 - b * 0.05)
        return Math.abs(((Math.round(b) + 80) % 4) - 0) < 1.5 ? tone(CREAM, 0.4 - a * 0.1) : null
      })
      return
    case 'ball':
      ball(p, x, y, 4.6, 4.6, RED, { gloss: 1, tex: (_x, _y, _dx, dy) => (Math.abs(dy) < 0.24 ? 0.9 : 0) })
      return
    case 'cloth':
      ball(p, x, y, 3.4, 2.8, CREAM, { tex: (i, j) => ((i + j) % 3 === 0 ? -0.5 : 0) })
      return
    case 'sponge':
      ball(p, x, y, 4, 3, MUD, { tex: (i, j) => ((i * 3 + j * 5) % 4 === 0 ? -0.6 : 0.1) })
      return
    case 'soft':
      part(p, x, y, 0.2, 9, (a, b) => {
        if (a < -7 || a > 2 || Math.abs(b) > 1.6) return a >= -3 && a <= 2 && b > 1.6 && b < 4.4 ? tone(BRISTLE, 0.5 - (Math.round(a) % 2 === 0 ? 0.4 : 0)) : null
        return tone(WOOD, 0.4 - b * 0.25)
      })
      return
    case 'scraper':
      part(p, x, y, 0.5, 9, (a, b) => {
        if (a >= -6 && a < 0 && Math.abs(b) <= 1.4) return tone(RED, 0.3 - b * 0.3)
        return a >= 0 && a <= 5 && Math.abs(b) <= 1 + a * 0.35 ? tone(STEEL, 0.7 - a * 0.08) : null
      })
      return
    default:
  }
}

const POLED: readonly KeeperTool[] = ['broom', 'rake', 'ball', 'bar0', 'bar1', 'bar2', 'bar3']

/** Un fotograma: `who` hace `act` con `tool`, cuya punta queda a `h` px del suelo. Mira a la derecha. */
export function keeperArt(who: number, act: KeeperAct, tool: KeeperTool, h: number, i: number): HTMLCanvasElement {
  const p = new Painter(KEEPER_W, KEEPER_H)
  const l = LOOKS[who % KEEPERS] ?? LOOKS[0]
  if (!l) return p.canvas()
  const st = stand(act, h, i, BAR[tool] !== undefined)
  const b = lifted(bones(st.pose))
  const [tx, ty] = move(st.tip)
  const dive = act === 'dive'
  const sway = act === 'walk' || act === 'push' ? Math.sin((i / 12) * Math.PI * 2) * 1.4 : 0.4
  const boots = { pants: dive ? NEOPRENE : BIB, boot: RUBBER, shaft: 11, trim: CREAM, sole: SOLE_R }
  const sleeve = dive
    ? { sleeve: NEOPRENE, len: 18, skin: l.skin, cuff: FIN, glove: BLACK }
    : { sleeve: SHIRT, len: 9, skin: l.skin, cuff: CUFF, glove: LEATHER }
  const limb = (hi: Pt, kn: Pt, an: Pt, turn: number, dim: number): void => {
    if (!dive) return leg(p, hi, kn, an, turn, { ...boots, l: dim, front: k })
    fin(p, kn, an, dim)
    tube(p, [[hi[0], hi[1], 4.4], [kn[0], kn[1], 3.4], [an[0], an[1], 2.6]], (_s, q) => (q < -0.35 ? FIN : NEOPRENE), { l: dim, fold: 0.4 })
  }
  // Dándose la vuelta, cada capa se pinta aparte y gira a su manera.
  const k = Math.max(0, st.pose.turn ?? 0)
  const layer = (fn: (q: Painter) => void, move: (q: Painter) => void): void => {
    if (k === 0) return fn(p)
    const q = new Painter(p.w, p.h)
    fn(q)
    move(q)
  }
  if (dive) airTanks(p, b, FIN)
  else layer((q) => hairOf(q, l, b, sway), (q) => slide(p, q, Math.round(k * 8)))
  limb(b.hiF, b.knF, b.anF, st.pose.footF[2], -0.3)
  if (!POLED.includes(tool)) arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.3 })
  limb(b.hiN, b.knN, b.anN, st.pose.footN[2], 0)
  layer((q) => {
    trunk(q, b, (u, d, lit): RGB => {
    const off = Math.abs(u - 0.3)
    if (dive) return Math.abs(u) > 0.66 ? tone(FIN, lit + 0.1) : tone(NEOPRENE, lit + (off < 0.06 ? 0.4 : 0))
    if (d < 2.4 && off < 0.16) return tone(l.skin, -0.1)
    // Peto con sus tirantes y el bolsillo.
    const strap = d < 8 && Math.abs(off - 0.44) < 0.1
    if (!strap && (d < 8 || (off > 0.62 && d < 12))) return tone(SHIRT, lit + (off < 0.05 ? -0.3 : 0))
    const pocket = off < 0.34 && d > 10 && d < 15
    return tone(BIB, lit + (pocket && (d < 11 || off > 0.27) ? -0.6 : 0.08))
    })
    const [cx, cy] = [Math.round(b.chest[0]), Math.round(b.chest[1])]
    if (!dive) {
      q.rect(cx + 1, cy + 9, 2, 2, tone(AMBER, 0.6))
      q.put(cx + 1, cy + 9, tone(AMBER, 1))
    } else {
      // Chaleco: manómetro y latiguillo.
      q.rect(cx - 5, cy + 6, 2, 10, tone(BLACK, 0.4))
      q.rect(cx + 3, cy + 9, 3, 3, tone(FIN, 0.5))
    }
  }, (q) => revolve(p, q, b.chest[0], b.chest[0], k * 2.2, false))
  layer((q) => {
    head(q, b, { skin: l.skin, hair: l.hair, iris: IRIS, face: st.pose.face, ...(dive ? {} : { brim: -3 }), beard: l.style === 'beard' && !dive ? l.hair : null })
    if (dive) {
      // Capucha, gafas y regulador.
      hairCap(q, b, NEOPRENE, (dx) => (dx < -3 ? 7 : -4), { grow: 1.6, seed: 5 })
      goggles(q, b, 0, FIN, MASK, BLACK, true)
      ball(q, Math.round(b.head[0]) + 6, Math.round(b.head[1]) + 5, 2.6, 2.4, BLACK)
      tube(q, [[b.head[0] + 5, b.head[1] + 6, 1.1], [b.head[0] + 1, b.head[1] + 11, 1.1], [b.head[0] - 7, b.head[1] + 11, 1.1]], BLACK, { fold: 1.2 })
    } else {
      hairCap(q, b, l.hair, (dx) => (dx < -4 ? 4 : dx < -2 ? 0 : -4), { grow: 1.2, seed: 11 + who })
      headdress(q, l, b, who)
    }
  }, (q) => revolve(p, q, b.head[0], b.head[0], k * 3.3, k >= 1))
  if (POLED.includes(tool)) {
    // Mango: de la mano de atrás a la punta. En lo alto, tramo telescópico de metal.
    const tail: Pt = [b.haN[0] - st.dir[0] * 9, b.haN[1] - st.dir[1] * 9]
    const long = h > 92
    const joint: Pt = [b.haF[0] + (tx - b.haF[0]) * 0.36, b.haF[1] + (ty - b.haF[1]) * 0.36]
    if (long) tube(p, [[joint[0], joint[1], 0.9], [tx, ty, 0.8]], STEEL, { l: 0.2, end: { ink: 0.6, shadow: 0.1 } })
    tube(p, [[tail[0], tail[1], 1.2], [long ? joint[0] : tx, long ? joint[1] : ty, 1.1]], WOOD, { l: 0.15, end: { ink: 0.62, shadow: 0.15 } })
    toolHead(p, tool, tx, ty, st.dir)
    arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.22 })
    hand(p, b.haF, LEATHER, -0.1)
  } else if (tool === 'cloth') {
    // La lata de resina para abrillantar.
    const [fx, fy] = [Math.round(b.haF[0]), Math.round(b.haF[1])]
    p.begin()
    p.rect(fx - 2, fy - 5, 7, 5, tone(AMBER, 0.2))
    p.rect(fx - 2, fy - 5, 7, 1, tone(STEEL, 0.6))
    p.end({ ink: 0.62, shadow: 0.2 })
    p.rect(fx - 1, fy - 3, 5, 1, tone(CREAM, 0.5))
  }
  arm(p, b.shN, b.elN, b.haN, sleeve)
  if (!POLED.includes(tool) && tool !== 'none') toolHead(p, tool, tx, ty, st.dir)
  return p.canvas()
}
