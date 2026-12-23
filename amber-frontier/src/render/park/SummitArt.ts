import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { SpeciesId } from '../../game/speciesCatalog'
import { AMBER, ball, bar, board, cable, DARK_STEEL, dome, door, GLASS, LIT, OAK, post, rail, STEEL, wall, WHITE } from '../art/build'
import { fernBush, treeFern } from '../art/flora'
import { clump, mass, rock } from '../art/nature'
import { clamp, mix, Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { emblem } from '../Crest'
import { motion } from '../Motion'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { hash } from '../sprites/dino/Raster'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import {
  backTrees, BARK, bench, BRONZE, BULB, CREAM, deck, EDGE, edged, FEET, FERN, FLAG, flowerBed, FOAM, HEDGE, isLit, LEAF, LEAF_D, LIGHTS, LIME, OCEAN, paving, PINK, PURPLE, RED, RESERVE, SKYWARD, smallBench, STONE, streetLamp, TEAL, topiary, TURF, VERDIGRIS, WARM, WATER, YEL,
} from './parkKit'
import { landDivider } from './LandArt'
import { statue, type PlotBuilder, type PlotSpec } from './PlotArt'
import { shade } from './people'

/** (L4·64) Los dos últimos niveles del Santuario: Centro de Genómica Avanzada y Reserva Patrimonio Mundial. */

const INNER_D: RGB = [58, 92, 118]
const INNER_N: RGB = [92, 60, 66]
const HOLO = ramp('#4fd8f0', 0.9, '#1a4aa0', '#f2ffff')
const TRAVERTINE = ramp('#e2cfa6', 1, '#5a4460', '#fffdf0')

/** Retrato a otra talla (vecino más próximo): para estatuas y hologramas. */
function sized(id: SpeciesId, h: number): HTMLCanvasElement {
  const src = dinoPortrait(id)
  const k = h / src.height
  const c = createCanvas(Math.max(1, Math.round(src.width * k)), h)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = false
  g.drawImage(src, 0, 0, c.width, h)
  return c
}

// ------------------------------------------------------------------ nivel 7

/**
 * Centro de Genómica: dos alas de laboratorio con cubierta de hierba y, en medio, el atrio de cristal de once
 * metros con la doble hélice. Delante, plaza clara con lámina de agua y un holograma a tamaño de cría.
 */
export function* genomicsSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const cx = Math.round(w / 2)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 8, w - 8, seed + 3, Math.round(w / 38))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  wing(back, cx - 172, cx - 30, cx - 75, FEET, on, seed)
  wing(back, cx + 30, cx + 172, cx + 56, FEET, on, seed + 5)
  yield
  sequencer(back, cx - 212, FEET, on)
  coolers(back, cx + 208, FEET)
  atrium(back, cx, FEET, on)
  smallBench(back, cx - 58)
  smallBench(back, cx + 44)
  deck(back, 0, w, FEET)
  gradeLit(back, s.phase, LIGHTS)
  if (on) {
    for (const d of [-134, -84, 84, 134]) back.glow(cx + d, FEET - 14, 40, 26, rgb('#bfe8ff'), 0.3)
    back.life.push(motion('glow', cx, FEET - 46, 96, 104, '#62e0ff', { s: 3, z: 0 }))
  }
  // La hélice del atrio, los monitores de las alas, el radar del tejado y el vapor de las torres frías.
  back.life.push(
    motion('helix', cx, FEET - 80, 13, 66, '#5ae0ff', { c2: '#c88aff', s: 1, z: 0 }),
    motion('scope', cx - 73, FEET - 16, 15, 5, '#7affc0', { s: 2, z: 0 }), motion('scope', cx + 58, FEET - 16, 15, 5, '#ffd27a', { s: 5, z: 0 }),
    motion('smoke', cx + 199, FEET - 40, 5, 20, '#ffffff', { c2: '#e4eef6', s: 2, z: 0 }), motion('smoke', cx + 217, FEET - 40, 5, 18, '#ffffff', { c2: '#e4eef6', s: 5, z: 0 }),
    motion('beacon', cx, FEET - 105, 14, 0, '#5affd0', { c2: '#ffffff', s: 2, z: 0 }), motion('fan', cx - 102, FEET - 41, 5, 5, '#8a9ab0', { c2: '#dfe8f0', s: 1, z: 0 }),
  )
  out.still(back, 0)
  yield
  const fore = new Painter(w, GAME_HEIGHT)
  paving(fore, 0, w, FLAG, { seed, mosaic: ramp('#9fd0d8', 0.8), joint: ramp('#8a9aa8'), cx })
  mirrorPool(fore, cx, 121, 104, 13, on, seed)
  yield
  projector(fore, cx, GROUND_Y + 1, on)
  for (const d of [-172, 172]) planter(fore, cx + d, GROUND_Y + 6, seed + d)
  geneStele(fore, cx - 226, GROUND_Y + 5, on)
  bench(fore, cx + 198, GROUND_Y + 7)
  gradeLit(fore, s.phase, LIGHTS)
  // El holograma respira: haz de luz, chispas y ondas en el agua.
  fore.life.push(motion('glow', cx, GROUND_Y - 24, 96, 74, '#4fd8f0', { s: 4 }), motion('sparkle', cx - 34, GROUND_Y - 56, 68, 46, '#bff6ff', { s: seed }), motion('glint', cx - 92, 116, 184, 12, '#f2fdff', { s: seed + 2 }))
  if (on) for (const d of [-94, 94]) fore.life.push(motion('glow', cx + d, 122, 70, 34, '#5ad8ff', { s: 2 }))
  out.still(fore, 1)
  yield
  out.still(hologram(s.id ?? 'parasaurolophus', cx, GROUND_Y - 9, w), 1)
  const front = edged(w)
  const B = GAME_HEIGHT - 4
  for (const d of [-122, 122]) bollard(front, EDGE + cx + d, B, on)
  streetLamp(front, EDGE + 18, B + 1, on, seed + 1)
  topiary(front, EDGE + cx - 206, B, 40, seed + 5)
  topiary(front, EDGE + cx + 176, B, 40, seed + 6, true)
  fernBush(front, EDGE + w - 14, GAME_HEIGHT + 1, 11, FERN, seed + 8)
  clump(front, EDGE + 4, GAME_HEIGHT, 13, 7, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: PURPLE, dotAmount: 0.2 })
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** Ala de laboratorios: planta baja acristalada con gente trabajando, planta alta con lamas y cubierta de hierba. */
function wing(p: Painter, x0: number, x1: number, mx: number, B: number, on: boolean, seed: number): void {
  const mid = (x0 + x1) / 2
  const crown = (x: number): number => B - 47 - 7 * (1 - Math.pow((x - mid) / ((x1 - x0) / 2 + 6), 2))
  // Cubierta ondulada de hierba con placas solares.
  mass(p, x0 - 5, x1 + 5, (x) => crown(x) - 5, B - 41, TURF, { relief: 5, seed })
  for (const [k, x] of [x0 + 22, x0 + 48, x1 - 60, x1 - 34].entries()) {
    const y = crown(x + 9) - 5
    p.begin()
    for (let j = 0; j < 8; j++) for (let i = 0; i < 19; i++) p.put(x + i + (7 - j) * 0.7, y - 8 + j, i % 6 === 0 || j === 0 ? tone(STEEL, 0.6) : tone(ramp('#2f5aa8', 1, '#101c50', '#bfe4ff'), 0.2 - j * 0.09 + ((i + j + k) % 9 < 2 ? 0.7 : 0)))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  wall(p, x0, B - 42, x1, B, 'panel', WHITE, { size: 9, eave: 3, seed })
  // Planta alta: lamas verticales de cedro y ventana corrida.
  p.begin()
  p.area(x0 + 5, B - 37, x1 - 5, B - 25, (x, y) => {
    if ((x - x0) % 5 < 2) return tone(OAK, 0.45 - ((x - x0) % 5) * 0.4)
    return tone(on ? LIT : GLASS, on ? 0.3 - (y - B + 37) * 0.05 : -0.25 + ((x + y) % 23 < 5 ? 0.6 : 0))
  })
  p.end({ ink: 0.5, shadow: 0.2 })
  p.rect(x0 - 2, B - 23, x1 - x0 + 4, 2, tone(TEAL, 0.4))
  // Planta baja: mesas, microscopios, tanques de cultivo y batas blancas tras el cristal.
  p.area(x0 + 4, B - 20, x1 - 4, B - 2, (x, y) => ((x - x0) % 24 < 1 ? tone(WHITE, 0.3) : on ? tone(LIT, 0.62 - (y - B + 20) * 0.035) : mix(tone(GLASS, -0.15), [120, 190, 214], 0.3 + ((x + y * 0.7 + seed) % 31 < 6 ? 0.25 : 0))))
  const inner = on ? INNER_N : INNER_D
  for (let i = 0; x0 + 14 + i * 24 < x1 - 10; i++) {
    const x = x0 + 15 + i * 24
    if (i % 3 === 1) {
      // Tanque con un embrión en suspensión.
      p.area(x - 4, B - 18, x + 5, B - 3, (px, y) => tone(ramp('#5ae0b8', 0.9, '#1a5a70', '#f0fff4'), 0.55 - Math.abs(px - x) * 0.18 - (y - B + 18) * 0.02))
      p.rect(x - 4, B - 19, 9, 1, tone(STEEL, 0.5))
      p.rect(x - 1, B - 12, 3, 3, tone(ramp('#f0a878'), 0.2))
      p.put(x + 2, B - 13, tone(ramp('#f0a878'), 0.4))
      p.rect(x - 5, B - 3, 11, 2, tone(DARK_STEEL, 0.2))
    } else {
      shade(p, x - 6, B - 2, i + seed, inner)
      p.rect(x + 1, B - 9, 9, 1, tone(WHITE, 0.7))
      p.rect(x + 3, B - 12, 4, 3, tone(DARK_STEEL, 0.3))
      p.rect(x + 9, B - 8, 1, 6, tone(WHITE, -0.2))
    }
  }
  p.rect(x0, B - 2, x1 - x0, 2, tone(STONE, 0.3))
  // Monitor grande de la fachada (la traza la pinta `scope`).
  p.begin()
  p.rect(mx, B - 21, 19, 11, tone(DARK_STEEL, -0.2))
  p.rect(mx + 1, B - 20, 17, 9, [16, 34, 52])
  p.end({ ink: 0.5, shadow: 0 })
}

/** Atrio: cilindro de vidrio con costillas blancas, dos pasarelas con gente y cúpula abierta. */
function atrium(p: Painter, x: number, B: number, on: boolean): void {
  const R = 31
  const top = B - 86
  const air = on ? ramp('#2f6f9a', 0.9, '#0c2050', '#d8f8ff') : ramp('#a8dcea', 0.9, '#2f6a94', '#ffffff')
  p.begin()
  p.area(x - R, top, x + R + 1, B, (px, y) => {
    const u = (px - x) / R
    const a = Math.asin(clamp(u, -1, 1)) / (Math.PI / 2)
    const rib = Math.abs(a * 5 - Math.round(a * 5)) < 0.1 / Math.max(0.3, Math.cos(a * 1.4))
    if (Math.abs(u) > 0.97 || rib) return tone(WHITE, 0.45 - u * 0.5)
    if ((y - top) % 22 < 1) return tone(WHITE, 0.2)
    return tone(air, 0.35 - Math.abs(u) * 0.3 - u * 0.25 + (a > -0.62 && a < -0.44 ? 0.6 : 0) - ((y - top) / (B - top)) * 0.25)
  })
  p.end({ ink: 0.55, shadow: 0.35 })
  // Pasarelas curvas con quien las recorre.
  const inner = on ? INNER_N : INNER_D
  for (const y of [B - 26, B - 48]) {
    for (let i = -R + 3; i <= R - 3; i++) {
      const c = y + Math.round(Math.sqrt(1 - (i / R) ** 2) * 2)
      p.rect(x + i, c, 1, 2, tone(WHITE, 0.5 - (i / R) * 0.4))
      if (i % 3 === 0) p.rect(x + i, c - 5, 1, 5, tone(WHITE, 0.1), 0.7)
      p.put(x + i, c - 5, tone(WHITE, 0.6))
    }
    shade(p, x - 24, y, y & 7, inner)
    shade(p, x + 19, y + 1, (y & 7) + 3, inner)
  }
  // Pedestal de la hélice y puertas.
  p.begin()
  p.area(x - 15, B - 12, x + 16, B, (px, y) => (Math.abs(px - x) > 12 + (y - B + 12) * 0.25 ? null : tone(WHITE, (y < B - 10 ? 0.7 : 0.15) - (px - x) * 0.02)))
  p.end({ ink: 0.5, shadow: 0.3 })
  door(p, x, B, 16, 17, TEAL, { frame: WHITE, double: true, glass: 0.8, lit: on })
  dome(p, x, top, R + 2, 15, on ? ramp('#3f86b0') : GLASS, { ribs: 9, rings: 2, frame: WHITE })
  p.begin()
  p.rect(x - R - 3, top - 2, R * 2 + 7, 4, tone(TEAL, 0.3))
  p.rect(x - R - 3, top - 2, R * 2 + 7, 1, tone(TEAL, 0.8))
  p.end({ ink: 0.55, shadow: 0.35 })
  post(p, x, top - 21, top - 14, 1, WHITE)
  board(p, x - 9, B - 29, 19, 8, ramp('#1f4a6a'), AMBER)
  emblem(p, x, B - 25, 2.6)
}

/** Antena parabólica y armario de secuenciado. */
function sequencer(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x - 20, B - 24, x + 20, B, 'panel', ramp('#c8d6de', 0.9, '#3a4a70', '#ffffff'), { size: 6, eave: 2, seed: 3 })
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) p.rect(x - 15 + i * 7, B - 19 + j * 4, 4, 2, hash(i, j, 5) > 0.5 ? (on ? BULB : tone(ramp('#5affc0'), 0.4)) : tone(DARK_STEEL, 0.1))
  post(p, x + 2, B - 36, B - 24, 3, STEEL)
  p.begin()
  for (let i = -13; i <= 13; i++) {
    const h = Math.round(6 * (1 - (i / 13.5) ** 2))
    for (let j = 0; j <= h; j++) p.put(x + 2 + i * 0.9 + j * 0.5, B - 41 - i * 0.55 + j, tone(WHITE, 0.6 - j * 0.12 - i * 0.02))
  }
  p.end({ ink: 0.6, shadow: 0.2 })
  bar(p, x + 3, B - 42, x + 11, B - 52, 1, DARK_STEEL)
  p.rect(x + 10, B - 54, 3, 3, tone(RED, 0.3))
}

