import { cloud } from './art/nature'
import { hex, mix, Painter, ramp, rgb } from './art/Painter'
import { drawCrestFlag } from './Crest'
import { drawCast, type CastKind } from './MotionCast'
import { drawGrand, type GrandKind } from './MotionGrand'
import { soft } from './softLight'
import { GRAIN, grain } from './sprites/dino/Raster'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * Vida del paisaje: lo que se mueve sobre los fondos horneados. Dos mecanismos, ambos sin asignar memoria
 * por fotograma: el vaivén (`Sway`), que dibuja una lámina de follaje en franjas horizontales desplazadas
 * como las mece el viento, con el pie fijo; y las piezas animadas (`Motion`): agua que cae, surtidores,
 * destellos, banderas, humo, brasas, luces que respiran y chispas.
 */
export type MotionKind = CastKind | GrandKind
  | 'fall' | 'jet' | 'glint' | 'flag' | 'smoke' | 'ember' | 'glow' | 'bubbles' | 'spark' | 'drip' | 'fish' | 'bird' | 'foam' | 'beam'
  | 'crest' | 'twinkle' | 'plume' | 'dust' | 'boil' | 'flow' | 'sparkle' | 'mist'

/**
 * Plano: 0 detrás del público · 1 delante del público y detrás de los animales · 2 delante de los animales ·
 * 3 (solo en el Safari) delante también del vehículo y del equipo.
 */
export type Depth = 0 | 1 | 2 | 3

export interface Motion {
  readonly k: MotionKind
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  readonly c: string
  readonly c2: string
  readonly s: number
  readonly z: Depth
  /** Recorrido `[x, y, x, y…]` de lo que fluye por un cauce (colada de lava); en las libélulas, su envergadura. */
  readonly path?: readonly number[]
}

export function motion(k: MotionKind, x: number, y: number, w: number, h: number, c: string, o: { c2?: string; s?: number; z?: Depth; path?: readonly number[] } = {}): Motion {
  return { k, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), c, c2: o.c2 ?? c, s: o.s ?? 0, z: o.z ?? 1, ...(o.path ? { path: o.path } : {}) }
}

/**
 * Lámina que se mece: `base` es el ancla (quieta) y `amp` lo que se desplaza la punta (px). Lo que cuelga
 * tiene el ancla por encima de lo pintado y se mueve por abajo.
 */
export interface Sway {
  readonly img: HTMLCanvasElement
  readonly x: number
  readonly base: number
  /** Primera fila pintada, y la última si cuelga. */
  readonly top: number
  readonly low?: number
  readonly amp: number
  readonly s: number
  readonly z: Depth
}

/** Primera fila con algo pintado: el vaivén no recorre lo vacío. */
export function topOf(c: HTMLCanvasElement): number {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data
  for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 0) > 0) return Math.floor(i / 4 / c.width)
  return c.height
}

export function sway(img: HTMLCanvasElement, x: number, base: number, amp: number, s: number, z: Depth = 1): Sway {
  const top = topOf(img)
  if (base > top) return { img, x, base, amp, s, z, top }
  let low = img.height
  const d = ctx2d(img).getImageData(0, 0, img.width, img.height).data
  while (low > top && !rowUsed(d, img.width, low - 1)) low--
  return { img, x, base, amp, s, z, top, low }
}

function rowUsed(d: Uint8ClampedArray, w: number, y: number): boolean {
  for (let x = 0; x < w; x++) if ((d[(y * w + x) * 4 + 3] ?? 0) > 0) return true
  return false
}

/** Viento: brisa lenta con ráfagas, entre −1 y 1. */
export function wind(time: number, s: number): number {
  if (soft.still) return 0
  return Math.sin(time * 0.8 + s) * 0.55 + Math.sin(time * 1.9 + s * 2.3) * 0.28 + Math.sin(time * 0.23 + s * 0.4) * 0.17
}

