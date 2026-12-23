import type { DayPhase } from '../game/world/DayNightSystem'
import { AMBER, ball, bar, board, cable, GLASS, LIT, OAK, pane, PINE, post, roof, wall, WHITE } from './art/build'
import { clump, frond } from './art/nature'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type RGB } from './art/Painter'
import { gradeLit } from './backgrounds/biomeKit'
import { emblem } from './Crest'
import { BONE, BRONZE, BULB, CORAL, CREAM, isLit, LEAF, LEAF_D, LIGHTS, PINK, STONE, TEAL, YEL } from './park/parkKit'
import { shrink } from './SanctuaryArt'
import { dinoSheets } from './sprites/HdDinosaurs'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L3·31) Decoraciones del Parque compradas con Medallas de Campo, pintadas a la escala de cada sitio:
 *  - `k` = 1 en el Safari, donde una persona mide 62 px. La estatua es un T. rex a tamaño natural, el arco deja
 *    pasar el Rover y el farol mide algo más que una persona y media.
 *  - `k` ≈ 0,4 en el fondo del Parque, donde un visitante mide 16 px: la misma pieza con menos detalle.
 */
export const STATUE_W = 156
export const STATUE_H = 122
export const ARCH_W = 300
/** Ancho de torre a torre. */
const SPAN = 262
export const ARCH_H = 122
export const LANTERN_W = 30
export const LANTERN_H = 96

const RESIN = ramp('#e08a1c', 1, '#5a1c14', '#fff4b0')
const TILE = ramp('#c4552e', 1, '#4a1830', '#ffd2a0')
const IRON = ramp('#46536a', 1, '#101628', '#d4e0f4')

// ------------------------------------------------------------------ estatua

/** T. rex de resina: la luz atraviesa lo delgado (patas, cola, hocico) y se hunde en lo grueso. */
function resin(p: Painter, src: HTMLCanvasElement, x0: number, y0: number, lit: boolean): void {
  const w = src.width
  const h = src.height
  const d = ctx2d(src).getImageData(0, 0, w, h).data
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (d[(y * w + x) * 4 + 3] ?? 0) > 90
  const lum = (x: number, y: number): number => {
    const i = (y * w + x) * 4
    return (0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0)) / 255
  }
  p.begin()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue
    let depth = 1
    while (depth < 12 && solid(x - depth, y) && solid(x + depth, y) && solid(x, y - depth) && solid(x, y + depth)) depth++
    const l = lum(x, y)
    // Vetas de flujo de la resina, burbujas y brillo de canto por arriba.
    const flow = Math.sin((x * 0.5 + y) * 0.34 + p.noise(x, y, 14, 3) * 7) * 0.13
    const rim = !solid(x - 1, y - 1) || !solid(x, y - 1) ? 0.5 : 0
    const bubble = p.noise(x, y, 1, 8) > 0.985 ? 0.7 : 0
    // De noche la iluminan los proyectores del suelo: luz desde abajo y sombra fría en el lomo.
    const light = lit ? 0.1 + (y / h - 0.45) * 0.95 - (rim ? 0.35 : 0) : 0
    p.put(x0 + x, y0 + y, tone(RESIN, 0.62 - depth * 0.095 + (l - 0.45) * 1.15 + flow + rim + bubble + light))
  }
  p.end({ ink: 0.62, shadow: 0 })
}

/** Estatua de ámbar sobre pedestal de piedra con placa, jardinera y proyectores. */
export function paintStatue(p: Painter, cx: number, base: number, k: number, part: 'all' | 'base' | 'figure' = 'all', lit = false): void {
  const n = (v: number): number => Math.round(v * k)
  const big = k > 0.7
  const w = n(124)
  if (part !== 'figure') pedestal(p, cx, base, n, big, w)
  if (part === 'base') return
  const sheet = dinoSheets('trex').normal
  const one = createCanvas(sheet.frameWidth, sheet.frameHeight)
  ctx2d(one).drawImage(sheet.canvas, 0, (sheet.rows['idle'] ?? 0) * sheet.frameHeight, one.width, one.height, 0, 0, one.width, one.height)
  const fig = big ? one : shrink(one, Math.round(one.width * k), Math.round(one.height * k))
  resin(p, fig, Math.round(cx - fig.width / 2), base - n(22) - fig.height + 1, lit)
}

