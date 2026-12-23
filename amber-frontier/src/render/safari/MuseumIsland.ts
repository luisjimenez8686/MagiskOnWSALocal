import { GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import { SKELETON_IDS, type SkeletonId } from '../../game/sanctuary/Lab'
import { AMBER, ball, board, door, GLASS, lamp, LIT, poly, post, STEEL, wall } from '../art/build'
import { treeFern } from '../art/flora'
import { clump, ground, rock } from '../art/nature'
import { bayer, clamp, ramp, tone, type Painter } from '../art/Painter'
import { skeletonMount } from '../LabArt'
import { motion } from '../Motion'
import { mountSmall } from '../park/MuseumFacade'
import { emblem } from '../Crest'
import { banner, BARK, BONE, BRONZE, CREAM, FERN, INDOOR, LEAF, LIME, PINK, PURPLE, SHINGLE, SOIL, STONE, TEAL, TERRA, topiary, TURF, VERDIGRIS, WARM, YEL } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { beach, GATES, track, type Strip } from './islandKit'
import { rise } from './LandIsland'

/**
 * Isla del Museo: una galería de veintiocho metros con diez ventanales, uno por esqueleto del catálogo —el que
 * falta, tapado con su lona—, el pórtico en el centro y dos esqueletos montados al aire libre en los extremos.
 */
const G = GROUND_Y + 4
const HALL_L = 230
const HALL_R = 1170
const MID = SAFARI.islandW / 2
/** Ancho de cada vano y medio pórtico. */
const BAY = 80
const PORCH = 66
const MARBLE = ramp('#e2d8c2', 0.85, '#6a5a78', '#fffdf0')
const VELVET = ramp('#5f3a4a', 0.9, '#22142e', '#e8b8a0')
const LINEN = ramp('#d8cdb4', 0.85, '#6a6078', '#ffffff')

const bayX = (i: number): number => (i < 5 ? MID - PORCH - 2 - (5 - i) * BAY : MID + PORCH + 3 + (i - 5) * BAY)

export function* museumSection(st: Strip, part: 0 | 1 | 2): Generator<void, void> {
  const on = st.lit
  const [a, b] = part === 0 ? [12, GATES[0] + 30] : part === 1 ? [GATES[0] - 30, GATES[1] + 30] : [GATES[1] - 30, SAFARI.islandW - 12]
  if (part !== 1) {
    rise(st, a, b, 'forest', 70 + part)
    yield
    st.swing(1, GROUND_Y + 3, 2, 2.2 + part, (p) => {
      const o = part === 0 ? 0 : 1
      treeFern(p, o ? 1206 : 196, G, 82, FERN, BARK, 1 + o)
      treeFern(p, o ? 1384 : 20, G, 66, LEAF, BARK, 3 + o)
    })
  }
  st.still(1, (p) => {
    if (part === 1) ground(p, () => 122, GAME_HEIGHT, SOIL, { turf: TURF, blades: 2, turfH: 4, seed: 13 })
    else {
      const [l, r] = part === 0 ? [8, st.x1] : [st.x0, SAFARI.islandW - 8]
      p.area(l, 122, r, GAME_HEIGHT, (x, y) => tone(y < 126 ? TURF : SOIL, 0.4 - (y - 122) * 0.05 + (hash(x, y, 3) - 0.5) * 0.5))
      beach(p, part === 0 ? -1 : 1, 9 + part)
    }
    gallery(p, Math.max(HALL_L, st.x0), Math.min(HALL_R, st.x1))
    for (let i = 0; i < 10; i++) {
      const x = bayX(i)
      if (x + BAY > st.x0 - 4 && x < st.x1 + 4) bay(p, x, SKELETON_IDS[i] ?? 'trex', st.s.museum, on)
    }
    if (part === 1) portico(p, on)
    if (part === 0) pavilion(p, HALL_L, -1)
    if (part === 2) pavilion(p, HALL_R, 1)
    track(p, part === 0 ? 4 : st.x0, part === 2 ? SAFARI.islandW - 5 : st.x1)
    if (part !== 1) outdoor(p, SAFARI.museumStops[part === 0 ? 0 : 1], st.s.museum[part === 0 ? 0 : 1] ?? null, on)
  }, {
    light: on ? (p) => {
      if (part !== 1) p.glow(SAFARI.museumStops[part === 0 ? 0 : 1], 82, 104, 46, WARM, 0.34)
      for (let i = 0; i < 10; i++) {
        const c = bayX(i) + BAY / 2
        if (c < st.x0 - 40 || c > st.x1 + 40) continue
        p.glow(c, 74, 44, 34, WARM, 0.22)
        if (i % 2 === 0) p.life.push(motion('glow', c, 74, 96, 70, '#ffcf6a', { s: i }))
      }
    } : undefined,
  })
  yield
  st.still(1, (p) => {
    for (let i = 0; i <= 10; i++) {
      const x = i < 5 ? bayX(i) : i === 5 ? MID - PORCH - 2 : bayX(i - 1)
      if (x < st.x0 || x > st.x1) continue
      clump(p, x, G - 1, 9, 6, i % 2 ? LEAF : LIME, 50 + i, { leaf: 3, ragged: 0.8, dots: i % 2 ? PINK : YEL, dotAmount: 0.22 })
    }
    if (part === 1) for (const s of [-1, 1]) {
      topiary(p, MID + s * 74, G, 34, s + 9, true)
      lamp(p, MID + s * (PORCH + 2 + BAY), G, 60, STEEL, { lit: on, arm: 6 })
    }
  })
}

/** Cuerpo corrido: muro de mármol, zócalo, cornisa, friso de helechos fósiles y lucernario. */
function gallery(p: Painter, x0: number, x1: number): void {
  // Lucernario a dos aguas de cristal y bronce.
  p.begin()
  p.area(x0, 13, x1, 29, (x, y) => {
    const u = Math.min(x - HALL_L, HALL_R - x)
    if (y < 13 + Math.max(0, 16 - u * 0.5)) return null
    if (y < 15) return tone(VERDIGRIS, 0.8 - (y - 13) * 0.6)
    return (x - HALL_L) % 14 < 2 ? tone(VERDIGRIS, 0.3) : tone(GLASS, 0.5 - (y - 15) * 0.05 + ((x + y * 2) % 43 < 9 ? 0.4 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
  wall(p, x0, 30, x1, G, 'stone', MARBLE, { size: 9, seed: 7 })
  p.begin()
  p.area(x0, 28, x1, 42, (x, y) => {
    const k = y - 28
    if (k < 3) return tone(MARBLE, 0.95 - k * 0.25)
    if (k === 3 || k === 12) return tone(MARBLE, -0.5)
    if (k > 12) return tone(MARBLE, 0.6)
    // Friso: hojas de helecho alternadas con amonites.
    const m = (x - HALL_L + 4400) % 44
    const d = Math.hypot(m - 33, k - 8)
    if (d < 3.7) return tone(BRONZE, Math.sin(d * 2.6 + Math.atan2(k - 8, m - 33)) * 0.7)
    if (m < 25 && Math.abs(k - 8) < 3.6 - m * 0.12 && (m % 3 !== 0 || Math.abs(k - 8) < 0.8)) return tone(VERDIGRIS, 0.4 - Math.abs(k - 8) * 0.1)
    return tone(MARBLE, 0.05)
  })
  p.end({ ink: 0.55, shadow: 0.35 })
  p.begin()
  p.area(x0, G - 11, x1, G, (x, y) => tone(STONE, (y === G - 11 ? 0.8 : 0.1) - (x % 33 === 0 ? 0.6 : 0) - (y - G + 11) * 0.03))
  p.end({ ink: 0.5, shadow: 0.2 })
}

/** Vano de la galería: pilastras y el ventanal con su esqueleto, su cartela y su cordón. */
function bay(p: Painter, x0: number, id: SkeletonId, shown: readonly SkeletonId[], on: boolean): void {
  const cx = x0 + BAY / 2
  for (const x of [x0, x0 + BAY]) {
    p.begin()
    p.area(x - 5, 42, x + 6, G - 9, (px, y) => {
      const u = (px - x) / 5
      if (y < 46) return tone(MARBLE, 0.8 - (y - 42) * 0.2)
      if (Math.abs(u) > 0.85) return null
      return tone(MARBLE, 0.65 - u * 0.4 - (Math.abs(px - x) % 3 === 2 ? 0.45 : 0))
    })
    p.end({ ink: 0.5, shadow: 0.35 })
  }
  const w = 60
  const top = 47
  const bot = G - 13
  const inside = (x: number, y: number, m: number): boolean => {
    const u = Math.abs(x - cx)
    return u <= w / 2 + m && y <= bot + m && y >= top + 10 - m - Math.sqrt(Math.max(0, 1 - Math.pow(u / (w / 2 + m + 0.5), 2))) * 10
  }
  p.begin()
  p.area(cx - w / 2 - 4, top - 5, cx + w / 2 + 5, bot + 5, (x, y) => (inside(x, y, 3) ? tone(CREAM, 0.7 - (x - cx) * 0.008) : null))
  p.end({ ink: 0.55, shadow: 0.35 })
  const have = shown.includes(id)
  p.area(cx - w / 2, top - 1, cx + w / 2 + 1, bot + 1, (x, y) => {
    if (!inside(x, y, 0)) return null
    // Sala: pared de terciopelo con la luz del foco y suelo de tarima.
    if (y > bot - 8) return tone(ramp('#a8744a', 0.9), 0.4 - (y - bot + 8) * 0.06 - (x % 9 === 0 ? 0.5 : 0))
    const spot = clamp(1 - Math.hypot((x - cx) / 34, (y - 80) / 34), 0, 1)
    return on ? tone(INDOOR, 0.15 + spot * 0.7 + (bayer(x, y) - 0.5) * 0.4) : tone(VELVET, 0.1 + spot * 1.1 + (bayer(x, y) - 0.5) * 0.45)
  })
  if (have) {
    // Peana y, detrás, el friso de las eras geológicas.
    for (const [k, r] of [TERRA, YEL, LEAF, TEAL, PURPLE].entries()) p.area(cx - 25 + k * 10, 60, cx - 15 + k * 10, 65, (x, y) => tone(on ? INDOOR : r, on ? 0.1 + (k % 2) * 0.25 : 0.1 - (y === 60 ? -0.5 : 0) - (x === cx - 25 + k * 10 ? 0.6 : 0)))
    p.begin()
    p.rect(cx - w / 2 + 2, bot - 12, w - 3, 8, tone(MARBLE, 0.1))
    p.rect(cx - w / 2 + 2, bot - 12, w - 3, 1, tone(MARBLE, 0.8))
    p.end({ ink: 0.5, shadow: 0.2 })
    mountSmall(p, id, cx, bot - 12, w - 4, 38, on ? ramp('#6a4a3a', 1, '#2a1a2a', '#c89a70') : BONE)
    p.life.push(motion('twinkle', cx + 14, 60, 10, 10, '#fff6d8', { s: x0 % 9 }))
  } else {
    // Pieza tapada con su lona, a la espera de los huesos que faltan.
    p.begin()
    p.area(cx - 26, 70, cx + 27, bot - 4, (x, y) => {
      const u = (x - cx) / 25
      const t = 74 + Math.pow(Math.abs(u + 0.15), 2) * 26 - (u < -0.35 && u > -0.75 ? 6 : 0)
      return Math.abs(u) > 1 || y < t ? null : tone(LINEN, 0.45 - u * 0.4 + Math.sin(x * 0.55 + (y - 70) * 0.05) * 0.35)
    })
    p.end({ ink: 0.55, shadow: 0.3 })
    for (const d of [-10, 9]) p.line(cx + d, 80, cx + d + 2, bot - 5, 1, tone(LINEN, -0.7))
  }
  for (const d of [-11, 11]) for (let y = top; y < bot; y++) if (inside(cx + d, y, 0)) p.put(cx + d, y, tone(CREAM, 0.45), 0.85)
  if (!on) for (let y = top; y < bot; y++) for (let k = 0; k < 7; k++) {
    const x = Math.round(cx - 22 + k + (bot - y) * 0.3)
    if (inside(x, y, 0)) p.put(x, y, [255, 255, 255], 0.12)
  }
  board(p, cx - 13, bot + 3, 26, 7, BRONZE, AMBER)
  for (let i = 0; i < 3; i++) p.rect(cx - 9 + i * 7, bot + 6, 5, 1, tone(CREAM, 0.7))
}

/** Remate de la galería en cada extremo: torreón con cúpula de cobre. */
function pavilion(p: Painter, x: number, s: -1 | 1): void {
  wall(p, x - 13, 24, x + 14, G, 'stone', MARBLE, { size: 7, seed: 20 + s })
  for (const d of [-13, 13]) post(p, x + d, 26, G, 4, MARBLE)
  p.begin()
  p.rect(x - 17, 23, 35, 5, tone(MARBLE, 0.8))
  p.end({ ink: 0.55, shadow: 0.4 })
  ball(p, x, 23, 16, 15, VERDIGRIS, { base: 23, gloss: 0.4, tex: (_x, _y, dx) => (Math.abs(((dx + 2) * 3) % 1) < 0.08 ? -0.6 : 0) })
  ball(p, x, 6, 2.6, 3, AMBER)
  banner(p, x, 104, 52, s < 0 ? SHINGLE : TEAL, 'leaf')
}

/** Pórtico de seis columnas con frontón, cráneo tallado y escalinata. */
function portico(p: Painter, on: boolean): void {
  p.area(MID - PORCH + 4, 36, MID + PORCH - 3, G, (x, y) => tone(on ? INDOOR : VELVET, on ? 0.45 : 0.1 - (y - 36) * 0.006 - (x % 17 === 0 ? 0.3 : 0)))
  door(p, MID, G - 8, 40, 72, SHINGLE, { frame: CREAM, glass: 0.6, lit: on, double: true })
  for (const s of [-1, 1]) banner(p, MID + s * 35, 100, 50, s < 0 ? TEAL : SHINGLE, s < 0 ? 'wave' : 'wing')
  for (const d of [-60, -47, -24, 24, 47, 60]) {
    p.begin()
    p.area(MID + d - 6, 34, MID + d + 7, G - 7, (x, y) => {
      const u = (x - MID - d) / 5
      if (y < 38 || y > G - 12) return tone(MARBLE, 0.9 - Math.abs(u) * 0.2 - (y < 38 ? (y - 34) * 0.15 : 0))
      if (Math.abs(u) > 0.86) return null
      return tone(MARBLE, 0.8 - u * 0.6 - ((x - MID - d + 30) % 2 === 0 ? 0.25 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.45 })
  }
  poly(p, [[MID - PORCH - 9, 31], [MID, 3], [MID + PORCH + 9, 31]], MARBLE, { l: 0.5 })
  poly(p, [[MID - PORCH + 10, 28], [MID, 8], [MID + PORCH - 10, 28]], VERDIGRIS, { l: -0.1, bare: true })
  // Cráneo de tiranosaurio en relieve en el tímpano.
  const sk = headOf('trex')
  mountCanvas(p, sk, MID, 28, 34, 16)
  p.begin()
  p.rect(MID - PORCH - 11, 30, PORCH * 2 + 23, 6, tone(MARBLE, 0.7))
  p.rect(MID - PORCH - 11, 35, PORCH * 2 + 23, 1, tone(MARBLE, -0.5))
  p.end({ ink: 0.55, shadow: 0.5 })
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.rect(MID - PORCH - i * 6, G - 8 + i * 3, PORCH * 2 + i * 12, 3, tone(MARBLE, 0.8 - i * 0.12))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  ball(p, MID, 1, 2.6, 3, AMBER)
}

/** Recorte del cráneo de un esqueleto montado (mira a la izquierda). */
function headOf(id: SkeletonId): HTMLCanvasElement {
  const src = skeletonMount(id, false)
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  let x0 = src.width
  for (let y = 0; y < src.height; y++) for (let x = 0; x < x0; x++) if ((d[(y * src.width + x) * 4 + 3] ?? 0) > 100) x0 = x
  const c = createCanvas(46, 34)
  ctx2d(c).drawImage(src, -x0, 0)
  return c
}

function mountCanvas(p: Painter, src: HTMLCanvasElement, cx: number, base: number, w: number, h: number): void {
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  const k = Math.min(w / src.width, h / src.height)
  const W = Math.round(src.width * k)
  const H = Math.round(src.height * k)
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if ((d[(Math.floor(j / k) * src.width + Math.floor(i / k)) * 4 + 3] ?? 0) > 100) p.put(cx - W / 2 + i, base - H + j, tone(CREAM, 0.8 - j * 0.04))
}

/** Esqueleto al aire libre, a tamaño de lámina, en su pedestal de tres peldaños; si falta, el bloque de escayola en su andamio. */
function outdoor(p: Painter, cx: number, id: SkeletonId | null, on: boolean): void {
  for (let i = 0; i < 3; i++) {
    p.begin()
    p.area(cx - 98 + i * 7, G - 5 - i * 5, cx + 99 - i * 7, G - i * 5 + 1, (x, y) => tone(MARBLE, (y === G - 5 - i * 5 ? 0.95 : 0.25) - (x % 21 === 0 ? 0.4 : 0) + (bayer(x, y) - 0.5) * 0.2))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  const base = G - 15
  if (id) {
    const c = skeletonMount(id, true)
    const [x0, x1] = spanOf(c)
    p.paste(c, Math.round(cx - (x0 + x1) / 2), base - 87)
    p.life.push(motion('twinkle', cx + 40, base - 62, 12, 12, '#fff6d8', { s: 3 }), motion('twinkle', cx - 30, base - 48, 10, 10, '#fff6d8', { s: 7 }))
  } else {
    for (const d of [-56, 56]) {
      post(p, cx + d, base - 62, base, 4, BARK, { kind: 'wood' })
      p.line(cx + d, base - 40, cx - d * 0.2, base, 1, tone(BARK, 0))
    }
    p.begin()
    p.rect(cx - 62, base - 65, 125, 5, tone(BARK, 0.5))
    p.end({ ink: 0.55, shadow: 0.3 })
    rock(p, cx, base + 1, 46, 42, LINEN, 9, { facet: 13 })
    for (let k = -3; k <= 3; k++) p.line(cx + k * 11, base - 33 + Math.abs(k) * 6, cx + k * 13, base - 1, 1, tone(BARK, -0.2))
    p.line(cx, base - 62, cx, base - 42, 1, tone(BARK, -0.4))
    ball(p, cx - 11, base - 20, 7, 5, BONE, { end: { ink: 0.5, shadow: 0 } })
  }
  board(p, cx - 19, G - 12, 38, 9, BRONZE, AMBER)
  emblem(p, cx, G - 8, 2)
  for (const s of [-1, 1]) {
    // Focos de suelo.
    p.begin()
    p.rect(cx + s * 84 - 4, G - 10, 8, 5, tone(STEEL, 0.2))
    p.rect(cx + s * 84 - 3, G - 11, 6, 2, tone(on ? LIT : CREAM, 0.7))
    p.end({ ink: 0.55, shadow: 0 })
  }
}

/** Primera y última columna con hueso. */
function spanOf(c: HTMLCanvasElement): readonly [number, number] {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data
  let x0 = c.width
  let x1 = 0
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if ((d[i] ?? 0) > 100) {
    x0 = Math.min(x0, n % c.width)
    x1 = Math.max(x1, n % c.width)
  }
  return [x0, x1]
}
