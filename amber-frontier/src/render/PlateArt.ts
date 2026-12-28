import { continentAt, CONTINENT_IDS, mapRuns, MAP_H, MAP_W, type ContinentId } from '../game/worldMap'
import { PALEO, SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { hex, mix, Painter, rgb, type RGB } from './art/Painter'
import { dinoDrawing } from './sprites/HdDinosaurs'
import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (Extra·1) Láminas de naturalista de la Enciclopedia: el animal en grande, a la acuarela sobre papel, en su medio (tierra,
 * agua o aire) y con las plantas de su época. Todo es dibujo propio del juego: de estos animales no hay fotografías.
 */
export const PLATE_W = 312
export const PLATE_H = 156
export const PLATE_GROUND = 128
const GROUND = PLATE_GROUND

export const PAPER = rgb('#efe3c6')
const STAIN = rgb('#dcc79a')
export const INK = rgb('#6b4f2c')
const SOFT = rgb('#a58858')

type Medium = 'land' | 'water' | 'air'
const mediumOf = (id: SpeciesId): Medium => (SPECIES[id].diet === 'flyer' ? 'air' : SPECIES[id].diet === 'swimmer' ? 'water' : 'land')

interface Wash {
  top: RGB
  low: RGB
  hill: RGB
  near: RGB
  soil: RGB
  leaf: RGB
  leaf2: RGB
}
const WASH: Readonly<Record<Medium, Wash>> = {
  land: { top: rgb('#cfe0dc'), low: rgb('#f3e6bf'), hill: rgb('#b9c7a4'), near: rgb('#9db184'), soil: rgb('#c9a872'), leaf: rgb('#6f8f5a'), leaf2: rgb('#93ad70') },
  water: { top: rgb('#bfe3e4'), low: rgb('#6fa9b8'), hill: rgb('#7fb4bd'), near: rgb('#5f98a8'), soil: rgb('#d8c594'), leaf: rgb('#5f8f7c'), leaf2: rgb('#c98a72') },
  air: { top: rgb('#a9cfe0'), low: rgb('#f4e8cd'), hill: rgb('#b4c3bd'), near: rgb('#93a99b'), soil: rgb('#b7a57e'), leaf: rgb('#6f8f6a'), leaf2: rgb('#9ab583') },
}

/** Helecho: frondas curvas desde el suelo. */
function fern(p: Painter, x: number, y: number, h: number, c: RGB, seed: number): void {
  for (let k = -2; k <= 2; k++) {
    const lean = k * 0.42 + ((seed * 7 + k * 3) % 5) * 0.03
    for (let i = 0; i <= h; i++) {
      const f = i / h
      const px = x + Math.sin(lean) * i + lean * f * f * h * 0.5
      const py = y - Math.cos(lean) * i + f * f * h * 0.32 * Math.abs(k)
      p.put(px, py, c, 0.9)
      const leaf = Math.round((1 - f) * h * 0.16)
      if (i % 2 === 0) for (let j = 1; j <= leaf; j++) {
        p.put(px - j, py + j * 0.5, c, 0.7)
        p.put(px + j, py + j * 0.5, c, 0.7)
      }
    }
  }
}

/** Cola de caballo: tallo recto con verticilos (Pérmico y Triásico). */
function horsetail(p: Painter, x: number, y: number, h: number, c: RGB): void {
  p.line(x, y, x, y - h, 1, c)
  for (let i = 4; i < h; i += 4) {
    const w = Math.max(1, Math.round((1 - i / h) * h * 0.2))
    for (let j = 1; j <= w; j++) {
      p.put(x - j, y - i - j * 0.6, c, 0.8)
      p.put(x + j, y - i - j * 0.6, c, 0.8)
    }
  }
}

/** Conífera de pisos, para el fondo. */
function conifer(p: Painter, x: number, y: number, h: number, c: RGB): void {
  p.line(x, y, x, y - h, 1, c, 0.9)
  for (let i = Math.round(h * 0.25); i < h; i++) {
    const tier = (i % 7) / 7
    const w = Math.round((1 - i / h) * h * 0.3 * (1 - tier * 0.55))
    for (let j = -w; j <= w; j++) p.put(x + j, y - i + Math.abs(j) * 0.3, c, 0.75)
  }
}

/** Cícada o palmera baja: tronco grueso y corona. */
function cycad(p: Painter, x: number, y: number, h: number, trunk: RGB, c: RGB): void {
  const t = Math.round(h * 0.45)
  for (let i = 0; i < t; i++) for (let j = -2; j <= 2; j++) p.put(x + j, y - i, (i + j) % 3 === 0 ? mix(trunk, INK, 0.35) : trunk, 0.95)
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI * (0.04 + (k / 8) * 0.92)
    for (let i = 0; i < h * 0.62; i++) {
      const f = i / (h * 0.62)
      p.put(x + Math.cos(a) * i, y - t + Math.sin(a) * i + f * f * h * 0.3, c, 0.9)
      if (i % 2 === 0) p.put(x + Math.cos(a) * i, y - t + Math.sin(a) * i + f * f * h * 0.3 + 1, c, 0.6)
    }
  }
}

