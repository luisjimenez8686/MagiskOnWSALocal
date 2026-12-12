import { BACKGROUND } from '../../game/world/BackgroundSystem'
import type { BiomeId } from '../../game/world/BiomeSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { toonPass } from './toonPass'

/**
 * Escenarios pixel art procedurales (respaldo si no hay PNG): 6 biomas x 3 momentos del día.
 * Se hornean UNA vez por (bioma, fase) en canvases pequeños a resolución de arte (320x64) y el
 * renderer solo hace drawImage escalado x2 con el desplazamiento del parallax.
 *
 * Cada capa trae también "luces" (antorchas, runas, humo...) en coordenadas de arte para que el
 * renderer las anime por frame sin volver a hornear.
 */

const W = BACKGROUND.tileWidth
const H = BACKGROUND.layerHeight

export type LightKind = 'torch' | 'rune' | 'smoke' | 'lava' | 'window'

export interface BgLight {
  kind: LightKind
  x: number
  y: number
}

export interface BakedLayer {
  canvas: HTMLCanvasElement
  lights: BgLight[]
}

export interface BakedBackground {
  /** Columna de 1 px con las bandas del cielo (se estira a todo el ancho). */
  sky: HTMLCanvasElement
  far: BakedLayer
  mid: BakedLayer
  /** El bioma dibuja sol/luna/estrellas/nubes (las catacumbas son interiores). */
  openSky: boolean
}

// ---------- Paletas ----------

const SKY: Readonly<Record<BiomeId, Readonly<Record<DayPhase, readonly string[]>>>> = {
  forest: {
    day: ['#5fb4e8', '#6dbdec', '#7cc6ef', '#8ccff2', '#9dd8f4', '#afe0f6', '#c2e8f7', '#d6eff8'],
    dusk: ['#2e1a47', '#4a2159', '#6e2c66', '#9a3b6a', '#c8516a', '#e8735e', '#f59a54', '#fbc66a'],
    night: ['#050816', '#080d22', '#0c132d', '#101a39', '#142045', '#182752', '#1d2f5e', '#23386b'],
  },
  catacombs: {
    day: ['#1c1820', '#1f1b24', '#221e28', '#25212c', '#282430', '#2b2734', '#2e2a38', '#312d3c'],
    dusk: ['#1c1418', '#20171b', '#251a1e', '#2a1d21', '#2f2024', '#342327', '#39262a', '#3e292d'],
    night: ['#0b0c14', '#0d0e18', '#0f111c', '#111420', '#131724', '#151a28', '#171d2c', '#192030'],
  },
  volcano: {
    day: ['#57534e', '#6b5f57', '#7f6b5e', '#937564', '#a87f68', '#bb8a6b', '#cc9670', '#d9a477'],
    dusk: ['#2a0f1a', '#4a1420', '#6e1a22', '#922423', '#b33324', '#d14a24', '#e86a2a', '#f59033'],
    night: ['#0c0508', '#14070c', '#1d0a10', '#270d13', '#321016', '#3e1418', '#4b191b', '#5a1f1d'],
  },
  tundra: {
    day: ['#8fb8d8', '#9cc2de', '#a9cce4', '#b7d6ea', '#c5e0ef', '#d3e9f3', '#e1f1f7', '#eef7fa'],
    dusk: ['#2b2350', '#433068', '#61407c', '#82508a', '#a66190', '#c9768f', '#e4918f', '#f4b39a'],
    night: ['#020611', '#040a1a', '#071024', '#0a152e', '#0d1b38', '#112142', '#15284c', '#1a2f56'],
  },
  coast: {
    day: ['#4f9fd1', '#5ea9d6', '#6eb3db', '#80bee0', '#93c9e5', '#a7d4ea', '#bcdfef', '#d1eaf4'],
    dusk: ['#24163f', '#3d1d52', '#5e2560', '#873266', '#b14465', '#d6605c', '#ee8856', '#f8b66a'],
    night: ['#03060f', '#050a18', '#081022', '#0b162c', '#0e1c36', '#122340', '#162a4a', '#1b3255'],
  },
  astral: {
    day: ['#3b2a73', '#45337f', '#503d8b', '#5c4897', '#6955a2', '#7863ad', '#8973b8', '#9c86c2'],
    dusk: ['#1e0f3a', '#2c1347', '#3c1854', '#4f1e5f', '#652669', '#7d3071', '#963c77', '#b04b7c'],
    night: ['#030212', '#06041c', '#0a0726', '#0e0a30', '#130e3a', '#181244', '#1e174e', '#251d58'],
  },
  // Trono del Vacío: cielo eclipsado (casi negro arriba, halo violeta-dorado en el horizonte).
  void: {
    day: ['#07040f', '#0d0719', '#150b25', '#1f1033', '#2c1542', '#3d1c50', '#57275a', '#7a3a5c'],
    dusk: ['#05030b', '#0a0514', '#12081f', '#1c0c2b', '#281137', '#371744', '#4c1f4e', '#6a2c52'],
    night: ['#020107', '#04020c', '#070412', '#0b0619', '#100921', '#160c2a', '#1d1034', '#26153f'],
  },
}

