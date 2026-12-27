import { AMBER, OAK, STEEL } from '../art/build'
import { ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import { hash } from '../sprites/dino/Raster'
import { AXIS, box, part, SOLE, tube, type Bones, type Pose } from './Figure'
import { BLACK, DARK_LEATHER, LEATHER, tierRamp } from './gear'
import { amberOf, fitted, PLATE, sealOf, type Fit } from './seals'
import type { Move } from './moves'

/**
 * Herramientas del segundo grupo de tareas, a escala (35 px = 1 m): criba de 60 cm, detector de metales, plano de la
 * zona, vendas de yeso sobre un fósil en su pedestal, cinta métrica, maza y estaca con banderín, rama de hojas tiernas,
 * cubo de agua y la caja que sirve de asiento.
 */
const DIRT = ramp('#a87a4a', 1, '#4a2a2c', '#ffe6b0')
const PAPER = ramp('#f4ecd8', 0.7, '#8a7a90', '#ffffff')
const CRATE = ramp('#c89454', 1, '#5a2f34', '#ffeec0')
const PLASTER = ramp('#eef0f2', 0.8, '#7a86a8', '#ffffff')
const BURLAP = ramp('#b98f5a', 1, '#5a3a34', '#ffe8bc')
const FOSSIL = ramp('#e2cfa0', 0.9, '#6a4a4a', '#fffbe0')
const TAPE = ramp('#f2c62e', 1, '#7a4a1c', '#fffbd0')
const FLAG = ramp('#f0762c', 1, '#7a1f24', '#fff0c0')
const LEAF = ramp('#6fae3e', 1, '#1c4a34', '#eaffb0')
const TIN = ramp('#7f9fb4', 1, '#2a3454', '#f2ffff')
const CLOTH = ramp('#e2614a', 0.9, '#6a1f34', '#ffe0c8')
const WATER = rgb('#aee6f8')
const FOAM = rgb('#f2ffff')
const LED = [rgb('#4ade80'), rgb('#1f5a3a')] as const

function crate(p: Painter, cx: number, base: number, w: number, h: number): void {
  const x0 = Math.round(cx - w / 2)
  const y0 = base - h
  p.begin()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const post = x < 2 || x >= w - 2
    p.put(x0 + x, y0 + y, tone(CRATE, post ? 0.45 : y % 4 === 3 ? -0.55 : 0.2 - (y % 4) * 0.06 - (x > w * 0.66 ? 0.14 : 0)))
  }
  p.end({ ink: 0.62, shadow: 0.25 })
}

/** Detalles de la calibración en la maza de campamento. */
const MALLET: Fit = { bands: [2, 9.6], gems: [[12, 0, 1.3, 1.3], [-2.2, 0, 0.8, 0.8]] }

/** El aro del cubo: del nivel, de platino o con su gema. */
const hoop = (tier: number, across: number): RGB | null => {
  const s = sealOf(tier)
  return s === 0 ? null : s >= 2 && Math.abs(across) < 1.1 ? amberOf(s, 0.5 - across * 0.4) : tone(PLATE, 0.6 - across * 0.12)
}

function pail(p: Painter, x: number, y: number, ang: number, fill: Ramp | null, tier: number): void {
  // (0, 0) = asa; el cubo cuelga hacia +a.
  part(p, x, y, ang, 16, (a, b) => {
    if (a >= 0 && a < 3 && Math.abs(Math.abs(b) - (1 + a * 1.1)) < 0.7) return tone(STEEL, 0.4)
    if (a < 3 || a > 12) return null
    const w = 5 - (a - 3) * 0.16
    if (Math.abs(b) > w) return null
    if (fill && a < 4.6) return tone(fill, 0.8)
    const ring = a > 5 && a < 6.4 ? hoop(tier, b) : null
    if (ring) return ring
    return tone(a > 5 && a < 6.4 ? tierRamp(tier) : TIN, 0.5 - b * 0.12 - (a > 11 ? 0.3 : 0))
  }, { ink: 0.6, shadow: 0.2 })
}

