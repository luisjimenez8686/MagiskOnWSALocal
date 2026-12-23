import { ball } from './art/build'
import { tuft } from './art/nature'
import { bayer, Painter, ramp, rgb, tone } from './art/Painter'

/**
 * (L3·34) Abrevadero natural del que beben los dinosaurios: poza de 1,9 m (68 px junto a una persona de 62) con
 * orilla de cantos, juncos y agua en escorzo. Se hornea una vez, con cuatro ondas que se abren bajo el hocico.
 */
const W = 74
const H = 22
const CY = 14
const RX = 31
const RY = 5
const WAVES = 6
const BLUE = ramp('#3fa3cc', 1, '#123a70', '#f0ffff')
const MUD = ramp('#7a5c42')
const STONE = ramp('#a39a90', 1, '#34324e', '#fff6e0')
const REED = ramp('#6f9a3e')
let baked: HTMLCanvasElement | null = null
const waves: HTMLCanvasElement[] = []

function puddle(): HTMLCanvasElement {
  if (baked) return baked
  const p = new Painter(W, H)
  const cx = W / 2
  for (const [dx, n] of [[-29, 7], [30, 6]] as const) tuft(p, cx + dx, CY + 1, 12, n, REED, 4 + dx)
  p.begin()
  p.area(cx - RX - 4, CY - RY - 2, cx + RX + 5, CY + RY + 3, (x, y) => {
    const d = Math.hypot((x - cx) / (RX * (0.94 + p.noise(x, 1, 8, 4) * 0.14)), (y - CY) / RY)
    if (d > 1.14) return null
    if (d > 0.96) return tone(MUD, y > CY ? 0.3 : -0.55)
    // El cielo se refleja en vetas y el fondo oscurece junto a la orilla de atrás.
    return tone(BLUE, 0.1 + (p.fbm(x * 0.5, y * 3, 8, 3) - 0.5) * 1.5 - (y < CY - 2 ? 0.45 : 0) + (bayer(x, y) - 0.5) * 0.15)
  })
  p.end({ ink: 0.35, shadow: 0.2 })
  for (const [dx, dy, r] of [[-31, 1, 3.4], [-25, 4, 2.6], [-14, 6, 2.4], [6, 6, 3], [13, 6, 2], [26, 4, 3.2], [32, 1, 2.6], [-20, -4, 2], [19, -4, 2.2]] as const) ball(p, cx + dx, CY + dy, r, r * 0.75, STONE, { end: { ink: 0.45, shadow: 0.2 } })
  for (let k = 0; k < WAVES; k++) {
    const q = new Painter(W, H)
    const r = 4 + k * 4.6
    q.area(0, 0, W, H, (x, y) => {
      const u = (x - cx) / r
      const v = (y - CY) / (1 + r * 0.16)
      return Math.abs(Math.hypot(u, v) - 1) < 1.1 / r + 0.02 && Math.hypot((x - cx) / RX, (y - CY) / RY) < 0.94 ? rgb('#f0feff') : null
    })
    waves.push(q.canvas())
  }
  baked = p.canvas()
  return baked
}

/** Poza con dos ondas que nacen bajo el hocico y se abren. */
export function drawPuddle(ctx: CanvasRenderingContext2D, cx: number, groundY: number, time: number): void {
  const x = Math.round(cx - W / 2)
  const y = groundY - CY + 1
  ctx.drawImage(puddle(), x, y)
  for (let i = 0; i < 2; i++) {
    const p = (time * 0.7 + i * 0.5) % 1
    const w = waves[Math.floor(p * WAVES)]
    if (!w) continue
    ctx.globalAlpha = (1 - p) * 0.85
    ctx.drawImage(w, x, y)
  }
  ctx.globalAlpha = 1
}