/** Tanques de nitrógeno líquido, con escarcha. */
function coolers(p: Painter, x: number, B: number): void {
  for (const d of [-9, 9]) {
    p.begin()
    p.area(x + d - 7, B - 34, x + d + 8, B, (px, y) => {
      const u = (px - x - d) / 7
      const cap = y < B - 29 ? Math.sqrt(Math.max(0, 1 - Math.pow((B - 29 - y) / 6, 2))) : 1
      if (Math.abs(u) > cap) return null
      return tone(WHITE, 0.4 - u * 0.7 + (y > B - 14 && y < B - 9 ? -0.9 : 0) + (p.noise(px, y, 4, 7) > 0.72 && y > B - 9 ? 0.6 : 0))
    })
    p.end({ ink: 0.55, shadow: 0.3 })
    p.rect(x + d - 5, B - 13, 11, 2, tone(TEAL, 0.4))
  }
  bar(p, x - 9, B - 36, x + 9, B - 36, 2, STEEL)
}

/** Lámina de agua quieta, a ras de las losas, con su bordillo. */
function mirrorPool(p: Painter, cx: number, cy: number, rx: number, ry: number, on: boolean, seed: number): void {
  p.area(cx - rx - 5, cy - ry - 3, cx + rx + 6, cy + ry + 4, (x, y) => {
    const d = Math.pow(Math.abs(x - cx) / rx, 2.6) + Math.pow(Math.abs(y - cy) / ry, 2.6)
    if (d > 1.24) return null
    if (d > 1) return tone(WHITE, y < cy ? 0.6 : 0.1)
    const v = Math.abs(p.noise(x * 0.5, y * 2.6, 10, seed) - 0.5)
    const c = tone(on ? ramp('#2f8ac0', 1, '#0c2a66', '#eaffff') : WATER, d > 0.86 && y < cy ? -0.6 : v < 0.05 ? 0.95 : 0.3 - (y - cy) * 0.03)
    // El atrio se refleja en el centro.
    return Math.abs(x - cx) < 30 ? mix(c, FOAM, 0.22 * (1 - Math.abs(x - cx) / 30)) : c
  })
}