/** Rama de coral o lirio de mar en el fondo. */
function coral(p: Painter, x: number, y: number, h: number, c: RGB, seed: number): void {
  for (let k = -1; k <= 1; k++) for (let i = 0; i < h * (k === 0 ? 1 : 0.7); i++) {
    const px = x + k * Math.min(i, h * 0.3) + Math.sin(i * 0.35 + seed + k) * 1.2
    p.put(px, y - i, c, 0.85)
    p.put(px + 1, y - i, c, 0.6)
    if (i % 5 === 4) p.put(px + (i % 2 === 0 ? 2 : -1), y - i - 1, c, 0.8)
  }
}

/** Papel con manchas de humedad y grano. */
export function parchment(p: Painter, n: number): void {
  p.area(0, 0, PLATE_W, PLATE_H, (x, y) => mix(PAPER, STAIN, Math.max(0, p.fbm(x, y, 46, n) - 0.35) * 0.9 + (p.noise(x, y, 1.4, 3) - 0.5) * 0.08))
}

/** Hasta dónde llega la aguada: se deshace en los bordes como una mancha de acuarela (0 = papel). */
export function washEdge(p: Painter, x: number, y: number, n: number): number {
  const d = Math.min((x - 9) / 26, (PLATE_W - 10 - x) / 26, (y - 8) / 16, (PLATE_H - 9 - y) / 10)
  return Math.min(1, Math.max(0, d + (p.fbm(x, y, 13, n + 5) - 0.5) * 0.9))
}

/** Marco de tinta doble con escuadras. */
export function plateFrame(p: Painter): void {
  for (const [m, col, a] of [[3, INK, 0.85], [6, SOFT, 0.7]] as const) {
    p.rect(m, m, PLATE_W - m * 2, 1, col, a)
    p.rect(m, PLATE_H - 1 - m, PLATE_W - m * 2, 1, col, a)
    p.rect(m, m, 1, PLATE_H - m * 2, col, a)
    p.rect(PLATE_W - 1 - m, m, 1, PLATE_H - m * 2, col, a)
  }
  for (const x of [3, PLATE_W - 8]) for (const y of [3, PLATE_H - 8]) {
    p.rect(x, y, 5, 5, INK)
    p.rect(x + 1, y + 1, 3, 3, PAPER)
    p.put(x + 2, y + 2, INK)
  }
}