function pedestal(p: Painter, cx: number, base: number, n: (v: number) => number, big: boolean, w: number): void {
  // Jardinera, tres escalones y dado con moldura.
  for (const [i, [hw, y, h]] of [[w / 2, 0, 5], [w / 2 - n(8), n(5), 13], [w / 2 - n(5), n(18), 4]].entries()) {
    const top = base - (y ?? 0) - n(h ?? 4)
    wall(p, cx - (hw ?? 0), top, cx + (hw ?? 0), base - (y ?? 0), 'stone', i === 1 ? STONE : CREAM, { seed: 5 + i, size: i === 1 ? (big ? 12 : 5) : 40, l: i === 2 ? 0.25 : 0, eave: i === 1 && big ? 3 : 0 })
    if (big) p.rect(cx - (hw ?? 0) + 1, top, (hw ?? 0) * 2 - 1, 1, tone(CREAM, 0.95), 0.8)
  }
  if (big) {
    board(p, cx - 21, base - 16, 43, 10, BRONZE, OAK)
    for (let i = 0; i < 8; i++) p.rect(cx - 16 + i * 4, base - 13, 3, 1, tone(BRONZE, 0.95))
    p.rect(cx - 11, base - 10, 23, 1, tone(BRONZE, 0.8))
    for (const s of [-1, 1]) {
      clump(p, cx + s * 45, base - 5, 13, 7, LEAF, 4 + s, { leaf: 3, ragged: 0.8, dots: s < 0 ? CORAL : PINK, dotAmount: 0.3 })
      // Proyector de suelo.
      ball(p, cx + s * 66, base - 4, 4, 3, IRON, { base: base - 2 })
      p.rect(cx + s * 66 - s * 3 - 1, base - 7, 3, 2, BULB)
    }
  } else {
    p.rect(cx - 4, base - n(12), 9, 2, tone(BRONZE, 0.6))
    for (const s of [-1, 1]) clump(p, cx + s * n(48), base - 2, 5, 3, LEAF, 4 + s, { leaf: 2, dots: s < 0 ? CORAL : PINK, dotAmount: 0.3 })
  }
}

// ------------------------------------------------------------------ arco

const GLYPH: Readonly<Record<string, readonly string[]>> = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
}
/** La misma letra para el letrero del fondo del Parque: 3×5 px. */
const SMALL: typeof GLYPH = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  M: ['#.#', '###', '###', '#.#', '#.#'],
  B: ['##.', '#.#', '##.', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  F: ['###', '#..', '##.', '#..', '#..'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  I: ['#', '#', '#', '#', '#'],
}
const NAME = 'AMBER  FRONTIER'

/** Rótulo en relieve con letra propia de 7 px de alto (nada de tipografías suavizadas). */
function lettering(p: Painter, cx: number, y: number, font: typeof GLYPH, hi: RGB, lo: RGB, shade: RGB): void {
  let w = 0
  for (const ch of NAME) w += (font[ch]?.[0]?.length ?? 1) + 1
  let x = Math.round(cx - w / 2)
  for (const ch of NAME) {
    const g = font[ch]
    g?.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] === '#') {
        p.put(x + i + 1, y + j + 1, shade)
        p.put(x + i, y + j, j < 3 ? hi : lo)
      }
    })
    x += (g?.[0]?.length ?? 1) + 1
  }
}

/** Costilla de saurópodo que hace de jabalcón: arranca vertical en la torre y se curva hasta la viga. */
function rib(p: Painter, x0: number, y0: number, x1: number, y1: number, w: number): void {
  p.begin()
  const steps = Math.max(8, Math.round((Math.abs(x1 - x0) + Math.abs(y1 - y0)) * 1.4))
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI / 2)
    const x = x1 + (x0 - x1) * Math.cos(a)
    const y = y0 + (y1 - y0) * Math.sin(a)
    const r = w * (1.1 - 0.5 * (i / steps))
    for (let u = -r; u <= r; u += 0.5) for (let v = -r; v <= r; v += 0.5) if (u * u + v * v <= r * r) p.put(x + u, y + v, tone(BONE, 0.35 - ((u + v) / Math.max(1, r)) * 0.4 + (p.noise(x, y, 3, 4) - 0.5) * 0.35))
  }
  p.end({ ink: 0.62, shadow: 0.3 })
}

