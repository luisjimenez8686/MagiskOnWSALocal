import type { SpecialistId } from '../../game/SpecialistSystem'
import { AMBER, GLASS, LIT, STEEL } from '../art/build'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { hairCap, inSkull, shine, tube, type Bones } from './Figure'
import { BLACK, DARK_LEATHER, LEATHER, tierRamp } from './gear'
import { amberOf, PLATE, sealOf } from './seals'

/** Peinados, sombreros, gorras y gafas de los especialistas. Coordenadas respecto del centro de la cabeza. */
const BANDANA = ramp('#5c9a34', 1, '#1c3a3a', '#f2ffc0')
const CAP = ramp('#5b8436', 1, '#1a3436', '#eaffb8')
const CAP_AMBER = ramp('#d07a2c', 1, '#5a1f2a', '#ffeab0')
const FELT = ramp('#c08c4c', 1, '#4c2430', '#fff0c0')
const CAMPAIGN = ramp('#b99a63', 1, '#45303a', '#fff4cc')
const LENS = ramp('#4fc8dc', 1, '#154a70', '#f4ffff')
const PENCIL = ramp('#f2c02c')

const at = (b: Bones): readonly [number, number] => [Math.round(b.head[0]), Math.round(b.head[1])]

/** Melena, coleta o moño: lo que cae por detrás de la cabeza. `sway` = px que se mece. */
export function hairBack(p: Painter, id: SpecialistId, b: Bones, r: Ramp, sway: number): void {
  const [x, y] = at(b)
  switch (id) {
    case 'tracker':
      // Dos trenzas cortas.
      for (const [dx, l] of [[-5, 0], [-2, -0.25]] as const) tube(p, [[x + dx, y + 3, 2], [x + dx - 1.4 - sway * 0.4, y + 8, 1.9], [x + dx - 1.6 - sway, y + 13, 1.2]], (s) => (s > 9 ? AMBER : r), { l, fold: 1.1 })
      break
    case 'vet':
      tube(p, [[x - 5, y - 5, 2.6], [x - 10, y - 4, 3.4], [x - 11.6 - sway * 0.6, y + 3, 3.1], [x - 10.6 - sway * 1.4, y + 10, 1.1]], r, { fold: 1 })
      break
    case 'photographer':
      tube(p, [[x - 4.4, y - 1, 3.8], [x - 5.4 - sway * 0.3, y + 5, 3.2], [x - 4.2 - sway * 0.6, y + 8, 2]], r, { fold: 1 })
      break
    case 'engineer':
      tube(p, [[x - 8, y - 5.6, 4.1], [x - 7.4, y - 4.6, 4.1]], r, { fold: 1.2, seed: 4 })
      p.begin()
      p.line(x - 13, y - 9, x - 3, y - 2, 1, tone(PENCIL, 0.4))
      p.rect(x - 14, y - 10, 2, 2, tone(ramp('#e08a8a'), 0.3))
      p.end({ ink: 0.4, shadow: 0.2 })
      break
    default:
      break
  }
}