/** Proyector: disco de acero en medio del agua, con su corona de luz. */
function projector(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x - 34, B - 8, x + 35, B + 7, (px, y) => {
    const u = Math.hypot((px - x) / 34, (y - B + 2) / 5)
    if (u < 1) return u > 0.8 ? tone(STEEL, 0.6 - (px - x) * 0.01) : u > 0.66 ? (on ? rgb('#bff6ff') : tone(HOLO, 0.7)) : tone(DARK_STEEL, 0.1 - u * 0.4)
    const v = Math.hypot((px - x) / 34, (y - B - 2) / 5)
    return v < 1 && y > B - 2 ? tone(STEEL, -0.3 - (px - x) * 0.012) : null
  })
  p.end({ ink: 0.6, shadow: 0.35 })
}

/** Holograma de un animal: silueta de luz con líneas de barrido, en su propia lámina translúcida. */
function hologram(id: SpeciesId, cx: number, base: number, w: number): Painter {
  const p = new Painter(w, GAME_HEIGHT)
  // Cono de proyección.
  for (let y = base - 56; y <= base; y++) {
    const t = (base - y) / 56
    const hw = 24 + t * 20
    for (let x = Math.ceil(cx - hw); x <= cx + hw; x++) p.put(x, y, rgb('#8af0ff'), 0.2 * (1 - t) * (1 - Math.abs(x - cx) / hw * 0.5))
  }
  const src = sized(id, 44)
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < src.width && y < src.height && (d[(y * src.width + x) * 4 + 3] ?? 0) > 120
  const x0 = Math.round(cx - src.width / 2)
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    if (!at(x, y)) continue
    const i = (y * src.width + x) * 4
    const l = ((d[i] ?? 0) * 0.3 + (d[i + 1] ?? 0) * 0.55 + (d[i + 2] ?? 0) * 0.15) / 255
    const rim = !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)
    p.put(x0 + x, base - src.height + y, rim ? rgb('#eaffff') : tone(HOLO, l * 2 - 0.7), rim ? 0.95 : y % 3 === 0 ? 0.42 : 0.74)
  }
  return p
}