/** Arco de entrada: dos atalayas de piedra y madera unidas por costillas fósiles y el gran letrero. */
export function paintArch(p: Painter, cx: number, base: number, k: number, lit: boolean): void {
  const n = (v: number): number => Math.round(v * k)
  const big = k > 0.7
  const half = n(SPAN / 2)
  const tw = n(30)
  for (const s of [-1, 1]) {
    const x = cx + s * (half - n(9)) - (s > 0 ? tw : 0)
    const mid = x + tw / 2
    // Zócalo ataluzado de piedra, piso de tablas con ventanuco y tejado con remate de ámbar.
    wall(p, x - n(4), base - n(56), x + tw + n(4), base, 'stone', STONE, { seed: 11 + s, size: big ? 8 : 4, dirt: 0.5, dirtRamp: LEAF_D, l: s * -0.1, cut: (px, y) => Math.abs(px - mid) < tw / 2 + ((y - base + n(56)) / n(56)) * n(4) })
    wall(p, x - n(1), base - n(94), x + tw + n(1), base - n(56), 'plank', PINE, { seed: 7 + s, size: big ? 4 : 2, eave: big ? 4 : 1, l: s * -0.08 })
    for (const dx of [0, tw - n(4)]) post(p, x + dx + n(2), base - n(95), base - n(55), Math.max(2, n(4)), OAK, { kind: 'wood' })
    wall(p, x - n(3), base - n(59), x + tw + n(3), base - n(55), 'plank', OAK, { size: 40, l: 0.2 })
    if (big) {
      pane(p, mid - 5, base - 85, 10, 14, { frame: OAK, lit, cols: 2, rows: 2, sill: true, arched: true })
      // Escalera de cuerda, saetera y placa con la gota.
      emblem(p, mid, base - 30, 6)
      for (const dy of [-46, -14]) for (const dx of [-9, 9]) p.rect(mid + dx - 1, base + dy, 2, 2, tone(BRONZE, 0.8))
    } else p.rect(mid - 1, base - n(82), 3, 4, lit ? BULB : tone(GLASS, 0.4))
    roof(p, x - n(8), x + tw + n(8), base - n(114), base - n(92), tw / 2 + n(5), 'tile', TILE, { seed: 3 + s, l: s * -0.08 })
    ball(p, mid, base - n(116), Math.max(1.4, n(3.6)), Math.max(1.6, n(4.4)), AMBER, { gloss: 1 })
    // Estandarte de su lado: helecho a la izquierda y mar a la derecha.
    if (big) {
      const r = s < 0 ? LEAF : TEAL
      const bx = mid + s * 23
      bar(p, mid + s * 15, base - 88, bx + s * 6, base - 88, 1.4, IRON)
      p.begin()
      p.area(bx - 5, base - 87, bx + 6, base - 58, (px, y) => (y > base - 63 && Math.abs(px - bx) < (y - base + 63) * 1.1 ? null : tone(r, 0.4 - Math.sin((y - base) * 0.35) * 0.18 - (px - bx) * 0.05)))
      p.end({ ink: 0.55, shadow: 0.25 })
      emblem(p, bx, base - 74, 3)
    }
    // Enredadera que trepa por una torre y mata florida al pie de las dos.
    if (s < 0) for (let i = 0; i < (big ? 13 : 5); i++) clump(p, x + n(2) + Math.sin(i * 1.3) * n(5), base - n(8) - i * (big ? 6 : 6), big ? 4.5 : 2, big ? 3.4 : 1.6, i % 3 ? LEAF_D : LEAF, i, { leaf: 2, dots: PINK, dotAmount: i % 4 ? 0 : 0.35 })
    clump(p, mid + s * n(13), base, n(13), n(9), LEAF, 21 + s, { leaf: big ? 3 : 2, ragged: 0.9, dots: s < 0 ? YEL : CORAL, dotAmount: 0.2 })
    if (big) for (const a of [-2.5, -2, -1.2, -0.7]) frond(p, mid - s * 12, base - 1, a, 15, 1.1, LEAF_D, 4)
  }
  // Viga maestra con riostras y letrero en relieve colgado de cadenas.
  const y = base - n(92)
  for (const s of [-1, 1]) for (const [d, u] of [[30, 34], [16, 20]] as const) if (big || d > 20) rib(p, cx + s * (half - tw - n(11)), base - n(92 - u), cx + s * (half - tw - n(11 + d)), y + n(2), Math.max(1, n(2.6)))
  bar(p, cx - half + tw, y, cx + half - tw, y, Math.max(2, n(6)), OAK)
  if (big) p.rect(cx - half + tw + 8, y - 3, (half - tw) * 2 - 16, 1, tone(PINE, 0.9), 0.7)
  const sw = big ? 62 : 29
  const top = base - n(big ? 108 : 112)
  const sh = big ? 25 : 12
  board(p, cx - sw, top, sw * 2 + 1, sh, OAK, BRONZE)
  if (big) {
    wall(p, cx - sw + 4, top + 4, cx + sw - 3, top + sh - 4, 'plank', TEAL, { size: 6, seed: 4, l: -0.35 })
    lettering(p, cx, top + 9, GLYPH, lit ? BULB : tone(AMBER, 0.95), lit ? tone(LIT, 0.7) : tone(AMBER, 0.45), tone(OAK, -1))
    for (const dx of [-sw + 5, sw - 5]) for (const dy of [3, sh - 4]) p.put(cx + dx, top + dy, tone(BRONZE, 1))
    // Bombillas que cuelgan de torre a torre bajo la viga.
    for (const s of [-1, 1]) {
      const a = cx + s * (half - tw - 2)
      const b = cx + s * 40
      cable(p, a, y + 8, b, y + 16, 7, tone(IRON, -0.4))
      for (let i = 1; i < 6; i++) {
        const t = i / 6
        p.rect(a + (b - a) * t - 1, y + 9 + 8 * t + Math.sin(t * Math.PI) * 7, 2, 3, lit ? BULB : tone(AMBER, 0.6))
      }
    }
    // Amonita de bronce que corona el letrero.
    p.begin()
    p.area(cx - 10, top - 13, cx + 11, top + 6, (x, yy) => {
      const dx = x - cx
      const dy = yy - top + 4
      const d = Math.hypot(dx, dy)
      if (d > 8.6) return null
      const turn = (Math.atan2(dy, dx) / (Math.PI * 2) + 1 + d / 3.6) % 1
      return turn < 0.2 && d > 1.5 ? tone(BRONZE, -0.75) : tone(d < 2 ? AMBER : BRONZE, 0.55 - (dx + dy) * 0.055 + (Math.abs(((Math.atan2(dy, dx) * 14) / Math.PI) % 1) < 0.35 ? -0.22 : 0))
    })
    p.end({ ink: 0.65, shadow: 0.35 })
  } else {
    p.rect(cx - sw + 2, top + 2, sw * 2 - 3, sh - 4, tone(TEAL, -0.45))
    lettering(p, cx, top + 4, SMALL, lit ? BULB : tone(AMBER, 0.95), lit ? BULB : tone(AMBER, 0.6), tone(TEAL, -0.95))
    ball(p, cx, top - 2, 3, 3, BRONZE, { gloss: 1 })
  }
}

