import { SKELETON_IDS, type SkeletonId } from '../../game/sanctuary/Lab'
import { AMBER, awning, ball, DARK_STEEL, dome, door, OAK, pane, poly, post, wall } from '../art/build'
import { clump } from '../art/nature'
import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { skeletonMount } from '../LabArt'
import { ctx2d } from '../sprites/pixelArt'
import { BONE, CREAM, FOAM, LEAF, LEAF_D, PINK, RED, STONE, TEAL, VERDIGRIS, YEL } from './parkKit'

/**
 * Museo de Esqueletos, en el paseo: pórtico clásico con cúpula de cobre y dos alas largas con una sala por
 * esqueleto. En cada ventanal se ve lo ya restaurado; en los demás, la peana con su lona, esperando.
 */
export const MUSEUM_SMALL_W = 404
export const MUSEUM_SMALL_H = 84

const CLOTH = ramp('#cfc6b0', 0.8, '#6a5a78', '#fffaf0')
const BAY = 33

/** Esqueleto montado, reducido a su silueta para un ventanal del paseo; `base` es el suelo de la sala. */
export function mountSmall(p: Painter, id: SkeletonId, cx: number, base: number, maxW: number, maxH: number, r: Ramp): void {
  const src = skeletonMount(id, false)
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  let x0 = src.width
  let x1 = 0
  let y0 = src.height
  let y1 = 0
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) if ((d[(y * src.width + x) * 4 + 3] ?? 0) > 100) {
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x + 1)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y + 1)
  }
  if (x1 <= x0) return
  const k = Math.min(maxW / (x1 - x0), maxH / (y1 - y0))
  const w = Math.floor((x1 - x0) * k)
  const h = Math.floor((y1 - y0) * k)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let n = 0
    let m = 0
    let hole = 0
    for (let v = Math.floor(y0 + j / k); v < y0 + (j + 1) / k; v++) for (let u = Math.floor(x0 + i / k); u < x0 + (i + 1) / k; u++, m++) {
      const o = (Math.min(src.height - 1, v) * src.width + Math.min(src.width - 1, u)) * 4
      if ((d[o + 3] ?? 0) <= 100) continue
      n++
      if ((d[o] ?? 0) < 110) hole++
    }
    const f = n / Math.max(1, m)
    if (f <= 0.2) continue
    // Con tamaño para ello se leen las costillas (columnas alternas) y las cuencas del cráneo.
    const dark = k > 0.18 && hole / Math.max(1, n) > 0.34 && f > 0.55 && (hole === n || i % 2 === 0)
    p.put(cx - w / 2 + i, base - h + j, tone(r, dark ? -1.1 : f > 0.5 ? 0.6 : -0.1), f > 0.4 ? 1 : 0.7)
  }
}

export function museumFacadeArt(shown: readonly SkeletonId[], on: boolean): HTMLCanvasElement {
  const W = MUSEUM_SMALL_W
  const p = new Painter(W, MUSEUM_SMALL_H)
  const B = MUSEUM_SMALL_H - 2
  const cx = W / 2
  for (const s of [0, 1] as const) wing(p, s ? cx + 30 : 2, B, SKELETON_IDS.slice(s * 5, s * 5 + 5), shown, on, s)
  // Tambor y cúpula.
  wall(p, cx - 27, B - 62, cx + 27, B - 48, 'stone', STONE, { size: 5, seed: 3 })
  for (let i = 0; i < 6; i++) pane(p, cx - 22 + i * 8, B - 60, 4, 8, { lit: on, arched: true, frame: STONE })
  dome(p, cx, B - 62, 26, 17, VERDIGRIS, { ribs: 7, rings: 2, frame: VERDIGRIS })
  post(p, cx, B - 83, B - 78, 2, AMBER)
  // Pórtico: seis columnas, frontón con el amonites y puertas de bronce.
  wall(p, cx - 34, B - 44, cx + 34, B, 'plaster', CREAM, { l: -0.35, seed: 9 })
  door(p, cx, B, 20, 27, ramp('#9a6a3c'), { frame: STONE, double: true, glass: 0.55, lit: on })
  for (const s of [-1, 1] as const) pane(p, cx + s * 19 - 3, B - 24, 6, 14, { lit: on, arched: true, frame: STONE })
  for (const u of [-31, -24, -12, 12, 24, 31]) post(p, cx + u, B - 44, B, 5, CREAM, { cap: true, bands: 10 })
  p.begin()
  p.rect(cx - 39, B - 50, 79, 6, tone(CREAM, 0.2))
  p.rect(cx - 39, B - 50, 79, 1, tone(CREAM, 0.8))
  p.end({ ink: 0.55, shadow: 0.4 })
  for (let i = -9; i <= 9; i++) p.rect(cx + i * 4 - 1, B - 48, 2, 2, tone(STONE, -0.3))
  poly(p, [[cx - 41, B - 50], [cx, B - 67], [cx + 41, B - 50]], (x, y) => tone(CREAM, y - B + 50 > -2 || Math.abs(x - cx) > (y - B + 67) * 2.15 ? 0.6 : -0.15))
  ball(p, cx, B - 56, 4.6, 4.4, AMBER, { tex: (_, __, dx, dy) => (Math.floor(Math.atan2(dy, dx) * 1.6 + Math.hypot(dx, dy) * 4) % 2 ? -0.5 : 0.2), end: { ink: 0.45, shadow: 0 } })
  for (const s of [-1, 1] as const) {
    // Hojas de helecho labradas a los lados del amonites y estandartes.
    for (let i = 0; i < 6; i++) p.rect(cx + s * (9 + i * 3) - 1, B - 54 + (i >> 1), 2, 1 + (i % 2), tone(STONE, -0.2))
    awning(p, cx + s * 18 - 3, cx + s * 18 + 3, B - 42, 15, s < 0 ? TEAL : RED, AMBER, { stripe: 6, flare: 0 })
  }
  for (let s = 0; s < 4; s++) {
    p.begin()
    p.rect(cx - 37 - s * 2, B - 3 + s, 75 + s * 4, 1, tone(STONE, 0.6 - s * 0.25))
    p.end({ ink: 0.3, shadow: 0 })
  }
  return p.canvas()
}