export function naturalPlate(id: SpeciesId): HTMLCanvasElement {
  const p = new Painter(PLATE_W, PLATE_H)
  const n = SPECIES_IDS.indexOf(id)
  const medium = mediumOf(id)
  const c = WASH[medium]
  const period = PALEO[id][0]
  parchment(p, n)
  const sea = medium === 'water'
  const horizon = sea ? 0 : medium === 'air' ? 104 : 88
  for (let y = 8; y < PLATE_H - 8; y++) for (let x = 9; x < PLATE_W - 9; x++) {
    const e = washEdge(p, x, y, n)
    if (e <= 0) continue
    const f = y / GROUND
    let col = mix(c.top, c.low, Math.min(1, f))
    if (sea) {
      // Haces de luz que bajan de la superficie.
      const ray = Math.max(0, Math.sin((x + y * 0.55) * 0.075 + n)) * Math.max(0, 1 - f * 1.1)
      col = mix(col, rgb('#eefaf6'), ray * 0.45)
      const bed = GROUND - 2 + (p.fbm(x, 0, 24, n + 2) - 0.5) * 7
      if (y > bed) col = mix(c.soil, INK, Math.min(0.25, (y - bed) * 0.012 + (p.noise(x, y, 2, 7) > 0.7 ? 0.08 : 0)))
    } else {
      const far = horizon - 8 - p.fbm(x, 0, 60, n + 1) * 26
      const mid = horizon + 6 - p.fbm(x, 9, 34, n + 4) * 16
      if (y > far) col = c.hill
      if (y > mid) col = c.near
      if (y > GROUND - 8) col = mix(c.soil, c.near, Math.max(0, 0.5 - (y - GROUND + 8) * 0.07))
      if (y > GROUND - 8 && p.noise(x, y, 2, 7) > 0.74) col = mix(col, INK, 0.14)
      if (medium === 'air' && y < 80 && p.fbm(x, y * 2.4, 40, n + 8) > 0.6) col = mix(col, PAPER, 0.7)
    }
    p.put(x, y, col, e * 0.92)
  }
  // Vegetación de su época a los lados: deja libre el centro.
  const q = new Painter(PLATE_W, PLATE_H)
  const spots = [26, 44, 60, PLATE_W - 62, PLATE_W - 44, PLATE_W - 27] as const
  spots.forEach((x, i) => {
    const r = ((n * 13 + i * 29) % 17) / 17
    const back = i === 1 || i === 4
    if (sea) {
      coral(q, x, GROUND + 6 + (i % 2) * 5, 12 + r * 16, i % 2 === 0 ? c.leaf : c.leaf2, n + i)
      return
    }
    const y = back ? GROUND - 9 : GROUND + 5 + (i % 3) * 3
    if (medium === 'air') {
      if (!back) fern(q, x, y + 4, 10 + r * 6, c.leaf, n + i)
      else conifer(q, x, y - 4, 22 + r * 12, c.leaf)
      return
    }
    if (back) conifer(q, x, y - 2, 44 + r * 26, mix(c.leaf, c.hill, 0.35))
    else if (period === 'permian' || period === 'triassic' || period === 'devonian') horsetail(q, x, y, 30 + r * 22, c.leaf)
    else if (period === 'jurassic' ? i % 2 === 0 : (n + i) % 3 === 0) cycad(q, x, y, 32 + r * 14, SOFT, c.leaf)
    else fern(q, x, y, 16 + r * 10, i % 2 === 0 ? c.leaf : c.leaf2, n + i)
  })
  // Nada asoma fuera del marco.
  q.clear((x, y) => x < 8 || x > PLATE_W - 9 || y > PLATE_H - 9)
  p.over(q)
  // El animal, con su sombra.
  const art = dinoDrawing(id, 262, medium === 'land' ? 106 : 100)
  const ax = Math.round((PLATE_W - art.width) / 2)
  const ay = medium === 'land' ? GROUND + 6 - art.height : Math.round((medium === 'air' ? 62 : 70) - art.height / 2)
  if (medium === 'land') for (let y = -4; y <= 4; y++) for (let x = 0; x < art.width; x++) {
    const d = Math.hypot((x - art.width / 2) / (art.width * 0.47), y / 4.5)
    if (d < 1) p.put(ax + x, GROUND + 5 + y, INK, 0.34 * (1 - d * d))
  }
  p.paste(art, ax, Math.max(12, ay))
  // Burbujas sobre el lomo de los nadadores.
  if (sea) for (let i = 0; i < 5; i++) {
    const bx = ax + art.width - 8 + (i % 3) * 5
    const by = Math.max(12, ay) - 4 - i * 6
    if (by > 12) for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) p.put(bx + dx, by + dy, PAPER, 0.8)
  }
  plateFrame(p)
  return p.canvas()
}

const MAP_SEA = '#16323c'
const MAP_LINE = '#1d3f4b'
const MAP_LAND = '#4d6b60'
const MAP_EDGE = '#6f9080'
/** Tonos de ámbar alternos, para distinguir dos países vecinos. */
const MAP_HIT = ['#f59e0b', '#fcd34d', '#fb923c', '#eab308'] as const

/** Mar con paralelos y meridianos cada 30°. */
function chart(): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const c = createCanvas(MAP_W, MAP_H)
  const g = ctx2d(c)
  fill(g, 0, 0, MAP_W, MAP_H, MAP_SEA)
  for (let i = 1; i < 12; i++) fill(g, Math.round((MAP_W * i) / 12), 0, 1, MAP_H, MAP_LINE)
  for (let lat = 60; lat >= -60; lat -= 30) fill(g, 0, Math.round(((81 - lat) / 159) * MAP_H), MAP_W, 1, lat === 0 ? '#28525f' : MAP_LINE)
  return { c, g }
}

