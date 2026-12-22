import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { fill, ooval, ostroke, otri, oval, stroke, tri } from '../sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from '../sprites/pixelArt'
import { toonPass } from './toonPass'
import { bakeRift } from './RiftBackground'

/**
 * Escenarios procedurales de 3 planos (lejano, medio, suelo) por lugar y fase del día. Se hornean
 * una vez por combinación (tile de 480 px que se repite sin costuras) con la pasada de contorno; por
 * frame solo se hace drawImage. Todo vive dentro de la franja de 140 px y el cielo se desvanece a
 * alfa 0 en sus 24 px superiores.
 */
export type Place = 'fern_valley' | 'amber_canyon' | 'tar_marsh' | 'frost_plateau' | 'coral_lagoon' | 'ash_peaks' | 'geothermal_rift' | 'park'
export const TILE_W = 480

/** (F3·24) 4 planos: lejano (cielo + montes), medio, suelo y primer plano (por delante del equipo). */
export interface SceneTiles {
  far: HTMLCanvasElement
  mid: HTMLCanvasElement
  ground: HTMLCanvasElement
  near: HTMLCanvasElement
}

function rngOf(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Agua de la Laguna: clara cerca de la superficie y más honda abajo. */
const WATER: Readonly<Record<DayPhase, readonly [string, string]>> = {
  dawn: ['#7dd3fc', '#155e75'],
  day: ['#5eead4', '#0e7490'],
  dusk: ['#a78bfa', '#134e4a'],
  night: ['#1e3a8a', '#042f2e'],
}

const SKY: Readonly<Record<DayPhase, readonly [string, string]>> = {
  dawn: ['#93c5fd', '#fecdd3'],
  day: ['#7dd3fc', '#e0f2fe'],
  dusk: ['#6d28d9', '#fdba74'],
  night: ['#0b1026', '#1e3a8a'],
}

/** Cielos propios de algunos biomas (manglar brumoso, bosque boreal frío, caldera rojiza). */
const SKY_OF: Readonly<Partial<Record<Place, Readonly<Record<DayPhase, readonly [string, string]>>>>> = {
  tar_marsh: { dawn: ['#a7c4a0', '#fde2c4'], day: ['#9cc9b4', '#e2f2df'], dusk: ['#5b4b8a', '#e9a86d'], night: ['#081a1a', '#1d3b35'] },
  frost_plateau: { dawn: ['#a5b4fc', '#fce7f3'], day: ['#a5d8ff', '#f1f8ff'], dusk: ['#4c3d8f', '#f4b6a0'], night: ['#050b1f', '#14254f'] },
  ash_peaks: { dawn: ['#b4838a', '#fdba74'], day: ['#c9a59a', '#f6d2b8'], dusk: ['#5b1a2e', '#f97316'], night: ['#12070b', '#3b1020'] },
}

/** Tinte que se aplica (source-atop) sobre montes y decorados para la fase. */
const TINT: Readonly<Record<DayPhase, { color: string; alpha: number } | null>> = {
  dawn: { color: '#f9a8d4', alpha: 0.16 },
  day: null,
  dusk: { color: '#c2410c', alpha: 0.28 },
  night: { color: '#0f1d4a', alpha: 0.55 },
}

function tint(c: HTMLCanvasElement, phase: DayPhase): void {
  const t = TINT[phase]
  if (!t) return
  const ctx = ctx2d(c)
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = t.alpha
  ctx.fillStyle = t.color
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.restore()
}

/** Dibuja `fn` en x y en x±TILE_W para que lo que cruce el borde del tile envuelva sin costura. */
function wrap(fn: (ox: number) => void): void {
  fn(0)
  fn(-TILE_W)
  fn(TILE_W)
}

// ---------------------------------------------------------------- plano lejano

function drawFar(ctx: Ctx2D, place: Place, r: () => number): void {
  if (place === 'tar_marsh') {
    // Línea de manglar brumosa y agua quieta al fondo.
    for (let x = 0; x < TILE_W; x += 2) {
      const y = 92 + Math.round(Math.sin((x / TILE_W) * Math.PI * 8) * 3 + Math.sin((x / TILE_W) * Math.PI * 22) * 2)
      fill(ctx, x, y, 2, GROUND_Y - y, '#5f8a6e')
    }
    for (let i = 0; i < 16; i++) {
      const x = r() * TILE_W
      const y = 90 + r() * 6
      wrap((ox) => oval(ctx, x + ox, y, 10 + Math.round(r() * 8), 6, '#4f7a5f'))
    }
    fill(ctx, 0, 108, TILE_W, GROUND_Y - 108, '#6f9f95')
    for (let x = 0; x < TILE_W; x += 7) fill(ctx, x, 110 + (x % 3), 4, 1, '#a7d3c6')
    return
  }
  if (place === 'frost_plateau') {
    // Cordillera nevada en dos tonos.
    for (let i = 0; i < 6; i++) {
      const cx = i * 84 + r() * 30
      const h = 34 + r() * 24
      const w = 46 + r() * 20
      wrap((ox) => {
        tri(ctx, cx + ox - w, 106, cx + ox, 106 - h, cx + ox + w, 106, i % 2 ? '#7c8db5' : '#8d9ec4')
        tri(ctx, cx + ox - w * 0.32, 106 - h * 0.68, cx + ox, 106 - h, cx + ox + w * 0.32, 106 - h * 0.68, '#f8fafc')
      })
    }
    for (let x = 0; x < TILE_W; x += 2) {
      const y = 102 + Math.round(Math.sin((x / TILE_W) * Math.PI * 6) * 3)
      fill(ctx, x, y, 2, GROUND_Y - y, '#4b6a5a')
    }
    return
  }
  if (place === 'ash_peaks') {
    // Gran volcán con cráter incandescente y penacho de humo.
    wrap((ox) => {
      tri(ctx, 150 + ox, 106, 250 + ox, 44, 350 + ox, 106, '#3b2f36')
      tri(ctx, 214 + ox, 66, 250 + ox, 44, 286 + ox, 66, '#4a3a42')
      fill(ctx, 236 + ox, 44, 28, 4, '#f97316')
      fill(ctx, 240 + ox, 43, 20, 2, '#fde047')
      for (let k = 0; k < 4; k++) stroke(ctx, 244 + ox + k * 4, 48, 236 + ox + k * 9, 76 + k * 6, 1, '#ea580c')
      for (let k = 0; k < 6; k++) oval(ctx, 252 + ox + k * 6, 36 - k * 4, 6 + k, 3 + (k >> 1), k < 2 ? '#57534e' : '#78716c')
      tri(ctx, 20 + ox, 106, 70 + ox, 80, 120 + ox, 106, '#44363d')
      tri(ctx, 380 + ox, 106, 430 + ox, 84, 480 + ox, 106, '#44363d')
    })
    for (let x = 0; x < TILE_W; x += 2) {
      const y = 102 + Math.round(Math.sin((x / TILE_W) * Math.PI * 5) * 3)
      fill(ctx, x, y, 2, GROUND_Y - y, '#2b2226')
    }
    return
  }
  if (place === 'coral_lagoon') {
    // Arrecife lejano: lomas de roca azuladas y siluetas de algas.
    for (let x = 0; x < TILE_W; x += 2) {
      const y = 92 + Math.round(Math.sin((x / TILE_W) * Math.PI * 6) * 6 + Math.sin((x / TILE_W) * Math.PI * 14) * 3)
      fill(ctx, x, y, 2, GROUND_Y - y, '#2c7a86')
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * TILE_W
      const h = 22 + r() * 26
      wrap((ox) => {
        for (let y = 0; y < h; y += 2) fill(ctx, Math.round(x + ox + Math.sin(y * 0.25) * 2), GROUND_Y - 6 - y, 2, 2, '#246b6b')
      })
    }
    for (let i = 0; i < 12; i++) {
      const x = r() * TILE_W
      const y = 100 + r() * 10
      wrap((ox) => oval(ctx, x + ox, y, 5 + Math.round(r() * 5), 3, '#327f8a'))
    }
    return
  }
  if (place === 'amber_canyon') {
    // Mesetas de roca ocre con estratos.
    for (let i = 0; i < 4; i++) {
      const x = i * 120 + r() * 40
      const w = 70 + r() * 50
      const top = 70 + r() * 18
      wrap((ox) => {
        fill(ctx, x + ox, top, w, GROUND_Y - top, '#c2703d')
        fill(ctx, x + ox, top, w, 3, '#e59a5c')
        for (let y = top + 9; y < GROUND_Y; y += 8) fill(ctx, x + ox, y, w, 2, '#a65a2e')
        tri(ctx, x + ox - 10, GROUND_Y, x + ox, top + 6, x + ox, GROUND_Y, '#b8642f')
        tri(ctx, x + ox + w, top + 6, x + ox + w + 12, GROUND_Y, x + ox + w, GROUND_Y, '#b8642f')
      })
    }
    for (let x = 0; x < TILE_W; x += 6) fill(ctx, x, 104 + Math.round(Math.sin(x * 0.05) * 3), 6, 30, '#d08a4f')
    return
  }
  // Valle y parque: volcán lejano (solo en el valle), colinas y selva brumosa.
  if (place === 'fern_valley') {
    wrap((ox) => {
      tri(ctx, 250 + ox, 104, 310 + ox, 62, 370 + ox, 104, '#64748b')
      tri(ctx, 300 + ox, 66, 310 + ox, 62, 320 + ox, 66, '#94a3b8')
      fill(ctx, 304 + ox, 62, 12, 3, '#475569')
      oval(ctx, 312 + ox, 54, 6, 3, '#cbd5e1')
      oval(ctx, 320 + ox, 46, 7, 3, '#e2e8f0')
    })
  } else {
    wrap((ox) => {
      tri(ctx, 60 + ox, 104, 130 + ox, 70, 200 + ox, 104, '#8aa0b5')
      tri(ctx, 118 + ox, 76, 130 + ox, 70, 142 + ox, 76, '#f1f5f9')
    })
  }
  for (let x = 0; x < TILE_W; x += 2) {
    const y = 96 + Math.round(Math.sin((x / TILE_W) * Math.PI * 4) * 5 + Math.sin((x / TILE_W) * Math.PI * 10) * 2)
    fill(ctx, x, y, 2, GROUND_Y - y, place === 'park' ? '#7fae5c' : '#6e9e57')
  }
  for (let i = 0; i < 22; i++) {
    const x = r() * TILE_W
    const y = 100 + r() * 8
    wrap((ox) => oval(ctx, x + ox, y, 6 + Math.round(r() * 4), 4, place === 'park' ? '#5f9447' : '#4f8a3c'))
  }
}

// ---------------------------------------------------------------- plano medio

function treeFern(ctx: Ctx2D, x: number, base: number, h: number): void {
  ostroke(ctx, x, base, x + 1, base - h, 2, '#6b4f2a')
  const top = base - h
  for (const [dx, dy] of [[-9, 3], [9, 3], [-7, -2], [7, -2], [0, -4]] as const) {
    ostroke(ctx, x, top, x + dx, top + dy, 2, '#3f6212')
    stroke(ctx, x, top, x + dx, top + dy, 1, '#65a30d')
  }
}

function fern(ctx: Ctx2D, x: number, base: number, s: number): void {
  for (const dx of [-1, 0, 1] as const) otri(ctx, x + dx * s * 4, base, x + dx * s * 6 - 1, base - s * 8, x + dx * s * 4 + 3, base, dx === 0 ? '#4d7c0f' : '#3f6212')
}

function cycad(ctx: Ctx2D, x: number, base: number): void {
  ooval(ctx, x, base - 5, 3, 5, '#7c5a32')
  for (const dx of [-7, -4, 4, 7] as const) ostroke(ctx, x, base - 10, x + dx, base - 14 + Math.abs(dx) / 2, 2, '#4d7c0f')
}

function spire(ctx: Ctx2D, x: number, base: number, h: number, w: number): void {
  otri(ctx, x - w, base, x - 2, base - h, x + w, base, '#9a3412')
  tri(ctx, x - 2, base - h + 2, x, base - h, x + w - 2, base, '#c2410c')
  for (let y = base - h + 10; y < base - 2; y += 7) fill(ctx, x - w / 2, y, w, 1, '#7c2d12')
}

function boulder(ctx: Ctx2D, x: number, base: number, s: number, amber: boolean): void {
  ooval(ctx, x, base - s, s + 3, s, '#a8592a')
  oval(ctx, x - 2, base - s - 2, s - 1, s / 2, '#c97a45')
  if (amber) {
    ooval(ctx, x + 2, base - s + 1, 2, 2, '#f59e0b')
    px(ctx, x + 1, base - s, '#fef3c7')
  }
}

function broadTree(ctx: Ctx2D, x: number, base: number, h: number): void {
  ostroke(ctx, x, base, x, base - h + 8, 3, '#6b4f2a')
  ooval(ctx, x, base - h + 2, 10, 8, '#3f6212')
  oval(ctx, x - 3, base - h - 1, 5, 3, '#65a30d')
}

function kelp(ctx: Ctx2D, x: number, base: number, h: number, seed: number): void {
  for (let y = 0; y < h; y++) {
    const sx = Math.round(x + Math.sin(y * 0.18 + seed) * 3)
    fill(ctx, sx - 1, base - y, 3, 1, '#14532d')
    px(ctx, sx, base - y, '#3f8f3a')
    if (y % 6 === 3) {
      ooval(ctx, sx + (y % 12 === 3 ? 3 : -3), base - y, 2, 1, '#4d9e3f')
    }
  }
}

function branchCoral(ctx: Ctx2D, x: number, base: number, h: number, col: string, tip: string): void {
  ostroke(ctx, x, base, x, base - h, 2, col)
  ostroke(ctx, x, base - Math.round(h * 0.4), x - 5, base - h + 2, 2, col)
  ostroke(ctx, x, base - Math.round(h * 0.55), x + 5, base - h + 1, 2, col)
  px(ctx, x, base - h - 1, tip)
  px(ctx, x - 5, base - h + 1, tip)
  px(ctx, x + 5, base - h, tip)
}

function brainCoral(ctx: Ctx2D, x: number, base: number, s: number, col: string, line: string): void {
  ooval(ctx, x, base - s, s + 2, s, col, base)
  for (let i = -s; i <= s; i += 3) stroke(ctx, x + i, base - s - 1, x + i + 1, base - 1, 1, line)
}

function fanCoral(ctx: Ctx2D, x: number, base: number, s: number, col: string): void {
  otri(ctx, x, base, x - s, base - s * 2, x + s, base - s * 2, col)
  for (let i = -s + 2; i < s; i += 3) stroke(ctx, x, base - 1, x + i, base - s * 2 + 1, 1, '#be185d')
}

function mangrove(ctx: Ctx2D, x: number, base: number, h: number): void {
  // Raíces zancudas en arco y copa ancha con musgo colgante.
  for (const dx of [-12, -6, 6, 12] as const) {
    ostroke(ctx, x + dx, base, x + dx / 3, base - 12, 2, '#5b4630')
  }
  ostroke(ctx, x, base - 10, x, base - h + 6, 3, '#6b4f2a')
  ooval(ctx, x, base - h, 17, 9, '#2f5d3a')
  oval(ctx, x - 6, base - h - 2, 8, 4, '#4f8a4f')
  oval(ctx, x + 7, base - h + 1, 6, 3, '#4f8a4f')
  for (const dx of [-10, -2, 9] as const) fill(ctx, x + dx, base - h + 7, 1, 6 + (dx & 3), '#8fb38a')
}

function reeds(ctx: Ctx2D, x: number, base: number): void {
  for (let k = 0; k < 5; k++) {
    const h = 8 + ((k * 7) % 6)
    fill(ctx, x + k * 2, base - h, 1, h, k % 2 ? '#4d7c0f' : '#65a30d')
    if (k % 2 === 0) fill(ctx, x + k * 2, base - h - 3, 1, 3, '#7c5a32')
  }
}

function conifer(ctx: Ctx2D, x: number, base: number, h: number): void {
  fill(ctx, x - 1, base - 6, 3, 6, '#5b4630')
  const tiers = 4
  for (let k = 0; k < tiers; k++) {
    const ty = base - 4 - (k * (h - 6)) / tiers
    const w = 12 - k * 2.5
    otri(ctx, x - w, ty, x, ty - (h - 6) / tiers - 6, x + w, ty, '#1f4d3a')
    tri(ctx, x - w + 3, ty - 2, x, ty - (h - 6) / tiers - 4, x - 1, ty - 2, '#2f6b4f')
    fill(ctx, Math.round(x - w + 2), Math.round(ty - 2), Math.round(w), 1, '#f1f5f9')
  }
  fill(ctx, x - 1, base - h - 1, 2, 2, '#f8fafc')
}

function basalt(ctx: Ctx2D, x: number, base: number, h: number, w: number): void {
  ooval(ctx, x, base - h / 2, w, h / 2, '#292524', base)
  fill(ctx, x - w + 3, base - h + 4, 2, h - 6, '#44403c')
  for (let k = 0; k < 2; k++) stroke(ctx, x - 2 + k * 4, base - h + 6, x - 4 + k * 6, base - 2, 1, '#f97316')
}

function deadTree(ctx: Ctx2D, x: number, base: number, h: number): void {
  ostroke(ctx, x, base, x, base - h, 2, '#3f3a3a')
  ostroke(ctx, x, base - h * 0.6, x - 7, base - h * 0.85, 1, '#3f3a3a')
  ostroke(ctx, x, base - h * 0.75, x + 6, base - h + 2, 1, '#3f3a3a')
}

function drawMid(ctx: Ctx2D, place: Place, r: () => number): void {
  const base = GROUND_Y - 4
  if (place === 'tar_marsh') {
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 96 + r() * 30
      const h = 38 + r() * 18
      wrap((ox) => mangrove(ctx, x + ox, base + 2, h))
    }
    for (let i = 0; i < 9; i++) {
      const x = r() * TILE_W
      wrap((ox) => reeds(ctx, x + ox, base + 3))
    }
    return
  }
  if (place === 'frost_plateau') {
    for (let i = 0; i < 9; i++) {
      const x = 20 + i * 54 + r() * 24
      const h = 34 + r() * 26
      wrap((ox) => conifer(ctx, x + ox, base + 2, h))
    }
    for (let i = 0; i < 6; i++) {
      const x = r() * TILE_W
      wrap((ox) => {
        ooval(ctx, x + ox, base + 1, 8, 3, '#e2e8f0')
        oval(ctx, x + ox - 2, base, 4, 1, '#ffffff')
      })
    }
    return
  }
  if (place === 'ash_peaks') {
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 96 + r() * 30
      const h = 22 + r() * 20
      wrap((ox) => basalt(ctx, x + ox, base + 2, h, 8 + r() * 6))
    }
    for (let i = 0; i < 4; i++) {
      const x = r() * TILE_W
      const h = 24 + r() * 14
      wrap((ox) => deadTree(ctx, x + ox, base + 2, h))
    }
    return
  }
  if (place === 'coral_lagoon') {
    for (let i = 0; i < 7; i++) {
      const x = 20 + i * 68 + r() * 30
      const h = 30 + r() * 34
      const seed = r() * 6
      wrap((ox) => kelp(ctx, x + ox, base + 2, h, seed))
    }
    const CORALS = ['#f472b6', '#fb923c', '#facc15', '#a78bfa', '#f87171'] as const
    for (let i = 0; i < 14; i++) {
      const x = r() * TILE_W
      const kind = i % 3
      const col = CORALS[Math.floor(r() * CORALS.length)] ?? '#f472b6'
      const s = 3 + Math.round(r() * 3)
      wrap((ox) => {
        if (kind === 0) branchCoral(ctx, x + ox, base + 3, 8 + s * 2, col, '#fde68a')
        else if (kind === 1) brainCoral(ctx, x + ox, base + 3, s, col, '#9d174d')
        else fanCoral(ctx, x + ox, base + 3, s + 1, col)
      })
    }
    for (let i = 0; i < 5; i++) {
      const x = r() * TILE_W
      const s = 3 + Math.round(r() * 3)
      wrap((ox) => {
        ooval(ctx, x + ox, base + 2 - s, s + 4, s, '#64748b')
        oval(ctx, x + ox - 2, base - s, s, Math.max(1, s / 2), '#94a3b8')
      })
    }
    return
  }
  if (place === 'amber_canyon') {
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 96 + r() * 30
      const h = 34 + r() * 24
      wrap((ox) => spire(ctx, x + ox, base, h, 10 + r() * 6))
    }
    for (let i = 0; i < 7; i++) {
      const x = r() * TILE_W
      const s = 3 + Math.round(r() * 3)
      const amber = r() < 0.4
      wrap((ox) => boulder(ctx, x + ox, base + 2, s, amber))
    }
    return
  }
  if (place === 'fern_valley') {
    for (let i = 0; i < 6; i++) {
      const x = 30 + i * 80 + r() * 30
      const h = 34 + r() * 26
      wrap((ox) => treeFern(ctx, x + ox, base, h))
    }
    for (let i = 0; i < 10; i++) {
      const x = r() * TILE_W
      const s = 1 + Math.round(r())
      wrap((ox) => (i % 3 === 0 ? cycad(ctx, x + ox, base + 2) : fern(ctx, x + ox, base + 2, s)))
    }
    return
  }
  // Parque: arboleda cuidada al fondo (los edificios los dibuja ParkRenderer).
  for (let i = 0; i < 7; i++) {
    const x = 20 + i * 70 + r() * 20
    const h = 26 + r() * 12
    wrap((ox) => broadTree(ctx, x + ox, base - 6, h))
  }
}

