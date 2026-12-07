import { createCanvas, ctx2d } from './pixelArt'
import type { GeneratedSheet } from './ProceduralSprites'

/**
 * Refinado del pixel art procedural (una sola vez, al generar los sprites; nunca por frame):
 * 1. Sombreado de volumen a resolución nativa: luz desde arriba (aclara el borde superior de cada
 *    zona de color) y sombra abajo (oscurece el borde inferior). Los contornos no se tocan.
 * 2. Scale2x / Scale3x (EPX): duplica o triplica la resolución redondeando diagonales sin
 *    suavizado, así los personajes se ven más definidos al mismo tamaño en pantalla.
 * Cada frame se procesa por separado (los vecinos fuera de la celda cuentan como transparentes).
 */

const LIGHT = 0.2
const SHADE = 0.22

function lum(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

/** Píxel "vacío" para el sombreado: transparente o contorno oscuro. */
function isEdge(d: Uint8ClampedArray, i: number): boolean {
  return (d[i + 3] ?? 0) < 128 || lum(d[i] ?? 0, d[i + 1] ?? 0, d[i + 2] ?? 0) < 40
}

function shade(src: Uint8ClampedArray, w: number, h: number, fw: number, fh: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(src)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      if (isEdge(src, i)) continue
      const topEdge = y % fh === 0 || isEdge(src, i - w * 4)
      const bottomEdge = y % fh === fh - 1 || isEdge(src, i + w * 4)
      if (topEdge === bottomEdge) continue
      const f = topEdge ? 1 + LIGHT : 1 - SHADE
      for (let c = 0; c < 3; c++) {
        const v = src[i + c] ?? 0
        out[i + c] = topEdge ? Math.min(255, v + (255 - v) * (f - 1)) : v * f
      }
    }
  }
  void fw
  return out
}

/** Lee el píxel (x, y) de la celda como entero RGBA; fuera de la celda = 0 (transparente). */
function makeReader(d: Uint8ClampedArray, w: number, fw: number, fh: number) {
  const u32 = new Uint32Array(d.buffer, d.byteOffset, d.byteLength / 4)
  return (x: number, y: number, cx: number, cy: number): number => {
    if (x < cx || y < cy || x >= cx + fw || y >= cy + fh) return 0
    return u32[y * w + x] ?? 0
  }
}

function scaleNx(src: Uint8ClampedArray, w: number, h: number, fw: number, fh: number, n: 2 | 3): Uint8ClampedArray<ArrayBuffer> {
  const W = w * n
  const out = new Uint32Array(W * h * n)
  const at = makeReader(src, w, fw, fh)
  for (let y = 0; y < h; y++) {
    const cy = y - (y % fh)
    for (let x = 0; x < w; x++) {
      const cx = x - (x % fw)
      const E = at(x, y, cx, cy)
      const B = at(x, y - 1, cx, cy)
      const D = at(x - 1, y, cx, cy)
      const F = at(x + 1, y, cx, cy)
      const H = at(x, y + 1, cx, cy)
      const o = (y * n) * W + x * n
      if (n === 2) {
        const ok = B !== H && D !== F
        out[o] = ok && D === B ? D : E
        out[o + 1] = ok && B === F ? F : E
        out[o + W] = ok && D === H ? D : E
        out[o + W + 1] = ok && H === F ? F : E
      } else {
        const A = at(x - 1, y - 1, cx, cy)
        const C = at(x + 1, y - 1, cx, cy)
        const G = at(x - 1, y + 1, cx, cy)
        const I = at(x + 1, y + 1, cx, cy)
        const ok = B !== H && D !== F
        out[o] = ok && D === B ? D : E
        out[o + 1] = ok && ((D === B && E !== C) || (B === F && E !== A)) ? B : E
        out[o + 2] = ok && B === F ? F : E
        out[o + W] = ok && ((D === B && E !== G) || (D === H && E !== A)) ? D : E
        out[o + W + 1] = E
        out[o + W + 2] = ok && ((B === F && E !== I) || (H === F && E !== C)) ? F : E
        out[o + 2 * W] = ok && D === H ? D : E
        out[o + 2 * W + 1] = ok && ((D === H && E !== I) || (H === F && E !== G)) ? H : E
        out[o + 2 * W + 2] = ok && H === F ? F : E
      }
    }
  }
  return new Uint8ClampedArray(out.buffer)
}

/** Devuelve el sheet sombreado y escalado `factor` veces (frames `factor` veces más grandes). */
export function refineSheet(g: GeneratedSheet, factor: 1 | 2 | 3): GeneratedSheet {
  const w = g.canvas.width
  const h = g.canvas.height
  const ctx = ctx2d(g.canvas)
  const shaded = shade(ctx.getImageData(0, 0, w, h).data, w, h, g.frameWidth, g.frameHeight)
  if (factor === 1) {
    ctx.putImageData(new ImageData(shaded, w, h), 0, 0)
    return g
  }
  const data = scaleNx(shaded, w, h, g.frameWidth, g.frameHeight, factor)
  const canvas = createCanvas(w * factor, h * factor)
  ctx2d(canvas).putImageData(new ImageData(data, w * factor, h * factor), 0, 0)
  return { canvas, frameWidth: g.frameWidth * factor, frameHeight: g.frameHeight * factor, frames: g.frames }
}

/** Factor de refinado que mantiene una escala de dibujo entera. */
export function refineFactor(scale: number): 1 | 2 | 3 {
  if (scale % 3 === 0) return 3
  if (scale % 2 === 0) return 2
  return 1
}
