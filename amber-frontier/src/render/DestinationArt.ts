import { DESTINATION } from '../game/config'
import type { DestinationKind } from '../game/ExpeditionSystem'
import type { PlayableBiomeId } from '../game/world/biomes'
import { toonPass } from './backgrounds/toonPass'
import { fill, ooval, orect, oval, otri, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'

/**
 * (L3·ajuste) Destino de la expedición al borde derecho, a escala del equipo (especialista ≈ 61 px):
 * - Guarida del Apex: montaña de rocas con una boca más alta que el propio Jefe, estalactitas, huesos y zarpazos.
 * - Hábitat del Apex: nido gigante de ramas sobre un montículo, huevos a tamaño real y cícadas enormes.
 * - Base de investigación abandonada: edificio de dos plantas, puerta de 1,2 veces un especialista,
 *   ventanas rotas, mástil de radio, depósito de agua, generador, cajas y vegetación que lo invade.
 * Roca, vegetación y detalles cambian con el bioma. Se hornea una vez por tipo, bioma y estado
 * (explorado: bandera ámbar y luz encendida); por frame solo se copia el lienzo.
 */
interface BiomePalette {
  readonly rock: string
  readonly light: string
  readonly dark: string
  readonly leaf: string
  readonly leafLight: string
  readonly dirt: string
  readonly dirtLight: string
}

const PALETTE: Readonly<Record<PlayableBiomeId, BiomePalette>> = {
  fern_valley: { rock: '#7c8a7a', light: '#a7b4a2', dark: '#4f5a4c', leaf: '#4d7c2a', leafLight: '#7cb342', dirt: '#7a5a3a', dirtLight: '#9c7a52' },
  amber_canyon: { rock: '#c2783a', light: '#e3a565', dark: '#7e4620', leaf: '#6b8e23', leafLight: '#9bbf3a', dirt: '#a0683a', dirtLight: '#c78f58' },
  tar_marsh: { rock: '#5c5144', light: '#82745f', dark: '#352d24', leaf: '#3f6b2a', leafLight: '#5f8f3a', dirt: '#4a3c2c', dirtLight: '#6b5840' },
  frost_plateau: { rock: '#7d8a99', light: '#c4d2e0', dark: '#4c5766', leaf: '#2f5d4a', leafLight: '#4d8a6a', dirt: '#6b6258', dirtLight: '#8f877b' },
  coral_lagoon: { rock: '#6a7f8f', light: '#93b6c3', dark: '#3d4c57', leaf: '#3f8f6a', leafLight: '#6cc08f', dirt: '#8a7a5c', dirtLight: '#b3a27a' },
  ash_peaks: { rock: '#4a4040', light: '#6e605c', dark: '#251f1f', leaf: '#6b4f2a', leafLight: '#8f6d3a', dirt: '#3d3330', dirtLight: '#5a4b45' },
  // (L3·27) Sima: roca violácea, «hojas» de hongos bioluminiscentes cian.
  geothermal_rift: { rock: '#3b3150', light: '#5b4f78', dark: '#1a1424', leaf: '#0e7490', leafLight: '#22d3ee', dirt: '#2a2238', dirtLight: '#4a3f5e' },
}

const W = DESTINATION.width
const H = DESTINATION.height
const B = H - 1
const BONE = '#efe6d0'
const BONE_SHADE = '#c9bea4'
const STEEL = '#3f3f46'
const STEEL_LIGHT = '#71717a'
const WOOD = '#8b6a3e'
const WOOD_DARK = '#5c4326'
const AMBER = '#f59e0b'
const CONCRETE = '#a8a29e'
const CONCRETE_LIGHT = '#d6d3d1'
const CONCRETE_DARK = '#78716c'
const GLASS = '#bfe3f5'
const VOID = '#0b0a09'

type Ctx = CanvasRenderingContext2D
type Rand = () => number

/** Generador determinista (mismo dibujo en cada horneado). */
function seeded(seed: number): Rand {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class DestinationArt {
  private readonly cache = new Map<string, HTMLCanvasElement>()

  get(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean): HTMLCanvasElement {
    const key = kind + biome + (explored ? '1' : '0')
    const hit = this.cache.get(key)
    if (hit) return hit
    const c = createCanvas(W, H)
    const g = ctx2d(c)
    const p = PALETTE[biome]
    if (kind === 'cave') cave(g, p, biome, explored)
    else if (kind === 'nest') nest(g, p, biome, explored)
    else outpost(g, p, biome, explored)
    toonPass(c, 'mid')
    this.cache.set(key, c)
    return c
  }
}

// ------------------------------------------------------------------ piezas comunes

/** Roca con volumen: sombra abajo a la derecha, cara media y luz arriba a la izquierda. */
function boulder(g: Ctx, cx: number, cy: number, rx: number, ry: number, p: BiomePalette): void {
  ooval(g, cx, cy, rx, ry, p.dark, B)
  oval(g, cx - Math.round(rx * 0.08), cy - Math.round(ry * 0.08), Math.round(rx * 0.88), Math.round(ry * 0.88), p.rock, B)
  oval(g, cx - Math.round(rx * 0.3), cy - Math.round(ry * 0.42), Math.round(rx * 0.48), Math.round(ry * 0.42), p.light, B)
}

/** Motas de textura solo sobre lo ya pintado y claro (no sobre la boca de la cueva ni el cielo). */
function speckle(g: Ctx, r: Rand, n: number, x0: number, y0: number, x1: number, y1: number, colors: readonly string[]): void {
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

function flag(g: Ctx, x: number, y: number): void {
  fill(g, x, y, 2, 34, STEEL)
  px(g, x, y - 1, STEEL_LIGHT)
  otri(g, x + 2, y + 1, x + 22, y + 8, x + 2, y + 15, AMBER)
  fill(g, x + 4, y + 6, 6, 2, '#fde68a')
  oval(g, x + 1, y + 34, 5, 2, '#3f3f46')
}

/** Fronda de helecho/cícada: hojas en abanico desde (x, y). */
function frond(g: Ctx, x: number, y: number, len: number, angle: number, p: BiomePalette): void {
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
function cycad(g: Ctx, x: number, top: number, p: BiomePalette, coral: boolean): void {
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

function bones(g: Ctx, x: number, y: number): void {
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

function footprint(g: Ctx, x: number, y: number, c: string): void {
  oval(g, x, y, 4, 2, c)
  stroke(g, x - 2, y - 1, x - 8, y - 6, 2, c)
  stroke(g, x, y - 2, x, y - 9, 2, c)
  stroke(g, x + 2, y - 1, x + 8, y - 6, 2, c)
}

// ------------------------------------------------------------------ Guarida del Apex

function cave(g: Ctx, p: BiomePalette, biome: PlayableBiomeId, explored: boolean): void {
  const r = seeded(11)
  const coral = biome === 'coral_lagoon'
  cycad(g, 22, 34, p, coral)
  // Masa de rocas: de atrás hacia delante.
  boulder(g, 236, B + 6, 64, 86, p)
  boulder(g, 150, B + 8, 112, 112, p)
  boulder(g, 74, B + 6, 60, 74, p)
  boulder(g, 272, B + 4, 34, 46, p)
  boulder(g, 36, B + 4, 34, 36, p)
  // Estratos y grietas.
  for (let i = 0; i < 7; i++) {
    const y = 30 + i * 11
    const x = 70 + Math.floor(r() * 140)
    stroke(g, x, y, x + 18 + Math.floor(r() * 24), y + Math.floor(r() * 4) - 2, 1, p.dark)
  }
  if (biome === 'amber_canyon') for (let i = 0; i < 4; i++) stroke(g, 50, 52 + i * 14, 250, 50 + i * 14, 1, '#a35a28')
  speckle(g, r, 900, 0, 0, W, H, [p.light, p.dark, p.rock])
  // Boca de la cueva (más alta que el Jefe Apex) con piedras de borde.
  const mx = 150
  ooval(g, mx, B + 4, 46, 98, '#1c1512', B)
  oval(g, mx, B + 4, 40, 92, '#140f0c', B)
  oval(g, mx, B + 4, 32, 84, VOID, B)
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * (1.04 + i * 0.066)
    const sx = Math.round(mx + Math.cos(a) * 48)
    const sy = Math.round(B + 4 + Math.sin(a) * 100)
    if (sy < B - 2) {
      const rr = 3 + Math.floor(r() * 4)
      ooval(g, sx, sy, rr + 1, rr, i % 3 === 0 ? p.rock : p.light)
      px(g, sx - 1, sy - rr + 1, p.light)
      if (r() < 0.5) px(g, sx + 1, sy + 1, p.dark)
    }
  }
  // Estalactitas en el techo de la boca.
  for (let i = 0; i < 6; i++) {
    const sx = mx - 22 + i * 9
    const top = 14 + Math.abs(3 - i) * 4
    otri(g, sx - 3, top, sx + 3, top, sx, top + 8 + (i % 2) * 4, p.rock)
  }
  // La mirada del Apex en la oscuridad.
  if (!explored) {
    for (const ex of [mx - 9, mx + 7]) {
      fill(g, ex - 1, 56, 5, 3, '#7c2d12')
      fill(g, ex, 57, 3, 1, '#fbbf24')
      px(g, ex + 1, 57, '#fef3c7')
    }
  } else {
    // Explorada: farol del equipo dentro de la cueva.
    oval(g, mx, B - 8, 14, 6, '#78350f')
    fill(g, mx - 2, B - 14, 4, 6, AMBER)
    px(g, mx - 1, B - 13, '#fef3c7')
  }
  // Zarpazos profundos en la roca derecha.
  for (let i = 0; i < 3; i++) {
    stroke(g, 214 + i * 7, 46, 224 + i * 7, 72, 2, p.dark)
    stroke(g, 215 + i * 7, 46, 225 + i * 7, 72, 1, p.light)
  }
  // Vegetación: musgo en las cimas, lianas colgando y helechos en la base.
  if (biome === 'frost_plateau') {
    oval(g, 140, 10, 46, 5, '#f8fafc')
    oval(g, 226, 34, 34, 5, '#f8fafc')
    oval(g, 66, 46, 30, 4, '#f8fafc')
    for (let i = 0; i < 7; i++) tri(g, 126 + i * 7, 18, 130 + i * 7, 18, 128 + i * 7, 26 + (i % 3) * 3, '#e0f2fe')
  } else if (biome === 'ash_peaks' || biome === 'geothermal_rift') {
    for (const [x0, y0, x1, y1] of [[96, 40, 108, 70], [190, 50, 204, 82], [60, 70, 70, 96]] as const) {
      stroke(g, x0, y0, x1, y1, 2, '#c2410c')
      stroke(g, x0, y0, x1, y1, 1, '#fbbf24')
    }
    if (biome === 'geothermal_rift') {
      // Racimos de hongos bioluminiscentes en las repisas y gotas de vapor.
      for (const [x, y, c] of [[124, 16, '#22d3ee'], [138, 12, '#a78bfa'], [226, 38, '#22d3ee'], [62, 50, '#a78bfa'], [74, 48, '#22d3ee']] as const) {
        g.globalAlpha = 0.35
        oval(g, x, y - 2, 7, 5, c)
        g.globalAlpha = 1
        fill(g, x, y - 1, 1, 4, '#e0f2fe')
        oval(g, x, y - 2, 3, 2, c)
      }
    }
  } else {
    oval(g, 132, 12, 26, 5, p.leaf)
    oval(g, 140, 10, 14, 3, p.leafLight)
    oval(g, 230, 36, 20, 4, p.leaf)
    oval(g, 64, 48, 18, 4, p.leaf)
    for (let i = 0; i < 6; i++) {
      const vx = 112 + i * 15
      const len = 16 + Math.floor(r() * 22)
      stroke(g, vx, 18, vx + (i % 2 === 0 ? -2 : 2), 18 + len, 1, p.leaf)
      for (let k = 4; k < len; k += 5) px(g, vx + (k % 2 === 0 ? -1 : 1), 18 + k, p.leafLight)
    }
  }
  if (biome === 'tar_marsh') {
    oval(g, 70, B - 2, 30, 4, '#1a1410')
    fill(g, 58, B - 4, 10, 1, '#4b4038')
  }
  for (let i = 0; i < 4; i++) frond(g, 196 + i * 6, B - 2, 18 + i * 2, Math.PI * (1.25 + i * 0.12), p)
  for (let i = 0; i < 3; i++) frond(g, 92 - i * 6, B - 2, 16 + i * 3, Math.PI * (1.55 + i * 0.12), p)
  bones(g, 30, B - 3)
  if (explored) flag(g, 176, 4)
}

// ------------------------------------------------------------------ Hábitat del Apex

function nest(g: Ctx, p: BiomePalette, biome: PlayableBiomeId, explored: boolean): void {
  const r = seeded(23)
  const coral = biome === 'coral_lagoon'
  cycad(g, 34, 6, p, coral)
  cycad(g, 270, 14, p, coral)
  // Rocas detrás del nido.
  boulder(g, 214, B - 6, 46, 52, p)
  boulder(g, 92, B - 4, 34, 40, p)
  speckle(g, r, 300, 50, 40, 270, B, [p.light, p.dark])
  // Montículo de tierra.
  ooval(g, 150, B + 14, 140, 44, p.dirt, B)
  oval(g, 140, B + 6, 120, 30, p.dirtLight, B - 20)
  speckle(g, r, 260, 20, 76, 290, B, [p.dirt, p.dirtLight, '#00000033'])
  footprint(g, 44, B - 6, p.dark)
  footprint(g, 252, B - 4, p.dark)
  // Nido de ramas: anillo exterior, ramas cruzadas, hueco y forro de plumas.
  const cy = 74
  ooval(g, 150, cy, 98, 24, WOOD)
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2
    const rr = 0.75 + r() * 0.3
    const x0 = Math.round(150 + Math.cos(a) * 96 * rr)
    const y0 = Math.round(cy + Math.sin(a) * 22 * rr)
    const len = 8 + Math.floor(r() * 14)
    stroke(g, x0, y0, x0 + Math.round((r() - 0.5) * len * 2), y0 + Math.round((r() - 0.5) * 6), 1, r() < 0.5 ? WOOD_DARK : '#a67c4a')
  }
  oval(g, 150, cy - 4, 76, 13, '#3b2a1a')
  oval(g, 150, cy - 6, 70, 9, '#2a1d12')
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * (1 + i / 18)
    px(g, Math.round(150 + Math.cos(a) * 72), Math.round(cy - 4 + Math.sin(a) * 11), '#e7d7b5')
  }
  // Ramas que sobresalen del borde.
  for (let i = 0; i < 9; i++) {
    const x0 = 58 + i * 23
    stroke(g, x0, cy + 14 - (i % 3) * 3, x0 + (i % 2 === 0 ? -9 : 9), cy + 4 - (i % 3) * 6, 2, WOOD_DARK)
  }
  // Huevos a tamaño real (un huevo de Apex ≈ 30 % de la altura de un especialista).
  const all: ReadonlyArray<readonly [number, number]> = [[118, 66], [136, 62], [154, 64], [172, 62], [188, 67]]
  const eggs = explored ? all.slice(3) : all
  for (const [ex, ey] of eggs) {
    ooval(g, ex, ey, 9, 12, '#e8dcc0', cy - 4)
    oval(g, ex - 2, ey - 4, 4, 5, '#fbf5e6')
    oval(g, ex + 3, ey + 5, 4, 3, '#cdbf9e', cy - 4)
    px(g, ex - 4, ey - 1, '#a3835a')
    px(g, ex + 2, ey - 6, '#a3835a')
    px(g, ex + 4, ey + 1, '#a3835a')
    px(g, ex - 1, ey + 3, '#a3835a')
  }
  if (!explored) {
    // Un huevo agrietado: está a punto de eclosionar.
    stroke(g, 150, 58, 153, 61, 1, '#5c4326')
    stroke(g, 153, 61, 151, 64, 1, '#5c4326')
    stroke(g, 151, 64, 155, 67, 1, '#5c4326')
  }
  // Labio delantero del nido: tapa la base de los huevos para que queden dentro.
  for (let i = 0; i <= 44; i++) {
    const a = Math.PI * (0.06 + (0.88 * i) / 44)
    const x = Math.round(150 + Math.cos(a) * 78)
    const y = Math.round(cy - 1 + Math.sin(a) * 12)
    const dx = Math.round(-Math.sin(a) * 7)
    stroke(g, x - dx, y - 1, x + dx, y + 1, 3, i % 3 === 0 ? WOOD_DARK : i % 3 === 1 ? WOOD : '#a67c4a')
  }
  for (let i = 0; i < 6; i++) px(g, 96 + i * 21, cy + 10 - (i % 2), '#e7d7b5')
  bones(g, 196, B - 8)
  for (let i = 0; i < 3; i++) frond(g, 70 + i * 5, B - 2, 16 + i * 3, Math.PI * (1.3 + i * 0.15), p)
  if (explored) flag(g, 214, 28)
}

// ------------------------------------------------------------------ Base de investigación abandonada

function window2(g: Ctx, x: number, y: number, w: number, h: number, state: 'broken' | 'boarded' | 'blinds' | 'dark' | 'lit'): void {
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

function outpost(g: Ctx, p: BiomePalette, biome: PlayableBiomeId, explored: boolean): void {
  const r = seeded(37)
  const coral = biome === 'coral_lagoon'
  const vine = coral ? '#3f8f6a' : p.leaf
  const vineLight = coral ? '#6cc08f' : p.leafLight
  // Mástil de radio con celosía y antena parabólica.
  const mx = 250
  fill(g, mx, 2, 2, 52, STEEL)
  fill(g, mx + 8, 2, 2, 52, STEEL)
  for (let y = 4; y < 52; y += 7) {
    stroke(g, mx, y, mx + 9, y + 6, 1, STEEL_LIGHT)
    stroke(g, mx + 9, y, mx, y + 6, 1, STEEL)
  }
  px(g, mx + 4, 0, '#ef4444')
  ooval(g, mx - 8, 18, 7, 9, CONCRETE_LIGHT)
  stroke(g, mx - 8, 18, mx, 18, 1, STEEL)
  // Anexo bajo a la izquierda con generador y franja de peligro.
  orect(g, 14, 66, 54, B - 65, CONCRETE_DARK)
  fill(g, 15, 67, 52, 2, CONCRETE)
  orect(g, 22, 84, 22, 20, '#52525b')
  for (let k = 0; k < 4; k++) fill(g, 25, 87 + k * 4, 16, 1, '#3f3f46')
  stroke(g, 44, 88, 60, 88, 2, STEEL)
  stroke(g, 60, 88, 60, 70, 2, STEEL)
  for (let k = 0; k < 6; k++) stroke(g, 15 + k * 9, B - 1, 20 + k * 9, B - 8, 3, k % 2 === 0 ? AMBER : '#1c1917')
  // Edificio principal de dos plantas.
  const x0 = 60
  const x1 = 238
  orect(g, x0, 26, x1 - x0, B - 25, CONCRETE)
  fill(g, x0 + 1, 27, x1 - x0 - 2, 3, CONCRETE_LIGHT)
  for (let x = x0 + 22; x < x1; x += 22) fill(g, x, 30, 1, B - 30, CONCRETE_DARK)
  fill(g, x0 + 1, 70, x1 - x0 - 2, 2, CONCRETE_DARK)
  speckle(g, r, 420, x0, 28, x1, B, [CONCRETE_DARK, CONCRETE_LIGHT, '#8f8a84'])
  // Azotea: pretil, depósito de agua sobre patas y conductos.
  orect(g, x0 - 4, 20, x1 - x0 + 8, 7, '#57534e')
  fill(g, x0 - 3, 21, x1 - x0 + 6, 2, '#78716c')
  fill(g, 92, 10, 2, 10, STEEL)
  fill(g, 116, 10, 2, 10, STEEL)
  orect(g, 86, 1, 38, 10, '#64748b')
  fill(g, 88, 3, 34, 2, '#94a3b8')
  orect(g, 180, 10, 16, 10, STEEL_LIGHT)
  fill(g, 182, 12, 12, 1, STEEL)
  // Ventanas: planta alta y planta baja.
  const states: ReadonlyArray<'broken' | 'boarded' | 'blinds' | 'dark' | 'lit'> = ['broken', explored ? 'lit' : 'dark', 'boarded', 'blinds', 'broken']
  for (let i = 0; i < 5; i++) window2(g, x0 + 10 + i * 34, 38, 22, 20, states[i] ?? 'dark')
  window2(g, x0 + 12, 82, 24, 20, 'boarded')
  window2(g, x1 - 40, 82, 24, 20, 'broken')
  // Manchas de humedad bajo las ventanas y grietas.
  for (let i = 0; i < 5; i++) fill(g, x0 + 16 + i * 34, 61, 2, 6 + (i % 3) * 3, '#8f8a84')
  stroke(g, 196, 74, 204, 84, 1, CONCRETE_DARK)
  stroke(g, 204, 84, 200, 94, 1, CONCRETE_DARK)
  // Puerta doble (1,2 veces la altura de un especialista): una hoja colgando abierta.
  const dx = 128
  orect(g, dx - 2, B - 76, 44, 77, STEEL)
  fill(g, dx, B - 74, 40, 74, explored ? '#3f2a12' : VOID)
  if (explored) fill(g, dx + 6, B - 70, 28, 70, '#78350f')
  orect(g, dx + 20, B - 74, 20, 74, '#4b5563')
  fill(g, dx + 22, B - 70, 16, 2, STEEL_LIGHT)
  fill(g, dx + 22, B - 40, 16, 2, STEEL_LIGHT)
  px(g, dx + 23, B - 36, CONCRETE_LIGHT)
  otri(g, dx, B - 74, dx - 10, B - 70, dx - 10, B - 4, '#4b5563')
  // Placa sobre la puerta: hélice de ADN (sin marcas reales).
  orect(g, dx + 4, B - 86, 32, 9, AMBER)
  for (let k = 0; k < 6; k++) {
    px(g, dx + 8 + k * 4, B - 84 + (k % 2) * 3, '#1c1917')
    px(g, dx + 8 + k * 4, B - 81 - (k % 2) * 3, '#1c1917')
    fill(g, dx + 8 + k * 4, B - 83, 1, 2, '#78350f')
  }
  // Escalera de mano lateral a la azotea.
  for (let y = 26; y < B; y += 5) fill(g, x1 + 2, y, 8, 1, STEEL_LIGHT)
  fill(g, x1 + 2, 24, 1, B - 24, STEEL)
  fill(g, x1 + 9, 24, 1, B - 24, STEEL)
  // Vegetación que invade el edificio (algas bajo el agua).
  for (let i = 0; i < 9; i++) {
    const vx = x0 + 4 + i * 20 + Math.floor(r() * 8)
    const len = 14 + Math.floor(r() * 40)
    oval(g, vx, 24, 7, 3, vine)
    for (let k = 0; k < len; k += 2) px(g, vx + Math.round(Math.sin(k * 0.4 + i) * 2), 26 + k, k % 4 === 0 ? vineLight : vine)
  }
  for (let i = 0; i < 6; i++) oval(g, x0 + 6 + i * 34, B - 2, 9, 5, i % 2 === 0 ? vine : vineLight, B)
  // Valla caída, farola volcada, barriles y cajas.
  for (const x of [2, 10]) fill(g, x, 56, 2, B - 56, '#6b4f2e')
  stroke(g, 3, 62, 12, 66, 1, '#9ca3af')
  stroke(g, 3, 74, 14, 80, 1, '#9ca3af')
  stroke(g, 244, B - 2, 282, B - 12, 2, STEEL)
  ooval(g, 284, B - 13, 4, 3, '#facc15')
  orect(g, 252, B - 26, 22, 26, WOOD)
  stroke(g, 253, B - 25, 272, B - 1, 1, WOOD_DARK)
  stroke(g, 272, B - 25, 253, B - 1, 1, WOOD_DARK)
  orect(g, 274, B - 18, 18, 18, '#7a5a30')
  fill(g, 276, B - 12, 14, 2, AMBER)
  orect(g, 256, B - 40, 14, 14, '#6b4f2e')
  orect(g, 286, B - 30, 12, 16, '#9a3412')
  fill(g, 287, B - 25, 10, 2, '#c2410c')
  if (explored) flag(g, 30, 32)
}