/** Criba redonda de bastidor de madera: la tierra cae y lo que vale se queda arriba. */
function sieve(p: Painter, b: Bones, i: number): void {
  const cx = (b.haN[0] + b.haF[0]) / 2 + 6
  const cy = (b.haN[1] + b.haF[1]) / 2
  p.begin()
  for (let x = -11; x <= 11; x++) {
    const d = Math.sqrt(Math.max(0, 1 - (x / 11.5) ** 2))
    for (let y = -Math.round(d * 2); y < 5; y++) {
      if (y < 1) p.put(cx + x, cy + y, tone(DIRT, 0.3 + ((x * 5 + y * 3) % 4) * 0.12))
      else p.put(cx + x, cy + y, tone(OAK, 0.6 - Math.abs(x) * 0.05 - (y - 1) * 0.16))
    }
  }
  p.end({ ink: 0.62, shadow: 0.2 })
  // Un par de huesecillos que han salido.
  p.rect(Math.round(cx) - 4, Math.round(cy) - 2, 3, 1, tone(FOSSIL, 0.9))
  if (i > 5) p.rect(Math.round(cx) + 3, Math.round(cy) - 2, 2, 2, tone(AMBER, 0.95))
  const gx = Math.round(cx)
  // Montoncito que va creciendo debajo, y la lluvia de tierra mientras se agita.
  for (let y = 0; y < 5; y++) for (let x = -9 + y * 2; x <= 9 - y * 2; x++) p.put(gx + x, SOLE - 1 - y, tone(DIRT, 0.1 + y * 0.12 + ((x + y) % 3) * 0.1))
  if (i < 6) for (let k = 0; k < 26; k++) {
    const u = (hash(k, 3, 7) + i * 0.29) % 1
    p.rect(gx - 9 + Math.floor(hash(k, 9, 7) * 19), Math.round(cy + 6 + u * (SOLE - cy - 9)), 1, k % 3 === 0 ? 2 : 1, tone(DIRT, 0.55 - u * 0.4), 0.9 - u * 0.3)
  }
}

/** Detector de metales: caña, pantalla y plato que barre a ras de suelo. */
function detector(p: Painter, b: Bones, i: number, n: number, tier: number): void {
  const s = Math.sin((i / n) * Math.PI * 2)
  const ex = AXIS + 29 + s * 5
  const ey = SOLE - 3
  tube(p, [[b.haF[0] - 5, b.haF[1] - 4, 0.9], [b.haF[0], b.haF[1], 1], [ex, ey, 0.8]], (d) => (d > 9 && d < 11 ? tierRamp(tier) : sealOf(tier) >= 1 && (Math.abs(d - 15) < 0.8 || Math.abs(d - 21) < 0.8) ? PLATE : BLACK), { end: { ink: 0.5, shadow: 0 } })
  p.begin()
  for (let y = -2; y <= 2; y++) for (let x = -8; x <= 8; x++) if ((x / 8.4) ** 2 + (y / 2.4) ** 2 <= 1) p.put(ex + x, ey + y, sealOf(tier) >= 3 && y < 0 ? amberOf(3, 0.5 - x * 0.08) : tone(y < 0 ? AMBER : sealOf(tier) >= 1 && y === 0 ? PLATE : BLACK, 0.55 - x * 0.04 - y * 0.12))
  p.end({ ink: 0.62, shadow: 0 })
  p.begin()
  p.rect(Math.round(b.haF[0]) - 3, Math.round(b.haF[1]) - 8, 7, 5, tone(BLACK, 0.4))
  p.rect(Math.round(b.haF[0]) - 2, Math.round(b.haF[1]) - 7, 5, 3, LED[Math.abs(s) > 0.8 ? 0 : 1])
  p.end({ ink: 0.55, shadow: 0 })
  // Pita: dos ondas sobre el plato cuando llega al extremo.
  if (s > 0.8) for (const r of [5, 8]) for (let k = 0; k <= 6; k++) {
    const a = Math.PI * (1.2 + k * 0.1)
    p.put(Math.round(ex + Math.cos(a) * r), Math.round(ey - 3 + Math.sin(a) * r), LED[0], 0.85)
  }
}

