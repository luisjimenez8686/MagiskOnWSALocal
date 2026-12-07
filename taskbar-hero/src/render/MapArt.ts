import { MAP_ROUTES, REGIONS, type RegionId } from '../game/world/RegionRegistry'
import { ooval, oval, orect, otri, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/**
 * Ilustración pixel art del Mapa del Reino (pestaña Mapa): mar, costas, un paisaje propio por región,
 * caminos punteados, el Bastión y niebla sobre lo bloqueado. Se pinta UNA vez a baja resolución
 * (MAP_W x MAP_H) y el CSS lo escala sin suavizado; solo se repinta si cambia qué está desbloqueado.
 */

export const MAP_W = 172
export const MAP_H = 62

/** Posición del Bastión en el mapa (%), compartida con el nodo DOM. */
export const BASTION_COORDS = { x: 34, y: 80 } as const

const at = (c: { x: number; y: number }): [number, number] => [Math.round((c.x / 100) * MAP_W), Math.round((c.y / 100) * MAP_H)]

/** Generador determinista (mismo mapa en cada pintado). */
function lcg(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    return s / 0x7fffffff
  }
}

function pine(ctx: Ctx2D, x: number, y: number, tall: number): void {
  tri(ctx, x - 3, y, x + 3, y, x, y - tall, '#1f3d1c')
  tri(ctx, x, y, x + 3, y, x, y - tall, '#2f5d2a')
  tri(ctx, x - 2, y - 2, x, y - 2, x, y - tall + 1, '#4c8a3f')
  px(ctx, x, y + 1, '#5b3a1a')
}

function mountain(ctx: Ctx2D, x: number, y: number, w: number, hgt: number): void {
  tri(ctx, x - w, y, x + w, y, x, y - hgt, '#64748b')
  tri(ctx, x, y, x + w, y, x, y - hgt, '#475569')
  tri(ctx, x - Math.round(w / 2.5), y - Math.round(hgt * 0.6), x + Math.round(w / 2.5), y - Math.round(hgt * 0.6), x, y - hgt, '#f8fafc')
}

function cloud(ctx: Ctx2D, x: number, y: number): void {
  oval(ctx, x, y, 7, 3, '#d9d2c0')
  oval(ctx, x - 4, y - 2, 4, 3, '#e8e2d2')
  oval(ctx, x + 4, y - 2, 4, 3, '#e8e2d2')
  oval(ctx, x, y - 3, 4, 3, '#f1ece0')
}

function paintSea(ctx: Ctx2D, rnd: () => number): void {
  ctx.fillStyle = '#1d3b5c'
  ctx.fillRect(0, 0, MAP_W, MAP_H)
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(rnd() * MAP_W)
    const y = Math.floor(rnd() * MAP_H)
    px(ctx, x, y, '#2f5d87')
    px(ctx, x + 1, y, '#2f5d87')
  }
}

/** Masas de tierra: bajíos claros, costa oscura y tierra de pergamino. */
const LAND: ReadonlyArray<readonly [number, number, number, number]> = [
  [100, 38, 70, 24],
  [42, 46, 26, 16],
  [140, 18, 32, 16],
  [70, 14, 26, 10],
  [30, 30, 10, 8],
]

function paintLand(ctx: Ctx2D): void {
  for (const [x, y, rx, ry] of LAND) oval(ctx, x, y, rx + 3, ry + 3, '#3f72a3')
  for (const [x, y, rx, ry] of LAND) oval(ctx, x, y, rx + 1, ry + 1, '#5b4325')
  for (const [x, y, rx, ry] of LAND) oval(ctx, x, y, rx, ry, '#cbb27e')
  // Textura de pergamino.
  const rnd = lcg(7)
  for (let i = 0; i < 160; i++) {
    const x = Math.floor(rnd() * MAP_W)
    const y = Math.floor(rnd() * MAP_H)
    ctx.fillStyle = 'rgba(120, 90, 40, 0.18)'
    ctx.fillRect(x, y, 1, 1)
  }
}