/** Dibuja una lámina mecida; `dx` es el desplazamiento de la escena. */
export function drawSway(ctx: CanvasRenderingContext2D, l: Sway, dx: number, time: number): void {
  const { img, base, top } = l
  const w = img.width
  if (l.amp === 0 || soft.still) {
    ctx.drawImage(img, l.x + dx, 0)
    return
  }
  const v = wind(time, l.s) * l.amp
  if (l.low !== undefined) {
    // Cuelga: el ancla está arriba.
    let from = top
    let off = 9999
    for (let y = top; y <= l.low; y++) {
      const t = (y - base) / Math.max(1, l.low - base)
      const o = y === l.low ? 9998 : Math.round(v * t + Math.sin(time * 2.2 + y * 0.12 + l.s) * l.amp * 0.2 * t)
      if (o === off) continue
      if (y > from) ctx.drawImage(img, 0, from, w, y - from, l.x + dx + off, from, w, y - from)
      from = y
      off = o
    }
    return
  }
  const span = Math.max(1, base - top)
  let from = top
  let off = 9999
  for (let y = top; y <= base; y++) {
    const t = (base - y) / span
    const o = y === base ? 0 : Math.round(v * t * Math.sqrt(t) + Math.sin(time * 2.6 + y * 0.09 + l.s) * l.amp * 0.16 * t)
    if (o === off) continue
    if (off !== 9999 && y > from) ctx.drawImage(img, 0, from, w, y - from, l.x + dx + off, from, w, y - from)
    from = y
    off = o
  }
  if (img.height > from) ctx.drawImage(img, 0, from, w, img.height - from, l.x + dx, from, w, img.height - from)
}

const GLOW = 64
const glows = new Map<string, HTMLCanvasElement>()
/** Resplandor radial horneado por color. */
function glowOf(c: string): HTMLCanvasElement {
  let g = glows.get(c)
  if (!g) {
    g = createCanvas(GLOW, GLOW)
    const x = ctx2d(g)
    const r = x.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2)
    r.addColorStop(0, c)
    r.addColorStop(0.35, `${c}88`)
    r.addColorStop(1, `${c}00`)
    x.fillStyle = r
    x.fillRect(0, 0, GLOW, GLOW)
    glows.set(c, g)
  }
  return g
}

/** Opacidad general de las piezas animadas (la del escenario, que se puede atenuar en Ajustes). */
let A = 1
export function motionAlpha(a: number): void {
  A = a
}

const PUFFS = 6
const puffs = new Map<string, readonly HTMLCanvasElement[]>()
const puffsBy = new WeakMap<Motion, readonly HTMLCanvasElement[]>()
/** Volutas de humo de seis tamaños, con luz arriba y panza en sombra. */
function puffsOf(m: Motion): readonly HTMLCanvasElement[] {
  const known = puffsBy.get(m)
  if (known) return known
  const { c, c2 } = m
  const key = c + c2
  let l = puffs.get(key)
  if (!l) {
    l = Array.from({ length: PUFFS }, (_, k) => {
      const r = Math.round(3 + k * 2.2)
      const p = new Painter(r * 4, r * 3)
      cloud(p, r * 2, r * 2.4, r * 2, r * 1.9, ramp(c, 0.6, c2, hex(mix(rgb(c), [255, 236, 214], 0.4))), k * 7 + 3)
      return p.canvas()
    })
    puffs.set(key, l)
  }
  puffsBy.set(m, l)
  return l
}

/** Piezas animadas de una capa. */
export function drawMotions(ctx: CanvasRenderingContext2D, list: readonly Motion[], z: Depth, dx: number, time: number): void {
  for (const m of list) if (m.z === z) drawMotion(ctx, m, dx, time)
  ctx.globalAlpha = 1
}