/** Jardinera curva con helecho arborescente. */
function planter(p: Painter, x: number, B: number, seed: number): void {
  treeFern(p, x, B - 9, 58, LIME, BARK, seed)
  for (const d of [-12, 0, 12]) clump(p, x + d, B - 12, 9, 6, d ? LEAF : FERN, seed + d, { leaf: 3, ragged: 0.8, dots: d < 0 ? PINK : YEL, dotAmount: 0.22 })
  p.begin()
  p.area(x - 23, B - 11, x + 24, B, (px, y) => (Math.abs(px - x) > 23 - (y - B + 11) * 0.45 ? null : tone(WHITE, (y < B - 9 ? 0.7 : 0.25) - (px - x) * 0.016)))
  p.end({ ink: 0.55, shadow: 0.35 })
}

/** Estela de la entrada (1,7 m): la doble hélice en relieve sobre piedra oscura. */
function geneStele(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x - 15, B - 60, x + 16, B, (px, y) => (y < B - 54 && Math.abs(px - x) > 9 + (y - B + 60) ? null : tone(ramp('#3f5a74', 1, '#121c3c', '#d8f0ff'), 0.25 - (px - x) * 0.03 + p.relief(px, y, 6, 4) * 0.4)))
  p.end({ ink: 0.6, shadow: 0.4 })
  for (let j = 0; j < 44; j++) {
    const a = j * 0.24
    const c = Math.cos(a) * 8
    if (j % 4 === 0) p.rect(Math.round(x - Math.abs(c)), B - 52 + j, Math.round(Math.abs(c) * 2) + 1, 1, tone(CREAM, 0.1))
    p.rect(Math.round(x + c), B - 52 + j, 2, 1, on ? rgb('#fff0b0') : tone(TEAL, 0.8))
    p.rect(Math.round(x - c), B - 52 + j, 2, 1, tone(PURPLE, 0.7))
  }
  clump(p, x - 15, B + 1, 8, 5, LEAF_D, 5, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.25 })
  clump(p, x + 14, B + 1, 7, 4, LEAF, 6, { leaf: 3, ragged: 0.8 })
}