function paintRegion(ctx: Ctx2D, id: RegionId | 'bastion', x: number, y: number): void {
  switch (id) {
    case 'forest': {
      oval(ctx, x, y + 1, 14, 7, '#8fae5a')
      for (const [dx, dy, t] of [[-10, 0, 6], [-6, -3, 7], [-1, 1, 6], [4, -2, 7], [9, 1, 6], [-4, 5, 5], [6, 5, 5], [12, -3, 5]] as const) pine(ctx, x + dx, y + dy, t)
      return
    }
    case 'catacombs': {
      oval(ctx, x, y + 2, 13, 6, '#8b8579')
      oval(ctx, x - 2, y, 9, 4, '#a39d90')
      // Cripta con tejado y lápidas.
      orect(ctx, x - 3, y - 4, 6, 4, '#78716c')
      tri(ctx, x - 4, y - 4, x + 3, y - 4, x, y - 8, '#57534e')
      px(ctx, x, y - 2, '#1c1917')
      for (const [dx, dy] of [[-10, 2], [-7, 4], [6, 2], [9, 4], [4, 5]] as const) {
        ctx.fillStyle = '#e7e5e4'
        ctx.fillRect(x + dx, y + dy - 2, 2, 2)
        px(ctx, x + dx, y + dy, '#57534e')
      }
      px(ctx, x + 12, y - 1, '#e7e5e4')
      px(ctx, x + 12, y - 2, '#e7e5e4')
      px(ctx, x + 11, y - 1, '#e7e5e4')
      px(ctx, x + 13, y - 1, '#e7e5e4')
      return
    }
    case 'volcano': {
      oval(ctx, x, y + 3, 15, 5, '#57412f')
      tri(ctx, x - 12, y + 4, x + 12, y + 4, x, y - 9, '#5b3a29')
      tri(ctx, x, y + 4, x + 12, y + 4, x, y - 9, '#43291c')
      tri(ctx, x - 3, y - 6, x + 3, y - 6, x, y - 9, '#f97316')
      px(ctx, x, y - 10, '#fde047')
      // Ríos de lava y humo.
      for (let i = 0; i < 6; i++) px(ctx, x - 1 - i, y - 5 + i * 1.5, '#fb923c')
      for (let i = 0; i < 5; i++) px(ctx, x + 2 + i, y - 5 + i * 2, '#f97316')
      oval(ctx, x + 2, y - 13, 3, 2, '#78716c')
      oval(ctx, x + 5, y - 16, 2, 1, '#a8a29e')
      return
    }
    case 'tundra': {
      oval(ctx, x, y + 3, 15, 6, '#e2e8f0')
      mountain(ctx, x - 7, y + 3, 7, 10)
      mountain(ctx, x + 4, y + 4, 9, 13)
      mountain(ctx, x + 13, y + 4, 5, 7)
      // Torre de hielo.
      orect(ctx, x - 1, y - 2, 2, 5, '#bae6fd')
      px(ctx, x, y - 4, '#7dd3fc')
      return
    }
    case 'abyssal_coast': {
      // Remolino, rocas y tentáculo.
      oval(ctx, x, y, 6, 3, '#2f5d87')
      oval(ctx, x, y, 4, 2, '#1d3b5c')
      oval(ctx, x, y, 1, 1, '#0f1f33')
      ooval(ctx, x + 9, y + 5, 2, 1, '#57534e')
      ooval(ctx, x - 9, y + 6, 1, 1, '#57534e')
      for (let i = 0; i < 5; i++) px(ctx, x - 6 + i, y - 6 - (i % 2), '#14b8a6')
      px(ctx, x - 1, y - 8, '#14b8a6')
      return
    }
    case 'astral_citadel': {
      oval(ctx, x, y + 1, 13, 5, '#3b1f6b')
      // Isla flotante con agujas.
      tri(ctx, x - 7, y + 1, x + 7, y + 1, x, y + 6, '#57534e')
      orect(ctx, x - 6, y - 1, 12, 2, '#a78bfa')
      orect(ctx, x - 4, y - 6, 2, 5, '#c4b5fd')
      orect(ctx, x + 2, y - 8, 2, 7, '#ede9fe')
      px(ctx, x + 3, y - 10, '#fde047')
      for (const [dx, dy] of [[-11, -3], [10, -4], [-8, 4], [12, 3], [7, -9]] as const) px(ctx, x + dx, y + dy, '#fef9c3')
      return
    }
    case 'void_throne': {
      oval(ctx, x, y + 1, 9, 4, '#2e1065')
      oval(ctx, x, y + 1, 6, 3, '#4c1d95')
      oval(ctx, x, y + 1, 3, 2, '#0b0614')
      px(ctx, x - 7, y - 2, '#a855f7')
      px(ctx, x + 8, y + 3, '#a855f7')
      return
    }
    case 'bastion': {
      oval(ctx, x, y + 3, 9, 3, '#8fae5a')
      orect(ctx, x - 5, y - 2, 10, 5, '#a8a29e')
      orect(ctx, x - 7, y - 5, 3, 8, '#d6d3d1')
      orect(ctx, x + 4, y - 5, 3, 8, '#d6d3d1')
      for (let i = -4; i < 5; i += 2) px(ctx, x + i, y - 3, '#a8a29e')
      px(ctx, x, y + 1, '#44403c')
      px(ctx, x - 6, y - 7, '#78350f')
      px(ctx, x - 5, y - 8, '#dc2626')
      px(ctx, x - 4, y - 8, '#dc2626')
      return
    }
    default:
      return
  }
}