export function drawMotion(ctx: CanvasRenderingContext2D, m: Motion, dx: number, time: number): void {
  const x = m.x + dx
  const { y, w, h, s } = m
  switch (m.k) {
    case 'fall': {
      // Vetas que bajan a distinta velocidad y espuma que hierve al pie.
      ctx.fillStyle = m.c
      const n = Math.max(2, Math.round(w * 0.8))
      for (let i = 0; i < n; i++) {
        const l = 4 + GRAIN * grain(i, s) * h * 0.3
        const v = 26 + GRAIN * grain(i, s, 3) * 26
        const p = (time * v + GRAIN * grain(i, s, 5) * (h + l)) % (h + l)
        const a = Math.max(y, y + p - l)
        const b = Math.min(y + h, y + p)
        if (b <= a) continue
        ctx.globalAlpha = A * (0.3 + GRAIN * grain(i, s, 7) * 0.5)
        ctx.fillRect(Math.round(x + GRAIN * grain(i, s, 9) * (w - 1)), Math.round(a), 1, Math.round(b - a))
      }
      ctx.fillStyle = m.c2
      for (let i = 0; i < Math.round(w * 0.7) + 2; i++) {
        const p = (time * (1.1 + GRAIN * grain(i, s, 11)) + GRAIN * grain(i, s, 13)) % 1
        ctx.globalAlpha = A * (0.8 * (1 - p))
        ctx.fillRect(Math.round(x + w / 2 + (GRAIN * grain(i, s, 15) - 0.5) * (w + 5) * (0.6 + p * 0.6)), Math.round(y + h - p * 5), p < 0.4 ? 2 : 1, 1)
      }
      break
    }
    case 'jet': {
      // Surtidor en parábola: `w` es el alcance (con signo) y `h` la altura.
      ctx.fillStyle = m.c
      const n = 14 + Math.round(h * 0.3)
      for (let i = 0; i < n; i++) {
        const p = (time * 0.95 + i / n + s * 0.13) % 1
        const px = x + w * p + (GRAIN * grain(i, s) - 0.5) * 3 * p
        const py = y - 4 * h * p * (1 - p)
        ctx.globalAlpha = A * (0.55 + 0.4 * (1 - p))
        ctx.fillRect(Math.round(px), Math.round(py), p < 0.55 ? 2 : 1, p > 0.7 ? 2 : 1)
      }
      break
    }
    case 'glint': {
      ctx.fillStyle = m.c
      const n = Math.max(2, Math.round(w / 34))
      for (let i = 0; i < n; i++) {
        const p = (time * (0.05 + GRAIN * grain(i, s) * 0.05) + GRAIN * grain(i, s, 3)) % 1
        ctx.globalAlpha = A * (0.75 * Math.sin(p * Math.PI))
        const l = 3 + GRAIN * grain(i, s, 5) * 8
        ctx.fillRect(Math.round(x + ((i + GRAIN * grain(i, s, 7) * 0.6 + p * 0.5) / n) * (w - l)), Math.round(y + GRAIN * grain(i, s, 9) * h), Math.round(l), 1)
      }
      break
    }
    case 'flag': {
      // Bandera por columnas: ondea más cuanto más lejos del mástil.
      const dir = w < 0 ? -1 : 1
      const n = Math.abs(w)
      for (let i = 0; i < n; i++) {
        const o = Math.round(Math.sin(time * 6 - i * 0.55 + s) * (0.3 + (i / n) * 1.5))
        ctx.fillStyle = Math.sin(time * 6 - i * 0.55 + s + 0.9) > 0.1 ? m.c : m.c2
        ctx.fillRect(x + i * dir, y + o, 1, Math.max(1, Math.round(h - (s % 2 === 1 ? (i / n) * h * 0.9 : 0))))
      }
      break
    }
    // Bandera de la Reserva: `w` solo da el sentido (hacia qué lado del mástil ondea).
    case 'crest':
      ctx.globalAlpha = A
      drawCrestFlag(ctx, x, y, h, w < 0 ? -1 : 1, time, s)
      break
    case 'smoke': {
      for (let i = 0; i < 6; i++) {
        const p = (time * 0.16 + i / 6 + s * 0.17) % 1
        const r = Math.round(1 + p * w * 0.5)
        ctx.globalAlpha = A * (0.42 * Math.sin(Math.min(1, p * 4) * Math.PI * 0.5) * (1 - p))
        ctx.fillStyle = i % 2 ? m.c : m.c2
        const px = Math.round(x + p * p * w + Math.sin(time * 0.9 + i * 2) * p * 2)
        const py = Math.round(y - p * h)
        ctx.fillRect(px - r, py - r + 1, r * 2 + 1, r * 2 - 1)
        ctx.fillRect(px - r + 1, py - r, r * 2 - 1, r * 2 + 1)
      }
      break
    }
    case 'ember': {
      const n = Math.max(3, Math.round(w / 14))
      for (let i = 0; i < n; i++) {
        const p = (time * (0.12 + GRAIN * grain(i, s) * 0.16) + GRAIN * grain(i, s, 3)) % 1
        ctx.globalAlpha = A * (Math.sin(p * Math.PI) * (0.6 + 0.4 * Math.sin(time * 9 + i)))
        ctx.fillStyle = i % 3 === 0 ? m.c2 : m.c
        ctx.fillRect(Math.round(x + GRAIN * grain(i, s, 5) * w + Math.sin(time + i * 1.7) * 5), Math.round(y - p * h), i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1)
      }
      break
    }
    case 'glow': {
      // Luz que respira; con `s` alto parpadea como una llama.
      const f = s >= 10 ? 0.72 + 0.16 * Math.sin(time * 11 + s) + 0.12 * Math.sin(time * 17.3 + s * 2) : 0.7 + 0.3 * Math.sin(time * 1.3 + s)
      ctx.globalAlpha = A * (0.5 * f)
      ctx.drawImage(glowOf(m.c), Math.round(x - w / 2), Math.round(y - h / 2), w, h)
      break
    }
    case 'bubbles': {
      ctx.fillStyle = m.c
      const n = Math.max(3, Math.round(w / 9))
      for (let i = 0; i < n; i++) {
        const p = (time * (0.16 + GRAIN * grain(i, s) * 0.16) + GRAIN * grain(i, s, 3)) % 1
        ctx.globalAlpha = A * (0.75 * Math.min(1, (1 - p) * 5))
        const big = GRAIN * grain(i, s, 5) > 0.7
        const px = Math.round(x + GRAIN * grain(i, s, 7) * w + Math.sin(time * 2.4 + i * 1.9) * 1.6)
        const py = Math.round(y - p * h)
        if (big) {
          ctx.fillRect(px, py - 1, 2, 1)
          ctx.fillRect(px - 1, py, 1, 2)
          ctx.fillRect(px + 2, py, 1, 2)
          ctx.fillRect(px, py + 2, 2, 1)
        } else ctx.fillRect(px, py, 1, 1)
      }
      break
    }
    case 'spark': {
      // Chispazo del cable eléctrico, de vez en cuando.
      if (Math.floor(time * 7 + s * 13) % 41 !== 0) break
      ctx.fillStyle = m.c
      ctx.fillRect(x - 3, y, 7, 1)
      ctx.fillRect(x, y - 3, 1, 7)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 1, y - 1, 3, 3)
      break
    }
    case 'drip': {
      ctx.fillStyle = m.c
      const p = (time * 0.45 + s * 0.29) % 1
      if (p < 0.6) {
        ctx.globalAlpha = A * (0.9)
        const q = p / 0.6
        ctx.fillRect(x, Math.round(y + q * q * h), 1, 2)
      } else {
        ctx.globalAlpha = A * (1 - (p - 0.6) / 0.4)
        const r = Math.round((p - 0.6) * 9)
        ctx.fillRect(x - r, y + h + 1, 1, 1)
        ctx.fillRect(x + r, y + h + 1, 1, 1)
      }
      break
    }
    case 'fish': {
      // Banco de peces pequeños que cruza la zona y da la vuelta.
      const n = 5 + (s % 4)
      const u = time * (7 + (s % 3) * 2) + s * 41
      const span = Math.max(1, w)
      const turn = Math.floor(u / span) % 2 === 0
      const at = u % span
      for (let i = 0; i < n; i++) {
        const lag = i * 6 + (i % 2) * 3
        const q = turn ? at - lag : span - at + lag
        if (q < 0 || q > span) continue
        const px = Math.round(x + q)
        const py = Math.round(y + ((i * 7) % h) + Math.sin(time * 1.7 + i) * 2)
        const beat = Math.floor(time * 7 + i) % 2
        ctx.globalAlpha = A * 0.95
        ctx.fillStyle = m.c
        ctx.fillRect(px - 2, py, 4, 2)
        ctx.fillStyle = m.c2
        ctx.fillRect(px + (turn ? -4 : 3), py - beat + (beat ? 0 : 0), 1, 2 + beat)
        ctx.fillRect(px - 1, py, 2, 1)
      }
      break
    }
    case 'bird': {
      // Aves o pterosaurios lejanos en formación, a lo largo de `w`.
      const n = 2 + (s % 3)
      const at = (time * (5 + (s % 4)) + s * 97) % (w + 60)
      ctx.fillStyle = m.c
      ctx.globalAlpha = A * 0.85
      for (let i = 0; i < n; i++) {
        const px = Math.round(x + at - 30 - i * 11)
        const py = Math.round(y + Math.abs(i - 1) * 4 + Math.sin(time * 0.7 + i + s) * h * 0.5)
        const f = Math.sin(time * 5 + i * 1.4 + s)
        const up = f > 0.3 ? -2 : f < -0.3 ? 1 : 0
        ctx.fillRect(px - 1, py, 3, 1)
        ctx.fillRect(px - 4, py + (up >> 1), 3, 1)
        ctx.fillRect(px + 2, py + (up >> 1), 3, 1)
        ctx.fillRect(px - 6, py + up, 2, 1)
        ctx.fillRect(px + 5, py + up, 2, 1)
      }
      break
    }
    case 'beam': {
      // Haz de faro que gira: se estrecha y se apaga al mirar hacia el fondo.
      const a = Math.cos(time * 0.55 + s)
      ctx.fillStyle = m.c
      for (let dir = -1; dir <= 1; dir += 2) {
        const k = a * dir
        if (k < 0.08) continue
        for (let i = 0; i < w * k; i += 6) {
          ctx.globalAlpha = A * soft.beam * (0.05 + 0.1 * k) * Math.min(1, 1.6 * (1 - i / (w * k)))
          ctx.fillRect(dir > 0 ? x + i : x - i - 6, Math.round(y - h * (0.12 + (i / w) * 0.5)), 6, Math.max(1, Math.round(h * (0.24 + i / w))))
        }
      }
      break
    }
    case 'twinkle': {
      // Estrellas que titilan por turnos; las más vivas abren una cruz.
      const n = Math.max(3, Math.round(w / 26))
      for (let i = 0; i < n; i++) {
        const tw = Math.sin(time * (0.6 + GRAIN * grain(i, s) * 1.1) + i * 2.7)
        if (tw < 0.1) continue
        const px = Math.round(x + GRAIN * grain(i, s, 3) * w)
        const py = Math.round(y + GRAIN * grain(i, s, 5) * h)
        ctx.globalAlpha = A * tw
        ctx.fillStyle = i % 3 === 0 ? m.c2 : m.c
        ctx.fillRect(px, py, 1, 1)
        if (tw > 0.82 && i % 3 === 1) {
          ctx.globalAlpha = A * (tw - 0.82) * 4
          ctx.fillRect(px - 2, py, 5, 1)
          ctx.fillRect(px, py - 2, 1, 5)
        }
      }
      break
    }
    case 'plume': {
      // Penacho: las volutas nacen en la boca, crecen, el viento las tumba y se deshacen.
      const l = puffsOf(m)
      const n = 20
      for (let i = n - 1; i >= 0; i--) {
        const p = (time * 0.022 + i / n) % 1
        // Crece hasta dos tercios del camino y después se encoge y se deshace.
        const img = l[Math.min(PUFFS - 1, Math.floor((p < 0.66 ? p / 0.66 : (1 - p) / 0.34) * PUFFS))]
        if (!img) continue
        ctx.globalAlpha = A * Math.min(1, p * 12) * Math.min(1, (1 - p) * 3.4) * 0.94
        const px = x + p * p * w + Math.sin(time * 0.35 + i * 1.9) * 3 * p
        const py = y - Math.sin(p * Math.PI * 0.5) * h + Math.sin(i * 2.3) * 3 * p
        ctx.drawImage(img, Math.round(px - img.width / 2), Math.round(py - img.height * 0.6))
      }
      break
    }
    case 'dust': {
      // Polvo o nieve que el viento arranca de una cresta (`w` con signo: hacia dónde sopla).
      const n = Math.max(5, Math.round(Math.abs(w) / 6))
      const gust = 0.55 + 0.45 * Math.sin(time * 0.5 + s)
      ctx.fillStyle = m.c
      for (let i = 0; i < n; i++) {
        const p = (time * (0.16 + GRAIN * grain(i, s) * 0.2) + GRAIN * grain(i, s, 3)) % 1
        ctx.globalAlpha = A * gust * Math.sin(p * Math.PI) * (0.35 + GRAIN * grain(i, s, 7) * 0.5)
        const len = 2 + Math.round(GRAIN * grain(i, s, 5) * 6)
        const px = x + p * w + (GRAIN * grain(i, s, 9) - 0.5) * 16
        const py = y - Math.sin(p * 2.4) * h * GRAIN * grain(i, s, 11) + p * 4 + Math.sin(time * 1.6 + i) * 1.2
        ctx.fillRect(Math.round(px), Math.round(py), len, 1)
      }
      break
    }
    case 'boil': {
      // Burbuja espesa: se hincha, se tensa y revienta en un anillo.
      const p = (time * (0.2 + (s % 5) * 0.03) + s * 0.37) % 1
      if (p < 0.72) {
        const r = Math.max(1, Math.round((p / 0.72) * w))
        ctx.globalAlpha = A
        for (let j = 0; j <= r; j++) {
          const hw = Math.round(Math.sqrt(r * r - j * j))
          ctx.fillStyle = m.c2
          ctx.fillRect(x - hw, y - j, hw * 2 + 1, 1)
        }
        ctx.fillStyle = m.c
        if (r > 1) ctx.fillRect(x - Math.round(r * 0.45), y - Math.round(r * 0.6), Math.max(1, r >> 1), 1)
      } else if (p < 0.9) {
        const q = (p - 0.72) / 0.18
        const r = Math.round(w * (1 + q * 1.2))
        ctx.globalAlpha = A * (1 - q)
        ctx.fillStyle = m.c
        ctx.fillRect(x - r, y, 2, 1)
        ctx.fillRect(x + r - 1, y, 2, 1)
        ctx.fillRect(x - Math.round(r * 0.6), y - Math.round((1 - q) * w) - 1, 1, 1)
        ctx.fillRect(x + Math.round(r * 0.5), y - Math.round((1 - q) * w) - 2, 1, 1)
      }
      break
    }
    case 'flow': {
      // Grumos candentes que bajan por el cauce.
      const l = m.path
      if (!l) break
      const seg = l.length / 2 - 1
      const n = Math.max(3, Math.round(h / 9))
      for (let i = 0; i < n; i++) {
        const p = (time * 0.075 + i / n + GRAIN * grain(i, s) * 0.06) % 1
        const f = p * seg
        const k = Math.min(seg - 1, Math.floor(f)) * 2
        const u = f - k / 2
        const px = (l[k] ?? 0) * (1 - u) + (l[k + 2] ?? 0) * u
        const py = (l[k + 1] ?? 0) * (1 - u) + (l[k + 3] ?? 0) * u
        ctx.globalAlpha = A * (0.55 + 0.45 * Math.sin(time * 3 + i * 1.9)) * Math.min(1, p * 8, (1 - p) * 8)
        ctx.fillStyle = i % 2 ? m.c : m.c2
        ctx.fillRect(Math.round(px + dx - w / 2 + GRAIN * grain(i, s, 3) * (w - 1)), Math.round(py), i % 3 === 0 ? 2 : 1, 2)
      }
      break
    }
    case 'sparkle': {
      // Destello de cristal, hielo o sal: nace, abre una cruz y se apaga.
      const n = Math.max(1, Math.round(w / 22))
      for (let i = 0; i < n; i++) {
        const f = time * (0.22 + GRAIN * grain(i, s) * 0.16) + GRAIN * grain(i, s, 3)
        const p = f % 1
        if (p > 0.3) continue
        const g = Math.sin((p / 0.3) * Math.PI)
        const turn = Math.floor(f)
        const px = Math.round(x + GRAIN * grain(i, turn, s + 5) * w)
        const py = Math.round(y + GRAIN * grain(i, turn, s + 7) * h)
        ctx.globalAlpha = A * g
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(px, py, 1, 1)
        ctx.fillStyle = m.c
        const r = g > 0.75 ? 3 : g > 0.4 ? 2 : 1
        ctx.fillRect(px - r, py, r, 1)
        ctx.fillRect(px + 1, py, r, 1)
        ctx.fillRect(px, py - r, 1, r)
        ctx.fillRect(px, py + 1, 1, r)
      }
      break
    }
    case 'mist': {
      // Banco de niebla: jirones largos que se cruzan despacio a ras de suelo.
      ctx.fillStyle = m.c
      for (let i = 0; i < 5; i++) {
        const len = w * (0.3 + GRAIN * grain(i, s) * 0.3)
        const px = x + ((((GRAIN * grain(i, s, 3) * w + time * (i % 2 ? 3.1 : -2.3)) % w) + w) % w) - len / 2
        const py = y + GRAIN * grain(i, s, 5) * h + Math.sin(time * 0.3 + i * 2) * 1.5
        for (let j = 0; j < 5; j++) {
          const q = 1 - Math.abs(j - 2) / 3
          ctx.globalAlpha = A * 0.085 * q * (0.7 + 0.3 * Math.sin(time * 0.4 + i))
          ctx.fillRect(Math.round(px + len * (1 - q) * 0.4), Math.round(py + j * 2), Math.round(len * (0.2 + q * 0.8)), 3)
        }
      }
      break
    }
    case 'foam': {
      // Línea de espuma que avanza y se retira.
      ctx.fillStyle = m.c
      const p = Math.sin(time * 0.9 + s)
      for (let i = 0; i < w; i += 3) {
        const o = Math.sin(i * 0.21 + s) * 1.4 + p * h * 0.5
        ctx.globalAlpha = A * (0.45 + 0.4 * Math.sin(i * 0.37 + time * 1.4))
        if (GRAIN * grain(i, s) > 0.3) ctx.fillRect(x + i, Math.round(y + o), 3, 1)
      }
      break
    }
    default:
      if (!drawGrand(ctx, m, x, time, A)) drawCast(ctx, m, x, time, A, glowOf)
  }
}
