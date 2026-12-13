import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { fill, ooval, ostroke, otri, oval, stroke, tri } from '../sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from '../sprites/pixelArt'
import { toonPass } from './toonPass'

/**
 * Escenarios procedurales de 3 planos (lejano, medio, suelo) por lugar y fase del día. Se hornean
 * una vez por combinación (tile de 480 px que se repite sin costuras) con la pasada de contorno; por
 * frame solo se hace drawImage. Todo vive dentro de la franja de 140 px y el cielo se desvanece a
 * alfa 0 en sus 24 px superiores.
 */
export type Place = 'fern_valley' | 'amber_canyon' | 'coral_lagoon' | 'park'
export const TILE_W = 480

export interface SceneTiles {
  far: HTMLCanvasElement
  mid: HTMLCanvasElement
  ground: HTMLCanvasElement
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
  day: ['#5eead4', '#0e7490'],
  dusk: ['#a78bfa', '#134e4a'],
  night: ['#1e3a8a', '#042f2e'],
}

const SKY: Readonly<Record<DayPhase, readonly [string, string]>> = {
  day: ['#7dd3fc', '#e0f2fe'],
  dusk: ['#6d28d9', '#fdba74'],
  night: ['#0b1026', '#1e3a8a'],
}

/** Tinte que se aplica (source-atop) sobre montes y decorados para la fase. */
const TINT: Readonly<Record<DayPhase, { color: string; alpha: number } | null>> = {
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

function drawMid(ctx: Ctx2D, place: Place, r: () => number): void {
  const base = GROUND_Y - 4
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

const SEED: Readonly<Record<Place, number>> = { fern_valley: 11, amber_canyon: 23, coral_lagoon: 53, park: 37 }

export function bakeScene(place: Place, phase: DayPhase): SceneTiles {
  // Cielo con degradado de la fase (y estrellas de noche).
  const far = createCanvas(TILE_W, GAME_HEIGHT)
  const fctx = ctx2d(far)
  const water = place === 'coral_lagoon'
  const [top, bottom] = water ? WATER[phase] : SKY[phase]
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
  toonPass(hills, 'far')
  tint(hills, phase)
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
  return { far, mid, ground }
}
