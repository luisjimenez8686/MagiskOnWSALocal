import { GROUND_Y } from '../../game/config'
import type { DistrictId } from '../../game/park/Habitat'
import { AMBER, ball, bar, board, DARK_STEEL, GLASS, OAK, PINE, post, STEEL } from '../art/build'
import { clump, rock } from '../art/nature'
import { silhouette } from './LandArt'
import { Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { motion, type Depth } from '../Motion'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { BARK, BULB, CREAM, FEET, LEAF, OCEAN, RESERVE, SKYWARD, STONE } from './parkKit'

/** (L4·61, 67) Distritos temáticos: rótulo de la baranda, chapas de recinto y la luz de noche de cada hábitat. */

/** Color de cada distrito en su rótulo y en sus chapas. */
const TINT: Readonly<Record<DistrictId, Ramp>> = {
  forest: RESERVE,
  plains: ramp('#d3a43a', 0.95, '#5a3018', '#fff6c8'),
  swamp: ramp('#5f8f74', 0.95, '#173a40', '#e6ffe0'),
  rocky: ramp('#c06a3e', 0.95, '#4a1c30', '#ffe0b8'),
  snow: ramp('#7fa8d0', 0.95, '#26407a', '#ffffff'),
  water: OCEAN,
  sky: SKYWARD,
}

/** Emblema de 7×7 de cada hábitat. */
const GLYPH: Readonly<Record<DistrictId, readonly string[]>> = {
  forest: ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...#...'],
  plains: ['#..#..#', '.#.#.#.', '.#.#.#.', '..###..', '..###..', '...#...', '...#...'],
  swamp: ['..#..#.', '..#..#.', '#.#.##.', '#.###..', '.##.#..', '#######', '.#####.'],
  rocky: ['...#...', '..##...', '..###..', '.####.#', '.######', '#######', '#######'],
  snow: ['...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'],
  water: ['.......', '.##..##', '#..##..', '.......', '.##..##', '#..##..', '.......'],
  sky: ['.......', '##...##', '.##.##.', '..###..', '...#...', '.......', '.......'],
}

const SIGN_FONT = 'bold 9px "Courier New", monospace'
let ruler: CanvasRenderingContext2D | null = null

function glyph(p: Painter, d: DistrictId, x: number, y: number, c: RGB): void {
  GLYPH[d].forEach((row, j) => {
    for (let i = 0; i < 7; i++) if (row[i] === '#') p.put(x + i, y + j, c)
  })
}

/** Texto nítido, sin suavizado, para rótulos horneados. Devuelve su ancho. */
function lettering(p: Painter | null, text: string, x: number, y: number, c: RGB): number {
  ruler ??= ctx2d(createCanvas(1, 1))
  ruler.font = SIGN_FONT
  const w = Math.ceil(ruler.measureText(text).width) + 2
  if (!p) return w
  const cv = createCanvas(w, 14)
  const g = ctx2d(cv)
  g.font = SIGN_FONT
  g.textBaseline = 'alphabetic'
  g.fillStyle = '#ffffff'
  g.fillText(text, 1, 10)
  const d = g.getImageData(0, 0, w, 14).data
  for (let j = 0; j < 14; j++) for (let i = 0; i < w; i++) if ((d[(j * w + i) * 4 + 3] ?? 0) > 104) p.put(x + i, y + j - 10, c)
  return w
}

/**
 * Rótulo del distrito, con el emblema del hábitat y su nombre. En la Reserva y el Aviario es un pórtico de
 * madera plantado en la baranda del paseo, a dos metros largos sobre el público; en el Oceanario cuelga de la
 * barandilla de la grada (`rim`, su altura). De noche lo alumbran dos faroles: el tablero va en `glow`.
 */
export function districtSign(body: Painter, glow: Painter, d: DistrictId, name: string, cx: number, lit: boolean, rim?: number): void {
  const w = lettering(null, name, 0, 0, [0, 0, 0]) + 22
  const x0 = Math.round(cx - w / 2)
  const y0 = rim === undefined ? FEET - 38 : rim - 15
  const lamps = [x0 + 5, x0 + w - 6]
  if (rim === undefined) for (const x of lamps) post(body, x, y0 - 3, FEET + 2, 3, PINE, { kind: 'wood', cap: true })
  const p = lit ? glow : body
  board(p, x0, y0, w, 15, OAK, AMBER)
  const t = TINT[d]
  p.area(x0 + 2, y0 + 2, x0 + w - 2, y0 + 13, (x, y) => tone(t, 0.1 - (y - y0) * 0.045 + (p.noise(x, y, 5, 9) - 0.5) * 0.25))
  // Chapa clara con el emblema.
  p.area(x0 + 2, y0 + 2, x0 + 15, y0 + 13, (x, y) => (Math.hypot(x - x0 - 8, y - y0 - 7) > 6.1 ? null : tone(CREAM, 0.5)))
  glyph(p, d, x0 + 5, y0 + 4, tone(t, -0.75))
  lettering(p, name, x0 + 19, y0 + 11, tone(t, -0.95))
  lettering(p, name, x0 + 18, y0 + 10, tone(CREAM, 0.85))
  // De noche, los bordes quedan más en penumbra que el centro.
  if (lit) p.glaze(x0, y0, w, 15, [30, 24, 70], (x) => 0.2 + 0.3 * Math.pow(Math.abs(x - cx) / (w / 2), 2))
  for (const x of lamps) {
    if (lit) p.life.push(motion('glow', x, y0 - 6, 34, 30, '#ffcf6a', { s: x % 5 }))
    p.begin()
    p.rect(x - 2, y0 - 9, 5, 5, lit ? BULB : tone(GLASS, 0.3))
    p.rect(x - 2, y0 - 10, 5, 1, tone(DARK_STEEL, 0.3))
    p.end({ ink: 0.55, shadow: 0 })
  }
}

const MEADOW_TINT = ramp('#6fa84a', 0.95, '#1e4238', '#f4ffd0')
/** Ancho del rótulo de la Pradera Mixta. */
export const meadowSignWidth = (name: string): number => lettering(null, name, 0, 0, [0, 0, 0]) + 68

/** (L5·37) Rótulo de la Pradera Mixta: su nombre entre las siluetas de las dos especies que la comparten. */
export function meadowSign(body: Painter, glow: Painter, name: string, a: HTMLCanvasElement, b: HTMLCanvasElement, cx: number, lit: boolean): void {
  const w = meadowSignWidth(name)
  const x0 = Math.round(cx - w / 2)
  const y0 = FEET - 40
  const lamps = [x0 + 5, x0 + w - 6]
  for (const x of lamps) post(body, x, y0 - 3, FEET + 2, 3, PINE, { kind: 'wood', cap: true })
  const p = lit ? glow : body
  board(p, x0, y0, w, 19, OAK, AMBER)
  p.area(x0 + 2, y0 + 2, x0 + w - 2, y0 + 17, (x, y) => tone(MEADOW_TINT, 0.15 - (y - y0) * 0.04 + (p.noise(x, y, 5, 9) - 0.5) * 0.25))
  for (const [k, sil] of [[0, a], [1, b]] as const) {
    const x = k ? x0 + w - 31 : x0 + 3
    p.area(x, y0 + 3, x + 28, y0 + 16, (px, py) => (Math.hypot(Math.max(0, Math.abs(px - x - 13.5) - 8) / 6, (py - y0 - 9) / 6.6) > 1 ? null : tone(CREAM, 0.5 - (py - y0) * 0.02)))
    silhouette(p, sil, x + 14, y0 + 15, 23, 10, tone(MEADOW_TINT, -1))
  }
  lettering(p, name, x0 + 35, y0 + 13, tone(MEADOW_TINT, -1))
  lettering(p, name, x0 + 34, y0 + 12, tone(CREAM, 0.85))
  if (lit) p.glaze(x0, y0, w, 19, [30, 24, 70], (x) => 0.2 + 0.3 * Math.pow(Math.abs(x - cx) / (w / 2), 2))
  for (const x of lamps) {
    if (lit) p.life.push(motion('glow', x, y0 - 6, 34, 30, '#ffcf6a', { s: x % 5 }))
    p.begin()
    p.rect(x - 2, y0 - 9, 5, 5, lit ? BULB : tone(GLASS, 0.3))
    p.rect(x - 2, y0 - 10, 5, 1, tone(DARK_STEEL, 0.3))
    p.end({ ink: 0.55, shadow: 0 })
  }
}

/** Chapa esmaltada del distrito en la baranda de cada uno de sus recintos. */
export function districtBadge(p: Painter, d: DistrictId, x: number, y = FEET - 3): void {
  p.begin()
  p.area(x - 6, y - 6, x + 7, y + 7, (px, py) => {
    const r = Math.hypot(px - x, py - y)
    return r > 6.2 ? null : tone(r > 4.9 ? AMBER : TINT[d], 0.3 - (py - y) * 0.07)
  })
  p.end({ ink: 0.6, shadow: 0.3 })
  glyph(p, d, x - 3, y - 3, tone(CREAM, 0.8))
}

// ------------------------------------------------------------------ luces de hábitat

const EMBER_R = ramp('#e8622c', 1, '#5a1420', '#ffe08a')
const BAMBOO = ramp('#b8a85a', 0.95, '#3a4030', '#fff8c8')
const ENAMEL = ramp('#c8ccd2', 0.9, '#3a4668', '#ffffff')

/** Separación entre luces del mismo recinto (px). */
const LAMP_GAP = 172
/** Resplandor de cada hábitat: lo que baña el suelo y a los animales que pasan cerca. */
const HALO: Readonly<Record<DistrictId, string>> = {
  forest: '#ff9a3c', plains: '#ffcb5a', swamp: '#8effa0', rocky: '#ffab2e', snow: '#ff7a4a', water: '#4ab8ff', sky: '#c9a2ff',
}

/** Haz de luz: color con la opacidad que diga `a` en cada píxel. */
function veil(p: Painter, x0: number, y0: number, x1: number, y1: number, c: RGB, a: (x: number, y: number) => number): void {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const v = a(x, y)
    if (v > 0) p.put(x, y, c, Math.min(1, v))
  }
}