/** Plano desplegado: costa, curvas de nivel, ruta a trazos y una cruz. */
function chart(p: Painter, b: Bones, i: number): void {
  const x0 = Math.round(Math.min(b.haN[0], b.haF[0])) - 1
  const y0 = Math.round(Math.min(b.haN[1], b.haF[1])) - 8
  p.begin()
  for (let x = 0; x < 23; x++) {
    const fold = Math.floor(x / 6) % 2
    const dy = Math.round(Math.abs((x % 12) - 6) * -0.22 + (i % 5 === 4 ? 1 : 0) * (x > 17 ? 1 : 0))
    for (let y = 0; y < 15; y++) {
      const sea = y > 9 + Math.sin(x * 0.7) * 2
      const ridge = Math.abs(Math.hypot(x - 8, (y - 5) * 1.3) - 4) < 0.6
      const path = x > 9 && x < 20 && Math.abs(y - (3 + (x - 9) * 0.34)) < 0.6 && x % 3 !== 0
      p.put(x0 + x, y0 + y + dy, path ? tone(CLOTH, 0.2) : tone(sea ? ramp('#9fd0e0', 0.6) : PAPER, (ridge ? -0.4 : 0.55) - fold * 0.3 - y * 0.015))
    }
  }
  p.end({ ink: 0.6, shadow: 0.2 })
  p.rect(x0 + 18, y0 + 5, 3, 1, tone(CLOTH, 0.5))
  p.rect(x0 + 19, y0 + 4, 1, 3, tone(CLOTH, 0.5))
}