/** El pelo visto por detrás: cubre la nuca y lleva lo suyo (trenzas, coleta, melena, moño o rizos). */
export function hairAway(p: Painter, id: SpecialistId, b: Bones, r: Ramp, covered: boolean, sway: number): void {
  const [x, y] = at(b)
  const low = id === 'ranger' ? 4 : id === 'photographer' ? 9 : 5
  hairCap(p, b, r, () => low, { grow: covered ? 0.5 : 1.2, seed: 6 })
  switch (id) {
    case 'tracker':
      for (const s of [-1, 1] as const) tube(p, [[x + s * 4, y + 3, 2.2], [x + s * 4.8 - sway * 0.4, y + 9, 2], [x + s * 4.4 - sway, y + 14, 1.2]], (d) => (d > 9 ? AMBER : r), { l: s < 0 ? 0.1 : -0.15, fold: 1.1 })
      return
    case 'vet':
      tube(p, [[x, y - 5, 2.4], [x + 0.4, y - 2, 3.8], [x + 0.2 - sway * 0.5, y + 5, 3.4], [x - sway, y + 12, 1.1]], (d) => (d < 2 ? AMBER : r), { fold: 1.1, l: 0.12 })
      return
    case 'photographer':
      tube(p, [[x - 5, y + 4, 3], [x - 1, y + 7, 3], [x + 5, y + 4, 3]], r, { fold: 1.2 })
      return
    case 'engineer':
      if (covered) return
      tube(p, [[x - 0.6, y - 5.6, 4.6], [x + 0.6, y - 4.8, 4.6]], r, { fold: 1.3, seed: 4 })
      p.begin()
      p.line(x - 8, y - 9, x + 7, y - 2, 1, tone(PENCIL, 0.4))
      p.end({ ink: 0.4, shadow: 0.2 })
      return
    case 'paleontologist':
      for (const [k, [dx, dy]] of ([[-5, 3], [-2, 4], [1, 4], [4, 3], ...(covered ? [] : [[-6, -4], [-2, -8], [2, -8], [6, -4]])] as [number, number][]).entries()) tube(p, [[x + dx, y + dy, 2.3], [x + dx + 0.7, y + dy + 0.6, 2.1]], r, { l: 0.1, fold: 1.3, seed: 3 + k, end: { ink: 0.45, shadow: 0.12 } })
      return
    case 'ranger':
      return
  }
}

/** Línea del pelo de cada cual: fila hasta la que baja a la altura de `dx`. */
const LINE: Readonly<Record<SpecialistId, (dx: number) => number>> = {
  tracker: (dx) => (dx < -3 ? 5 : dx < -1 ? 0 : dx < 5 ? -4 : -3),
  vet: (dx) => (dx < -3 ? 4 : dx < -1 ? 1 : dx < 2 ? -3 : dx < 5 ? -4 : -1),
  photographer: (dx) => (dx < -2 ? 7 : dx < 0 ? 0 : dx < 6 ? -3.4 + (dx % 2 === 0 ? 0 : 0.8) : 0),
  paleontologist: (dx) => (dx < -3 ? 2 : dx < -1 ? 0 : dx < 5 ? -4 : -3),
  ranger: (dx) => (dx < -3 ? 4 : dx < -1 ? 2 : dx < 4 ? -4 : -3),
  engineer: (dx) => (dx < -3 ? 3 : dx < -1 ? 0 : dx < 3 ? -4 : -3),
}

/** Pelo suelto por delante; con sombrero solo asoma por debajo. */
export function hairFront(p: Painter, id: SpecialistId, b: Bones, r: Ramp, covered: boolean): void {
  const [x, y] = at(b)
  const line = LINE[id]
  hairCap(p, b, r, line, { grow: covered ? 0.4 : id === 'photographer' || id === 'tracker' ? 1.6 : 1.1 })
  if (id === 'vet' && !covered) tube(p, [[x + 1, y - 6, 1.9], [x + 5, y - 4.6, 1.8], [x + 7, y - 1, 0.9]], r, { fold: 0.8, end: { ink: 0.5, shadow: 0.2 } })
  if (id === 'engineer') tube(p, [[x + 1, y - 5, 1.3], [x + 6.6, y - 3, 1], [x + 7.4, y + 2, 0.7]], r, { end: { ink: 0.45, shadow: 0 } })
  if (id === 'paleontologist') {
    // Rizos cortos: asoman por la nuca y la sien; sin sombrero, también por arriba.
    const top = [[-7, -3], [-5, -7], [-1, -9], [3, -8], [6, -5]] as const
    const nape = [[-7, 0], [-4, -1]] as const
    for (const [k, [dx, dy]] of [...(covered ? [] : top), ...nape].entries()) tube(p, [[x + dx, y + dy, 2.3], [x + dx + 0.8, y + dy + 0.6, 2.1]], r, { l: 0.12 - k * 0.03, fold: 1.3, seed: 3 + k, end: { ink: 0.45, shadow: 0.12 } })
    p.rect(x - 1, y - 1, 1, 3, tone(r, -0.1))
  }
  if (id === 'ranger') {
    // Bigote poblado y patillas.
    p.rect(x + 1, y + 4, 6, 1, tone(r, 0.1))
    p.rect(x + 2, y + 3, 2, 1, tone(r, 0.35))
    p.rect(x + 5, y + 3, 1, 1, tone(r, 0.1))
    p.put(x, y + 5, tone(r, -0.2))
  }
}

