import type { Diet, SpeciesId } from '../../game/speciesCatalog'
import { AMBER, DARK_STEEL, STEEL, WHITE } from '../art/build'
import { Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { SAND, TEAL } from '../park/parkKit'
import { shrink } from '../SanctuaryArt'
import { hash } from '../sprites/dino/Raster'
import { dinoPortrait } from '../sprites/HdDinosaurs'

/** Cápsulas de incubación del Laboratorio del Safari (1,25 × 1,7 m), sus huevos y el monitor de cada una. */
export const POD_W = 44
export const POD_GAP = 6
export const POD_H = 60
/** Suelo de arena dentro de la cápsula (desde arriba). */
export const POD_FLOOR = 46
export const PODS_W = 4 * POD_W + 3 * POD_GAP
export const SCREEN_W = 42
export const SCREEN_H = 21

/** Indicador de incubación en la base. */
export const GAUGE_W = 22
export const GAUGE_Y = 6

const CX = POD_W / 2
const glassHalf = (y: number): number => (y < 20 ? 18 * Math.sqrt(Math.max(0, 1 - Math.pow((20 - y) / 15, 2))) : 18)

/** Detrás del huevo: el fondo de la cápsula, la lámpara de calor y la cama de arena. */
export function podBack(): HTMLCanvasElement {
  const p = new Painter(POD_W, POD_H)
  const air = ramp('#9fd8e4', 0.9, '#1f4f6a', '#f4ffff')
  p.area(0, 4, POD_W, POD_FLOOR + 2, (x, y) => (Math.abs(x + 0.5 - CX) > glassHalf(y) ? null : tone(air, -0.2 + (y / POD_FLOOR) * 0.5 - Math.abs(x - CX) * 0.03)))
  // Costilla trasera con sondas.
  p.area(CX - 3, 10, CX + 3, POD_FLOOR, (x, y) => tone(STEEL, (y % 6 === 0 ? -0.7 : 0.1) - (x - CX) * 0.1))
  p.begin()
  p.area(4, POD_FLOOR - 6, POD_W - 4, POD_FLOOR + 3, (x, y) => (y < POD_FLOOR - 4 - Math.cos((x - CX) * 0.13) * 2 ? null : tone(SAND, 0.5 - (y - POD_FLOOR + 6) * 0.1 + (hash(x, y, 3) - 0.5) * 0.7)))
  p.end({ ink: 0.35, shadow: 0 })
  return p.canvas()
}

/** Delante: base con botones, vidrio con brillos, aros de acero y la tapa con la lámpara. */
export function podFront(): HTMLCanvasElement {
  const p = new Painter(POD_W, POD_H)
  for (let y = 5; y < POD_FLOOR; y++) for (let x = 0; x < POD_W; x++) {
    const d = Math.abs(x + 0.5 - CX)
    const h = glassHalf(y)
    if (d > h) continue
    if (d > h - 1.2) p.put(x, y, rgb('#e8fbff'), 0.75)
    else p.put(x, y, rgb('#d8f6ff'), x > 7 && x < 12 && y > 16 ? 0.42 : x > 13 && x < 15 && y > 16 ? 0.3 : 0.09)
  }
  p.begin()
  for (let y = 5; y < POD_FLOOR; y++) for (const s of [-1, 1]) p.put(CX + (s < 0 ? -1 : 0) + s * glassHalf(y), y, tone(STEEL, 0.3 - s * 0.3))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.rect(CX - 9, 1, 18, 5, tone(WHITE, 0.4))
  p.rect(CX - 9, 1, 18, 1, tone(WHITE, 0.9))
  p.rect(CX - 6, 6, 12, 2, tone(ramp('#ff9a4a', 0.9), 0.6))
  p.rect(CX - 2, 0, 4, 1, tone(DARK_STEEL, 0.4))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(1, POD_FLOOR, POD_W - 1, POD_H, (x, y) => {
    const v = y - POD_FLOOR
    const u = (x - CX) / (POD_W / 2)
    if (Math.abs(u) > 0.86 + (v / 16) * 0.12) return null
    if (v < 2) return tone(WHITE, 0.9 - Math.abs(u) * 0.4)
    if (v < 4) return tone(TEAL, 0.3 - u * 0.4)
    if (v > 12) return tone(DARK_STEEL, 0)
    return tone(WHITE, 0.3 - u * 0.6 - v * 0.03)
  })
  p.rect(CX - GAUGE_W / 2 - 1, POD_FLOOR + GAUGE_Y - 1, GAUGE_W + 2, 5, tone(DARK_STEEL, -0.3))
  p.end({ ink: 0.6, shadow: 0 })
  for (const [d, r] of [[-17, AMBER], [15, TEAL]] as const) p.rect(CX + d, POD_FLOOR + 6, 3, 3, tone(r, 0.6))
  return p.canvas()
}

export type EggLook = Diet | 'amber'
export const EGG_W = 22
export const EGG_H = 28

/** Huevo del color de la especie, con las manchas de su dieta, o de ámbar con su mosquito. */
export function eggArt(look: EggLook, color: string): HTMLCanvasElement {
  const p = new Painter(EGG_W + 2, EGG_H + 2)
  const amber = look === 'amber'
  const shell = amber ? ramp('#f2a63a', 1, '#8a3a10', '#fff6c8') : ramp(color, 0.7, '#6a5a78', '#ffffff')
  const spots: Readonly<Record<EggLook, Ramp>> = { herbivore: ramp('#6f9a34'), carnivore: ramp('#b83a34'), flyer: ramp('#3f74c8'), swimmer: ramp('#1f94a8'), amber: ramp('#6a2a10') }
  const s = spots[look]
  p.begin()
  p.area(0, 0, EGG_W + 2, EGG_H + 2, (x, y) => {
    const dy = (y - 17) / (y < 17 ? 16 : 11.5)
    const dx = (x - EGG_W / 2 - 0.5) / 10.6
    const d = dx * dx + dy * dy
    if (d > 1) return null
    const l = 0.55 - dx * 0.55 - dy * 0.55 + (Math.hypot(dx + 0.4, dy + 0.45) < 0.24 ? 0.6 : 0)
    const n = p.noise(x, y, look === 'carnivore' ? 6 : 4, 5)
    const mark = look === 'swimmer' ? Math.abs(Math.sin(y * 0.62 + Math.sin(x * 0.7) * 0.8)) < 0.3 : look === 'flyer' ? n > 0.72 : amber ? Math.hypot(x - 11, y - 17) < 2.4 || (Math.abs(x - 11) < 5 && Math.abs(y - 15 + Math.abs(x - 11) * 0.5) < 0.8) : n > 0.66
    return mark ? tone(s, l) : tone(shell, l)
  })
  p.end({ ink: 0.6, shadow: 0 })
  return p.canvas()
}

/** Monitor de la cápsula: el retrato de la especie sobre la rejilla del escáner. */
export function screenArt(id: SpeciesId): HTMLCanvasElement {
  const p = new Painter(SCREEN_W, SCREEN_H + 5)
  p.begin()
  p.rect(1, 1, SCREEN_W - 2, SCREEN_H - 1, tone(WHITE, 0.4))
  p.rect(1, 1, SCREEN_W - 2, 1, tone(WHITE, 0.95))
  p.end({ ink: 0.6, shadow: 0 })
  const glass = ramp('#1f6a80', 0.9, '#0c2438', '#9ff4ff')
  p.area(3, 3, SCREEN_W - 3, SCREEN_H - 2, (x, y) => tone(glass, (x % 6 === 0 || y % 6 === 0 ? 0.1 : -0.35) - (y - 3) * 0.01))
  const m = shrink(dinoPortrait(id), SCREEN_W - 8, SCREEN_H - 6)
  p.paste(m, Math.round((SCREEN_W - m.width) / 2), Math.round(3 + (SCREEN_H - 5 - m.height) / 2))
  for (let k = 0; k < 9; k++) p.put(5 + k, 4, rgb('#ffffff'), 0.4)
  p.begin()
  p.rect(SCREEN_W / 2 - 2, SCREEN_H, 4, 5, tone(STEEL, 0.1))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}