/** Fósil en su pedestal, medio envuelto en vendas de yeso, y el cubo de la mezcla. */
function jacket(p: Painter, b: Bones, i: number, tier: number): void {
  const cx = AXIS + 32
  const done = Math.max(0, Math.min(1, (i - 3) / 8))
  p.begin()
  p.area(cx - 7, SOLE - 8, cx + 8, SOLE, (x, y) => (Math.abs(x - cx) > 5 + (y - SOLE + 8) * 0.35 ? null : tone(DIRT, 0.1 - (x - cx) * 0.06 + ((x * 3 + y * 5) % 4) * 0.08)))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(cx - 13, SOLE - 19, cx + 14, SOLE - 7, (x, y) => {
    const u = (x - cx) / 12.6
    const v = (y - SOLE + 13) / 5.8
    if (Math.pow(Math.abs(u), 2.6) + v * v > 1) return null
    const l = 0.55 - u * 0.4 - v * 0.6
    // Lo ya enyesado avanza desde la izquierda; delante, la arpillera y, al final, el hueso.
    const wrapped = u < -0.35 + done * 0.8
    if (wrapped) return tone(PLASTER, l - ((Math.round(x + y * 0.7) % 6) === 0 ? 0.4 : 0))
    return u < 0.55 ? tone(BURLAP, l - ((x + y) % 2) * 0.24) : tone(FOSSIL, l + 0.1)
  })
  p.end({ ink: 0.6, shadow: 0.25 })
  p.begin()
  p.area(AXIS + 9, SOLE - 11, AXIS + 19, SOLE, (x, y) => {
    const u = (x - AXIS - 13.5) / (4.4 - (y - SOLE + 11) * 0.06)
    if (Math.abs(u) > 1) return null
    const ring = y === SOLE - 7 ? hoop(tier, u * 4) : null
    if (ring) return ring
    return y < SOLE - 9 ? tone(PLASTER, 0.9) : tone(y === SOLE - 7 ? tierRamp(tier) : TIN, 0.45 - u * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.2 })
  // La venda empapada va en la mano.
  tube(p, [[b.haN[0], b.haN[1] + 1, 1.6], [b.haN[0] + 4, b.haN[1] + 4 + (i % 2), 1.7], [b.haN[0] + 7, b.haN[1] + 6, 1.4]], PLASTER, { end: { ink: 0.45, shadow: 0 } })
  if (i > 1 && i < 5) p.rect(Math.round(b.haN[0]) + 5, Math.round(b.haN[1]) + 8 + i, 1, 2, tone(PLASTER, 0.9))
}

/** Cinta métrica a lo largo del hallazgo. */
function tape(p: Painter, b: Bones, i: number): void {
  const reach = [14, 17, 21, 25, 28, 30, 30, 30, 24, 18][i] ?? 20
  const x0 = Math.round(b.haF[0]) + 2
  const y0 = Math.round(b.haF[1]) + 2
  const gy = SOLE - 3
  const x1 = AXIS + 12
  for (let x = x1; x <= x1 + reach; x++) {
    p.put(x, gy, tone(TAPE, 0.7))
    p.put(x, gy + 1, tone(x % 5 === 0 ? BLACK : TAPE, x % 5 === 0 ? 0 : 0.2))
  }
  p.rect(x1 + reach, gy - 2, 2, 5, tone(STEEL, 0.6))
  p.line(x0, y0, x1, gy, 1, tone(TAPE, 0.4))
  p.begin()
  p.rect(x0 - 4, y0 - 4, 6, 6, tone(AMBER, 0.3))
  p.rect(x0 - 3, y0 - 3, 3, 3, tone(BLACK, 0.2))
  p.end({ ink: 0.6, shadow: 0 })
}

/** Maza y estaca con banderín: se clava un poco con cada golpe. */
function stake(p: Painter, b: Bones, pose: Pose, tier: number): void {
  const x = AXIS + 19
  const sunk = pose.beat >= 5 ? 1 : 0
  const top = SOLE - 23 + sunk
  p.begin()
  p.rect(x, top, 3, SOLE - top, tone(OAK, 0.4))
  p.rect(x + 2, top, 1, SOLE - top, tone(OAK, -0.1))
  p.end({ ink: 0.6, shadow: 0 })
  p.begin()
  for (let k = 0; k < 10; k++) {
    const wave = Math.round(Math.sin(k * 0.6 + pose.beat) * 0.8)
    p.rect(x + 3 + k, top + 3 + wave, 1, Math.max(1, 7 - Math.round(k * 0.5)), tone(FLAG, 0.5 - k * 0.05))
  }
  p.end({ ink: 0.55, shadow: 0 })
  if (sunk && pose.beat < 7) for (let k = 0; k < 5; k++) p.put(x - 4 + k * 3, SOLE - 2 - ((k * 5) % 3) - (pose.beat - 5) * 2, tone(DIRT, 0.6), 0.9)
  if ((pose.tool ?? 0) >= RAISED) mallet(p, b, pose, tier)
}

/** Con la maza en alto pasa por detrás de la cabeza. */
const RAISED = -1
function mallet(p: Painter, b: Bones, pose: Pose, tier: number): void {
  part(p, b.haN[0], b.haN[1], pose.tool ?? 0, 17, fitted(tier, MALLET, (a, c) => {
    if (box(a, c, 9, -4, 15, 4)) return tone(tier >= 4 ? tierRamp(tier) : OAK, 0.55 - c * 0.1 - (Math.abs(c) > 3 ? 0.3 : 0))
    return box(a, c, -3, -1, 9, 1) ? tone(DARK_LEATHER, 0.35 - c * 0.2) : null
  }))
}

/** Rama de hojas tiernas para un animal tranquilo. */
function branch(p: Painter, b: Bones, i: number): void {
  const x = b.haF[0] + 1
  const y = b.haF[1] + 1
  const nod = Math.sin((i / 8) * Math.PI * 2) * 1.2
  tube(p, [[x - 4, y + 3, 0.9], [x + 6, y - 2, 0.8], [x + 15, y - 5 + nod, 0.7]], OAK, { end: { ink: 0.5, shadow: 0 } })
  for (let k = 0; k < 7; k++) {
    const u = 3 + k * 2.1
    const up = k % 2 === 0
    part(p, x + u, y - u * 0.36 + nod * (u / 15), up ? -1.1 : 0.7, 7, (a, c) => (a >= 0 && a < 6 && Math.abs(c) < 1.9 * Math.sin((a / 6) * Math.PI) + 0.3 ? tone(LEAF, 0.6 - c * 0.2 - (Math.abs(c) < 0.5 ? 0.35 : 0)) : null), { ink: 0.5, shadow: 0 })
  }
}

/** Vierte agua fresca con el cubo. */
function pour(p: Painter, b: Bones, pose: Pose, tier: number): void {
  const tilt = pose.tool ?? 0
  pail(p, (b.haN[0] + b.haF[0]) / 2 + 1, (b.haN[1] + b.haF[1]) / 2 + 1, Math.PI / 2 - tilt, tilt > 0.2 ? null : ramp('#7cc8e0'), tier)
  if (tilt < 0.7) return
  const x = (b.haN[0] + b.haF[0]) / 2 + 13
  const y = (b.haN[1] + b.haF[1]) / 2 + 6
  for (let k = 0; k < SOLE - y - 1; k++) {
    const w = 2 + Math.round(k * 0.05)
    const dx = Math.sqrt(k) * 1.5
    p.rect(Math.round(x + dx), Math.round(y + k), w, 1, WATER, 0.85)
    if ((k + pose.beat * 3) % 7 < 2) p.put(Math.round(x + dx), Math.round(y + k), FOAM)
  }
  for (let k = 0; k < 8; k++) p.put(Math.round(x + 8 + (k - 4) * 2.4), SOLE - 2 - ((k * 5 + pose.beat * 3) % 6), k % 2 ? FOAM : WATER, 0.9)
}

function notebook(p: Painter, x: number, y: number): void {
  part(p, x, y, -0.22, 8, (a, c) => (Math.abs(a) > 4.6 || Math.abs(c) > 3.4 ? null : Math.abs(a) > 3.9 || c > 2.6 ? tone(LEATHER, 0.2) : tone(PAPER, Math.round(c) % 2 === 0 && Math.abs(a) < 2.8 ? -0.25 : 0.6)), { ink: 0.55, shadow: 0.2 })
}

/** Tareas de este grupo. */
const CAMP: ReadonlySet<Move> = new Set<Move>(['sift', 'detect', 'map', 'plaster', 'measure', 'stake', 'feed', 'pour', 'sit', 'chat', 'wipe', 'sneak', 'duck', 'thumbs', 'wave', 'stretch'])
export const usesCampTool = (move: Move): boolean => CAMP.has(move)

/** Por detrás del cuerpo: la caja en la que se sienta. */
export function campBehind(p: Painter, b: Bones, move: Move, pose: Pose, tier: number): void {
  if (move === 'sit') crate(p, AXIS - 5, SOLE, 18, 14)
  if (move === 'stake' && (pose.tool ?? 0) < RAISED) mallet(p, b, pose, tier)
}

export function campFront(p: Painter, b: Bones, move: Move, n: number, pose: Pose, tier: number): void {
  const i = pose.beat
  switch (move) {
    case 'sift': return sieve(p, b, i)
    case 'detect': return detector(p, b, i, n, tier)
    case 'map': return chart(p, b, i)
    case 'plaster': return jacket(p, b, i, tier)
    case 'measure': return tape(p, b, i)
    case 'stake': return stake(p, b, pose, tier)
    case 'feed': return branch(p, b, i)
    case 'pour': return pour(p, b, pose, tier)
    case 'sit':
      if (i < 7) notebook(p, b.haF[0] + 3, b.haF[1] - 1)
      if (i < 6) p.line(b.haN[0] + 1, b.haN[1], b.haN[0] + 3, b.haN[1] - 4, 1, tone(AMBER, 0.6))
      return
    case 'wipe':
      // Pañuelo por la frente.
      if (i > 0 && i < 8) part(p, b.haN[0] + 1, b.haN[1] - 1, 0.5, 6, (a, c) => (Math.abs(a) < 3.6 && Math.abs(c) < 2.4 ? tone(CLOTH, 0.5 - c * 0.2 - ((Math.round(a) + Math.round(c)) % 3 === 0 ? 0.3 : 0)) : null), { ink: 0.5, shadow: 0 })
      return
    default:
  }
}