// ---------------------------------------------------------------- suelo

function drawGround(ctx: Ctx2D, place: Place, r: () => number): void {
  const top = GROUND_Y - 4
  if (place === 'tar_marsh') {
    // Barro oscuro con charcas que reflejan el cielo y nenúfares.
    fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#3f3524')
    fill(ctx, 0, top, TILE_W, 4, '#4d6b2e')
    for (let x = 0; x < TILE_W; x += 3) fill(ctx, x, top - 1 - (x % 2), 1, 1 + (x % 2), '#5f8a35')
    for (let i = 0; i < 5; i++) {
      const x = r() * TILE_W
      const w = 18 + r() * 22
      wrap((ox) => {
        ooval(ctx, x + ox, GROUND_Y + 9, w, 3, '#4f8f86', undefined, '#2a2318')
        fill(ctx, Math.round(x + ox - w / 2), GROUND_Y + 8, Math.round(w / 2), 1, '#a7d3c6')
        oval(ctx, x + ox + w / 3, GROUND_Y + 9, 2, 1, '#4d7c0f')
      })
    }
    return
  }
  if (place === 'frost_plateau') {
    // Hierba escarchada con placas de nieve y hielo.
    fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#4a4036')
    fill(ctx, 0, top, TILE_W, 5, '#6b8f71')
    for (let x = 0; x < TILE_W; x += 3) fill(ctx, x, top - 1, 1, 1 + (x % 3 === 0 ? 1 : 0), '#cfe3d6')
    for (let i = 0; i < 9; i++) {
      const x = r() * TILE_W
      const w = 10 + r() * 18
      wrap((ox) => {
        fill(ctx, Math.round(x + ox), top, Math.round(w), 3, '#f1f5f9')
        fill(ctx, Math.round(x + ox) + 2, top + 3, Math.round(w) - 4, 1, '#cbd5e1')
      })
    }
    // (L3·45) Sendero nevado por donde camina el equipo: aquí quedan las huellas.
    fill(ctx, 0, GROUND_Y, TILE_W, 7, '#e8eef6')
    fill(ctx, 0, GROUND_Y, TILE_W, 1, '#ffffff')
    for (let x = 0; x < TILE_W; x += 2) {
      const h = (x * 7) % 16 < 6 ? 2 : (x * 5) % 12 < 5 ? 1 : 0
      fill(ctx, x, GROUND_Y + 7, 2, h, '#e8eef6')
      fill(ctx, x, GROUND_Y + 7 + h, 2, 1, '#b8c6d9')
    }
    for (let i = 0; i < 4; i++) {
      const x = Math.round(r() * TILE_W)
      wrap((ox) => fill(ctx, x + ox, GROUND_Y + 11, 14, 2, '#bae6fd'))
    }
    return
  }
  if (place === 'ash_peaks') {
    // Ceniza oscura con grietas de lava y brasas.
    fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#2b2527')
    fill(ctx, 0, top, TILE_W, 3, '#57534e')
    for (let i = 0; i < 8; i++) {
      const x = r() * TILE_W
      const w = 10 + r() * 20
      wrap((ox) => {
        stroke(ctx, x + ox, GROUND_Y + 4, x + ox + w, GROUND_Y + 6 + (i % 3), 1, '#f97316')
        px(ctx, Math.round(x + ox + w / 2), GROUND_Y + 5, '#fde047')
      })
    }
    for (let i = 0; i < 30; i++) px(ctx, Math.round(r() * TILE_W), GROUND_Y + Math.round(r() * 14), r() < 0.2 ? '#ea580c' : '#1c1917')
    return
  }
  if (place === 'coral_lagoon') {
    // Arena con ondas, conchas y alguna estrella de mar.
    fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#e7d3a1')
    fill(ctx, 0, top, TILE_W, 2, '#f5e6bd')
    fill(ctx, 0, GROUND_Y + 7, TILE_W, GAME_HEIGHT, '#cdb47e')
    for (let x = 0; x < TILE_W; x += 2) px(ctx, x, GROUND_Y + 2 + Math.round(Math.sin(x * 0.2) * 1.2), '#cdb47e')
    for (let x = 0; x < TILE_W; x += 2) px(ctx, x, GROUND_Y + 9 + Math.round(Math.sin(x * 0.17 + 2) * 1.2), '#b89c66')
    for (let i = 0; i < 10; i++) {
      const x = Math.round(r() * TILE_W)
      const y = GROUND_Y + 3 + Math.round(r() * 9)
      if (i % 4 === 0) {
        fill(ctx, x - 2, y, 5, 1, '#f97316')
        fill(ctx, x, y - 2, 1, 5, '#f97316')
      } else {
        px(ctx, x, y, '#fff7ed')
        px(ctx, x + 1, y, '#fda4af')
      }
    }
    return
  }
  if (place === 'amber_canyon') {
    fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#b45309')
    fill(ctx, 0, top, TILE_W, 2, '#d97706')
    fill(ctx, 0, GROUND_Y + 6, TILE_W, GAME_HEIGHT, '#92400e')
    for (let i = 0; i < 40; i++) {
      const x = Math.round(r() * TILE_W)
      const y = GROUND_Y + Math.round(r() * 14)
      px(ctx, x, y, r() < 0.2 ? '#f59e0b' : '#78350f')
    }
    return
  }
  const grass = place === 'park' ? '#65a30d' : '#4d7c0f'
  fill(ctx, 0, top, TILE_W, GAME_HEIGHT - top, '#5b3a1e')
  fill(ctx, 0, top, TILE_W, 6, grass)
  for (let x = 0; x < TILE_W; x += 3) {
    const h = 1 + Math.round(r() * 3)
    fill(ctx, x, top - h, 1, h, place === 'park' ? '#84cc16' : '#65a30d')
  }
  if (place === 'park') {
    // Camino de grava por donde pasean los dinosaurios (franja clara).
    fill(ctx, 0, GROUND_Y + 2, TILE_W, 8, '#cbbf9f')
    for (let i = 0; i < 50; i++) px(ctx, Math.round(r() * TILE_W), GROUND_Y + 3 + Math.round(r() * 6), '#a8a08a')
  } else {
    for (let i = 0; i < 30; i++) px(ctx, Math.round(r() * TILE_W), GROUND_Y + 4 + Math.round(r() * 10), '#3f2a16')
  }
}

