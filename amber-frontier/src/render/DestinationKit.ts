import { DESTINATION } from '../game/config'
import type { PlayableBiomeId } from '../game/world/biomes'
import { fill, ooval, orect, oval, otri, stroke, tri } from './sprites/hdDraw'
import { px } from './sprites/pixelArt'

/** Paletas y piezas comunes de los destinos de la expedición (solo se usan al hornear). */
export interface BiomePalette {
  readonly rock: string
  readonly light: string
  readonly dark: string
  readonly leaf: string
  readonly leafLight: string
  readonly dirt: string
  readonly dirtLight: string
}

export const PALETTE: Readonly<Record<PlayableBiomeId, BiomePalette>> = {
  fern_valley: { rock: '#7c8a7a', light: '#a7b4a2', dark: '#4f5a4c', leaf: '#4d7c2a', leafLight: '#7cb342', dirt: '#7a5a3a', dirtLight: '#9c7a52' },
  amber_canyon: { rock: '#c2783a', light: '#e3a565', dark: '#7e4620', leaf: '#6b8e23', leafLight: '#9bbf3a', dirt: '#a0683a', dirtLight: '#c78f58' },
  tar_marsh: { rock: '#5c5144', light: '#82745f', dark: '#352d24', leaf: '#3f6b2a', leafLight: '#5f8f3a', dirt: '#4a3c2c', dirtLight: '#6b5840' },
  frost_plateau: { rock: '#7d8a99', light: '#c4d2e0', dark: '#4c5766', leaf: '#2f5d4a', leafLight: '#4d8a6a', dirt: '#6b6258', dirtLight: '#8f877b' },
  coral_lagoon: { rock: '#6a7f8f', light: '#93b6c3', dark: '#3d4c57', leaf: '#3f8f6a', leafLight: '#6cc08f', dirt: '#8a7a5c', dirtLight: '#b3a27a' },
  ash_peaks: { rock: '#4a4040', light: '#6e605c', dark: '#251f1f', leaf: '#6b4f2a', leafLight: '#8f6d3a', dirt: '#3d3330', dirtLight: '#5a4b45' },
  // (L3·27) Sima: roca violácea, «hojas» de hongos bioluminiscentes cian.
  // (L4·21–23) Islas exteriores.
  ochre_dunes: { rock: '#c46f3a', light: '#eab072', dark: '#7f3b1e', leaf: '#8a7a35', leafLight: '#b9a552', dirt: '#b57a3e', dirtLight: '#e0ac64' },
  primordial_canopy: { rock: '#6c7466', light: '#98a68c', dark: '#3f463c', leaf: '#2f6b3a', leafLight: '#69a848', dirt: '#6b4a2f', dirtLight: '#93683f' },
  magnolia_vale: { rock: '#8d8797', light: '#bdb6c9', dark: '#595368', leaf: '#4a8440', leafLight: '#f4a3c6', dirt: '#80593f', dirtLight: '#a97c58' },
  permian_basin: { rock: '#a8482f', light: '#db8257', dark: '#64231a', leaf: '#5a7a34', leafLight: '#9bb04e', dirt: '#8f3a27', dirtLight: '#c4633f' },
  mirror_salt: { rock: '#a9b8d4', light: '#eef4ff', dark: '#66759c', leaf: '#2f6b52', leafLight: '#5fa07c', dirt: '#b9c6de', dirtLight: '#edf3ff' },
  geothermal_rift: { rock: '#3b3150', light: '#5b4f78', dark: '#1a1424', leaf: '#0e7490', leafLight: '#22d3ee', dirt: '#2a2238', dirtLight: '#4a3f5e' },
}

export const W = DESTINATION.width
export const H = DESTINATION.height
export const B = H - 1
export const BONE = '#efe6d0'
export const BONE_SHADE = '#c9bea4'
export const STEEL = '#3f3f46'
export const STEEL_LIGHT = '#71717a'
export const WOOD = '#8b6a3e'
export const WOOD_DARK = '#5c4326'
export const AMBER = '#f59e0b'
export const CONCRETE = '#a8a29e'
export const CONCRETE_LIGHT = '#d6d3d1'
export const CONCRETE_DARK = '#78716c'
export const GLASS = '#bfe3f5'
export const VOID = '#0b0a09'

