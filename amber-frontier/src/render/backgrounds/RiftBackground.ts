import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../../game/config'
import { fill, ooval, ostroke, otri, oval, stroke, tri } from '../sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from '../sprites/pixelArt'
import { toonPass } from './toonPass'

/**
 * (L3·27) Sima Geotérmica: caverna subterránea en 4 planos de parallax, horneada una vez.
 *  - lejano: pared del fondo con estalactitas, cascadas de magma lejanas y un lago de lava tenue;
 *  - medio: columnas de roca y hongos gigantes bioluminiscentes (a escala: un hongo grande llega a la
 *    cadera de un dinosaurio mediano, ~30 px; las columnas superan a los saurópodos);
 *  - suelo: basalto con ríos de magma suave que corren entre las losas;
 *  - cercano: matas de hongos luminosos (≤ 14 px) por delante del equipo.
 * Bajo tierra no hay cielo ni fase del día: la luz la ponen el magma y los hongos, que se pintan
 * después del contorno toon para que brillen sin borde.
 */

export interface RiftTiles {
  far: HTMLCanvasElement
  mid: HTMLCanvasElement
  ground: HTMLCanvasElement
  near: HTMLCanvasElement
}

const W = 480
const MAGMA = '#f97316'
const MAGMA_HOT = '#fde047'
const MAGMA_DEEP = '#c2410c'
const CYAN = '#22d3ee'
const CYAN_D = '#0e7490'
const VIOLET = '#a78bfa'
const VIOLET_D = '#6d28d9'
const STEM = '#ddd6fe'
const STEM_D = '#a79fc4'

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

function wrap(fn: (ox: number) => void): void {
  fn(0)
  fn(-W)
  fn(W)
}

/** Halo suave (3 capas) para luz de magma u hongo; se pinta tras el contorno. */
function halo(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, c: string, a: number): void {
  ctx.save()
  for (let k = 3; k >= 1; k--) {
    ctx.globalAlpha = a * (0.45 / k)
    oval(ctx, x, y, rx * (0.6 + k * 0.35), ry * (0.6 + k * 0.35), c)
  }
  ctx.restore()
}

// ---------------------------------------------------------------- plano lejano

interface Fall { x: number; top: number; w: number }

function drawFarRock(ctx: Ctx2D, r: () => number, falls: Fall[]): void {
  // Pared del fondo: degradado frío arriba que se calienta hacia el lago de lava.
  const g = ctx.createLinearGradient(0, 0, 0, GROUND_Y)
  g.addColorStop(0, '#0d0a16')
  g.addColorStop(0.55, '#1f1630')
  g.addColorStop(0.85, '#3a1f2c')
  g.addColorStop(1, '#5a2a22')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, GROUND_Y)
  // Estratos de roca lejanos (bandas horizontales irregulares).
  for (let band = 0; band < 4; band++) {
    const y0 = 34 + band * 16
    const col = band % 2 === 0 ? '#251b36' : '#2c2140'
    for (let x = 0; x < W; x += 2) {
      const y = y0 + Math.round(Math.sin((x / W) * Math.PI * (4 + band * 2) + band) * 3)
      fill(ctx, x, y, 2, 2, col)
    }
  }
  // Cascadas de magma lejanas que bajan por la pared hasta el lago.
  for (let i = 0; i < 3; i++) {
    const x = 70 + i * 160 + Math.round(r() * 40)
    const top = 40 + Math.round(r() * 18)
    const w = 3 + Math.round(r() * 2)
    falls.push({ x, top, w })
    wrap((ox) => {
      // Saliente de roca de donde nace la cascada.
      ooval(ctx, x + ox, top, 11, 4, '#1a1326')
      fill(ctx, x + ox - Math.floor(w / 2), top + 2, w, 104 - top, MAGMA_DEEP)
      fill(ctx, x + ox - Math.floor(w / 2) + 1, top + 2, Math.max(1, w - 2), 104 - top, MAGMA)
    })
  }
  // Siluetas de estalagmitas lejanas sobre el lago.
  for (let i = 0; i < 14; i++) {
    const x = r() * W
    const h = 14 + r() * 26
    const w = 5 + r() * 6
    wrap((ox) => tri(ctx, x + ox - w, 108, x + ox, 108 - h, x + ox + w, 108, '#1b1427'))
  }
  // Lago de lava lejano con oleaje de luz.
  fill(ctx, 0, 104, W, 6, MAGMA_DEEP)
  for (let x = 0; x < W; x += 5) fill(ctx, x, 104 + (x % 3), 3, 1, MAGMA)
  // Orilla de basalto frente al lago (la línea de colinas de este bioma).
  for (let x = 0; x < W; x += 2) {
    const y = 108 + Math.round(Math.sin((x / W) * Math.PI * 6) * 2 + Math.sin((x / W) * Math.PI * 17) * 1)
    fill(ctx, x, y, 2, GROUND_Y - y, '#241a30')
  }
  // Estalactitas del techo (la franja superior se desvanece; las puntas cuelgan dentro).
  for (let i = 0; i < 26; i++) {
    const x = r() * W
    const h = 16 + r() * 30
    const w = 3 + r() * 5
    wrap((ox) => {
      tri(ctx, x + ox - w, 0, x + ox, h, x + ox + w, 0, '#140f1f')
      fill(ctx, Math.round(x + ox - 1), 0, 1, Math.round(h * 0.6), '#2a2040')
    })
  }
}

