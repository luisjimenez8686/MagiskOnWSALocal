import { clamp, hex, mix, Painter, rgb, type RGB } from './art/Painter'
import type { Motion } from './Motion'
import { hash } from './sprites/dino/Raster'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * Piezas animadas de las maravillas de las islas: cortinas que caen (agua, lava), llamas, pétalos, arcoíris, haces de luz y
 * géiseres. Lo que cuesta se hornea la primera vez que sale; por fotograma solo se copian imágenes o unos pocos píxeles.
 */
export type GrandKind = 'pour' | 'flame' | 'petals' | 'rainbow' | 'prism' | 'shaft' | 'geyser'

const TAU = Math.PI * 2
/** Alto del dibujo que se repite en una cortina. */
const TILE = 72
/** Fotogramas de una llama. */
const LICKS = 12
/** Lo que tarda un géiser en volver a brotar, y lo que dura (s). */
const GEYSER = 17
const SPOUT = 7

const baked = new WeakMap<Motion, HTMLCanvasElement>()

function once(m: Motion, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = baked.get(m)
  if (!c) {
    c = createCanvas(Math.max(1, w), Math.max(1, h))
    paint(ctx2d(c))
    baked.set(m, c)
  }
  return c
}

/** Vetas de una cortina que cae: claras y oscuras, de largos distintos, que casan de arriba abajo. */
function streaks(g: CanvasRenderingContext2D, m: Motion): void {
  const n = Math.round(m.w * 1.5)
  for (let i = 0; i < n; i++) {
    const len = 8 + Math.round(hash(i, m.s) * 34)
    const x = Math.round(hash(i, m.s, 3) * (m.w - 1))
    const y = Math.round(hash(i, m.s, 5) * TILE)
    const light = hash(i, m.s, 7) > 0.32
    g.fillStyle = light ? m.c : m.c2
    for (let k = 0; k < len; k++) {
      g.globalAlpha = Math.sin(((k + 0.5) / len) * Math.PI) * (light ? 0.85 : 0.5)
      g.fillRect(x, (y + k) % TILE, hash(i, m.s, 9) > 0.8 ? 2 : 1, 1)
    }
  }
  g.globalAlpha = 1
}

const CORE = rgb('#fff6c8')
const FIRE = { c: CORE, a: 0 }
/** Llama en bucle: varias lenguas que se persiguen hacia arriba y sueltan jirones; la base arde en azul, como el gas. */
function fire(m: Motion): HTMLCanvasElement {
  const { w, h } = m
  return once(m, w * LICKS, h, (g) => {
    const hot = rgb(m.c)
    const deep = rgb(m.c2)
    const gold = mix(hot, CORE, 0.5)
    const blue = rgb('#5ab0ff')
    const n = w < 16 ? 2 : w < 28 ? 3 : 4
    for (let f = 0; f < LICKS; f++) {
      const p = new Painter(w, h)
      const a = (f / LICKS) * TAU
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let heat = 0
        for (let i = 0; i < n; i++) {
          // Cada lengua, con su alto, su sitio y su compás.
          const r = hash(i, m.s, 11)
          const tall = h * (i === 0 ? 0.95 : 0.42 + r * 0.32) * (0.93 + 0.07 * Math.sin(a + i * 2.1))
          const u = (h - y) / tall
          if (u > 1) continue
          const off = i === 0 ? 0 : (i % 2 ? -1 : 1) * w * (0.17 + r * 0.1)
          const bend = Math.sin(a - u * 4.4 + i * 1.9 + m.s) * 0.15 * w * u + Math.sin(a * 2 - u * 9 + i) * 0.05 * w * u
          const wide = w * (i === 0 ? 0.31 : 0.2) * Math.min(1, 0.5 + u * 3.2) * Math.pow(1 - u, 0.8) * (1 + 0.2 * Math.sin(u * 12 - a * 2 + i * 3))
          const d = Math.abs(x + 0.5 - w / 2 - off * (1 - u * 0.75) - bend) / Math.max(0.55, wide)
          if (d < 1) heat = Math.max(heat, (1 - d) * (1.2 - u * 0.62))
        }
        const up = (h - y) / h
        // Jirones sueltos que siguen subiendo cuando la llama ya se ha acabado.
        if (heat <= 0) {
          const v = (f / LICKS + 0.5 * (x > w / 2 ? 1 : 0)) % 1
          const jy = h * (0.42 - v * 0.42) + 3
          const jx = w * (x > w / 2 ? 0.66 : 0.36) + Math.sin(a + m.s) * w * 0.08
          if (Math.hypot((x + 0.5 - jx) * 1.6, y - jy) < 2.7 * (1 - v)) heat = 0.24
          else continue
        }
        FIRE.c = heat > 0.74 ? CORE : heat > 0.48 ? gold : heat > 0.2 ? hot : deep
        FIRE.a = heat > 0.2 ? 0.95 : 0.72
        if (up < 0.09 && heat < 0.7) FIRE.c = mix(blue, FIRE.c, clamp(up / 0.09, 0, 1) * 0.7)
        p.put(x, y, FIRE.c, FIRE.a)
      }
      p.stamp(g, f * w, 0)
    }
  })
}

