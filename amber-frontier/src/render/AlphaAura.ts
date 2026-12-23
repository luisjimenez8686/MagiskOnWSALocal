import { Painter, rgb } from './art/Painter'

/**
 * (L4·43) Porte del Alfa: un halo cálido y suave detrás del animal y motas de polvo dorado que suben despacio
 * por delante. El halo se hornea una vez por talla (en escalones de 16 px); las motas salen solo del reloj.
 */
const STEP = 16
const halos = new Map<number, HTMLCanvasElement>()
const LIGHT = rgb('#ffe9a8')
const WARM = rgb('#f6b045')
const MOTE = ['#fff6d6', '#ffd873', '#f6b045'] as const

function halo(w: number, h: number): HTMLCanvasElement {
  const a = Math.max(2, Math.ceil((w * 1.12) / STEP))
  const b = Math.max(2, Math.ceil((h * 1.24) / STEP))
  const key = a * 64 + b
  let c = halos.get(key)
  if (!c) {
    const p = new Painter(a * STEP, b * STEP)
    p.glow((a * STEP) / 2, (b * STEP) / 2, (a * STEP) / 2, (b * STEP) / 2, WARM, 0.6, true)
    p.glow((a * STEP) / 2, (b * STEP) / 2, a * STEP * 0.34, b * STEP * 0.36, LIGHT, 0.55, true)
    c = p.canvas()
    halos.set(key, c)
  }
  return c
}

/** Detrás del animal. `mid` es la altura de su centro. */
export function drawAlphaHalo(ctx: CanvasRenderingContext2D, cx: number, mid: number, w: number, h: number, time: number, night: boolean): void {
  const c = halo(w, h)
  // De noche destaca solo: se rebaja para que siga siendo un resplandor.
  ctx.globalAlpha = (0.72 + 0.18 * Math.sin(time * 1.3 + cx * 0.02)) * (night ? 0.6 : 1)
  ctx.drawImage(c, Math.round(cx - c.width / 2), Math.round(mid - c.height / 2))
  ctx.globalAlpha = 1
}

/** Delante: ocho motas que ascienden en espiral, brillan a media altura y se apagan. */
export function drawAlphaMotes(ctx: CanvasRenderingContext2D, cx: number, mid: number, w: number, h: number, time: number): void {
  for (let i = 0; i < 8; i++) {
    const f = (time * (0.1 + (i % 3) * 0.022) + i * 0.137) % 1
    const x = Math.round(cx + Math.sin(i * 2.4 + time * 0.5 + f * 3) * w * (0.3 + (i % 3) * 0.08))
    const y = Math.round(mid + h * (0.5 - f * 1.05))
    const glow = Math.sin(f * Math.PI)
    ctx.globalAlpha = glow * 0.95
    ctx.fillStyle = MOTE[i % 3] ?? MOTE[0]
    if (i % 4 === 0 && glow > 0.7) {
      // Las grandes centellean en cruz.
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    } else ctx.fillRect(x, y, i % 2 ? 1 : 2, i % 2 ? 1 : 2)
  }
  ctx.globalAlpha = 1
}
