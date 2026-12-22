import { oval } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'

/** (L3·34) Charca de la que beben los dinosaurios: 64×11 px (≈ 1,8 m junto a una persona de 62 px), horneada una vez. */
const W = 64
const H = 11
let baked: HTMLCanvasElement | null = null

function puddle(): HTMLCanvasElement {
  if (baked) return baked
  const c = createCanvas(W, H)
  const g = ctx2d(c)
  oval(g, 32, 5, 31, 5, '#3f3a2c')
  oval(g, 32, 5, 28, 4, '#2b6f94')
  oval(g, 30, 4, 23, 2, '#4aa3c7')
  oval(g, 24, 4, 10, 1, '#a5e0f2')
  px(g, 45, 4, '#e0f7ff')
  px(g, 48, 5, '#e0f7ff')
  baked = c
  return c
}

/** Charca con una onda que nace bajo el hocico y se abre. */
export function drawPuddle(ctx: CanvasRenderingContext2D, cx: number, groundY: number, time: number): void {
  ctx.drawImage(puddle(), cx - W / 2, groundY - H + 3)
  const p = (time * 0.8) % 1
  ctx.globalAlpha = (1 - p) * 0.7
  ctx.strokeStyle = '#e0f7ff'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(cx, groundY - 2, 4 + p * 20, 1 + p * 3, 0, 0, Math.PI * 2)
  ctx.stroke()
  ctx.globalAlpha = 1
}