function farGlow(ctx: Ctx2D, r: () => number, falls: readonly Fall[]): void {
  for (const f of falls) {
    wrap((ox) => {
      halo(ctx, f.x + ox, 74, 8, 36, MAGMA, 0.5)
      halo(ctx, f.x + ox, 106, 18, 5, MAGMA_HOT, 0.6)
      fill(ctx, f.x + ox, f.top + 4, 1, 100 - f.top, MAGMA_HOT)
    })
  }
  // Resplandor del lago sobre la pared.
  ctx.save()
  const g = ctx.createLinearGradient(0, 78, 0, 110)
  g.addColorStop(0, 'rgba(249,115,22,0)')
  g.addColorStop(1, 'rgba(249,115,22,0.28)')
  ctx.fillStyle = g
  ctx.fillRect(0, 78, W, 32)
  ctx.restore()
  // Hongos y gusanos luminosos diminutos en la pared lejana.
  for (let i = 0; i < 40; i++) {
    const x = Math.round(r() * W)
    const y = 30 + Math.round(r() * 70)
    const c = r() < 0.6 ? CYAN : VIOLET
    ctx.save()
    ctx.globalAlpha = 0.3
    fill(ctx, x - 1, y - 1, 3, 3, c)
    ctx.restore()
    px(ctx, x, y, c)
  }
}

// ---------------------------------------------------------------- plano medio

function column(ctx: Ctx2D, x: number, base: number, w: number, r: () => number): void {
  // Columna (estalactita y estalagmita unidas) con cintura estrecha y vetas.
  const waist = Math.max(4, Math.round(w * 0.55))
  const mid = 52 + Math.round(r() * 14)
  tri(ctx, x - w, 0, x + w, 0, x, mid + 6, '#2a2238')
  tri(ctx, x - w - 3, base, x + w + 3, base, x, mid - 6, '#2a2238')
  fill(ctx, x - waist / 2, mid - 10, waist, 20, '#2a2238')
  // Luz cálida del magma en el lado izquierdo y vetas claras.
  stroke(ctx, x - w + 2, base - 2, x - waist / 2 + 1, mid, 1, '#4a3a58')
  stroke(ctx, x - w + 1, 2, x - waist / 2 + 1, mid, 1, '#3d3150')
  for (let k = 0; k < 3; k++) {
    const yy = mid + 14 + k * 14
    stroke(ctx, x - 2, yy, x + 3, yy + 5, 1, '#1a1424')
  }
}

interface Cap { x: number; y: number; rx: number; color: string }