/** Ala de cinco salas entre dos pabellones de esquina, con balaustrada y ánforas. */
function wing(p: Painter, a: number, B: number, ids: readonly SkeletonId[], shown: readonly SkeletonId[], on: boolean, s: 0 | 1): void {
  const w = BAY * 5 + 5
  wall(p, a, B - 44, a + w, B, 'stone', STONE, { size: 6, eave: 3, seed: 7 + s })
  // Zócalo y cornisa.
  p.begin()
  p.rect(a - 1, B - 5, w + 2, 5, tone(STONE, -0.1))
  p.rect(a - 1, B - 5, w + 2, 1, tone(STONE, 0.6))
  p.end({ ink: 0.45, shadow: 0.1 })
  p.begin()
  p.rect(a - 2, B - 47, w + 4, 4, tone(STONE, 0.5))
  p.rect(a - 2, B - 44, w + 4, 1, tone(STONE, -0.4))
  p.end({ ink: 0.55, shadow: 0.4 })
  // Balaustrada con ánforas sobre cada pilastra.
  for (let x = a; x < a + w; x += 4) p.rect(x, B - 51, 2, 4, tone(STONE, 0.25))
  p.begin()
  p.rect(a - 1, B - 53, w + 2, 2, tone(STONE, 0.6))
  p.end({ ink: 0.45, shadow: 0.1 })
  for (let i = 0; i <= 5; i++) {
    const x = a + 2 + i * BAY
    p.begin()
    p.rect(x - 1, B - 44, 4, 39, tone(CREAM, 0.25))
    p.rect(x + 2, B - 44, 1, 39, tone(CREAM, -0.4))
    p.rect(x - 2, B - 41, 6, 2, tone(CREAM, 0.6))
    p.end({ ink: 0.4, shadow: 0.25 })
    ball(p, x + 1, B - 56, 2.4, 2.6, i % 2 ? VERDIGRIS : STONE, { end: { ink: 0.5, shadow: 0 } })
  }
  ids.forEach((id, i) => {
    const x = a + 7 + i * BAY
    pane(p, x, B - 38, 26, 31, { lit: on, arched: true, frame: OAK })
    const full = shown.includes(id)
    p.rect(x + 1, B - 10, 24, 3, tone(on ? OAK : DARK_STEEL, 0.1))
    if (full) mountSmall(p, id, x + 13, B - 10, 24, 21, on ? ramp('#5a3a34') : BONE)
    else {
      // Pieza en restauración: bulto bajo una lona atada.
      p.area(x + 5, B - 20, x + 22, B - 10, (px, y) => {
        const u = (px - x - 13) / 8
        const t = B - 11 - 8 * Math.pow(Math.max(0, 1 - u * u), 0.6) + Math.sin(px * 1.3 + i) * 0.8
        return y < t ? null : tone(CLOTH, 0.3 - u * 0.4 + (px % 4 === 0 ? -0.35 : 0))
      })
    }
    // Reflejo por delante de lo expuesto.
    for (let j = 0; j < 27; j++) for (let k = 0; k < 3; k++) {
      const px = x + 4 + k + Math.round((27 - j) * 0.35)
      if (px < x + 25 && p.has(px, B - 34 + j)) p.put(px, B - 34 + j, FOAM, 0.2)
    }
    clump(p, x + 13, B, 9, 4, i % 2 ? LEAF : LEAF_D, 11 + i + s * 7, { leaf: 3, ragged: 0.7, dots: i % 2 ? PINK : YEL, dotAmount: 0.16 })
  })
  // Estandartes entre las salas.
  for (const i of [1, 4]) awning(p, a + 1 + i * BAY - 1, a + 1 + i * BAY + 5, B - 38, 14, i === 1 ? TEAL : AMBER, CREAM, { stripe: 6, flare: 0 })
}