// ------------------------------------------------------------------ farol

/** Farol ámbar: fuste forjado con voluta y una gran gota de cristal en su jaula. */
export function paintLantern(p: Painter, cx: number, base: number, k: number, lit: boolean): void {
  const n = (v: number): number => Math.round(v * k)
  const big = k > 0.7
  const top = base - n(96)
  wall(p, cx - n(9), base - n(7), cx + n(9) + 1, base, 'stone', STONE, { size: big ? 6 : 3, seed: 2 })
  if (big) {
    ball(p, cx, base - 11, 6, 5, IRON, { base: base - 7 })
    post(p, cx, top + 29, base - 8, 4, IRON, { bands: 22 })
    // Ramaje de hierro que nace del fuste y sostiene la gota.
    for (const s of [-1, 1]) {
      p.begin()
      for (let i = 0; i <= 26; i++) {
        const t = i / 26
        const a = t * Math.PI * 1.5
        p.rect(cx + s * (2 + Math.sin(a) * 7 * (1 - t * 0.35) + t * 2), top + 40 - t * 15 + Math.sin(a * 2) * 1.5, 2, 2, tone(IRON, 0.5 - t * 0.3))
      }
      p.end({ ink: 0.55, shadow: 0.1 })
      clump(p, cx + s * 5, base - 9, 5, 4, LEAF, 5 + s, { leaf: 2, dots: YEL, dotAmount: 0.3 })
    }
    for (const y of [base - 38, base - 60]) {
      p.begin()
      p.rect(cx - 3, y, 7, 3, tone(BRONZE, 0.5))
      p.rect(cx - 3, y + 2, 7, 1, tone(BRONZE, -0.4))
      p.end({ ink: 0.5, shadow: 0.1 })
    }
  } else post(p, cx, top + n(24), base - n(6), 2, IRON)
  const cy = top + n(18)
  const r = big ? 8 : 3
  p.begin()
  p.area(cx - r - 1, top + n(3), cx + r + 2, cy + r + 1, (x, y) => {
    const dy = y - cy
    const hw = dy > 0 ? Math.sqrt(Math.max(0, r * r - dy * dy)) : r * Math.pow(clamp(1 + dy / (r * 1.75), 0, 1), 0.62)
    const dx = x - cx
    if (Math.abs(dx) > hw + 0.2) return null
    if (big && (x === cx - 4 || x === cx + 4) && dy > -7) return tone(IRON, 0.2)
    const core = 1 - Math.hypot(dx, dy) / (r * 1.3)
    if (lit) return core > 0.35 || !big ? BULB : tone(LIT, 0.35 + core + (bayer(x, y) - 0.5) * 0.3)
    return tone(RESIN, 0.35 - (dx + dy) * (big ? 0.07 : 0.16) + (dx < -hw * 0.35 && dy < 0 ? 0.55 : 0))
  })
  p.end({ ink: 0.65, shadow: 0 })
  p.begin()
  if (big) {
    p.area(cx - 6, top - 1, cx + 7, top + 6, (x, y) => (Math.abs(x - cx) > (y - top + 1) * 1.05 ? null : tone(IRON, 0.5 - (x - cx) * 0.09 - (y - top) * 0.05)))
    p.rect(cx - 5, cy + r - 1, 11, 2, tone(IRON, 0.35))
  } else p.rect(cx - 1, top, 3, 2, tone(IRON, 0.4))
  p.end({ ink: 0.6, shadow: 0 })
}

