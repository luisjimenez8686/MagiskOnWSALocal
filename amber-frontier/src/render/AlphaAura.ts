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

/**
 * (L4·51) Aura sutil del Ámbar Cristalino: la luz que atraviesa el cuerpo se derrama en el suelo (o en el agua que
 * lo rodea) y unos pocos destellos en cruz recorren su silueta. Se hornea por talla, como el halo del Alfa.
 */
const spills = new Map<number, HTMLCanvasElement>()
const HONEY = rgb('#ffcf6b')
const PALE = rgb('#fff4cf')

function spill(w: number, flat: boolean): HTMLCanvasElement {
  const a = Math.max(2, Math.ceil((w * 1.1) / STEP))
  const key = a * 2 + (flat ? 1 : 0)
  let c = spills.get(key)
  if (!c) {
    const W = a * STEP
    const H = flat ? Math.max(8, Math.round(W * 0.16)) : Math.round(W * 0.7)
    const p = new Painter(W, H)
    p.glow(W / 2, H / 2, W / 2, H / 2, HONEY, flat ? 0.62 : 0.34, true)
    p.glow(W / 2, H / 2, W * 0.3, H * 0.34, PALE, flat ? 0.5 : 0.3, true)
    if (flat) {
      // Cáusticas: hilos de luz curvos dentro de la mancha.
      for (let i = 0; i < 5; i++) {
        const y = H * (0.28 + 0.11 * i)
        const r = W * (0.3 - 0.035 * Math.abs(i - 2))
        for (let x = -r; x <= r; x++) {
          const k = Math.sin(x * 0.32 + i * 1.9)
          if (k > -0.2) p.put(Math.round(W / 2 + x), Math.round(y + k * 1.2), PALE, 0.5)
        }
      }
    }
    c = p.canvas()
    spills.set(key, c)
  }
  return c
}

/** Detrás del animal: resplandor y, si pisa tierra, la mancha de luz bajo sus patas. `ground` = −1 si nada o vuela. */
export function drawCrystalGlow(ctx: CanvasRenderingContext2D, cx: number, mid: number, w: number, ground: number, time: number): void {
  const beat = 0.8 + 0.2 * Math.sin(time * 0.9 + cx * 0.03)
  const back = spill(w, false)
  ctx.globalAlpha = 0.8 * beat
  ctx.drawImage(back, Math.round(cx - back.width / 2), Math.round(mid - back.height / 2))
  if (ground >= 0) {
    const pool = spill(w, true)
    ctx.globalAlpha = 0.75 * beat
    ctx.drawImage(pool, Math.round(cx - pool.width / 2), Math.round(ground - pool.height / 2))
  }
  ctx.globalAlpha = 1
}

/** Delante: seis destellos que nacen en puntos fijos del cuerpo, abren su cruz y se apagan por turnos. */
export function drawCrystalSparks(ctx: CanvasRenderingContext2D, cx: number, mid: number, w: number, h: number, time: number): void {
  for (let i = 0; i < 6; i++) {
    const f = (time * 0.28 + i * 0.37 + cx * 0.001) % 1
    if (f > 0.34) continue
    const k = Math.sin((f / 0.34) * Math.PI)
    const x = Math.round(cx + (((i * 0.618) % 1) - 0.5) * w * 0.72)
    const y = Math.round(mid + (((i * 0.382 + 0.2) % 1) - 0.62) * h * 0.55)
    const r = k > 0.7 ? 3 : k > 0.35 ? 2 : 1
    ctx.globalAlpha = Math.min(1, k * 1.3)
    ctx.fillStyle = i % 2 ? '#fff9e0' : '#ffe08a'
    ctx.fillRect(x - r, y, r * 2 + 1, 1)
    ctx.fillRect(x, y - r, 1, r * 2 + 1)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x, y, 1, 1)
  }
  ctx.globalAlpha = 1
}
