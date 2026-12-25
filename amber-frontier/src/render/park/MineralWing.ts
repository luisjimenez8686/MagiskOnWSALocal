import { MINERAL_COLOR, MINERAL_IDS, MINERAL_TIER, type MineralId } from '../../game/world/Minerals'
import { AMBER, ball, dome, door, OAK, pane, poly, post, wall } from '../art/build'
import { clump } from '../art/nature'
import { Painter, ramp, rgb, tone } from '../art/Painter'
import { BONE, CREAM, FOAM, LEAF, LEAF_D, PINK, STONE, VERDIGRIS, YEL } from './parkKit'

/**
 * (L5·2) Ala de Mineralogía del Museo: una galería de hierro y cristal con quince vitrinas, una por mineral. Las de los
 * que ya se han sacado de la mina están encendidas con su pieza; las demás esperan con la peana vacía.
 */
export const MINERAL_WING_W = 276
export const MINERAL_WING_H = 78

/** Hueco del pórtico, en el centro, y ancho de cada vitrina. */
const PORCH = 36
const CASE = 13.4
const IRON = ramp('#4f7f78', 1, '#16303e', '#dcfff2')
const VELVET = ramp('#5a2f4a', 0.9, '#1c1030', '#e8a8c0')
const DUSK = ramp('#28303c', 0.7, '#0e1220', '#7a8898')

/** Centro de cada vitrina: ocho a la izquierda del pórtico y siete a la derecha. */
export function mineralCaseX(i: number): number {
  const mid = MINERAL_WING_W / 2
  // Siete a la derecha en el mismo ancho que las ocho de la izquierda: algo más separadas.
  return Math.round(i < 8 ? mid - PORCH / 2 - 3 - (7.5 - i) * CASE : mid + PORCH / 2 + 3 + (i - 7.5) * ((CASE * 8) / 7))
}

/** Alto del centro de las piezas sobre el suelo del edificio. */
export const MINERAL_CASE_Y = 19

export function mineralWingArt(shown: number, on: boolean): HTMLCanvasElement {
  const W = MINERAL_WING_W
  const p = new Painter(W, MINERAL_WING_H)
  const B = MINERAL_WING_H - 2
  const cx = W / 2
  // Galería: zócalo de piedra, cornisa y cubierta de cristal a dos aguas con su cumbrera.
  const x0 = 7
  const x1 = W - 7
  wall(p, x0, B - 38, x1, B, 'stone', STONE, { size: 6, eave: 3, seed: 21 })
  for (let k = 0; k < 2; k++) {
    const a = k ? cx + 14 : x0 - 3
    const b = k ? x1 + 3 : cx - 14
    poly(p, [[a, B - 39], [a + 7, B - 52], [b - 7, B - 52], [b, B - 39]], (x, y) => {
      if (Math.round(x - a) % 8 === 0 || Math.round(y - B + 46) === 0) return tone(IRON, 0.35)
      const g = (x + (y - B) * 1.6) % 34
      return tone(on ? ramp('#ffd98a') : ramp('#a9dce0', 0.8, '#3f6f8c', '#f6ffff'), (on ? 0.1 : 0.35) + (g < 6 ? 0.55 : 0) - (y - B + 52) * 0.03)
    })
    p.begin()
    p.rect(a + 6, B - 54, b - a - 12, 2, tone(IRON, 0.6))
    p.end({ ink: 0.5, shadow: 0.1 })
    for (let x = a + 12; x < b - 8; x += 16) post(p, x, B - 58, B - 53, 1.4, AMBER, { end: { ink: 0.5, shadow: 0 } })
  }
  p.begin()
  p.rect(x0 - 3, B - 40, x1 - x0 + 6, 3, tone(STONE, 0.6))
  p.rect(x0 - 3, B - 38, x1 - x0 + 6, 1, tone(STONE, -0.4))
  p.end({ ink: 0.5, shadow: 0.35 })
  p.begin()
  p.rect(x0 - 1, B - 6, x1 - x0 + 2, 6, tone(STONE, -0.05))
  p.rect(x0 - 1, B - 6, x1 - x0 + 2, 1, tone(STONE, 0.65))
  p.end({ ink: 0.45, shadow: 0.1 })
  // Vitrinas.
  MINERAL_IDS.forEach((id, i) => {
    const x = mineralCaseX(i)
    const lit = (shown & (1 << i)) !== 0
    pane(p, x - 5, B - 33, 11, 27, { lit: lit || on, arched: true, frame: IRON })
    caseInside(p, id, x, B, lit)
  })
  // Columnillas de hierro entre vitrina y vitrina, y matas al pie.
  for (let i = 0; i <= 16; i++) {
    const x = i < 8 ? mineralCaseX(i) - 7 : i === 8 ? mineralCaseX(7) + 7 : i === 16 ? mineralCaseX(14) + 8 : mineralCaseX(i - 1) - 8
    p.rect(x, B - 37, 1, 31, tone(IRON, 0.4))
    p.rect(x + 1, B - 37, 1, 31, tone(IRON, -0.6))
  }
  for (let i = 1; i < 15; i += 3) clump(p, mineralCaseX(i) + 7, B, 8, 4, i % 2 ? LEAF : LEAF_D, 31 + i, { leaf: 3, ragged: 0.7, dots: i % 2 ? PINK : YEL, dotAmount: 0.16 })
  // Pórtico con cúpula facetada y, encima, la gran geoda del rótulo.
  dome(p, cx, B - 45, 19, 15, VERDIGRIS, { ribs: 6, rings: 1, frame: VERDIGRIS })
  wall(p, cx - 19, B - 45, cx + 19, B, 'plaster', CREAM, { l: -0.25, seed: 5 })
  door(p, cx, B, 17, 25, OAK, { frame: STONE, double: true, glass: 0.6, lit: on || shown !== 0 })
  for (const u of [-16, 16]) post(p, cx + u, B - 45, B, 4.4, CREAM, { cap: true, bands: 9 })
  p.begin()
  p.rect(cx - 22, B - 48, 45, 5, tone(CREAM, 0.25))
  p.rect(cx - 22, B - 48, 45, 1, tone(CREAM, 0.85))
  p.end({ ink: 0.55, shadow: 0.4 })
  geode(p, cx, B - 35)
  post(p, cx, B - 66, B - 60, 1.8, AMBER, { end: { ink: 0.5, shadow: 0 } })
  p.begin()
  for (const [dx, h, w] of [[-3, 5, 2], [3, 5, 2], [0, 8, 3]] as const) p.area(cx + dx - w, B - 66 - h, cx + dx + w + 1, B - 65, (x, y) => (Math.abs(x - cx - dx) > ((y - B + 66 + h) / h) * w ? null : tone(ramp('#b07af0', 1, '#3a1f7a', '#fbeaff'), x < cx + dx ? 0.7 : -0.1)))
  p.end({ ink: 0.5, shadow: 0 })
  // Ánforas en las esquinas y escalones.
  for (const s of [-1, 1] as const) ball(p, cx + s * (W / 2 - 8), B - 44, 2.6, 2.8, VERDIGRIS, { end: { ink: 0.5, shadow: 0 } })
  for (let s = 0; s < 3; s++) p.rect(cx - 13 - s * 2, B - 2 + s, 27 + s * 4, 1, tone(STONE, 0.6 - s * 0.25))
  return p.canvas()
}