function mushroom(ctx: Ctx2D, x: number, base: number, h: number, violet: boolean, caps: Cap[]): void {
  const rx = Math.max(4, Math.round(h * 0.42))
  const ry = Math.max(3, Math.round(h * 0.22))
  // Tallo curvo y pálido con anillo.
  ostroke(ctx, x, base, x + Math.round(h * 0.08), base - h + ry, Math.max(2, Math.round(h / 9)), STEM)
  fill(ctx, x - 1, base - Math.round(h * 0.45), Math.max(3, Math.round(h / 7)), 1, STEM_D)
  // Sombrero bioluminiscente con láminas y lunares.
  const cx = x + Math.round(h * 0.08)
  const cy = base - h + ry
  ooval(ctx, cx, cy, rx, ry, violet ? VIOLET_D : CYAN_D, cy + 1)
  oval(ctx, cx, cy - 1, rx - 2, ry - 2, violet ? VIOLET : CYAN, cy)
  fill(ctx, cx - rx + 2, cy + 1, rx * 2 - 4, 1, violet ? '#4c1d95' : '#164e63')
  for (let k = -1; k <= 1; k++) px(ctx, cx + k * Math.round(rx / 2), cy - Math.round(ry / 2), '#f0fdff')
  caps.push({ x: cx, y: cy, rx, color: violet ? VIOLET : CYAN })
}

function drawMidRock(ctx: Ctx2D, r: () => number, caps: Cap[]): void {
  const base = GROUND_Y - 4
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 120 + r() * 40
    const w = 11 + r() * 8
    wrap((ox) => column(ctx, x + ox, base + 2, w, rngOf(i * 13 + 7)))
  }
  // Racimos de hongos gigantes: 2–3 por racimo, alturas a escala (14–34 px).
  for (let i = 0; i < 6; i++) {
    const x = 20 + i * 80 + r() * 30
    const n = 2 + Math.round(r())
    const violet = r() < 0.4
    const hs: number[] = []
    for (let k = 0; k < n; k++) hs.push(14 + Math.round(r() * 20))
    wrap((ox) => {
      for (let k = 0; k < n; k++) mushroom(ctx, x + ox + k * 9 - 6, base + 2, hs[k] ?? 16, violet !== (k === 1), ox === 0 ? caps : [])
    })
  }
  // Hilos de gusanos luminosos colgando del techo.
  for (let i = 0; i < 10; i++) {
    const x = r() * W
    const len = 10 + r() * 24
    wrap((ox) => fill(ctx, Math.round(x + ox), 20, 1, Math.round(len), '#3d3456'))
  }
}

function midGlow(ctx: Ctx2D, r: () => number, caps: readonly Cap[]): void {
  for (const c of caps) {
    wrap((ox) => {
      halo(ctx, c.x + ox, c.y, c.rx + 4, c.rx * 0.8, c.color, 0.55)
      // Esporas flotando sobre el sombrero.
      px(ctx, c.x + ox - 3, c.y - c.rx, '#ecfeff')
      px(ctx, c.x + ox + 4, c.y - c.rx - 3, c.color)
    })
  }
  // Gotas luminosas al final de los hilos.
  for (let i = 0; i < 10; i++) {
    const x = Math.round(r() * W)
    const y = 30 + Math.round(r() * 24)
    wrap((ox) => {
      ctx.save()
      ctx.globalAlpha = 0.35
      fill(ctx, x + ox - 1, y - 1, 3, 3, CYAN)
      ctx.restore()
      px(ctx, x + ox, y, '#ecfeff')
    })
  }
}

// ---------------------------------------------------------------- suelo

interface River { x: number; w: number; y: number }