/** Llama de dos lenguas; se pinta encendida, por encima del tinte de la noche. */
function flame(p: Painter, x: number, y: number, s: number): void {
  for (let j = 0; j < 11 * s; j++) {
    const t = j / (11 * s)
    const hw = (1 - t) * 3.4 * s * (0.75 + Math.sin(t * 5) * 0.35)
    for (let i = -Math.ceil(hw); i <= hw; i++) p.put(x + i + Math.sin(t * 4) * 1.3, y - j, Math.abs(i) < hw * 0.45 && t < 0.6 ? rgb('#fff2b0') : t > 0.65 ? rgb('#f2622a') : rgb('#ffb23a'))
  }
}

/**
 * Luz propia del hábitat, plantada al pie del muro del recinto: antorchas en el bosque, faroles dorados en la
 * llanura, linternas verdes con luciérnagas en la marisma, lámparas térmicas en la nieve, balizas ámbar en el
 * roquedal, focos azules junto al agua y farolillos violeta en el aviario. De día se ven apagadas. `body` recibe
 * el aparato (que se tiñe con la hora) y `glow` lo encendido.
 */
export function habitatLamp(body: Painter, glow: Painter, h: DistrictId, x: number, lit: boolean, seed: number, base = GROUND_Y + 1, z: Depth = 1): void {
  const halo = HALO[h]
  const shine = (y: number, w: number, tall: number, s: number): void => {
    if (lit) glow.life.push(motion('glow', x, y, w, tall, halo, { s, z }))
  }
  switch (h) {
    case 'forest': {
      // Antorcha de tronco con aros de hierro y cazoleta de brasas (1,5 m).
      post(body, x, base - 50, base, 5, BARK, { kind: 'wood' })
      for (const y of [base - 40, base - 20]) body.rect(x - 3, y, 6, 2, tone(DARK_STEEL, 0.2))
      body.begin()
      for (let j = 0; j < 6; j++) body.rect(x - 6 + j * 0.6, base - 56 + j, 12 - j * 1.2, 1, tone(DARK_STEEL, 0.5 - j * 0.15))
      body.end({ ink: 0.6, shadow: 0.2 })
      if (lit) {
        flame(glow, x, base - 57, 1)
        glow.life.push(motion('ember', x - 5, base - 60, 10, 22, '#ffb23a', { c2: '#fff0a0', s: seed, z }))
      } else body.rect(x - 4, base - 57, 8, 1, tone(BARK, -0.6))
      shine(base - 58, 104, 92, 10 + (seed % 5))
      break
    }
    case 'plains': {
      // Farol dorado colgado de un cayado.
      post(body, x, base - 58, base, 3, DARK_STEEL, {})
      bar(body, x, base - 57, x + 11, base - 60, 2, DARK_STEEL)
      const lx = x + 11
      body.begin()
      body.rect(lx - 4, base - 55, 9, 2, tone(AMBER, 0.4))
      body.rect(lx - 4, base - 43, 9, 2, tone(AMBER, -0.2))
      body.area(lx - 3, base - 53, lx + 4, base - 43, (px) => tone(GLASS, px === lx ? 0.1 : 0.5 - Math.abs(px - lx) * 0.2))
      body.end({ ink: 0.6, shadow: 0.2 })
      if (lit) glow.area(lx - 3, base - 53, lx + 4, base - 43, (px, y) => (Math.abs(px - lx) + Math.abs(y - base + 48) < 5 ? rgb('#fff4c0') : rgb('#ffc648')))
      if (lit) glow.life.push(motion('glow', lx, base - 48, 96, 84, halo, { s: seed % 7, z }))
      break
    }
    case 'swamp': {
      // Linterna de vidrio verde sobre cañas atadas, con sus luciérnagas.
      for (const d of [-5, 0, 5]) bar(body, x + d, base, x + d * 0.2, base - 38, 2, BAMBOO)
      body.rect(x - 3, base - 30, 7, 2, tone(BARK, 0.3))
      ball(body, x, base - 45, 6, 7, ramp('#6fae7e', 1, '#1c4a3a', '#eaffd8'), { gloss: 0.9 })
      body.rect(x - 3, base - 53, 7, 2, tone(BARK, 0))
      if (lit) {
        glow.area(x - 4, base - 50, x + 5, base - 40, (px, y) => (Math.hypot(px - x, (y - base + 45) * 0.85) > 4.4 ? null : Math.hypot(px - x, y - base + 45) < 2.4 ? rgb('#f4ffd0') : rgb('#a6f58c')))
        for (let k = 0; k < 3; k++) glow.life.push(motion('moth', x - 34 + k * 32, base - 34 - (k % 2) * 16, 26, 14, '#d6ff7a', { c2: '#ffffff', s: seed + k * 3, z }))
      }
      shine(base - 45, 90, 80, seed % 7)
      break
    }
    case 'snow': {
      // Lámpara térmica: mástil con campana y su círculo de calor sobre la nieve.
      post(body, x, base - 66, base, 3, STEEL, { bands: 14 })
      bar(body, x, base - 65, x + 14, base - 65, 2, STEEL)
      body.begin()
      for (let j = 0; j < 8; j++) body.rect(x + 14 - 2 - j, base - 64 + j, 5 + j * 2, 1, tone(ENAMEL, 0.6 - j * 0.12))
      body.end({ ink: 0.6, shadow: 0.2 })
      body.rect(x + 6, base - 56, 17, 1, tone(EMBER_R, lit ? 0.4 : -0.7))
      if (lit) {
        veil(glow, x - 8, base - 55, x + 37, base + 3, rgb('#ff8a4a'), (px, y) => {
          const t = (y - base + 55) / 58
          return (1 - Math.abs(px - x - 14) / (8 + t * 15)) * (0.42 - t * 0.2)
        })
        glow.rect(x + 6, base - 56, 17, 1, rgb('#ffd08a'))
        glow.life.push(motion('mist', x - 6, base - 12, 40, 12, '#ffd8c0', { s: seed, z }), motion('glow', x + 14, base - 40, 78, 92, halo, { s: seed % 7, z }))
      }
      break
    }
    case 'rocky': {
      // Baliza ámbar sobre un hito de piedras.
      rock(body, x, base + 1, 11, 13, STONE, seed, { facet: 5 })
      rock(body, x - 1, base - 9, 7, 9, STONE, seed + 3, { facet: 4 })
      body.begin()
      body.rect(x - 4, base - 21, 8, 3, tone(DARK_STEEL, 0.2))
      body.area(x - 3, base - 28, x + 3, base - 21, (px, y) => tone(AMBER, 0.5 - (px - x + 3) * 0.12 - (y - base + 28) * 0.05))
      body.rect(x - 3, base - 30, 6, 2, tone(DARK_STEEL, 0.5))
      body.end({ ink: 0.6, shadow: 0.2 })
      if (lit) glow.life.push(motion('beacon', x, base - 25, 46, 0, '#ffb22e', { c2: '#fff6c8', s: seed % 6, z }))
      shine(base - 26, 74, 62, seed % 7)
      break
    }
    case 'water': {
      // Foco azul acostado en la orilla, que barre el agua hacia arriba.
      body.begin()
      body.rect(x - 7, base - 3, 14, 3, tone(DARK_STEEL, 0.1))
      body.end({ ink: 0.55, shadow: 0.2 })
      bar(body, x - 4, base - 4, x + 4, base - 13, 7, DARK_STEEL)
      if (lit) {
        veil(glow, x, base - 70, x + 60, base - 8, rgb('#5ac4ff'), (px, y) => {
          const t = (base - 10 - y) / 60
          return t < 0 ? 0 : (1 - Math.abs(px - x - 6 - t * 30) / (4 + t * 15)) * 0.6 * (1 - t)
        })
        glow.rect(x + 2, base - 15, 6, 3, rgb('#e8fbff'))
        glow.life.push(motion('glow', x + 6, base - 13, 54, 46, halo, { s: seed % 7, z }), motion('twinkle', x + 8, base - 60, 40, 44, '#dff6ff', { s: seed, z }))
      }
      break
    }
    case 'sky': {
      // Farolillos violeta en una rama seca.
      bar(body, x, base, x + 2, base - 48, 3, BARK)
      bar(body, x + 2, base - 46, x - 13, base - 56, 2, BARK)
      bar(body, x + 2, base - 42, x + 15, base - 54, 2, BARK)
      for (const [d, y, c] of [[-13, 52, '#c79af0'], [15, 50, '#f0a8d8'], [2, 60, '#a8b4ff']] as const) {
        const q = ramp(c, 0.9, '#3a2470', '#ffffff')
        ball(body, x + d, base - y, 4, 4.6, q, { tex: (_, yy) => (Math.round(yy) % 3 === 0 ? -0.35 : 0) })
        if (lit) glow.area(x + d - 3, base - y - 3, x + d + 4, base - y + 4, (px, yy) => (Math.hypot(px - x - d, yy - base + y) > 3.2 ? null : (yy & 1) ? rgb(c) : rgb('#fff0ff')))
      }
      clump(body, x - 2, base, 7, 5, LEAF, seed, { leaf: 3, ragged: 0.8 })
      shine(base - 52, 92, 80, seed % 7)
      break
    }
  }
}

/** Reparte las luces de un hábitat entre `x0` y `x1`, sin arrimarse a las cercas. */
export function habitatLights(body: Painter, glow: Painter, h: DistrictId, x0: number, x1: number, lit: boolean, seed: number, base?: number, z?: Depth): void {
  const span = x1 - x0 - 90
  const n = Math.max(1, Math.round(span / LAMP_GAP))
  for (let i = 0; i < n; i++) habitatLamp(body, glow, h, Math.round(x0 + 45 + (span * (i + 0.5)) / n), lit, seed + i * 5, base, z)
}