/** Interior de una vitrina: fondo de terciopelo, peana y foco; a oscuras si todavía no hay pieza. */
function caseInside(p: Painter, id: MineralId, x: number, B: number, lit: boolean): void {
  const back = lit ? VELVET : DUSK
  p.area(x - 4, B - 29, x + 5, B - 7, (px, y) => {
    const d = Math.hypot((px - x) / 5, (y - B + 19) / 10)
    return tone(back, lit ? 0.75 - d * 0.7 : -0.25 - d * 0.2)
  })
  p.rect(x - 3, B - 12, 7, 5, tone(CREAM, lit ? 0.35 : -0.75))
  p.rect(x - 4, B - 13, 9, 1, tone(CREAM, lit ? 0.9 : -0.4))
  if (lit) {
    specimen(p, id, x, B - 13)
    p.rect(x - 2, B - 10, 5, 1, tone(AMBER, 0.5))
  }
  for (let j = 0; j < 12; j++) p.put(x + 3 - (j >> 2), B - 27 + j, FOAM, lit ? 0.3 : 0.14)
}

/** De noche: solo el interior de las vitrinas encendidas, para pegarlo encima del edificio ya oscurecido. */
export function mineralLightsArt(shown: number): HTMLCanvasElement {
  const p = new Painter(MINERAL_WING_W, MINERAL_WING_H)
  MINERAL_IDS.forEach((id, i) => {
    if ((shown & (1 << i)) !== 0) caseInside(p, id, mineralCaseX(i), MINERAL_WING_H - 2, true)
  })
  return p.canvas()
}