/** Copa de tela ajustada al cráneo por encima de la fila `edge`. */
function crown(p: Painter, b: Bones, r: Ramp, edge: (dx: number) => number, grow: number, seams = 0): void {
  const [x, y] = at(b)
  p.begin()
  for (let dy = -11; dy <= 2; dy++) for (let dx = -10; dx <= 10; dx++) {
    if (dy > edge(dx) || !inSkull(dx, dy, grow)) continue
    p.put(x + dx, y + dy, tone(r, shine(dx / 9.4, (dy - 1) / 10.5) + 0.05 + (seams > 0 && Math.abs(dx + dy * 0.25 - 1) < 0.5 ? -0.45 : 0) + (dy > edge(dx) - 1.2 ? -0.35 : 0)))
  }
  p.end({ ink: 0.62, shadow: 0.3 })
}

/** Gafas estancas sobre la frente o los ojos (`dy` = fila del centro). */
export function goggles(p: Painter, b: Bones, dy: number, frame: Ramp, lens: Ramp, band: Ramp, big = false): void {
  const [x, y] = at(b)
  const h = big ? 3 : 2
  for (let dx = -9; dx < 0; dx++) for (const k of [0, 1]) if (inSkull(dx, dy + k, dy < -3 ? 1.8 : 0.6)) p.put(x + dx, y + dy + k - (dx < -4 ? 0 : 1), tone(band, k ? -0.2 : 0.35))
  p.begin()
  p.area(x - 1, y + dy - h, x + 9, y + dy + h, (i, j) => {
    const edge = j === y + dy - h || j === y + dy + h - 1 || i === x - 1 || i === x + 8 || i === x + 4
    if ((i === x - 1 || i === x + 8) && (j === y + dy - h || j === y + dy + h - 1)) return null
    return edge ? tone(frame, 0.35 - (j - y - dy) * 0.12) : tone(lens, 0.55 - (j - y - dy + h) * 0.26 + ((i - x + j - y) % 5 === 0 ? 0.35 : 0))
  })
  p.end({ ink: 0.6, shadow: 0.24 })
}

/** Linterna frontal: cinta y foco (encendido). */
export function headlamp(p: Painter, b: Bones, dy: number, tier: number, dx = 5): void {
  const [x, y] = at(b)
  for (let i = -7; i <= 6; i++) p.put(x + i, y + dy + (i > 3 || i < -4 ? 0 : -0.4), tone(BLACK, i < 0 ? 0.4 : 0.1))
  p.begin()
  p.rect(x + dx, y + dy - 2, 4, 4, tone(sealOf(tier) >= 1 ? PLATE : tierRamp(tier), 0.35))
  p.rect(x + dx + 2, y + dy - 1, 2, 3, tone(LIT, 0.8))
  p.end({ ink: 0.6, shadow: 0.2 })
  p.put(x + dx + 3, y + dy, rgb('#ffffff'))
}

/** Lo que rodea la cabeza por detrás: la cinta de unas gafas o de una linterna, con su hebilla. */
export function strapAway(p: Painter, b: Bones, dy: number, band: Ramp, grow = 1.4): void {
  const [x, y] = at(b)
  for (let dx = -9; dx <= 9; dx++) for (const k of [0, 1]) if (inSkull(-Math.abs(dx), dy + k, grow)) p.put(x + dx, y + dy + k, tone(band, (k ? -0.3 : 0.3) - dx * 0.03))
  p.rect(x - 1, y + dy, 3, 2, tone(STEEL, 0.4))
}