/** Mapamundi con los países donde se han hallado sus fósiles en ámbar y un aro en los más pequeños. */
export function fossilMap(at: readonly string[]): HTMLCanvasElement {
  const { c, g } = chart()
  const runs = mapRuns()
  for (const r of runs) fill(g, r.x, r.y + 1, r.w, 1, '#0e232b')
  for (const r of runs) {
    fill(g, r.x, r.y, r.w, 1, MAP_LAND)
    fill(g, r.x, r.y, 1, 1, MAP_EDGE)
  }
  at.forEach((code, i) => {
    const color = MAP_HIT[i % MAP_HIT.length] ?? MAP_HIT[0]
    let n = 0
    let sx = 0
    let sy = 0
    for (const r of runs) {
      if (r.at !== code) continue
      fill(g, r.x, r.y, r.w, 1, color)
      n += r.w
      sx += (r.x + (r.w - 1) / 2) * r.w
      sy += r.y * r.w
    }
    if (n === 0 || n > 60) return
    const x = Math.round(sx / n)
    const y = Math.round(sy / n)
    for (let a = 0; a < 40; a++) fill(g, Math.round(x + Math.cos((a / 20) * Math.PI) * 6), Math.round(y + Math.sin((a / 20) * Math.PI) * 6), 1, 1, '#fde68a')
  })
  return c
}

/** Medalla de bronce, plata u oro (o su hueco): cinta de dos colores y disco con brillo. */
const MEDAL = [
  ['#33505a', '#2a434c', '#1d333b', '#24404a'],
  ['#e0a070', '#b5713f', '#7c4524', '#8a3f3a'],
  ['#ffffff', '#c3d0da', '#7f93a2', '#3f6f96'],
  ['#fff6c0', '#fbbf24', '#b26a10', '#b8432f'],
] as const

export const MEDAL_SIZE = 15
export function continentMedal(rank: number, into?: { g: CanvasRenderingContext2D; x: number; y: number }): HTMLCanvasElement {
  const c = createCanvas(MEDAL_SIZE, MEDAL_SIZE + 3)
  const g = ctx2d(c)
  const [hi, mid, low, band] = MEDAL[rank] ?? MEDAL[0]
  for (const [x, w] of [[3, 3], [9, 3]] as const) for (let y = 0; y < 6; y++) fill(g, x + (x < 7 ? 1 : -1) * Math.floor(y / 2), y, w, 1, y === 0 ? '#0e232b' : band)
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const d = Math.hypot(x, y)
    if (d > 6.2) continue
    const lit = (-x - y) / 9
    fill(g, 7 + x, 11 + y, 1, 1, d > 5.2 ? '#0e1f26' : d > 4 ? (lit > 0.2 ? hi : low) : lit > 0.45 ? hi : lit < -0.4 ? low : mid)
  }
  // Una huella de tres dedos en el centro.
  for (const [x, y, h] of [[-2, -2, 2], [0, -3, 3], [2, -2, 2]] as const) fill(g, 7 + x, 11 + y, 1, h, rank > 0 ? low : '#1a2f37')
  fill(g, 6, 11, 3, 2, rank > 0 ? low : '#1a2f37')
  if (into) into.g.drawImage(c, Math.round(into.x), Math.round(into.y))
  return c
}

/** Dónde va la medalla de cada continente (px del mapa). */
const SEAT: Readonly<Record<ContinentId, readonly [number, number]>> = { america: [62, 40], europe: [160, 13], asia: [218, 22], africa: [160, 52], oceania: [256, 72] }
const COLD = rgb('#4d6b60')
const WARM = rgb('#f2a72c')
const BRIGHT = rgb('#ffcf5c')

/** (L5·56) El mismo mapamundi con cada continente encendido en ámbar según lo que se conoce de él, y su medalla encima. */
export function continentMap(known: Readonly<Record<ContinentId, number>>, ranks: Readonly<Record<ContinentId, number>>): HTMLCanvasElement {
  const { c, g } = chart()
  const runs = mapRuns()
  for (const r of runs) fill(g, r.x, r.y + 1, r.w, 1, '#0e232b')
  for (const r of runs) {
    // Cada casilla mira su continente: una misma fila puede cruzar la frontera.
    for (let x = r.x; x < r.x + r.w; x++) {
      const id = continentAt(x, r.y, r.at)
      const k = known[id]
      const col = k >= 1 ? BRIGHT : mix(COLD, WARM, k * 0.9)
      fill(g, x, r.y, 1, 1, x === r.x ? hex(mix(col, rgb('#ffffff'), 0.22)) : hex(col))
    }
  }
  for (const id of CONTINENT_IDS) continentMedal(ranks[id], { g, x: SEAT[id][0] - 7, y: SEAT[id][1] })
  return c
}