// ---------------------------------------------------------------- horizonte del parque

/**
 * (F3·28) Horizonte del santuario en 6 etapas, a escala lejana sobre las colinas:
 * 1 tiendas · 2 cabañas de madera · 3 postes eléctricos y focos · 4 cúpula del centro de visitantes ·
 * 5 torre de observación y monorraíl · 6 santuario completo con helipuerto y laguna.
 * De noche y al atardecer las ventanas y los focos se encienden (F3·25).
 */
function drawHorizon(ctx: Ctx2D, level: number, lit: boolean): void {
  const base = 100
  const win = lit ? '#fde68a' : '#7dd3fc'
  wrap((ox) => {
    // 1: campamento de tiendas.
    for (const tx of [40, 58, 300]) {
      otri(ctx, tx + ox - 7, base, tx + ox, base - 9, tx + ox + 7, base, '#e2c48a')
      fill(ctx, tx + ox - 1, base - 4, 2, 4, '#5b4630')
    }
    if (lit) fill(ctx, 49 + ox, base - 2, 2, 2, '#fb923c')
    if (level >= 2) {
      // 2: cabañas de madera y empalizada.
      for (const cx of [90, 330]) {
        fill(ctx, cx + ox - 9, base - 9, 18, 9, '#8b6a43')
        otri(ctx, cx + ox - 11, base - 9, cx + ox, base - 16, cx + ox + 11, base - 9, '#6b4f2a')
        fill(ctx, cx + ox - 2, base - 6, 4, 4, win)
      }
      for (let x = 110; x < 170; x += 4) fill(ctx, x + ox, base - 6, 2, 6, '#7c5a3a')
    }
    if (level >= 3) {
      // 3: tendido eléctrico con focos.
      for (const px0 of [180, 230, 280, 420, 460]) {
        fill(ctx, px0 + ox, base - 22, 1, 22, '#475569')
        fill(ctx, px0 + ox - 3, base - 22, 7, 1, '#475569')
        fill(ctx, px0 + ox - 1, base - 24, 3, 2, lit ? '#fef08a' : '#94a3b8')
      }
      for (let x = 180; x < 280; x += 2) px(ctx, x + ox, base - 20 + Math.round(Math.sin(((x - 180) / 50) * Math.PI) * 2), '#334155')
    }
    if (level >= 4) {
      // 4: cúpula de cristal del centro de visitantes.
      ooval(ctx, 205 + ox, base - 2, 22, 16, '#bae6fd', base - 2)
      fill(ctx, 183 + ox, base - 3, 44, 3, '#e2e8f0')
      for (const dx of [-12, -4, 4, 12] as const) fill(ctx, 205 + ox + dx, base - 14 + Math.abs(dx) / 2, 1, 12 - Math.abs(dx) / 2, '#64748b')
      if (lit) for (const dx of [-14, -6, 2, 10] as const) fill(ctx, 205 + ox + dx, base - 7, 3, 3, '#fde68a')
    }
    if (level >= 5) {
      // 5: torre de observación y vía del monorraíl.
      fill(ctx, 254 + ox, base - 40, 4, 40, '#94a3b8')
      ooval(ctx, 256 + ox, base - 42, 9, 4, '#e2e8f0')
      fill(ctx, 249 + ox, base - 43, 14, 2, win)
      fill(ctx, 255 + ox, base - 52, 1, 6, '#64748b')
      px(ctx, 255 + ox, base - 53, '#ef4444')
      // Viga elevada del monorraíl (L3·19): pasa por encima de recintos, puestos y museo.
      for (let x = 10; x < TILE_W; x += 60) {
        fill(ctx, x + ox, base - 47, 2, 47, '#94a3b8')
        fill(ctx, x + ox + 2, base - 47, 1, 47, '#64748b')
        fill(ctx, x + ox - 3, base - 48, 9, 2, '#94a3b8')
        px(ctx, x + ox - 2, base - 46, '#94a3b8')
        px(ctx, x + ox + 4, base - 46, '#94a3b8')
      }
      fill(ctx, 0 + ox, base - 51, TILE_W, 3, '#cbd5e1')
      fill(ctx, 0 + ox, base - 51, TILE_W, 1, '#f1f5f9')
      fill(ctx, 0 + ox, base - 48, TILE_W, 1, '#64748b')
    }
    if (level >= 6) {
      // 6: helipuerto, laguna del santuario y gran arco de entrada.
      ooval(ctx, 395 + ox, base - 1, 14, 3, '#64748b')
      fill(ctx, 393 + ox, base - 2, 4, 1, '#f8fafc')
      ooval(ctx, 140 + ox, base + 1, 26, 4, '#38bdf8', base + 3)
      fill(ctx, 124 + ox, base - 1, 12, 1, '#e0f2fe')
      fill(ctx, 350 + ox, base - 20, 3, 20, '#b45309')
      fill(ctx, 371 + ox, base - 20, 3, 20, '#b45309')
      fill(ctx, 348 + ox, base - 22, 28, 3, '#f59e0b')
      ooval(ctx, 362 + ox, base - 26, 3, 3, '#fbbf24')
    }
  })
}

