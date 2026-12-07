import { OUTLINE } from './ProceduralSprites'
import type { Ctx2D } from './pixelArt'

/** Primitivas de dibujo para sprites en alta resolución (sin antialias, con contorno). */

// ---------------------------------------------------------------- Primitivas

export function fill(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

/** Óvalo relleno por scanlines (ancho 2rx+1, alto 2ry+1). `yMax` recorta por abajo. */
export function oval(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: string, yMax = Infinity): void {
  ctx.fillStyle = c
  for (let dy = -ry; dy <= ry; dy++) {
    if (cy + dy > yMax) break
    const t = dy / (ry + 0.5)
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)))
    ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1)
  }
}

/** Óvalo con contorno de 1 px. */
export function ooval(ctx: Ctx2D, cx: number, cy: number, rx: number, ry: number, c: string, yMax = Infinity, edge = OUTLINE): void {
  oval(ctx, cx, cy, rx + 1, ry + 1, edge, yMax + 1)
  oval(ctx, cx, cy, rx, ry, c, yMax)
}

export function orect(ctx: Ctx2D, x: number, y: number, w: number, h: number, c: string, edge = OUTLINE): void {
  fill(ctx, x - 1, y - 1, w + 2, h + 2, edge)
  fill(ctx, x, y, w, h, c)
}

/** Trazo grueso (cuadrados de lado w a lo largo de la línea). */
export function stroke(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, w: number, c: string): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  const h = Math.floor(w / 2)
  ctx.fillStyle = c
  for (let i = 0; i <= n; i++) {
    ctx.fillRect(Math.round(x0 + ((x1 - x0) * i) / n) - h, Math.round(y0 + ((y1 - y0) * i) / n) - h, w, w)
  }
}

/** Trazo grueso con contorno (brazos, piernas, armas). */
export function ostroke(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, w: number, c: string, edge = OUTLINE): void {
  stroke(ctx, x0, y0, x1, y1, w + 2, edge)
  stroke(ctx, x0, y0, x1, y1, w, c)
}

/** Triángulo relleno por scanlines. */
export function tri(ctx: Ctx2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: string): void {
  ctx.fillStyle = c
  const minY = Math.round(Math.min(ay, by, cy))
  const maxY = Math.round(Math.max(ay, by, cy))
  const edges = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]] as const
  for (let y = minY; y <= maxY; y++) {
    let lo = Infinity
    let hi = -Infinity
    for (const [x0, y0, x1, y1] of edges) {
      if (y < Math.min(y0, y1) - 0.5 || y > Math.max(y0, y1) + 0.5) continue
      if (y1 === y0) {
        lo = Math.min(lo, x0, x1)
        hi = Math.max(hi, x0, x1)
      } else {
        const x = x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)
        lo = Math.min(lo, x)
        hi = Math.max(hi, x)
      }
    }
    if (lo <= hi) ctx.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo) + 1), 1)
  }
}

/** Triángulo con contorno (dibuja la silueta desplazada 1 px en cruz). */
export function otri(ctx: Ctx2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: string, edge = OUTLINE): void {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) tri(ctx, ax + dx, ay + dy, bx + dx, by + dy, cx + dx, cy + dy, edge)
  tri(ctx, ax, ay, bx, by, cx, cy, c)
}