/** Sombreros, gorras y cintas vistos por detrás. */
export function headwearAway(p: Painter, id: SpecialistId, b: Bones, tier: number, sway: number): void {
  const [x, y] = at(b)
  switch (id) {
    case 'tracker':
      if (tier < 2) {
        // Pañuelo anudado en la nuca.
        crown(p, b, BANDANA, () => -2, 1.4)
        for (const s of [-1, 1] as const) tube(p, [[x + s, y - 2, 1.7], [x + s * 3 - sway * 0.4, y + 2, 1.6], [x + s * 3.6 - sway, y + 6, 0.7]], BANDANA, { fold: 0.7, l: s < 0 ? 0.1 : -0.15 })
        p.rect(x - 1, y - 3, 3, 2, tone(BANDANA, 0.7))
        return
      }
      crown(p, b, CAP, () => -3, 1.7, 1)
      // Hueco del ajuste, con el pelo asomando.
      p.rect(x - 2, y - 4, 5, 1, tone(CAP, -0.6))
      p.rect(x - 2, y - 3, 5, 1, tone(DARK_LEATHER, 0.2))
      if (tier >= 4) strapAway(p, b, -7, BLACK, 1.9)
      return
    case 'photographer': {
      // La lleva del revés: por detrás se ve la visera.
      crown(p, b, CAP_AMBER, () => -3, 1.7, 1)
      p.begin()
      for (let dx = -7; dx <= 7; dx++) for (let j = 0; j < 3; j++) p.put(x + dx, y - 4 + Math.round((1 - (dx / 7) * (dx / 7)) * 0.8) + j, tone(CAP_AMBER, j === 0 ? 0.6 : j === 1 ? 0.1 : -0.4))
      p.end({ ink: 0.62, shadow: 0.4 })
      if (tier >= 3) strapAway(p, b, -7, BLACK, 1.9)
      return
    }
    case 'paleontologist':
    case 'ranger':
      headwear(p, id, b, tier, sway, 1)
      return
    case 'engineer':
      strapAway(p, b, -5, LEATHER)
      return
    case 'vet':
      if (tier >= 2) strapAway(p, b, -5, BLACK)
      return
  }
}

/** Visera de la gorra vista casi de cara: un arco sobre la frente. `k` = giro (0–1). */
export function visor(p: Painter, b: Bones, k: number): void {
  const [x, y] = at(b)
  const c = (1 - k) * 6
  const w = 6.6
  p.begin()
  for (let dx = -7; dx <= 7; dx++) {
    const u = dx / w
    if (Math.abs(u) > 1) continue
    const top = -5 + Math.round((1 - u * u) * 0.8)
    for (let j = 0; j < 3; j++) p.put(x + c + dx, y + top + j, tone(CAP, j === 0 ? 0.6 : j === 1 ? 0.1 : -0.4))
  }
  p.end({ ink: 0.62, shadow: 0.4 })
}

/** Broche de la calibración en el sombrero: marco de platino y, dentro, el ámbar de la Reserva. */
function brooch(p: Painter, x: number, y: number, tier: number): void {
  const s = sealOf(tier)
  if (s === 0) return
  // Un óvalo sin esquinas, con la luz arriba a la izquierda.
  p.begin()
  p.rect(x + 1, y, 2, 1, tone(PLATE, 0.7))
  p.rect(x, y + 1, 1, 2, tone(PLATE, 0.4))
  p.rect(x + 3, y + 1, 1, 2, tone(PLATE, -0.1))
  p.rect(x + 1, y + 3, 2, 1, tone(PLATE, -0.35))
  p.rect(x + 1, y + 1, 2, 2, tone(PLATE, 0))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (const [dx, dy, k] of [[1, 1, 0.8], [2, 1, 0.1], [1, 2, 0.1], [2, 2, -0.6]] as const) p.put(x + dx, y + dy, s === 1 ? tone(PLATE, dy === 1 ? 0 : -0.5) : amberOf(s, k))
}