function drawGroundRock(ctx: Ctx2D, r: () => number, rivers: River[]): void {
  const top = GROUND_Y - 4
  fill(ctx, 0, top, W, GAME_HEIGHT - top, '#1f1828')
  fill(ctx, 0, top, W, 3, '#3b3150')
  for (let x = 0; x < W; x += 4) fill(ctx, x, top - (x % 8 === 0 ? 1 : 0), 3, 1, '#4a3f5e')
  // Losas de basalto hexagonales (juntas).
  for (let i = 0; i < 40; i++) {
    const x = Math.round(r() * W)
    const y = GROUND_Y + 2 + Math.round(r() * 12)
    stroke(ctx, x, y, x + 4 + Math.round(r() * 5), y + (r() < 0.5 ? 1 : -1), 1, '#140f1c')
  }
  // Ríos de magma suave que serpentean entre las losas.
  for (let i = 0; i < 4; i++) {
    const x = 40 + i * 120 + r() * 50
    const w = 26 + r() * 30
    const y = GROUND_Y + 6 + Math.round(r() * 6)
    rivers.push({ x, w, y })
    wrap((ox) => {
      ooval(ctx, x + ox, y, w, 2, MAGMA_DEEP, undefined, '#120c18')
      fill(ctx, Math.round(x + ox - w * 0.7), y, Math.round(w * 1.4), 1, MAGMA)
    })
  }
  for (let i = 0; i < 30; i++) px(ctx, Math.round(r() * W), GROUND_Y + 3 + Math.round(r() * 12), '#2d2440')
}

function groundGlow(ctx: Ctx2D, rivers: readonly River[]): void {
  for (const rv of rivers) {
    wrap((ox) => {
      halo(ctx, rv.x + ox, rv.y, rv.w + 4, 5, MAGMA, 0.55)
      fill(ctx, Math.round(rv.x + ox - rv.w * 0.4), rv.y, Math.round(rv.w * 0.8), 1, MAGMA_HOT)
    })
  }
}

// ---------------------------------------------------------------- primer plano

interface Spot { x: number; y: number; c: string }

function drawNearRock(ctx: Ctx2D, r: () => number, spots: Spot[]): void {
  const b = GAME_HEIGHT + 1
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 96 + r() * 40
    const s = 0.8 + r() * 0.5
    const violet = r() < 0.5
    wrap((ox) => {
      const cx = x + ox
      ooval(ctx, cx, b - 4, 10 * s, 5, '#120d1a')
      // Mata de hongos pequeños (≤ 12 px) sobre la roca.
      for (let k = 0; k < 3; k++) {
        const mx = Math.round(cx - 6 + k * 6)
        const mh = Math.round((7 + k * 2) * s)
        fill(ctx, mx, b - mh, 1, mh - 3, STEM_D)
        const c = violet === (k === 1) ? CYAN : VIOLET
        otri(ctx, mx - 3, b - mh + 1, mx, b - mh - 3, mx + 3, b - mh + 1, c)
        if (ox === 0) spots.push({ x: mx, y: b - mh - 1, c })
      }
    })
  }
}

function nearGlow(ctx: Ctx2D, spots: readonly Spot[]): void {
  for (const s of spots) wrap((ox) => halo(ctx, s.x + ox, s.y, 6, 4, s.c, 0.5))
}

// ---------------------------------------------------------------- horneado

function fadeTop(c: HTMLCanvasElement): void {
  const ctx = ctx2d(c)
  const g = ctx.createLinearGradient(0, 0, 0, SKY_FADE)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = g
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.restore()
}

/** Hornea los 4 planos de la Sima (sin variación por fase: bajo tierra siempre es «noche»). */
export function bakeRift(seed: number): RiftTiles {
  const falls: Fall[] = []
  const far = createCanvas(W, GAME_HEIGHT)
  const fctx = ctx2d(far)
  drawFarRock(fctx, rngOf(seed), falls)
  toonPass(far, 'far')
  farGlow(fctx, rngOf(seed + 9), falls)
  fadeTop(far)

  const caps: Cap[] = []
  const mid = createCanvas(W, GAME_HEIGHT)
  drawMidRock(ctx2d(mid), rngOf(seed + 1), caps)
  toonPass(mid, 'mid')
  midGlow(ctx2d(mid), rngOf(seed + 11), caps)

  const rivers: River[] = []
  const ground = createCanvas(W, GAME_HEIGHT)
  drawGroundRock(ctx2d(ground), rngOf(seed + 2), rivers)
  toonPass(ground, 'mid')
  groundGlow(ctx2d(ground), rivers)

  const spots: Spot[] = []
  const near = createCanvas(W, GAME_HEIGHT)
  drawNearRock(ctx2d(near), rngOf(seed + 3), spots)
  nearGlow(ctx2d(near), spots)
  return { far, mid, ground, near }
}