/** Bolardo de luz fría. */
function bollard(p: Painter, x: number, B: number, on: boolean): void {
  post(p, x, B - 34, B, 5, WHITE)
  p.rect(x - 2, B - 31, 5, 4, on ? rgb('#fffbe0') : tone(HOLO, 0.5))
  if (on) p.life.push(motion('glow', x, B - 29, 44, 38, '#7fe4ff', { s: x % 7, z: 2 }))
}

// ------------------------------------------------------------------ nivel 8

/**
 * Reserva Patrimonio Mundial: arco conmemorativo de travertino con la esfera de bronce, columnata con las
 * banderas de los tres parques y, delante, jardín en estrella con dos bronces a tamaño de estatua.
 */
export function* heritageSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const cx = Math.round(w / 2)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 8, w - 8, seed + 3, Math.round(w / 34))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  colonnade(back, cx - 206, cx - 54, FEET, on)
  colonnade(back, cx + 54, cx + 206, FEET, on)
  yield
  triumph(back, cx, FEET, on)
  deck(back, 0, w, FEET)
  gradeLit(back, s.phase, LIGHTS)
  if (on) {
    back.glow(cx, FEET - 22, 34, 44, WARM, 0.45)
    for (const d of [-130, 130]) back.glow(cx + d, FEET - 16, 84, 34, WARM, 0.3)
    back.life.push(motion('glow', cx, FEET - 82, 60, 48, '#ffd87a', { s: 2, z: 0 }))
  }
  // Pebeteros siempre encendidos y las banderas de la Reserva y de cada parque.
  for (const d of [-41, 41]) back.life.push(motion('glow', cx + d, FEET - 27, 30, 30, '#ffa03c', { s: 12 + d, z: 0 }), motion('ember', cx + d - 3, FEET - 27, 6, 14, '#ffb23a', { c2: '#fff0a0', s: d, z: 0 }))
  back.life.push(motion('crest', cx - 196, FEET - 74, 1, 10, '#ffffff', { s: 1, z: 0 }), motion('crest', cx + 196, FEET - 74, -1, 10, '#ffffff', { s: 3, z: 0 }))
  for (const [k, r] of [RESERVE, SKYWARD, OCEAN].entries()) for (const m of [-1, 1] as const) {
    const [a, b] = [r[4], r[2]]
    back.life.push(motion('flag', cx + m * (78 + k * 36), FEET - 70, 13 * m, 7, hexOf(a), { c2: hexOf(b), s: k * 2 + (m > 0 ? 6 : 0), z: 0 }))
  }
  out.still(back, 0)
  yield
  const fore = new Painter(w, GAME_HEIGHT)
  paving(fore, 0, w, TRAVERTINE, { seed, mosaic: ramp('#c47a52', 0.9), joint: ramp('#9a7a60'), cx })
  compass(fore, cx, 122)
  yield
  for (const [d, id, h] of [[-122, 'triceratops', 46], [122, 'velociraptor', 44]] as const) {
    pedestal(fore, cx + d, GROUND_Y + 5, on)
    statue(fore, sized(id, h), cx + d, GROUND_Y - 14, BRONZE, d > 0)
  }
  flowerBed(fore, cx - 212, cx - 164, GROUND_Y + 4, seed + 5, [RED, YEL])
  flowerBed(fore, cx + 164, cx + 212, GROUND_Y + 4, seed + 6, [PURPLE, YEL])
  gradeLit(fore, s.phase, LIGHTS)
  if (on) for (const d of [-122, 122]) fore.glow(cx + d, GROUND_Y - 26, 58, 40, WARM, 0.42)
  if (on) for (const d of [-122, 122]) fore.life.push(motion('glow', cx + d, GROUND_Y - 34, 104, 76, '#ffd890', { s: 3 + d }))
  fore.life.push(motion('flit', cx - 214, GROUND_Y - 26, 54, 20, '#ffffff', { c2: '#4a5a8a', s: 2 }), motion('sparkle', cx - 26, 112, 52, 18, '#fff2c0', { s: seed }))
  out.still(fore, 1)
  yield
  const front = edged(w)
  const B = GAME_HEIGHT - 4
  hedge(front, EDGE + 26, EDGE + cx - 66, seed)
  hedge(front, EDGE + cx + 66, EDGE + w - 26, seed + 4)
  plaque(front, EDGE + cx, B + 2, on)
  for (const d of [-60, 60]) streetLamp(front, EDGE + cx + d, B + 1, on, seed + d)
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