/** `k` = cuánto se ha girado hacia quien mira: lo que cuelga por detrás deja de verse. */
export function headwear(p: Painter, id: SpecialistId, b: Bones, tier: number, sway: number, k = 0): void {
  const [x, y] = at(b)
  const m = tierRamp(tier)
  switch (id) {
    case 'tracker':
      if (tier < 2) {
        // Pañuelo anudado atrás, con las puntas al aire.
        if (k === 0) {
          tube(p, [[x - 6, y - 3, 1.8], [x - 10, y - 1 + sway * 0.3, 1.8], [x - 13 - sway * 0.5, y + 1 + sway * 0.4, 0.8]], BANDANA, { fold: 0.7 })
          tube(p, [[x - 6, y - 2, 1.6], [x - 9, y + 2, 1.5], [x - 10.4 - sway * 0.6, y + 6, 0.7]], BANDANA, { fold: 0.7, l: -0.2 })
        }
        crown(p, b, BANDANA, (dx) => (dx > 0 ? -4 : -3), 1.4)
        for (const [i, j] of [[-3, -7], [1, -8], [4, -6], [-5, -5], [0, -5]] as const) p.put(x + i, y + j, tone(BANDANA, 1))
        return
      }
      crown(p, b, CAP, () => -4, 1.7, 1)
      if (k === 0) {
        p.begin()
        p.area(x + 3, y - 5, x + 14, y - 2, (i, j) => (i - x > 13 - (j - y + 5) * -0.4 ? null : tone(CAP, j === y - 5 ? 0.6 : -0.3 - (i - x) * 0.02)))
        p.end({ ink: 0.62, shadow: 0.4 })
      }
      p.begin()
      p.rect(x + 2, y - 8, 3, 3, tone(AMBER, 0.5))
      p.end({ ink: 0.4, shadow: 0 })
      if (tier >= 4) goggles(p, b, -6, m, LENS, BLACK)
      brooch(p, x - 5, y - 9, tier)
      return
    case 'photographer':
      // Gorra del revés: visera hacia la nuca y mechón por delante.
      crown(p, b, CAP_AMBER, (dx) => (dx > 0 ? -4 : -3), 1.7, 1)
      if (k === 0) {
        p.begin()
        p.area(x - 13, y - 4, x - 4, y - 1, (i, j) => (i < x - 12 + (y - 2 - j) * 0.6 ? null : tone(CAP_AMBER, j === y - 4 ? 0.5 : -0.25)))
        p.end({ ink: 0.62, shadow: 0.3 })
      }
      p.rect(x + 2, y - 4, 4, 1, tone(DARK_LEATHER, 0.3))
      if (tier >= 3) goggles(p, b, -6, BLACK, tierRamp(4), BLACK)
      brooch(p, x - 5, y - 9, tier)
      return
    case 'paleontologist': {
      // Fieltro de ala ancha con pellizco y cinta del nivel.
      p.begin()
      for (let dy = -14; dy <= -4; dy++) for (let dx = -8; dx <= 8; dx++) {
        const w = 6.6 + (dy + 14) * 0.16
        const dip = dx > -1 && dx < 4 ? 2 : dx > 4 ? 1 : 0
        if (Math.abs(dx - 0.4) > w || dy < -14 + dip + (Math.abs(dx - 0.4) > 5.4 ? 1 : 0)) continue
        p.put(x + dx, y + dy - 1, dy >= -7 ? tone(m, 0.35 - dx * 0.07) : tone(FELT, shine(dx / 8.4, 0) + 0.18 - (dip && dy < -11 ? 0.35 : 0)))
      }
      p.end({ ink: 0.62, shadow: 0.24 })
      p.begin()
      for (let dx = -14; dx <= 15; dx++) {
        const u = (dx - 0.5) / 14.5
        const c = -5 - u * u * 2.4 * (dx < 0 ? 1 : 0.6)
        for (let k = 0; k < 3; k++) if (Math.abs(u) < 0.96 || k === 1) p.put(x + dx, y + Math.round(c) + k - 1, tone(FELT, k === 0 ? 0.75 : k === 1 ? 0.2 - u * 0.2 : -0.6))
      }
      p.end({ ink: 0.62, shadow: 0.45 })
      brooch(p, x + 1, y - 10, tier)
      return
    }
    case 'ranger': {
      // Sombrero de campaña: copa de cuatro pellizcos y ala rígida.
      p.begin()
      for (let dy = -14; dy <= -4; dy++) for (let dx = -7; dx <= 8; dx++) {
        const w = 2.4 + (dy + 14) * 0.85
        if (Math.abs(dx - 0.5) > Math.min(6.6, w)) continue
        const dent = Math.abs(dx - 2.6) < 1 && dy < -8 ? -0.45 : 0
        p.put(x + dx, y + dy - 1, dy >= -6 ? tone(tier >= 1 ? m : DARK_LEATHER, 0.3 - dx * 0.07) : tone(CAMPAIGN, shine(dx / 8, 0) + 0.2 + dent))
      }
      p.end({ ink: 0.62, shadow: 0.24 })
      p.begin()
      for (let dx = -13; dx <= 14; dx++) {
        const u = Math.abs(dx - 0.5) / 13.6
        p.put(x + dx, y - 6, tone(CAMPAIGN, 0.8 - (dx > 0 ? dx * 0.03 : 0)))
        p.put(x + dx, y - 5, tone(CAMPAIGN, 0.05 - (dx > 0 ? dx * 0.03 : 0)))
        if (u < 0.94) p.put(x + dx, y - 4, tone(CAMPAIGN, -0.6))
      }
      p.end({ ink: 0.62, shadow: 0.45 })
      p.rect(x + 3, y - 8, 2, 2, tone(AMBER, 0.8))
      brooch(p, x + 2, y - 10, tier)
      return
    }
    case 'engineer':
      goggles(p, b, -6, STEEL, tier === 0 ? LENS : m, LEATHER, tier >= 3)
      return
    case 'vet':
      if (tier >= 2) headlamp(p, b, -5, tier, 5 - k * 4)
      return
  }
}

