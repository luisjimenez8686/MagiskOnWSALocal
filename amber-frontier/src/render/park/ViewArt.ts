import { CLADE_FACE, CLADE_IDS, type CladeId } from '../../game/progression/Cladogram'
import type { SpeciesId } from '../../game/speciesCatalog'
import { AMBER, ball, bar, DARK_STEEL, OAK, PINE, post, STEEL } from '../art/build'
import { clump } from '../art/nature'
import { mix, Painter, ramp, rgb, tone, type RGB, type Ramp } from '../art/Painter'
import { emblem } from '../Crest'
import { paintStatue } from '../DecorArt'
import { motion } from '../Motion'
import { shrink } from '../SanctuaryArt'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { silhouette } from './LandArt'
import { BULB, CREAM, LEAF, LEAF_D, PINK, YEL } from './parkKit'
import { pergolaRamps, seatRamps } from './styleArt'

/** (L5·43) Dónde queda el trípode respecto al punto de posar, y a qué altura está su cámara sobre el suelo (px). */
export const TRIPOD = { dx: 13, dy: 11, lens: 15 } as const

/** Medio ancho que el Mirador necesita libre por delante (px). */
export const VIEW_HALF = 53

const SKY = [rgb('#5a3a8a'), rgb('#c8508a'), rgb('#f4884a'), rgb('#ffd47a')] as const
const SEA = ramp('#3a6ab0', 0.9, '#1c2460', '#ffe0a0')
const ISLE = rgb('#3a2258')

/**
 * (L5·43) Mirador Fotográfico, de diez metros y medio de frente a la escala del paseo: una tarima con su alfombra, un
 * telón pintado con el atardecer del archipiélago bajo tu emblema y, al lado, el tiranosaurio de ámbar. `x` es el
 * punto donde se posa y `B` el suelo.
 */