/** Mezcla dos colores hex (t=0 → a, t=1 → b). */
export function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16)
  const pb = parseInt(b.slice(1), 16)
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t)
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t)
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t)
  return `#${((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0')}`
}

/** Sombrea un color de escenario según la fase (las siluetas lejanas se oscurecen más). */
export function shader(phase: DayPhase, depth: 'far' | 'mid'): (c: string) => string {
  if (phase === 'day') return (c) => c
  if (phase === 'dusk') return (c) => mix(c, '#2a1020', depth === 'far' ? 0.5 : 0.35)
  return (c) => mix(c, '#070b1c', depth === 'far' ? 0.68 : 0.58)
}

function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Contexto de dibujo con envoltura horizontal (el tile debe repetirse sin costuras). */
class Painter {
  readonly ctx: CanvasRenderingContext2D
  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = ctx2d(canvas)
  }
  rect(x: number, y: number, w: number, h: number, color: string): void {
    const ctx = this.ctx
    ctx.fillStyle = color
    const xs = Math.round(x)
    const ys = Math.round(y)
    ctx.fillRect(xs, ys, w, h)
    if (xs + w > W) ctx.fillRect(xs - W, ys, w, h)
    if (xs < 0) ctx.fillRect(xs + W, ys, w, h)
  }
  /** Columna vertical desde `top` hasta el borde inferior. */
  column(x: number, top: number, color: string, w = 1): void {
    this.rect(x, top, w, H - Math.round(top), color)
  }
}

function newLayer(): { p: Painter; lights: BgLight[] } {
  return { p: new Painter(createCanvas(W, H)), lights: [] }
}

/** Desvanecido de la parte alta (24 px de pantalla = 12 de arte) en bandas de 2 px de arte. */
export function applyTopFade(canvas: HTMLCanvasElement): void {
  const ctx = ctx2d(canvas)
  const rows = Math.round(BACKGROUND.fadePx / BACKGROUND.scale)
  const img = ctx.getImageData(0, 0, canvas.width, Math.min(rows, canvas.height))
  const d = img.data
  for (let y = 0; y < img.height; y++) {
    const band = Math.floor(y / 2) * 2
    const a = (band + 1) / (rows + 1)
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4 + 3
      d[i] = Math.round((d[i] ?? 0) * a)
    }
  }
  ctx.putImageData(img, 0, 0)
}

function bakeSky(biome: BiomeId, phase: DayPhase): HTMLCanvasElement {
  const c = createCanvas(1, H)
  const ctx = ctx2d(c)
  const bands = SKY[biome][phase]
  const bh = H / bands.length
  bands.forEach((color, i) => {
    ctx.fillStyle = color
    ctx.fillRect(0, Math.round(i * bh), 1, Math.ceil(bh))
  })
  applyTopFade(c)
  return c
}

/** Perfil de colina/cordillera suave y repetible (periodo = W). */
function ridge(x: number, base: number, amps: readonly number[], phase: number): number {
  let y = base
  amps.forEach((a, i) => {
    y += Math.sin(((x / W) * Math.PI * 2 * (i + 1)) + phase * (i + 1)) * a
  })
  return y
}

export const LIGHT = {
  window: { day: '#1f2937', dusk: '#fbbf24', night: '#fde68a' },
  lava: { day: '#ea580c', dusk: '#f97316', night: '#fdba74' },
  rune: { day: '#7dd3fc', dusk: '#a5f3fc', night: '#67e8f9' },
} as const