const hexOf = (c: RGB): string => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`

/** Columnata (5 m): fustes acanalados, entablamento, vitrinas de luz entre columnas y astas sobre el techo. */
function colonnade(p: Painter, x0: number, x1: number, B: number, on: boolean): void {
  wall(p, x0 + 2, B - 40, x1 - 2, B, 'plaster', ramp('#c89a78', 0.8, '#4a2c4a', '#ffe8cc'), { seed: 4 })
  // Relieve del fondo: una manada en marcha entre las columnas.
  const n = Math.round((x1 - x0) / 19)
  const step = (x1 - x0 - 8) / n
  for (let i = 0; i < n; i++) {
    const x = x0 + 4 + step * (i + 0.5)
    p.area(x - 5, B - 32, x + 6, B - 8, (px, y) => tone(on ? LIT : ramp('#7a4a4a', 0.9, '#2a1840', '#ffd8b0'), on ? 0.2 - (y - B + 32) * 0.02 : 0.2 - Math.abs(px - x) * 0.09))
    ball(p, x, B - 17, 2.6, 3.4, i % 2 ? AMBER : BRONZE, { gloss: 0.7, end: { ink: 0.4, shadow: 0 } })
    p.rect(x - 3, B - 13, 7, 5, tone(TRAVERTINE, 0.3))
  }
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + 4 + step * i)
    p.begin()
    p.area(x - 3, B - 39, x + 4, B, (px, y) => {
      const wide = y < B - 36 || y > B - 4
      if (!wide && Math.abs(px - x) > 2) return null
      return tone(TRAVERTINE, wide ? 0.55 : 0.55 - (px - x + 2) * 0.24 + ((px - x) % 2 === 0 ? 0.12 : -0.12))
    })
    p.end({ ink: 0.5, shadow: 0.35 })
  }
  p.begin()
  p.area(x0 - 3, B - 49, x1 + 3, B - 39, (x, y) => {
    const k = y - B + 49
    if (k < 2) return tone(TRAVERTINE, 0.85)
    if (k < 7) return tone((x - x0 + 60) % 12 < 2 ? BRONZE : TRAVERTINE, 0.25 + p.relief(x, y, 6, 3) * 0.3)
    return tone(TRAVERTINE, -0.15)
  })
  p.end({ ink: 0.55, shadow: 0.4 })
  p.rect(x0 - 5, B - 3, x1 - x0 + 10, 3, tone(TRAVERTINE, 0.5))
  p.rect(x0 - 5, B - 3, x1 - x0 + 10, 1, tone(TRAVERTINE, 0.95))
  const left = x0 < x1 && (x0 + x1) / 2 < p.w / 2
  for (const d of [24, 60, 96]) {
    const x = left ? x1 - d : x0 + d
    post(p, x, B - 72, B - 49, 1, WHITE)
    p.rect(x - 1, B - 73, 3, 2, tone(AMBER, 0.6))
  }
  const crest = left ? x0 + 10 : x1 - 10
  post(p, crest, B - 77, B - 49, 1, WHITE)
}

/** Arco conmemorativo (9 m) con hornacinas, friso de hojas y la esfera de bronce con sus meridianos. */
function triumph(p: Painter, x: number, B: number, on: boolean): void {
  for (const d of [-1, 1] as const) {
    const a = x + d * 26
    wall(p, a - 13, B - 62, a + 13, B, 'stone', TRAVERTINE, { size: 6, seed: 7 + d })
    // Pilastras y hornacina con su pequeño bronce.
    for (const k of [-10, 10]) {
      p.begin()
      p.area(a + k - 2, B - 57, a + k + 2, B - 5, (px) => tone(TRAVERTINE, 0.75 - (px - a - k + 2) * 0.28))
      p.end({ ink: 0.4, shadow: 0.25 })
    }
    p.area(a - 5, B - 50, a + 6, B - 26, (px, y) => (y < B - 45 && Math.hypot(px - a, y - B + 45) > 5.4 ? null : tone(on ? LIT : ramp('#8a5a50'), on ? 0.1 : -0.1 - (px - a) * 0.06)))
    statue(p, sized(d < 0 ? 'stegosaurus' : 'pteranodon', 9), a, B - 29, BRONZE, d > 0)
    p.rect(a - 6, B - 28, 13, 2, tone(TRAVERTINE, 0.7))
    p.rect(a - 15, B - 5, 31, 5, tone(TRAVERTINE, 0.35))
    p.rect(a - 15, B - 5, 31, 1, tone(TRAVERTINE, 0.9))
    // Pebetero.
    const q = x + d * 41
    post(p, q, B - 22, B, 3, BRONZE)
    p.begin()
    for (let j = 0; j < 4; j++) p.rect(q - 5 + j, B - 26 + j, 11 - j * 2, 1, tone(BRONZE, 0.6 - j * 0.2))
    p.end({ ink: 0.55, shadow: 0.2 })
    for (const [i, h] of [[-2, 4], [-1, 6], [0, 8], [1, 6], [2, 3]] as const) for (let j = 0; j < h; j++) p.put(q + i, B - 27 - j, j < h * 0.45 ? rgb('#fffbe0') : BULB)
  }
  // Vano: jambas y rosca; por dentro se ve el parque de verdad, con el camino que sigue.
  p.area(x - 14, B - 50, x + 15, B, (px, y) => {
    const r = y < B - 36 ? Math.hypot(px - x, y - B + 36) : Math.abs(px - x)
    if (r > 14) return y < B - 36 ? tone(TRAVERTINE, 0.15) : null
    if (r > 11.5) return tone(TRAVERTINE, 0.75 - (px - x) * 0.03)
    if (y > B - 7 - Math.abs(px - x) * 0.1) return tone(FLAG, 0.4)
    return y > B - 15 + Math.sin(px * 0.9) * 2 ? tone(LEAF, 0.1 + Math.sin(px * 1.7 + y) * 0.35) : null
  })
  // Clave con el emblema, friso y ático.
  board(p, x - 6, B - 59, 13, 9, BRONZE, AMBER)
  emblem(p, x, B - 54, 2.8)
  p.begin()
  p.area(x - 43, B - 72, x + 44, B - 61, (px, y) => {
    const k = y - B + 72
    if (k < 2) return tone(TRAVERTINE, 0.95)
    if (k > 8) return tone(TRAVERTINE, -0.1)
    // Laurel labrado.
    const u = ((px - x + 86) % 7) - 3
    return Math.abs(u) + Math.abs(k - 5) < 3 ? tone(BRONZE, 0.5 - u * 0.15) : tone(TRAVERTINE, 0.25)
  })
  p.end({ ink: 0.55, shadow: 0.45 })
  p.begin()
  p.area(x - 30, B - 78, x + 31, B - 72, (px, y) => tone(TRAVERTINE, (y < B - 76 ? 0.8 : 0.25) - (px - x) * 0.01))
  p.end({ ink: 0.5, shadow: 0.2 })
  // Esfera terrestre calada.
  ball(p, x, B - 87, 9, 9, VERDIGRIS, {
    gloss: 0.6,
    tex: (px, y) => {
      const u = (px - x) / 9
      const v = (y - B + 87) / 9
      const lon = Math.asin(clamp(u / Math.sqrt(Math.max(0.05, 1 - v * v)), -1, 1)) * 2.2
      return Math.abs(lon - Math.round(lon)) < 0.13 || Math.abs(v * 2.5 - Math.round(v * 2.5)) < 0.13 ? 0.7 : p.noise(px, y, 5, 9) > 0.55 ? -0.5 : 0
    },
  })
  for (const d of [-11, 11]) for (let j = 0; j < 9; j++) p.put(x + d + Math.sign(d) * Math.sin(j * 0.35) * 2, B - 81 - j, tone(AMBER, 0.5))
}

/** Rosa de los vientos taraceada en el suelo, en perspectiva. */
function compass(p: Painter, cx: number, cy: number): void {
  p.area(cx - 62, cy - 16, cx + 63, cy + 17, (x, y) => {
    const dx = (x - cx) / 60
    const dy = (y - cy) / 15
    const r = Math.hypot(dx, dy)
    if (r > 1) return null
    if (r > 0.93 || (r > 0.44 && r < 0.49)) return tone(BRONZE, 0.4)
    const a = Math.atan2(dy, dx)
    const k = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) * 2
    const long = Math.round(a / (Math.PI / 4)) % 2 === 0
    if (r < (long ? 0.9 : 0.62) * (0.16 + Math.pow(k, 3) * 0.84)) return tone(((a / (Math.PI / 4)) % 1 + 1) % 1 > 0.5 ? TEAL : ramp('#2f5a74'), 0.35)
    return tone(TRAVERTINE, 0.5 + (hash(x >> 2, y >> 1, 4) - 0.5) * 0.3)
  })
}

/** Peana de granito para los bronces, con foco. */
function pedestal(p: Painter, x: number, B: number, on: boolean): void {
  wall(p, x - 38, B - 17, x + 38, B, 'stone', ramp('#8a7f86', 1, '#2c2648', '#fff0e0'), { size: 7, seed: x % 11 })
  p.begin()
  p.rect(x - 41, B - 20, 82, 4, tone(TRAVERTINE, 0.6))
  p.rect(x - 41, B - 20, 82, 1, tone(TRAVERTINE, 0.95))
  p.end({ ink: 0.55, shadow: 0.4 })
  p.begin()
  p.rect(x - 12, B - 13, 25, 8, tone(BRONZE, 0.4))
  p.end({ ink: 0.55, shadow: 0.2 })
  for (const [d, l] of [[0, 17], [3, 11]] as const) p.rect(x - 8, B - 11 + d, l, 1, tone(BRONZE, -0.7))
  for (const d of [-34, 34]) {
    p.rect(x + d - 2, B - 23, 5, 3, tone(DARK_STEEL, 0.2))
    p.rect(x + d - 1, B - 24, 3, 1, on ? BULB : tone(GLASS, 0.4))
  }
}

/** Seto bajo recortado con cenefa de flor. */
function hedge(p: Painter, x0: number, x1: number, seed: number): void {
  for (let x = x0, k = 0; x < x1; x += 11, k++) clump(p, x, GAME_HEIGHT - 4, 8, 7, HEDGE, seed + k, { leaf: 3, ragged: 0.25, dots: k % 3 === 0 ? YEL : PINK, dotAmount: k % 3 === 2 ? 0 : 0.12 })
  for (const x of [x0, x1]) rock(p, x, GAME_HEIGHT + 1, 6, 9, STONE, seed + x, { facet: 4 })
  rail(p, x0, x1, GAME_HEIGHT - 17, 2, BRONZE, 30, { ink: 0.3, shadow: 0 })
}

/** Atril con la placa de la Reserva. */
function plaque(p: Painter, x: number, B: number, on: boolean): void {
  for (const d of [-9, 9]) post(p, x + d, B - 24, B, 3, DARK_STEEL)
  board(p, x - 20, B - 34, 41, 17, BRONZE, AMBER)
  emblem(p, x - 11, B - 26, 4)
  for (const [d, l] of [[0, 20], [4, 16], [8, 19]] as const) p.rect(x - 2, B - 31 + d, l, 1, on ? BULB : tone(CREAM, 0.7))
  cable(p, x - 58, B - 28, x - 22, B - 28, 5, tone(BRONZE, 0.3))
  cable(p, x + 22, B - 28, x + 58, B - 28, 5, tone(BRONZE, 0.3))
}