/** Luces del horizonte, pintadas después del tinte nocturno para que brillen. */
function horizonLights(ctx: Ctx2D, level: number): void {
  const base = 100
  const glow = (x: number, y: number, w: number, h: number): void => {
    ctx.save()
    ctx.globalAlpha = 0.35
    fill(ctx, x - 1, y - 1, w + 2, h + 2, '#fde68a')
    ctx.restore()
    fill(ctx, x, y, w, h, '#fde68a')
  }
  wrap((ox) => {
    fill(ctx, 49 + ox, base - 2, 2, 2, '#fb923c')
    if (level >= 2) for (const cx of [90, 330]) glow(cx + ox - 2, base - 6, 4, 4)
    if (level >= 3) for (const px0 of [180, 230, 280, 420, 460]) glow(px0 + ox - 1, base - 24, 3, 2)
    if (level >= 4) for (const dx of [-14, -6, 2, 10] as const) glow(205 + ox + dx, base - 7, 3, 3)
    if (level >= 5) {
      glow(249 + ox, base - 43, 14, 2)
      px(ctx, 255 + ox, base - 53, '#ef4444')
    }
    if (level >= 6) fill(ctx, 393 + ox, base - 2, 4, 1, '#f8fafc')
  })
}

// ---------------------------------------------------------------- primer plano