// ---------- Bosque del Reino ----------

function forestFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  for (let x = 0; x < W; x++) {
    p.column(x, ridge(x, 40, [4, 2.5, 1.2], 0.6), sh('#5b8f6a'))
  }
  // Colina del castillo.
  for (let x = 0; x < W; x++) {
    const dx = (x - 210) / 70
    const hill = 48 - Math.max(0, 1 - dx * dx) * 18
    p.column(x, Math.min(hill, ridge(x, 50, [2, 1.5], 2.1)), sh('#3f7d4a'))
  }
  // Castillo: muralla, torres con almenas y torre del homenaje.
  const stone = sh('#8b8f9c')
  const dark = sh('#5d6170')
  const roof = sh('#7f1d1d')
  p.rect(186, 22, 48, 10, stone)
  for (let x = 186; x < 234; x += 4) p.rect(x, 20, 2, 2, stone)
  for (const tx of [180, 230]) {
    p.rect(tx, 14, 10, 18, stone)
    p.rect(tx + 8, 14, 2, 18, dark)
    p.rect(tx - 1, 11, 12, 3, roof)
    p.rect(tx + 1, 9, 8, 2, roof)
    p.rect(tx + 3, 7, 4, 2, roof)
  }
  p.rect(203, 8, 14, 24, stone)
  p.rect(215, 8, 2, 24, dark)
  for (let x = 203; x < 217; x += 4) p.rect(x, 6, 2, 2, stone)
  p.rect(209, 1, 1, 5, sh('#4b5563'))
  p.rect(210, 1, 4, 2, sh('#dc2626'))
  // Puerta y ventanas (encendidas al atardecer/noche).
  p.rect(207, 26, 6, 6, sh('#3f2a1d'))
  const win = LIGHT.window[phase]
  for (const [wx, wy] of [
    [183, 18],
    [186, 24],
    [233, 18],
    [206, 12],
    [212, 12],
    [206, 18],
    [212, 18],
    [196, 26],
    [224, 26],
  ] as const) {
    p.rect(wx, wy, 2, 3, win)
    if (phase !== 'day') lights.push({ kind: 'window', x: wx, y: wy })
  }
  // Pinos diminutos en la cresta lejana.
  const r = rng(11)
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * W)
    if (x > 168 && x < 246) continue
    const top = ridge(x, 40, [4, 2.5, 1.2], 0.6) - 4
    p.rect(x, top, 1, 4, sh('#2f5d3a'))
    p.rect(x - 1, top + 2, 3, 2, sh('#2f5d3a'))
  }
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function forestMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(21)
  let x = 4
  while (x < W) {
    if (r() < 0.55) {
      // Pino.
      const h = 22 + Math.floor(r() * 14)
      const base = H
      const green = sh(r() < 0.5 ? '#166534' : '#15803d')
      const light = sh('#22c55e')
      p.rect(x + 4, base - 5, 2, 5, sh('#4a2f1b'))
      for (let i = 0; i < h - 4; i++) {
        const w = 1 + Math.floor((i / (h - 4)) * 9)
        p.rect(x + 5 - Math.floor(w / 2), base - h + i, w, 1, green)
        if (i % 5 === 2 && w > 3) p.rect(x + 5 - Math.floor(w / 2), base - h + i, 1, 1, light)
      }
      x += 9 + Math.floor(r() * 10)
    } else {
      // Roble.
      const h = 18 + Math.floor(r() * 10)
      const leaf = sh(r() < 0.5 ? '#14532d' : '#166534')
      const hi = sh('#3f9a52')
      p.rect(x + 6, H - 8, 3, 8, sh('#5b3a22'))
      for (let yy = 0; yy < h - 6; yy++) {
        const t = yy / (h - 6)
        const w = Math.round(Math.sin(t * Math.PI) * 14) + 2
        p.rect(x + 7 - Math.floor(w / 2), H - h + yy, w, 1, leaf)
        if (yy % 4 === 1) p.rect(x + 7 - Math.floor(w / 2) + 1, H - h + yy, 2, 1, hi)
      }
      x += 15 + Math.floor(r() * 12)
    }
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Catacumbas ----------

function catacombsFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  const wall = sh('#4a4452')
  const mortar = sh('#36313d')
  const shade2 = sh('#403a48')
  for (let y = 0; y < H; y++) p.rect(0, y, W, 1, wall)
  for (let y = 0; y < H; y += 5) {
    p.rect(0, y, W, 1, mortar)
    const off = (y / 5) % 2 === 0 ? 0 : 6
    for (let x = off; x < W; x += 12) p.rect(x, y, 1, 5, mortar)
    for (let x = off + 3; x < W; x += 24) p.rect(x, y + 2, 3, 2, shade2)
  }
  // Arcos góticos profundos.
  const deep = sh('#120f16')
  for (const ax of [20, 120, 220]) {
    const w = 44
    for (let y = 14; y < H; y++) {
      let half = w / 2
      if (y < 30) {
        const t = (y - 14) / 16
        half = Math.round((w / 2) * Math.sqrt(Math.max(0, t * (2 - t))))
      }
      p.rect(ax + w / 2 - half, y, half * 2, 1, deep)
    }
    p.rect(ax + w / 2 - 1, 12, 2, 3, sh('#5b5466'))
  }
  // Ventanales altos con rejas y haz de luz.
  const light = phase === 'day' ? '#fde68a' : phase === 'dusk' ? '#fb923c' : '#93c5fd'
  const beam = phase === 'day' ? 'rgba(253,230,138,0.16)' : phase === 'dusk' ? 'rgba(251,146,60,0.14)' : 'rgba(147,197,253,0.13)'
  for (const wx of [84, 184, 284]) {
    for (let y = 8; y < 34; y++) {
      const half = y < 12 ? Math.max(1, y - 7) : 5
      p.rect(wx + 5 - half, y, half * 2, 1, light)
    }
    for (let bx = wx + 1; bx < wx + 10; bx += 3) p.rect(bx, 8, 1, 26, sh('#1f1b24'))
    p.rect(wx, 20, 10, 1, sh('#1f1b24'))
    const ctx = p.ctx
    ctx.fillStyle = beam
    for (let y = 34; y < H; y++) {
      const shift = Math.round((y - 34) * 0.45)
      ctx.fillRect(wx + shift, y, 10 + Math.round((y - 34) * 0.3), 1)
    }
  }
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function catacombsMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const col = sh('#6b6470')
  const colHi = sh('#857d8a')
  const colDark = sh('#4d4753')
  for (const cx of [30, 130, 230]) {
    p.rect(cx - 2, 16, 14, 3, colHi)
    p.rect(cx - 1, 19, 12, 2, col)
    p.rect(cx, 21, 10, H - 25, col)
    p.rect(cx + 1, 21, 2, H - 25, colHi)
    p.rect(cx + 8, 21, 2, H - 25, colDark)
    p.rect(cx - 2, H - 4, 14, 4, colDark)
    // Antorcha en la columna.
    p.rect(cx + 11, 34, 3, 1, sh('#3f2a1d'))
    p.rect(cx + 12, 31, 2, 3, sh('#5b3a22'))
    lights.push({ kind: 'torch', x: cx + 12, y: 30 })
  }
  // Cadenas colgando.
  const chain = sh('#8a8590')
  const chainDark = sh('#5a5560')
  for (const [cx, len] of [
    [80, 20],
    [92, 12],
    [180, 16],
    [280, 22],
  ] as const) {
    for (let y = 0; y < len; y++) p.rect(cx + (y % 2), 8 + y, 1, 1, y % 2 === 0 ? chain : chainDark)
    p.rect(cx - 1, 8 + len, 3, 2, chainDark)
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Montaña del Dragón ----------

function volcanoFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  // Picos escarpados.
  const r = rng(31)
  const peaks: number[] = []
  for (let i = 0; i < 9; i++) peaks.push(26 + Math.floor(r() * 16))
  for (let x = 0; x < W; x++) {
    const seg = (x / W) * peaks.length
    const i = Math.floor(seg)
    const t = seg - i
    const a = peaks[i % peaks.length] ?? 30
    const b = peaks[(i + 1) % peaks.length] ?? 30
    const tri = 1 - Math.abs(t - 0.5) * 2
    p.column(x, Math.min(a, b) + (Math.max(a, b) - Math.min(a, b)) * (1 - tri) - tri * 6, sh('#4a3a44'))
  }
  // Volcán central.
  const cone = sh('#3b2b33')
  const coneHi = sh('#54404a')
  for (let x = 110; x < 210; x++) {
    const dx = Math.abs(x - 160)
    const top = dx < 8 ? 12 : 12 + (dx - 8) * 0.9
    p.column(x, top, dx < 20 && x < 160 ? coneHi : cone)
  }
  const lava = LIGHT.lava[phase]
  p.rect(153, 11, 14, 2, lava)
  p.rect(156, 10, 8, 1, mix(lava, '#fde047', 0.4))
  // Ríos de lava bajando por la ladera y al fondo.
  for (let y = 13; y < 40; y++) {
    const x = 158 + Math.round(Math.sin(y * 0.3) * 2) + Math.floor((y - 13) * 0.35)
    p.rect(x, y, 2, 1, lava)
  }
  for (let x = 0; x < W; x++) {
    const y = 58 + Math.round(Math.sin(x * 0.07) * 1.5)
    p.rect(x, y, 1, 2, lava)
    if (x % 23 === 0) lights.push({ kind: 'lava', x, y })
  }
  lights.push({ kind: 'smoke', x: 160, y: 10 })
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function volcanoMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(41)
  let x = 6
  while (x < W - 4) {
    const w = 10 + Math.floor(r() * 16)
    const h = 6 + Math.floor(r() * 16)
    const body = sh('#1f1a1e')
    const hi = sh('#4a3f48')
    for (let i = 0; i < w; i++) {
      const t = i / (w - 1)
      const top = H - Math.round(h * (0.35 + 0.65 * Math.sin(t * Math.PI))) - (i % 3 === 0 ? 1 : 0)
      p.column(x + i, top, body)
      if (i < w / 3) p.rect(x + i, top, 1, 1, hi)
    }
    if (r() < 0.5) {
      // Grieta de lava.
      const cx = x + Math.floor(w / 2)
      for (let y = H - h + 4; y < H; y++) p.rect(cx + (y % 3 === 0 ? 1 : 0), y, 1, 1, LIGHT.lava[phase])
      lights.push({ kind: 'lava', x: cx, y: H - Math.floor(h / 2) })
    }
    x += w + 6 + Math.floor(r() * 18)
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Páramo Helado ----------

function tundraFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  const rock = sh('#64748b')
  const snow = sh('#f1f5f9')
  const snowShade = sh('#cbd5e1')
  for (let x = 0; x < W; x++) {
    const top = ridge(x, 32, [9, 6, 3], 1.3)
    p.column(x, top, rock)
    const cap = Math.max(3, Math.round(10 - (top - 20) * 0.5))
    p.rect(x, top, 1, cap, (x % 40) < 18 ? snow : snowShade)
  }
  // Torre en ruinas.
  const stone = sh('#6b7280')
  const dark = sh('#4b5563')
  p.rect(262, 18, 12, 30, stone)
  p.rect(271, 18, 3, 30, dark)
  p.rect(262, 15, 3, 3, stone)
  p.rect(268, 13, 3, 5, stone)
  p.rect(265, 24, 2, 4, phase === 'day' ? sh('#1f2937') : LIGHT.window[phase])
  if (phase !== 'day') lights.push({ kind: 'window', x: 265, y: 24 })
  p.rect(262, 18, 12, 1, snow)
  for (let x = 0; x < W; x++) p.column(x, ridge(x, 54, [2, 1.5], 0.4), sh('#94a3b8'))
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function tundraMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(51)
  let x = 5
  let n = 0
  while (x < W - 6) {
    if (n % 4 === 2) {
      // Monolito rúnico.
      const stone = sh('#475569')
      p.rect(x, H - 20, 7, 20, stone)
      p.rect(x + 1, H - 22, 5, 2, stone)
      p.rect(x + 5, H - 20, 2, 20, sh('#334155'))
      p.rect(x + 1, H - 22, 5, 1, sh('#e2e8f0'))
      const rune = phase === 'night' ? LIGHT.rune.night : sh(LIGHT.rune[phase])
      for (const [rx, ry] of [
        [2, 5],
        [3, 6],
        [2, 9],
        [3, 11],
        [2, 13],
        [3, 13],
      ] as const)
        p.rect(x + rx, H - 22 + ry, 1, 1, rune)
      lights.push({ kind: 'rune', x: x + 3, y: H - 13 })
      x += 14 + Math.floor(r() * 10)
    } else {
      // Pino helado.
      const h = 20 + Math.floor(r() * 14)
      const dark = sh('#1e3a3a')
      const frost = sh('#e0f2fe')
      p.rect(x + 4, H - 4, 2, 4, sh('#3f2a1d'))
      for (let i = 0; i < h - 3; i++) {
        const w = 1 + Math.floor((i / (h - 3)) * 9)
        p.rect(x + 5 - Math.floor(w / 2), H - h + i, w, 1, dark)
        if (i % 4 === 0) p.rect(x + 5 - Math.floor(w / 2), H - h + i, w, 1, frost)
      }
      x += 10 + Math.floor(r() * 12)
    }
    n++
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Costa Abisal ----------

function coastFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  // Mar en el horizonte con crestas de espuma.
  const sea = sh('#1d6f99')
  const seaDeep = sh('#155b80')
  const foam = sh('#cfeefa')
  for (let x = 0; x < W; x++) {
    p.column(x, 42, (x >> 3) % 2 === 0 ? sea : seaDeep)
    if (x % 23 < 3) p.rect(x, 42 + ((x * 7) % 5), 1, 1, foam)
  }
  // Acantilado con faro.
  const rock = sh('#57534e')
  const rockDark = sh('#3f3a36')
  for (let x = 0; x < W; x++) {
    const dx = (x - 70) / 44
    const top = 52 - Math.max(0, 1 - dx * dx) * 22
    if (top < 52) p.column(x, top, x < 70 ? rock : rockDark)
  }
  const tower = sh('#e7e5e4')
  const stripe = sh('#b91c1c')
  p.rect(66, 12, 8, 20, tower)
  for (let y = 14; y < 32; y += 6) p.rect(66, y, 8, 2, stripe)
  p.rect(65, 9, 10, 3, sh('#44403c'))
  p.rect(68, 5, 4, 4, phase === 'day' ? sh('#fef3c7') : LIGHT.window[phase])
  lights.push({ kind: 'window', x: 69, y: 6 })
  // Barco fantasma a lo lejos.
  const hull = sh('#3f2a1d')
  const sail = sh('#cbd5e1')
  p.rect(220, 38, 26, 4, hull)
  p.rect(222, 36, 22, 2, hull)
  p.rect(232, 18, 1, 18, hull)
  p.rect(242, 22, 1, 14, hull)
  for (let i = 0; i < 12; i++) p.rect(226 + Math.floor(i / 3), 20 + i, 6 - Math.floor(i / 4), 1, sail)
  for (let i = 0; i < 9; i++) p.rect(238, 24 + i, 4, 1, sail)
  if (phase !== 'day') {
    p.rect(228, 39, 1, 1, LIGHT.rune[phase])
    lights.push({ kind: 'rune', x: 228, y: 39 })
  }
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function coastMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(61)
  let x = 3
  let n = 0
  while (x < W - 8) {
    if (n % 3 === 1) {
      // Mástil roto de un naufragio con vela rasgada.
      const wood = sh('#5b3a22')
      p.rect(x + 3, H - 30, 2, 30, wood)
      p.rect(x - 2, H - 26, 12, 1, wood)
      const cloth = sh('#e2e8f0')
      for (let i = 0; i < 10; i++) p.rect(x - 1 + (i % 2), H - 25 + i, 9 - Math.floor(i * 0.6), 1, cloth)
      p.rect(x + 1, H - 6, 9, 6, sh('#3f2a1d'))
      x += 18 + Math.floor(r() * 10)
    } else {
      // Roca costera con algas.
      const w = 10 + Math.floor(r() * 12)
      const h = 8 + Math.floor(r() * 12)
      const stone = sh(r() < 0.5 ? '#4b5563' : '#52525b')
      const moss = sh('#166534')
      for (let i = 0; i < w; i++) {
        const t = i / w
        const top = H - Math.round(h * (0.4 + 0.6 * Math.sin(t * Math.PI)))
        p.column(x + i, top, stone)
        if (i % 3 === 0) p.rect(x + i, top, 1, 2, moss)
      }
      x += w + 5 + Math.floor(r() * 14)
    }
    n++
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Ciudadela Astral ----------

function astralFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  const crystal = sh('#a78bfa')
  const crystalHi = sh('#ede9fe')
  const isle = sh('#3730a3')
  // Islas flotantes con agujas de cristal.
  for (const [cx, cy, w] of [
    [40, 26, 30],
    [150, 14, 40],
    [262, 30, 26],
  ] as const) {
    for (let i = 0; i < w; i++) {
      const t = i / w
      const depth = Math.round(Math.sin(t * Math.PI) * 10)
      p.rect(cx + i, cy, 1, depth + 2, isle)
    }
    p.rect(cx, cy, w, 1, sh('#818cf8'))
    for (let k = 0; k < 3; k++) {
      const sx = cx + 5 + k * Math.floor(w / 3)
      const h = 6 + ((sx * 3) % 7)
      for (let i = 0; i < h; i++) p.rect(sx + Math.floor(i / 3) % 2, cy - h + i, Math.max(1, Math.floor(i / 2)), 1, crystal)
      p.rect(sx, cy - h, 1, 1, crystalHi)
    }
  }
  // Ciudadela: agujas centrales unidas por arcos.
  const stone = sh('#c7d2fe')
  const shade = sh('#818cf8')
  for (const [tx, h] of [
    [146, 26],
    [158, 34],
    [170, 22],
  ] as const) {
    p.rect(tx, 14 - h + 26, 6, h - 12, stone)
    p.rect(tx + 5, 14 - h + 26, 1, h - 12, shade)
    p.rect(tx + 2, 14 - h + 22, 2, 4, stone)
    p.rect(tx + 2, 14 - h + 30, 2, 2, phase === 'day' ? sh('#fde68a') : LIGHT.rune[phase])
    lights.push({ kind: 'rune', x: tx + 2, y: 14 - h + 30 })
  }
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function astralMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(71)
  let x = 4
  let n = 0
  while (x < W - 8) {
    if (n % 2 === 0) {
      // Columna rota con runa.
      const h = 16 + Math.floor(r() * 16)
      const stone = sh('#a5b4fc')
      p.rect(x, H - h, 6, h, stone)
      p.rect(x + 4, H - h, 2, h, sh('#6366f1'))
      p.rect(x - 1, H - h, 8, 2, sh('#c7d2fe'))
      p.rect(x + 1, H - h - 2, 2, 2, stone)
      const rune = phase === 'night' ? LIGHT.rune.night : sh('#fde68a')
      p.rect(x + 2, H - Math.floor(h / 2), 1, 2, rune)
      lights.push({ kind: 'rune', x: x + 2, y: H - Math.floor(h / 2) })
      x += 14 + Math.floor(r() * 12)
    } else {
      // Racimo de cristales.
      const c = sh(r() < 0.5 ? '#8b5cf6' : '#a78bfa')
      const hi = sh('#f5f3ff')
      for (let k = 0; k < 3; k++) {
        const h = 6 + Math.floor(r() * 10)
        const cx = x + k * 3
        for (let i = 0; i < h; i++) p.rect(cx, H - h + i, 1 + Math.min(2, Math.floor(i / 3)), 1, c)
        p.rect(cx, H - h, 1, 1, hi)
      }
      x += 12 + Math.floor(r() * 14)
    }
    n++
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

// ---------- Trono del Vacío ----------

function voidFar(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'far')
  // Sol eclipsado: disco negro con corona dorada y rayos.
  const cx = 214
  const cy = 12
  const corona = phase === 'night' ? sh('#c084fc') : sh('#fbbf24')
  for (let y = -11; y <= 11; y++) {
    for (let x = -11; x <= 11; x++) {
      const d = Math.sqrt(x * x + y * y)
      if (d <= 7) p.rect(cx + x, cy + y, 1, 1, '#05030a')
      else if (d <= 8.4) p.rect(cx + x, cy + y, 1, 1, corona)
      else if (d <= 10.5 && (x + y) % 3 === 0) p.rect(cx + x, cy + y, 1, 1, sh('#7c3aed'))
    }
  }
  for (const [dx, dy] of [[0, -14], [14, 0], [-14, 0], [10, -10], [-10, -10]] as const) p.rect(cx + dx, cy + dy, 1, 1, corona)
  lights.push({ kind: 'rune', x: cx, y: cy - 8 })
  // Silueta lejana del trono y columnas quebradas.
  const stone = sh('#312e81')
  const edge = sh('#6d28d9')
  const r = rng(91)
  let x = 2
  while (x < W - 6) {
    const h = 8 + Math.floor(r() * 14)
    const w = 3 + Math.floor(r() * 3)
    p.rect(x, H - h, w, h, stone)
    p.rect(x, H - h, w, 1, edge)
    // Fractura: un hueco diagonal en la cima.
    if (r() < 0.6) p.rect(x + w - 1, H - h, 1, 2, sh('#1e1b4b'))
    x += w + 6 + Math.floor(r() * 16)
  }
  // Trono central: respaldo alto con dos agujas.
  p.rect(118, H - 30, 18, 30, stone)
  p.rect(116, H - 36, 4, 36, stone)
  p.rect(134, H - 36, 4, 36, stone)
  p.rect(118, H - 30, 18, 1, edge)
  p.rect(126, H - 24, 2, 3, phase === 'day' ? sh('#fbbf24') : LIGHT.rune[phase])
  lights.push({ kind: 'rune', x: 126, y: H - 24 })
  toonPass(p.canvas, 'far')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

function voidMid(phase: DayPhase): BakedLayer {
  const { p, lights } = newLayer()
  const sh = shader(phase, 'mid')
  const r = rng(113)
  let x = 6
  let n = 0
  while (x < W - 10) {
    if (n % 2 === 0) {
      // Columna fracturada: fuste partido con el trozo superior flotando.
      const h = 14 + Math.floor(r() * 14)
      const stone = sh('#4338ca')
      const dark = sh('#1e1b4b')
      p.rect(x, H - h, 6, h, stone)
      p.rect(x + 4, H - h, 2, h, dark)
      p.rect(x - 1, H - 2, 8, 2, sh('#6366f1'))
      p.rect(x + 1, H - h - 7, 5, 4, stone)
      p.rect(x + 1, H - h - 7, 5, 1, sh('#a5b4fc'))
      const rune = phase === 'night' ? LIGHT.rune.night : sh('#fbbf24')
      p.rect(x + 2, H - Math.floor(h / 2), 1, 2, rune)
      lights.push({ kind: 'rune', x: x + 2, y: H - Math.floor(h / 2) })
      x += 16 + Math.floor(r() * 14)
    } else {
      // Polvo violeta y dorado suspendido.
      for (let k = 0; k < 7; k++) {
        const c = sh(k % 3 === 0 ? '#fbbf24' : '#c084fc')
        p.rect(x + Math.floor(r() * 14), H - 6 - Math.floor(r() * 26), 1, 1, c)
      }
      x += 10 + Math.floor(r() * 10)
    }
    n++
  }
  toonPass(p.canvas, 'mid')
  applyTopFade(p.canvas)
  return { canvas: p.canvas, lights }
}

const BUILDERS: Readonly<Record<BiomeId, { far: (p: DayPhase) => BakedLayer; mid: (p: DayPhase) => BakedLayer; openSky: boolean }>> = {
  forest: { far: forestFar, mid: forestMid, openSky: true },
  catacombs: { far: catacombsFar, mid: catacombsMid, openSky: false },
  volcano: { far: volcanoFar, mid: volcanoMid, openSky: true },
  tundra: { far: tundraFar, mid: tundraMid, openSky: true },
  coast: { far: coastFar, mid: coastMid, openSky: true },
  astral: { far: astralFar, mid: astralMid, openSky: true },
  void: { far: voidFar, mid: voidMid, openSky: true },
}

/** Hornea el escenario completo de un bioma en una fase (se cachea fuera). */
export function bakeBackground(biome: BiomeId, phase: DayPhase): BakedBackground {
  const b = BUILDERS[biome]
  return { sky: bakeSky(biome, phase), far: b.far(phase), mid: b.mid(phase), openSky: b.openSky }
}
