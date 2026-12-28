import { drawMotion, motionAlpha, wind } from '../Motion'
import { rocking, soft } from '../softLight'
import { TILE_W, type Sheet } from './bakeKit'

const TAU = Math.PI * 2
/** Columnas de la cortina de luz (aurora): dividen el tile entero para que no haya costura. */
const STRIPS = 48
const STRIP_W = TILE_W / STRIPS

const mod = (a: number, n: number): number => ((a % n) + n) % n

/** Copia las filas `y0…y1` de la lámina a lo ancho de la vista. */
function rows(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, start: number, width: number, y0: number, y1: number): void {
  const h = y1 - y0
  if (h <= 0) return
  for (let x = start > 0 ? start - TILE_W : start; x < width; x += TILE_W) ctx.drawImage(img, 0, y0, TILE_W, h, x, y0, TILE_W, h)
}

/** Franja de una lámina sin moverla (modo «Solo suelo»). */
export function drawBand(ctx: CanvasRenderingContext2D, s: Sheet, offset: number, width: number, y0: number, y1: number): void {
  rows(ctx, s.img, -Math.floor(mod(offset, TILE_W)), width, y0, y1)
}

/**
 * Dibuja un plano del escenario con todo lo que se mueve en él. Las láminas mecidas se copian en franjas
 * desplazadas (con el pie quieto). Sin asignar memoria: se llama en cada fotograma. `still` = ahorro de
 * batería: el paisaje queda quieto. `alive` = opacidad de lo que se mueve por encima, si no es la de las láminas.
 */
export function drawPlane(ctx: CanvasRenderingContext2D, sheets: readonly Sheet[], offset: number, width: number, time: number, still: boolean, alpha: number, alive = alpha): void {
  const start = -Math.floor(mod(offset, TILE_W))
  motionAlpha(alive)
  for (const s of sheets) {
    const { img, move, amp, top, bottom } = s
    ctx.globalAlpha = alpha
    if (still || move === 'still' || (soft.still && move !== 'breath' && move !== 'drift')) rows(ctx, img, start, width, top, bottom)
    else if (move === 'drift') rows(ctx, img, -Math.floor(mod(offset - time * amp, TILE_W)), width, top, bottom)
    else if (move === 'breath') {
      ctx.globalAlpha = alpha * (0.72 + 0.28 * Math.sin(time * 0.55 + s.s))
      rows(ctx, img, start + Math.round(rocking(Math.sin(time * 0.23 + s.s) * amp)), width, top, bottom)
    } else if (move === 'curtain') {
      for (let i = 0; i < STRIPS; i++) {
        const u = (i / STRIPS) * TAU
        const dy = Math.round(Math.sin(time * 0.6 + u * 3 + s.s) * amp + Math.sin(time * 0.37 - u * 5) * amp * 0.5)
        ctx.globalAlpha = alpha * (0.62 + 0.38 * Math.sin(time * 0.8 + u * 4 + s.s))
        for (let x = start + i * STRIP_W; x < width; x += TILE_W) if (x > -STRIP_W) ctx.drawImage(img, i * STRIP_W, top, STRIP_W, bottom - top, x, top + dy, STRIP_W, bottom - top)
      }
    } else {
      const v = move === 'sway' ? wind(time, s.s) * amp : 0
      const span = s.tip - s.root
      let from = top
      let off = 9999
      for (let y = top; y <= bottom; y++) {
        const t = Math.max(0, Math.min(1, (y - s.root) / span))
        const o = y === bottom
          ? 9998
          : Math.round(move === 'sway' ? v * t * Math.sqrt(t) + Math.sin(time * 2.6 + y * 0.09 + s.s) * amp * 0.16 * t : (Math.sin(time * 1.05 + s.s + y * 0.055) + Math.sin(time * 1.9 + s.s * 2 + y * 0.12) * 0.32) * amp * t)
        if (o === off) continue
        if (y > from) rows(ctx, img, start + off, width, from, y)
        from = y
        off = o
      }
    }
    if (still || s.life.length === 0) continue
    // Cada tile lleva su propio reloj: dos copias de la misma mariposa nunca van a la vez.
    let tile = Math.floor(offset / TILE_W) - 1
    for (let x = start - TILE_W; x < width; x += TILE_W, tile++) for (const m of s.life) {
      const a = m.x + x
      const r = m.path && m.k === 'flow' ? 140 : Math.abs(m.w)
      if (a - r < width && a + r > 0) drawMotion(ctx, m, x, time + (((tile % 16) + 16) % 16) * 37.7)
    }
  }
  motionAlpha(1)
  ctx.globalAlpha = 1
}