export type Ctx = CanvasRenderingContext2D
export type Rand = () => number

/** Generador determinista (mismo dibujo en cada horneado). */
export function seeded(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Roca con volumen: sombra abajo a la derecha, cara media y luz arriba a la izquierda. */
export function boulder(g: Ctx, cx: number, cy: number, rx: number, ry: number, p: BiomePalette): void {
  ooval(g, cx, cy, rx, ry, p.dark, B)
  oval(g, cx - Math.round(rx * 0.08), cy - Math.round(ry * 0.08), Math.round(rx * 0.88), Math.round(ry * 0.88), p.rock, B)
  oval(g, cx - Math.round(rx * 0.3), cy - Math.round(ry * 0.42), Math.round(rx * 0.48), Math.round(ry * 0.42), p.light, B)
}

/** Motas de textura solo sobre lo ya pintado y claro (no sobre la boca de la cueva ni el cielo). */
export function speckle(g: Ctx, r: Rand, n: number, x0: number, y0: number, x1: number, y1: number, colors: readonly string[]): void {
  const data = g.getImageData(0, 0, W, H).data
  for (let i = 0; i < n; i++) {
    const x = Math.floor(x0 + r() * (x1 - x0))
    const y = Math.floor(y0 + r() * (y1 - y0))
    const k = (y * W + x) * 4
    const a = data[k + 3] ?? 0
    const lum = (data[k] ?? 0) + (data[k + 1] ?? 0) + (data[k + 2] ?? 0)
    if (a < 250 || lum < 150) continue
    const c = colors[Math.floor(r() * colors.length)] ?? '#000'
    px(g, x, y, c)
    if (r() < 0.4) px(g, x + 1, y, c)
  }
}

export function flag(g: Ctx, x: number, y: number): void {
  fill(g, x, y, 2, 34, STEEL)
  px(g, x, y - 1, STEEL_LIGHT)
  otri(g, x + 2, y + 1, x + 22, y + 8, x + 2, y + 15, AMBER)
  fill(g, x + 4, y + 6, 6, 2, '#fde68a')
  oval(g, x + 1, y + 34, 5, 2, '#3f3f46')
}

/** Fronda de helecho/cícada: hojas en abanico desde (x, y). */
export function frond(g: Ctx, x: number, y: number, len: number, angle: number, p: BiomePalette): void {
  if (p === PALETTE.coral_lagoon) {
    // Bajo el agua no hay frondas: cinta de alga que ondea.
    let px0 = x
    for (let i = 1; i <= len * 1.3; i += 3) {
      const nx = Math.round(x + Math.cos(angle) * i * 0.35 + Math.sin(i * 0.35 + x) * 3)
      stroke(g, px0, y - i + 3, nx, y - i, 2, i % 2 ? p.leaf : p.leafLight)
      px(g, nx + (i % 2 ? 2 : -1), y - i, p.leafLight)
      px0 = nx
    }
    return
  }
  const ex = Math.round(x + Math.cos(angle) * len)
  const ey = Math.round(y + Math.sin(angle) * len)
  stroke(g, x, y, ex, ey, 2, p.leaf)
  for (let i = 2; i < len; i += 3) {
    const t = i / len
    const bx = Math.round(x + (ex - x) * t)
    const by = Math.round(y + (ey - y) * t)
    const l = Math.round(5 * (1 - t) + 2)
    stroke(g, bx, by, bx + Math.round(Math.cos(angle - 1.1) * l), by + Math.round(Math.sin(angle - 1.1) * l), 1, i % 2 === 0 ? p.leafLight : p.leaf)
    stroke(g, bx, by, bx + Math.round(Math.cos(angle + 1.1) * l), by + Math.round(Math.sin(angle + 1.1) * l), 1, p.leaf)
  }
}

/** Cícada gigante: tronco escamado y corona de frondas. */
export function cycad(g: Ctx, x: number, top: number, p: BiomePalette, coral: boolean): void {
  if (coral) {
    // Bajo el agua: coral ramificado y algas altas.
    for (let i = 0; i < 5; i++) {
      const ox = x - 12 + i * 6
      stroke(g, ox, B, ox + (i % 2 === 0 ? -4 : 4), top + 18 + i * 6, 2, i % 2 === 0 ? '#d9608a' : '#f08a5d')
      stroke(g, ox + (i % 2 === 0 ? -4 : 4), top + 30 + i * 6, ox + (i % 2 === 0 ? -10 : 10), top + 22 + i * 6, 2, '#d9608a')
    }
    for (let i = 0; i < 3; i++) stroke(g, x + 14 + i * 4, B, x + 18 + i * 3, top + i * 8, 1, p.leafLight)
    return
  }
  for (let y = B; y > top + 12; y -= 4) {
    orect(g, x - 5, y - 4, 10, 4, p.dirt)
    px(g, x - 2, y - 3, p.dirtLight)
    px(g, x + 2, y - 2, p.dirtLight)
  }
  const cy = top + 12
  for (let i = 0; i < 9; i++) frond(g, x, cy, 30 + (i % 3) * 4, Math.PI * (1.02 + i * 0.12), p)
  oval(g, x, cy, 6, 4, p.leaf)
  px(g, x - 1, cy - 1, p.leafLight)
}

export function bones(g: Ctx, x: number, y: number): void {
  // Fémur, costillar y cráneo de una presa.
  stroke(g, x, y, x + 16, y - 3, 2, BONE)
  ooval(g, x, y, 2, 2, BONE)
  ooval(g, x + 16, y - 3, 2, 2, BONE)
  for (let i = 0; i < 4; i++) {
    stroke(g, x + 24 + i * 5, y, x + 22 + i * 5, y - 10 + i, 1, BONE)
    px(g, x + 22 + i * 5, y - 10 + i, BONE_SHADE)
  }
  stroke(g, x + 22, y - 1, x + 42, y - 1, 1, BONE_SHADE)
  ooval(g, x + 50, y - 4, 8, 5, BONE)
  fill(g, x + 46, y - 6, 3, 2, STEEL)
  for (let i = 0; i < 4; i++) px(g, x + 52 + i * 2, y - 1, BONE_SHADE)
}

export function footprint(g: Ctx, x: number, y: number, c: string): void {
  oval(g, x, y, 4, 2, c)
  stroke(g, x - 2, y - 1, x - 8, y - 6, 2, c)
  stroke(g, x, y - 2, x, y - 9, 2, c)
  stroke(g, x + 2, y - 1, x + 8, y - 6, 2, c)
}

export function window2(g: Ctx, x: number, y: number, w: number, h: number, state: 'broken' | 'boarded' | 'blinds' | 'dark' | 'lit'): void {
  orect(g, x - 1, y - 1, w + 2, h + 2, STEEL)
  fill(g, x, y, w, h, state === 'lit' ? '#fcd34d' : '#1f2937')
  if (state === 'lit') {
    fill(g, x, y + h - 3, w, 3, '#f59e0b')
    fill(g, x + 2, y + 2, 3, h - 6, '#fef3c7')
  } else if (state === 'broken') {
    tri(g, x, y, x + Math.round(w * 0.55), y, x, y + Math.round(h * 0.7), GLASS)
    tri(g, x + w, y + h, x + w, y + Math.round(h * 0.35), x + Math.round(w * 0.6), y + h, GLASS)
    px(g, x + 2, y + 2, '#ffffff')
  } else if (state === 'boarded') {
    fill(g, x - 3, y + 2, w + 6, 3, WOOD)
    fill(g, x - 3, y + h - 6, w + 6, 3, WOOD)
    stroke(g, x - 2, y + h - 2, x + w + 2, y + 1, 2, WOOD_DARK)
  } else if (state === 'blinds') {
    for (let k = 1; k < h; k += 3) fill(g, x, y + k, w, 1, '#94a3b8')
    fill(g, x + Math.round(w * 0.6), y + Math.round(h * 0.5), Math.round(w * 0.4), Math.round(h * 0.5), '#1f2937')
  } else {
    px(g, x + 2, y + 2, '#334155')
  }
  fill(g, x - 2, y + h + 1, w + 4, 2, CONCRETE_LIGHT)
}