// ------------------------------------------------------------------ láminas del Safari

export function amberStatueArt(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(STATUE_W, STATUE_H)
  const on = isLit(phase)
  paintStatue(p, STATUE_W / 2, STATUE_H - 1, 1, on ? 'base' : 'all')
  gradeLit(p, phase, LIGHTS, on ? 0.9 : 1)
  if (on) {
    p.glow(STATUE_W / 2, STATUE_H - 16, 74, 26, rgb('#ffb84a'), 0.45)
    paintStatue(p, STATUE_W / 2, STATUE_H - 1, 1, 'figure', true)
  }
  return p.canvas()
}

export function entranceArchArt(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(ARCH_W, ARCH_H)
  const on = isLit(phase)
  paintArch(p, ARCH_W / 2, ARCH_H - 1, 1, on)
  gradeLit(p, phase, LIGHTS)
  if (on) {
    p.glow(ARCH_W / 2, 26, 96, 28, mix(WHITE[4], AMBER[4], 0.6), 0.28)
    for (const s of [-1, 1]) p.glow(ARCH_W / 2 + s * 112, 40, 34, 34, rgb('#ffcf6a'), 0.35)
  }
  return p.canvas()
}

export function amberLanternArt(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(LANTERN_W, LANTERN_H)
  const on = isLit(phase)
  paintLantern(p, LANTERN_W / 2 - 1, LANTERN_H - 1, 1, on)
  gradeLit(p, phase, LIGHTS)
  if (on) p.glow(LANTERN_W / 2 - 1, 22, 24, 40, rgb('#ffcf6a'), 0.45)
  return p.canvas()
}