function paintRoad(ctx: Ctx2D, a: [number, number], b: [number, number], future: boolean): void {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))
  const step = future ? 4 : 3
  for (let i = 4; i < n - 3; i += step) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n)
    const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n)
    px(ctx, x, y, future ? '#8a7a5e' : '#6b3f17')
    if (!future) px(ctx, x, y + 1, '#e8d5a3')
  }
}

function paintCompass(ctx: Ctx2D, x: number, y: number): void {
  otri(ctx, x - 1, y, x + 1, y, x, y - 5, '#fde68a')
  otri(ctx, x - 1, y, x + 1, y, x, y + 4, '#a16207')
  px(ctx, x - 3, y, '#a16207')
  px(ctx, x + 3, y, '#a16207')
  px(ctx, x, y, '#fef9c3')
}

/**
 * Pinta el mapa completo en `canvas` (MAP_W x MAP_H). `unlocked` decide sobre qué regiones cae
 * la niebla; `comingSoon` siempre lleva niebla.
 */
export function paintWorldMap(canvas: HTMLCanvasElement, unlocked: ReadonlySet<RegionId>): void {
  canvas.width = MAP_W
  canvas.height = MAP_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.imageSmoothingEnabled = false
  paintSea(ctx, lcg(3))
  paintLand(ctx)
  const bastion = at(BASTION_COORDS)
  paintRoad(ctx, bastion, at(REGIONS.forest.mapCoords), false)
  for (const [a, b] of MAP_ROUTES) {
    paintRoad(ctx, at(REGIONS[a].mapCoords), at(REGIONS[b].mapCoords), Boolean(REGIONS[a].comingSoon || REGIONS[b].comingSoon))
  }
  for (const id of Object.keys(REGIONS) as RegionId[]) {
    const [x, y] = at(REGIONS[id].mapCoords)
    paintRegion(ctx, id, x, y)
  }
  paintRegion(ctx, 'bastion', bastion[0], bastion[1])
  // Niebla de guerra sobre lo bloqueado.
  for (const id of Object.keys(REGIONS) as RegionId[]) {
    if (unlocked.has(id) && !REGIONS[id].comingSoon) continue
    const [x, y] = at(REGIONS[id].mapCoords)
    cloud(ctx, x - 5, y + 2)
    cloud(ctx, x + 6, y - 1)
  }
  paintCompass(ctx, MAP_W - 8, MAP_H - 8)
  // Marco: borde oscuro y esquinas doradas.
  ctx.fillStyle = '#2a1d12'
  ctx.fillRect(0, 0, MAP_W, 1)
  ctx.fillRect(0, MAP_H - 1, MAP_W, 1)
  ctx.fillRect(0, 0, 1, MAP_H)
  ctx.fillRect(MAP_W - 1, 0, 1, MAP_H)
  for (const [cx, cy] of [[1, 1], [MAP_W - 4, 1], [1, MAP_H - 4], [MAP_W - 4, MAP_H - 4]] as const) {
    ctx.fillStyle = '#c8a45d'
    ctx.fillRect(cx, cy, 3, 1)
    ctx.fillRect(cx + (cx === 1 ? 0 : 2), cy, 1, 3)
  }
}