/** Escafandra: cúpula de vidrio con collar de latón, reflejos y válvula. */
export function divingDome(p: Painter, b: Bones, trim: Ramp): void {
  const [x, y] = at(b)
  const R = 11.2
  for (let dy = -12; dy <= 9; dy++) for (let dx = -12; dx <= 12; dx++) {
    const d = Math.hypot(dx - 0.5, dy + 0.5)
    if (d > R || dy > 8) continue
    const arc = Math.abs(Math.hypot(dx + 0.5, dy + 1.5) - 8.4) < 0.9 && dx < -1 && dy < 0
    p.put(x + dx, y + dy, arc ? rgb('#ffffff') : tone(GLASS, 0.5), arc ? 0.85 : 0.15)
  }
  p.begin()
  for (let dy = -12; dy <= 8; dy++) for (let dx = -12; dx <= 13; dx++) {
    const d = Math.hypot(dx - 0.5, dy + 0.5)
    if (d <= R && d > R - 1) p.put(x + dx, y + dy, tone(GLASS, 0.7 - dy * 0.03), 1)
  }
  p.end({ ink: 0.55, shadow: 0 })
  tube(p, [[x - 7.4, y + 9, 2.1], [x + 8.4, y + 9, 2.1]], (s) => (Math.round(s) % 5 === 2 ? DARK_LEATHER : AMBER), { l: 0.15 })
  p.begin()
  p.rect(x - 13, y - 2, 4, 5, tone(trim, 0.4))
  p.end({ ink: 0.6, shadow: 0 })
  p.rect(x + 6, y - 6, 2, 1, rgb('#ffffff'), 0.9)
  p.rect(x + 7, y - 5, 1, 3, rgb('#ffffff'), 0.6)
}