/** Geoda abierta sobre la puerta: corteza parda y corona de amatistas. */
function geode(p: Painter, cx: number, cy: number): void {
  p.begin()
  p.area(cx - 8, cy - 5, cx + 9, cy + 6, (x, y) => {
    const d = Math.hypot((x - cx) / 7.5, (y - cy) / 4.8)
    if (d > 1) return null
    if (d > 0.74) return tone(ramp('#8a6a4c'), 0.4 - (y - cy) * 0.12)
    if (d < 0.3) return tone(ramp('#3a1f6a', 0.8, '#160a34', '#c8a0ff'), 0.1)
    return tone(ramp('#b07af0', 1, '#3a1f7a', '#fbeaff'), Math.round(Math.atan2(y - cy, x - cx) * 5) % 2 ? 0.7 : -0.1)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Forma con la que cristaliza cada uno: agujas, cubos, masas redondeadas, láminas, pepitas o perla. */
const HABIT: Readonly<Record<MineralId, 'points' | 'cubes' | 'lobes' | 'blade' | 'nugget' | 'pearl'>> = {
  quartz: 'points', amethyst: 'points', citrine: 'points', emerald: 'points', azurite: 'lobes', malachite: 'lobes', opal: 'lobes',
  pyrite: 'cubes', fluorite: 'cubes', rhodochrosite: 'cubes', selenite: 'blade', obsidian: 'blade', silver: 'nugget', gold: 'nugget', pearl: 'pearl',
}

/** Ejemplar de museo de unos nueve píxeles, apoyado en `base`. */
function specimen(p: Painter, id: MineralId, cx: number, base: number): void {
  const r = ramp(MINERAL_COLOR[id], 1, '#1c1838', '#ffffff')
  const big = MINERAL_TIER[id]
  const spike = (dx: number, h: number, w: number, lean: number): void => p.area(cx + dx - w - 2, base - h, cx + dx + w + 3, base, (x, y) => {
    const u = x - cx - dx - ((base - y) / h) * lean
    const half = y < base - h + w + 1 ? y - (base - h) : w
    return Math.abs(u) > half * 0.55 + 0.3 ? null : tone(r, u < 0 ? 0.75 : u < 1 ? 0.2 : -0.45)
  })
  p.begin()
  switch (HABIT[id]) {
    case 'points':
      spike(-2, 6, 2, -2)
      spike(3, 7, 2, 1)
      spike(0, 10 + big, 3, 0)
      break
    case 'cubes':
      for (const [dx, y, s] of [[-3, 0, 4], [1, 0, 4], [-1, 4, 4]] as const) for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) p.put(cx + dx + i, base - 1 - y - j, tone(r, j === s - 1 ? 0.95 : i === 0 ? 0.45 : i === s - 1 ? -0.6 : 0))
      break
    case 'lobes':
      for (const [dx, y, q] of [[-2, 3, 2.7], [2, 3, 2.9], [0, 6, 2.6]] as const) p.area(cx + dx - 3, base - y - 3, cx + dx + 4, base - y + 4, (x, yy) => {
        const d = Math.hypot(x - cx - dx, yy - base + y)
        return d > q || yy >= base ? null : id === 'opal' ? tone(ramp(['#a8f0f0', '#ffc8e8', '#c8ffb8'][(x + yy * 2) % 3 === 0 ? 1 : (x * 2 + yy) % 5 === 0 ? 2 : 0] ?? '#a8f0f0'), 0.6 - d * 0.2) : tone(r, Math.round(d * 1.6) % 2 ? 0.55 : -0.35)
      })
      break
    case 'blade':
      for (const [dx, h, l] of [[-2, 7, -2], [2, 6, 3], [0, 11, 1]] as const) p.area(cx - 5, base - h, cx + 6, base, (x, y) => {
        const u = x - cx - dx - ((base - y) / h) * l
        return Math.abs(u) > 1.6 ? null : tone(r, u < -0.4 ? 0.9 : u < 0.6 ? 0.1 : -0.6)
      })
      break
    case 'nugget':
      p.area(cx - 4, base - 7, cx + 5, base, (x, y) => {
        const d = Math.hypot((x - cx) / 4.4, (y - base + 3.4) / 3.6) + (p.noise(x, y, 2.4, 7) - 0.5) * 0.4
        return d > 1 ? null : tone(r, 0.5 - (y - base + 6) * 0.16 + (p.noise(x, y, 1.7, 3) - 0.5) * 1.1)
      })
      break
    case 'pearl':
      for (const s of [-1, 1] as const) p.area(cx - 5, base - 5, cx + 6, base, (x, y) => (Math.hypot((x - cx) / 5, (y - base + 1) / (s < 0 ? 2.4 : 4)) > 1 ? null : tone(BONE, 0.2 - Math.abs(x - cx) * 0.12 + ((x - cx) % 2 ? 0.3 : 0))))
      p.area(cx - 3, base - 8, cx + 4, base - 2, (x, y) => {
        const d = Math.hypot(x - cx, y - base + 5)
        return d > 2.8 ? null : tone(r, 0.7 - Math.hypot(x - cx + 1, y - base + 6) * 0.3)
      })
  }
  p.end({ ink: 0.55, shadow: 0 })
  // Destello.
  p.put(cx - 1, base - 6, rgb('#ffffff'))
}