/** Los siete colores, de fuera adentro. */
const BOW = ['#ff5a4a', '#ff9a3c', '#ffe04a', '#7ee05a', '#4ac8ff', '#5a7aff', '#b06aff'].map(rgb)
function bandOf(k: number): RGB {
  const f = clamp(k, 0, 0.999) * (BOW.length - 1)
  const i = Math.floor(f)
  return mix(BOW[i] ?? CORE, BOW[i + 1] ?? CORE, f - i)
}

/** Medio arco de radio `w` y grosor `h`. */
function arc(m: Motion): HTMLCanvasElement {
  const R = m.w
  return once(m, R * 2, R, (g) => {
    const p = new Painter(R * 2, R)
    for (let y = 0; y < R; y++) for (let x = 0; x < R * 2; x++) {
      const d = Math.hypot(x + 0.5 - R, y + 0.5 - R)
      const k = (R - d) / m.h
      if (k < 0 || k >= 1) continue
      // Más vivo arriba que en los pies, que se pierden en la bruma.
      const up = 1 - y / R
      p.put(x, y, bandOf(k), Math.sin((k * 0.9 + 0.05) * Math.PI) * (0.25 + 0.75 * Math.min(1, up * 1.7)))
    }
    p.stamp(g, 0, 0)
  })
}

/** Abanico de colores que sale de un punto: `w` de largo, `h` de alto en el extremo, inclinado `path[0]` px. */
function fan(m: Motion): HTMLCanvasElement {
  const lean = m.path?.[0] ?? 0
  const hh = m.h + Math.abs(lean) + 4
  return once(m, m.w, hh, (g) => {
    const p = new Painter(m.w, hh)
    for (let x = 0; x < m.w; x++) {
      const t = (x + 1) / m.w
      const half = 1 + (m.h / 2) * t
      const mid = hh / 2 + (lean * t) / 2
      for (let y = Math.floor(mid - half); y <= mid + half; y++) {
        const k = (y - mid + half) / (half * 2)
        p.put(x, y, bandOf(k), Math.sin((k * 0.86 + 0.07) * Math.PI) * (1 - t * t * 0.9))
      }
    }
    p.stamp(g, 0, 0)
  })
}

/** Haz de sol (o de luz de agua): ancho `w`, alto `h`, y se inclina `path[0]` px al bajar. */
function ray(m: Motion): HTMLCanvasElement {
  const lean = m.path?.[0] ?? 0
  const W = m.w + Math.abs(lean)
  return once(m, W, m.h, (g) => {
    const c = rgb(m.c)
    const p = new Painter(W, m.h)
    for (let y = 0; y < m.h; y++) {
      const t = y / m.h
      const x0 = (lean < 0 ? -lean : 0) + lean * t
      for (let x = 0; x < m.w; x++) {
        const u = (x + 0.5) / m.w
        p.put(Math.round(x0 + x), y, c, Math.pow(Math.sin(u * Math.PI), 0.8) * (0.55 + 0.45 * hash(x >> 2, m.s)) * (1 - t * 0.75))
      }
    }
    p.stamp(g, 0, 0)
  })
}