/**
 * (F3·24) Plano cercano: matas oscuras y bajas (≤ 14 px) en el borde inferior, con huecos amplios para
 * no tapar al equipo. Va por delante de los personajes y se desplaza más rápido que el suelo.
 */
function drawNear(ctx: Ctx2D, place: Place, r: () => number): void {
  const b = GAME_HEIGHT + 1
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 96 + r() * 40
    const s = 0.8 + r() * 0.5
    wrap((ox) => {
      const cx = x + ox
      switch (place) {
        case 'fern_valley':
        case 'park':
          for (const dx of [-8, -3, 2, 7] as const) otri(ctx, cx + dx, b, cx + dx * 1.6, b - 12 * s, cx + dx + 3, b, '#1f3d10')
          if (place === 'park') { fill(ctx, cx - 4, b - 9, 2, 2, '#f472b6'); fill(ctx, cx + 5, b - 8, 2, 2, '#facc15') }
          break
        case 'amber_canyon':
          ooval(ctx, cx, b - 4, 10 * s, 5, '#5a2a12')
          oval(ctx, cx - 3, b - 6, 4, 2, '#7c3a18')
          break
        case 'tar_marsh':
          for (let k = 0; k < 6; k++) fill(ctx, Math.round(cx + k * 3 - 8), Math.round(b - 8 - (k % 3) * 3 * s), 1, 14, '#1f3a1a')
          fill(ctx, Math.round(cx - 2), Math.round(b - 14 * s), 1, 4, '#4a3420')
          break
        case 'frost_plateau':
          otri(ctx, cx - 6, b, cx, b - 13 * s, cx + 6, b, '#173b2c')
          fill(ctx, cx - 3, Math.round(b - 8 * s), 6, 1, '#e2e8f0')
          ooval(ctx, cx + 12, b - 2, 7, 3, '#dbe4ee')
          break
        case 'coral_lagoon':
          ostroke(ctx, cx, b, cx - 3, b - 11 * s, 2, '#7a1f4d')
          ostroke(ctx, cx, b - 5, cx + 4, b - 10 * s, 2, '#7a1f4d')
          ooval(ctx, cx + 10, b - 3, 5, 3, '#4a2a6a')
          break
        case 'ash_peaks':
          ooval(ctx, cx, b - 4, 9 * s, 5, '#1c1917')
          px(ctx, Math.round(cx - 2), b - 5, '#f97316')
          px(ctx, Math.round(cx + 3), b - 3, '#fde047')
          break
      }
    })
  }
}

