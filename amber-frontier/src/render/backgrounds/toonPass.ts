import { ctx2d } from '../sprites/pixelArt'

/**
 * Pasada de estilo «Dragón Carmesí» para los escenarios: se aplica UNA vez al hornear cada capa
 * (nunca por frame). Da a cada silueta su contorno oscuro, separa con una línea los objetos que se
 * superponen (árbol delante de colina, torre delante de muralla) y añade un brillo en los bordes
 * superiores para dar volumen. Respeta el envoltorio horizontal del tile (sin costuras).
 */

const INK = [0x1a, 0x1c, 0x2c] as const

export type ToonDepth = 'far' | 'mid'

const TUNING: Readonly<Record<ToonDepth, { ink: number; edge: number; rim: number; threshold: number }>> = {
  // Lo lejano con trazo más suave para conservar la profundidad atmosférica.
  far: { ink: 0.5, edge: 0.32, rim: 0.12, threshold: 34 },
  mid: { ink: 0.82, edge: 0.6, rim: 0.2, threshold: 30 },
}

function lum(d: Uint8ClampedArray, i: number): number {
  return (d[i] ?? 0) * 0.3 + (d[i + 1] ?? 0) * 0.59 + (d[i + 2] ?? 0) * 0.11
}

function blend(out: Uint8ClampedArray, i: number, src: Uint8ClampedArray, to: readonly [number, number, number], t: number): void {
  out[i] = Math.round((src[i] ?? 0) * (1 - t) + to[0] * t)
  out[i + 1] = Math.round((src[i + 1] ?? 0) * (1 - t) + to[1] * t)
  out[i + 2] = Math.round((src[i + 2] ?? 0) * (1 - t) + to[2] * t)
}

export function toonPass(canvas: HTMLCanvasElement, depth: ToonDepth): void {
  const ctx = ctx2d(canvas)
  const w = canvas.width
  const h = canvas.height
  const img = ctx.getImageData(0, 0, w, h)
  const out = img.data
  const src = new Uint8ClampedArray(out)
  const cfg = TUNING[depth]
  const solid = (x: number, y: number): boolean => {
    if (y < 0) return false
    if (y >= h) return true
    const xx = (x + w) % w
    return (src[(y * w + xx) * 4 + 3] ?? 0) >= 96
  }
  const white = [255, 255, 255] as const
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue
      const i = (y * w + x) * 4
      // 1) Contorno exterior: toca el cielo por arriba o por los lados.
      if (!solid(x, y - 1) || !solid(x - 1, y) || !solid(x + 1, y)) {
        blend(out, i, src, INK, cfg.ink)
        continue
      }
      // 2) Línea interior: borde superior de una forma más oscura delante de otra más clara.
      const up = ((y - 1) * w + x) * 4
      const l = lum(src, i)
      const diffUp = lum(src, up) - l
      const left = (y * w + ((x - 1 + w) % w)) * 4
      const diffLeft = lum(src, left) - l
      if (diffUp > cfg.threshold || diffLeft > cfg.threshold * 1.4) {
        blend(out, i, src, INK, cfg.edge)
        continue
      }
      // 3) Brillo de volumen justo bajo el contorno superior.
      if (!solid(x, y - 2)) blend(out, i, src, white, cfg.rim)
    }
  }
  ctx.putImageData(img, 0, 0)
}