/** Dibuja la pieza si es de estas; si no, `false`. */
export function drawGrand(ctx: CanvasRenderingContext2D, m: Motion, x: number, time: number, A: number): boolean {
  const { y, w, h, s } = m
  switch (m.k) {
    case 'pour': {
      const tile = once(m, w, TILE, (g) => streaks(g, m))
      const at = Math.floor(time * (m.path?.[0] ?? 60)) % TILE
      ctx.globalAlpha = A
      for (let top = at - TILE; top < h; top += TILE) {
        const a = Math.max(0, top)
        const b = Math.min(h, top + TILE)
        if (b > a) ctx.drawImage(tile, 0, a - top, w, b - a, x, y + a, w, b - a)
      }
      return true
    }
    case 'flame': {
      const img = fire(m)
      const f = Math.floor(time * 11 + s * 5) % LICKS
      // Respira: unas veces más alta y otras más baja.
      const k = 0.86 + 0.14 * Math.sin(time * 1.9 + s) * Math.sin(time * 0.7 + s * 2)
      const hh = Math.round(h * k)
      ctx.globalAlpha = A
      ctx.drawImage(img, f * w, 0, w, h, x - (w >> 1), y - hh, w, hh)
      return true
    }
    case 'petals': {
      const n = Math.max(3, Math.round(w / 15))
      for (let i = 0; i < n; i++) {
        const v = 0.05 + hash(i, s) * 0.05
        const p = (time * v + hash(i, s, 3)) % 1
        const px = Math.round(x + hash(i, s, 5) * w + Math.sin(time * 0.9 + i * 2.1) * 7 + p * 22)
        const py = Math.round(y + p * h)
        ctx.globalAlpha = A * Math.min(1, p * 9, (1 - p) * 7)
        ctx.fillStyle = i % 3 ? m.c : m.c2
        // Da vueltas al caer: de canto, medio lado y de frente.
        const turn = Math.floor(time * 3 + i * 1.3) % 4
        ctx.fillRect(px, py, turn === 0 ? 1 : turn === 2 ? 3 : 2, turn === 0 ? 2 : turn === 2 ? 1 : 2)
      }
      return true
    }
    case 'rainbow':
      ctx.globalAlpha = A * (0.42 + 0.14 * Math.sin(time * 0.5 + s))
      ctx.drawImage(arc(m), x - w, y - w)
      return true
    case 'prism': {
      const img = fan(m)
      ctx.globalAlpha = A * (0.66 + 0.16 * Math.sin(time * 0.6 + s))
      ctx.drawImage(img, x, y - (img.height >> 1))
      return true
    }
    case 'shaft': {
      const lean = m.path?.[0] ?? 0
      ctx.globalAlpha = A * (m.path?.[1] ?? 0.3) * (0.62 + 0.38 * Math.sin(time * 0.45 + s * 1.7))
      ctx.drawImage(ray(m), x + (lean < 0 ? lean : 0) + Math.round(Math.sin(time * 0.21 + s) * 3), y)
      return true
    }
    case 'geyser': {
      const t = (time + s * 5) % GEYSER
      // Antes de brotar, borbotea; después sube de golpe, se mantiene a pulsos y va cayendo.
      const up = t < SPOUT ? Math.min(1, t / 0.7) * Math.min(1, (SPOUT - t) / 1.6) * (0.9 + 0.1 * Math.sin(time * 7)) : 0
      const low = 0.07 + 0.05 * Math.abs(Math.sin(time * 2.3 + s))
      const top = Math.round(h * Math.max(up, low))
      for (let k = 0; k < top; k += 2) {
        const q = k / Math.max(1, top)
        const hw = Math.max(1, Math.round((w / 2) * (0.36 + q * 0.64) * (0.8 + 0.35 * hash(k >> 1, Math.floor(time * 14), s))))
        ctx.globalAlpha = A * (0.92 - q * 0.45)
        ctx.fillStyle = m.c2
        ctx.fillRect(x - hw, y - k - 2, hw * 2 + 1, 2)
        ctx.fillStyle = m.c
        const iw = Math.max(1, hw - 2)
        ctx.fillRect(x - iw + Math.round(Math.sin(time * 9 + k * 0.4) * 1.2), y - k - 2, iw * 2 - 1, 2)
      }
      if (up > 0.05) {
        // Lluvia que vuelve a caer a los dos lados, y el vapor que se lleva el aire.
        ctx.fillStyle = m.c
        for (let i = 0; i < 34; i++) {
          const p = (time * (0.75 + hash(i, s) * 0.4) + hash(i, s, 3)) % 1
          const dir = i % 2 ? 1 : -1
          const reach = (10 + hash(i, s, 5) * 34) * up
          ctx.globalAlpha = A * up * (1 - p * 0.7)
          ctx.fillRect(Math.round(x + dir * (3 + reach * p)), Math.round(y - top * (1 - p * p) - Math.sin(p * Math.PI) * 6), 1, p > 0.5 ? 3 : 2)
        }
        for (let i = 0; i < 8; i++) {
          const p = (time * 0.22 + i / 8) % 1
          const r = Math.round(4 + p * 15)
          ctx.globalAlpha = A * up * 0.2 * (1 - p)
          ctx.fillRect(Math.round(x + p * 46 + Math.sin(i * 2.4) * 8) - r, Math.round(y - top - p * 8 + Math.cos(i * 1.7) * 6) - (r >> 1), r * 2, r)
        }
      }
      return true
    }
    default:
      return false
  }
}

/** Color a medio camino entre dos, en hexadecimal (para las piezas animadas). */
export function between(a: string, b: string, t: number): string {
  return hex(mix(rgb(a), rgb(b), t))
}

/** Hornea de antemano lo que la pieza guarda, para que no caiga todo en el primer fotograma en que se ve. */
export function warmGrand(m: Motion): boolean {
  switch (m.k) {
    case 'pour':
      once(m, m.w, TILE, (g) => streaks(g, m))
      return true
    case 'flame':
      fire(m)
      return true
    case 'rainbow':
      arc(m)
      return true
    case 'prism':
      fan(m)
      return true
    case 'shaft':
      ray(m)
      return true
    default:
      return false
  }
}