// ---------------------------------------------------------------- horneado

function fadeTop(c: HTMLCanvasElement): void {
  const ctx = ctx2d(c)
  // destination-in conserva solo lo cubierto: el degradado va de alfa 0 (arriba) a 1 en 24 px y
  // sigue opaco hasta abajo, así el resto del escenario queda intacto.
  const g = ctx.createLinearGradient(0, 0, 0, SKY_FADE)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = g
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.restore()
}

const SEED: Readonly<Record<Place, number>> = { fern_valley: 11, amber_canyon: 23, tar_marsh: 61, frost_plateau: 71, coral_lagoon: 53, ash_peaks: 83, geothermal_rift: 97, park: 37 }

export function bakeScene(place: Place, phase: DayPhase, parkLevel = 1): SceneTiles {
  // (L3·27) La Sima Geotérmica es subterránea: su propia caverna, sin cielo ni tinte de fase.
  if (place === 'geothermal_rift') return bakeRift(SEED[place])
  // Cielo con degradado de la fase (y estrellas de noche).
  const far = createCanvas(TILE_W, GAME_HEIGHT)
  const fctx = ctx2d(far)
  const water = place === 'coral_lagoon'
  const [top, bottom] = water ? WATER[phase] : (SKY_OF[place] ?? SKY)[phase]
  const g = fctx.createLinearGradient(0, 0, 0, GROUND_Y)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  fctx.fillStyle = g
  fctx.fillRect(0, 0, TILE_W, GROUND_Y)
  const sr = rngOf(SEED[place] + 5)
  if (water) {
    // Superficie ondulada (justo bajo el desvanecido) y rayos de luz diagonales.
    for (let x = 0; x < TILE_W; x++) {
      const y = 27 + Math.round(Math.sin((x / TILE_W) * Math.PI * 12) * 1.5)
      px(fctx, x, y, phase === 'night' ? '#93c5fd' : '#ecfeff')
      if (x % 3 === 0) px(fctx, x, y + 1, phase === 'night' ? '#60a5fa' : '#a5f3fc')
    }
    if (phase !== 'night') {
      fctx.save()
      fctx.globalAlpha = phase === 'day' ? 0.12 : 0.08
      fctx.fillStyle = '#f0fdfa'
      for (let i = 0; i < 6; i++) {
        const x = 30 + i * 80 + sr() * 30
        const w = 8 + sr() * 10
        for (const ox of [0, -TILE_W]) {
          fctx.beginPath()
          fctx.moveTo(x + ox, 28)
          fctx.lineTo(x + ox + w, 28)
          fctx.lineTo(x + ox + w + 30, GROUND_Y)
          fctx.lineTo(x + ox + 24, GROUND_Y)
          fctx.closePath()
          fctx.fill()
        }
      }
      fctx.restore()
    }
  }
  if (!water && phase === 'night') for (let i = 0; i < 40; i++) px(fctx, Math.round(sr() * TILE_W), 24 + Math.round(sr() * 60), sr() < 0.3 ? '#fef9c3' : '#cbd5e1')
  if (!water && phase === 'day') for (let i = 0; i < 3; i++) {
    const x = 60 + i * 160 + sr() * 40
    const y = 34 + sr() * 18
    oval(fctx, x, y, 14, 3, '#f8fafc')
    oval(fctx, x + 6, y - 3, 7, 3, '#ffffff')
  }
  const hills = createCanvas(TILE_W, GAME_HEIGHT)
  drawFar(ctx2d(hills), place, rngOf(SEED[place]))
  if (place === 'park') drawHorizon(ctx2d(hills), parkLevel, phase === 'night' || phase === 'dusk')
  toonPass(hills, 'far')
  tint(hills, phase)
  if (place === 'park' && (phase === 'night' || phase === 'dusk')) horizonLights(ctx2d(hills), parkLevel)
  fctx.drawImage(hills, 0, 0)
  fadeTop(far)

  const mid = createCanvas(TILE_W, GAME_HEIGHT)
  drawMid(ctx2d(mid), place, rngOf(SEED[place] + 1))
  toonPass(mid, 'mid')
  tint(mid, phase)

  const ground = createCanvas(TILE_W, GAME_HEIGHT)
  drawGround(ctx2d(ground), place, rngOf(SEED[place] + 2))
  toonPass(ground, 'mid')
  tint(ground, phase)

  const near = createCanvas(TILE_W, GAME_HEIGHT)
  drawNear(ctx2d(near), place, rngOf(SEED[place] + 3))
  tint(near, phase === 'day' ? 'dusk' : phase)
  return { far, mid, ground, near }
}