export function viewStand(p: Painter, x: number, B: number, on: boolean): void {
  const [wood, metal] = seatRamps()
  const [posts] = pergolaRamps(CREAM, PINE)
  // Telón entre dos postes, algo echado hacia atrás para dejar sitio al que posa.
  const c = x - 21
  const top = B - 41
  for (const d of [-22, 22]) post(p, c + d, B - 47, B - 3, 3, posts, { cap: true, bands: 11 })
  p.begin()
  p.area(c - 20, top, c + 21, B - 4, (px, y) => {
    const u = px - c
    const v = y - top
    // Marco dorado.
    if (v < 2 || Math.abs(u) > 18 || y > B - 7) return tone(AMBER, (v === 0 || u === -20 ? 0.85 : 0.2) - (u === 20 || y === B - 5 ? 0.7 : 0))
    const t = (v - 2) / 21
    if (t >= 1) {
      // Mar con el reflejo del sol.
      const glint = Math.abs(u - 8) < 5 - (v - 23) * 0.3 && (v + Math.abs(u)) % 2 === 0
      return glint ? tone(SEA, 1) : tone(SEA, 0.2 - (v - 23) * 0.09 + ((px * 3 + y * 5) % 11 === 0 ? 0.45 : 0))
    }
    // Volcán, isla y sol poniéndose.
    const cone = 23 - Math.max(0, 14 - Math.max(0, Math.abs(u + 8) - 2) * 1.25)
    const hill = 23 - Math.max(0, 5 - Math.abs(u - 13) * 0.6)
    if (v >= Math.min(cone, hill)) return ISLE
    if (Math.hypot(u - 8, v - 20) < 4.6) return [255, 244, 196]
    const s = t * 3
    const k = Math.min(2, Math.floor(s))
    return mix(SKY[k] ?? SKY[0], SKY[k + 1] ?? SKY[3], Math.round((s - k) * 3) / 3)
  })
  p.end({ ink: 0.58, shadow: 0.35 })
  // Palmera en el primer término del telón.
  p.line(c - 15, B - 8, c - 13, B - 22, 1, ISLE)
  for (const [dx, dy] of [[-4, 1], [-3, -2], [1, -3], [4, -1], [5, 2]] as const) p.line(c - 13, B - 22, c - 13 + dx, B - 22 + dy, 1, ISLE)
  // Travesaño con bombillas y el emblema de la Reserva coronándolo.
  p.begin()
  p.rect(c - 25, B - 46, 51, 3, tone(wood, 0.3))
  p.rect(c - 25, B - 46, 51, 1, tone(wood, 0.8))
  p.end({ ink: 0.55, shadow: 0.35 })
  for (let k = 0; k < 9; k++) if (k !== 4) p.rect(c - 21 + k * 5, B - 43, 2, 2, on ? BULB : tone(AMBER, 0.75))
  emblem(p, c, B - 46, 8)
  // Tiranosaurio de ámbar en su peana.
  paintStatue(p, x + 25, B - 3, 0.37, 'all', on)
  // Tarima de dos escalones con su alfombra y la marca de los pies.
  p.begin()
  p.area(x - 47, B - 4, x + 48, B + 1, (px, y) => {
    const hw = y < B - 1 ? 45 : 47
    if (Math.abs(px - x) > hw) return null
    const rug = Math.abs(px - x) < 9
    if (y === B - 4) return tone(rug ? PINK : wood, 0.85)
    if (y === B - 1) return tone(rug ? PINK : wood, 0.6)
    return tone(rug ? PINK : wood, (rug ? -0.15 : 0) - ((px - x + 90) % 9 === 0 && !rug ? 0.7 : 0) - (y === B ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.3 })
  for (const d of [-9, 9]) p.rect(x + d, B - 4, 1, 5, tone(AMBER, 0.7))
  // Postes de cordón a los lados y macetas al pie del telón.
  for (const d of [-46, 46]) {
    clump(p, x + d, B, 5, 4, d < 0 ? LEAF : LEAF_D, 90 + d, { leaf: 3, ragged: 0.8, dots: d < 0 ? PINK : YEL, dotAmount: 0.3 })
  }
  for (const d of [-13, 13]) {
    p.rect(x + d, B - 9, 1, 6, tone(metal, 0.4))
    p.rect(x + d - 1, B - 10, 3, 1, tone(AMBER, 0.8))
  }
  p.life.push(motion('crest', c - 22, B - 57, 1, 9, '#ffffff', { s: 4, z: 0 }), motion('crest', c + 23, B - 57, 1, 9, '#ffffff', { s: 6, z: 0 }))
  if (on) p.life.push(motion('glow', c, B - 24, 60, 44, '#ffcf6a', { s: 5, z: 0 }), motion('glow', x + 25, B - 18, 46, 34, '#ffb04a', { s: 8, z: 0 }))
}

/** Cámara de la Reserva en su trípode, de espaldas, en el empedrado de delante; `B` es donde pisa. */
export function viewTripod(p: Painter, x: number, B: number): void {
  for (const d of [-4, 0, 4]) bar(p, x, B - 11, x + d, B, 1, DARK_STEEL, { ink: 0.45, shadow: 0 })
  p.begin()
  p.rect(x - 3, B - 17, 7, 5, tone(DARK_STEEL, 0.05))
  p.rect(x - 3, B - 17, 7, 1, tone(DARK_STEEL, 0.6))
  p.rect(x - 1, B - 19, 3, 2, tone(DARK_STEEL, 0.35))
  p.rect(x - 2, B - 15, 4, 2, tone(STEEL, 0.75))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.put(x + 2, B - 14, [255, 92, 72])
}

/** Colores de cada rama: el mismo fondo en el estandarte del Museo y en la Tableta. */
const CLOTH: Readonly<Record<CladeId, Ramp>> = {
  theropod: ramp('#c8443c'), sauropod: ramp('#4f8a4a'), ceratopsian: ramp('#d8843a'), thyreophoran: ramp('#8a6a3a'),
  ornithopod: ramp('#3f8fb0'), pterosaur: ramp('#5a62b8'), marine: ramp('#2a7a9a'), permian: ramp('#9a4a78'),
}
export const EXHIBIT_W = 62
export const EXHIBIT_H = 31
export const cladeNumber = (id: CladeId | null): number => (id === null ? 0 : CLADE_IDS.indexOf(id) + 1)

/** (L5·44) Gran lona de la exposición de la semana, tendida entre dos mástiles sobre un ala del Museo: la figura de la rama sobre su color. */
export function exhibitBanner(clade: CladeId, on: boolean, flip: boolean): HTMLCanvasElement {
  const p = new Painter(EXHIBIT_W, EXHIBIT_H)
  const r = CLOTH[clade]
  for (const x of [3, EXHIBIT_W - 4]) {
    post(p, x, 2, EXHIBIT_H, 2, DARK_STEEL)
    ball(p, x + 0.5, 2, 2, 2, AMBER, { gloss: 0.8, end: { ink: 0.5, shadow: 0 } })
  }
  p.begin()
  p.area(6, 3, EXHIBIT_W - 6, 26, (x, y) => {
    // Comba de la tela: cae un poco por el centro.
    const u = (x - EXHIBIT_W / 2) / (EXHIBIT_W / 2 - 6)
    const sag = (1 - u * u) * 1.6
    const v = y - 3 - sag
    if (v < 0 || v > 21) return null
    if (v < 1.5 || v > 19.4 || Math.abs(u) > 0.97) return tone(AMBER, 0.5 - v * 0.02)
    return tone(r, 0.35 - v * 0.026 + Math.sin(x * 0.42) * 0.12)
  })
  p.end({ ink: 0.58, shadow: 0.25 })
  const face = dinoPortrait(CLADE_FACE[clade])
  const turned = flip ? mirrored(face) : face
  silhouette(p, turned, EXHIBIT_W / 2 + 1, 23, 44, 16, tone(r, -0.95))
  silhouette(p, turned, EXHIBIT_W / 2, 22, 44, 16, tone(CREAM, on ? 0.95 : 0.7))
  if (on) for (const x of [16, 31, 46]) p.rect(x, 27, 2, 2, BULB)
  return p.canvas()
}

function mirrored(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = createCanvas(src.width, src.height)
  const g = ctx2d(c)
  g.translate(c.width, 0)
  g.scale(-1, 1)
  g.drawImage(src, 0, 0)
  return c
}

/** Los dos colores que mandan en un dibujo: el del lomo y el del vientre. */
function palette(src: HTMLCanvasElement): readonly [Ramp, Ramp] {
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  const sum = [[0, 0, 0, 0], [0, 0, 0, 0]]
  for (let x = 0; x < src.width; x++) {
    let y0 = -1
    let y1 = 0
    for (let y = 0; y < src.height; y++) if ((d[(y * src.width + x) * 4 + 3] ?? 0) > 200) {
      if (y0 < 0) y0 = y
      y1 = y
    }
    if (y0 < 0 || y1 - y0 < 8) continue
    for (const [k, y] of [y0 + Math.round((y1 - y0) * 0.25), y0 + Math.round((y1 - y0) * 0.7)].entries()) {
      const i = (y * src.width + x) * 4
      const s = sum[k]
      if (!s) continue
      for (let q = 0; q < 3; q++) s[q] = (s[q] ?? 0) + (d[i + q] ?? 0)
      s[3] = (s[3] ?? 0) + 1
    }
  }
  const at = (k: number): Ramp => {
    const s = sum[k] ?? [0, 0, 0, 0]
    const n = Math.max(1, s[3] ?? 1)
    const c: RGB = [(s[0] ?? 0) / n, (s[1] ?? 0) / n, (s[2] ?? 0) / n]
    return ramp(`#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`)
  }
  return [at(0), at(1)]
}

/**
 * (L5·45) Escaparate con tu Favorito: su figura a todo color bajo un foco, sobre una tarima forrada con su paleta, y a los
 * lados los recuerdos teñidos igual. Ocupa el cristal de `w`×`h` px con la esquina en `x`, `y`.
 */
export function favoriteWindow(p: Painter, id: SpeciesId, x: number, y: number, w: number, h: number, on: boolean): void {
  const art = dinoPortrait(id)
  const [a, b] = palette(art)
  const c = x + w / 2
  p.area(x, y, x + w, y + h, (px, py) => {
    const beam = Math.abs(px - c) < 5 + (py - y) * 0.85
    const back = tone(CREAM, (beam ? 0.75 : 0.05) - (py - y) * 0.03 + (on ? 0.2 : 0))
    if (py >= y + h - 3) return tone(a, py === y + h - 3 ? 0.55 : -0.1)
    // Cortinas con los colores del animal.
    const side = Math.min(px - x, x + w - 1 - px)
    return side < 4 ? tone(b, 0.35 - (side % 2) * 0.45 - (py - y) * 0.02) : back
  })
  const small = shrink(art, w - 9, h - 4)
  p.begin()
  p.paste(small, Math.round(c - small.width / 2), y + h - 3 - small.height)
  p.end({ ink: 0.35, shadow: 0.25 })
  p.rect(x + 4, y, w - 8, 1, tone(OAK, -0.3))
  for (const d of [-6, 0, 6]) p.rect(c + d - 1, y + 1, 2, 1, on ? BULB : tone(AMBER, 0.8))
}
