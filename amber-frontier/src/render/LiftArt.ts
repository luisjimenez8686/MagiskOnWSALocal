import { MINE, RELAY, SEISMO, SKY } from '../game/config'
import { bare, linked, railOf, type Sounding } from '../game/world/Depths'
import { wayOf } from '../game/world/Heights'
import { zoneOf, type MineZone } from '../game/world/Levels'
import { AMBER_VEIN, mineIndex, ORE, topRow, type MineField } from '../game/world/Mine'
import type { SkyField } from '../game/world/Sky'
import { hash } from './sprites/dino/Raster'

/**
 * (L5·14, 20) El corte vertical de la isla: dieciséis niveles, del cielo al fondo de la mina, en una tira de 104 px de
 * ancho por la que se elige a dónde va el equipo; y el trazo del sismógrafo de cada galería.
 */
export const LIFT_W = 104
export const LIFT_ROW = 11
export const LIFT_ROWS = SKY.levels + 1 + MINE.galleries
export const LIFT_H = LIFT_ROWS * LIFT_ROW

const MID = LIFT_W >> 1
const SKY_TOP = ['#8fc0de', '#74abd2', '#5a93c4', '#467bb2', '#35639c'] as const
const STONE = ['#c39a74', '#bba89a', '#aebccd', '#c0a9d0', '#9fb2e0'] as const
const ROCK: Readonly<Record<MineZone, readonly [string, string, string]>> = {
  roots: ['#6b4a34', '#82593d', '#523727'], stone: ['#5d5866', '#726c7c', '#474350'], crystal: ['#4b4270', '#625694', '#383056'],
  ember: ['#6a352c', '#8a4634', '#4c2524'], amber: ['#6b4a1e', '#8f6526', '#4b3316'],
}
const AIR: Readonly<Record<MineZone, string>> = { roots: '#dcbd8c', stone: '#d2c4b0', crystal: '#b9a8ea', ember: '#f0a87a', amber: '#ffd27a' }

export interface LiftView {
  readonly sky: SkyField | null
  readonly mine: MineField | null
  readonly seed: number
  readonly wet: boolean
  readonly relayMine: boolean
  readonly relaySky: boolean
}

export function paintLift(canvas: HTMLCanvasElement, v: LiftView): void {
  const g = canvas.getContext('2d')
  if (!g) return
  g.globalAlpha = 1
  g.clearRect(0, 0, LIFT_W, LIFT_H)
  for (let t = 0; t < SKY.levels; t++) paintSky(g, v, t, (SKY.levels - 1 - t) * LIFT_ROW)
  paintGround(g, v, SKY.levels * LIFT_ROW)
  for (let q = 0; q < MINE.galleries; q++) paintGallery(g, v, q, (SKY.levels + 1 + q) * LIFT_ROW)
  // El pozo, de la bocamina al nivel más hondo al que llega.
  const deep = v.mine?.isle.deep ?? 0
  if (deep > 0) {
    const y0 = SKY.levels * LIFT_ROW + 7
    const y1 = (SKY.levels + deep) * LIFT_ROW + LIFT_ROW - 3
    g.fillStyle = '#1b1524'
    g.fillRect(MID - 2, y0, 5, y1 - y0)
    g.fillStyle = '#c89048'
    g.fillRect(MID - 2, y0, 1, y1 - y0)
    g.fillRect(MID + 2, y0, 1, y1 - y0)
    g.fillStyle = '#e2e8f0'
    g.fillRect(MID, y0, 1, y1 - y0)
  }
}

function paintSky(g: CanvasRenderingContext2D, v: LiftView, t: number, y: number): void {
  const f = v.sky
  const open = f !== null && t < f.isle.high
  g.fillStyle = SKY_TOP[t] ?? SKY_TOP[0]
  g.fillRect(0, y, LIFT_W, LIFT_ROW)
  g.fillStyle = '#ffffff'
  // Nubes: cuanto más abajo, más espesas.
  for (let k = 0; k < 7; k++) {
    const x = Math.floor(hash(k, t, v.seed) * LIFT_W)
    const w = 6 + Math.floor(hash(k, t, v.seed + 1) * 12)
    g.globalAlpha = 0.2 + (SKY.levels - t) * 0.05
    g.fillRect(x, y + LIFT_ROW - 2 - (k % 3), w, 2)
    g.fillRect(x + 2, y + LIFT_ROW - 3 - (k % 3), w - 4, 1)
  }
  g.globalAlpha = open ? 1 : 0.32
  const row = f?.row(t)
  const lip = y + 5
  const lo = row?.lo ?? 0
  const span = row ? row.hi - row.lo : 1
  const n = row?.peaks.length ?? 4
  for (let i = 0; i < n; i++) {
    const p = row?.peaks[i]
    const a = Math.round(p ? ((p.x - p.w / 2 - lo) / span) * (LIFT_W - 6) + 3 : 6 + i * 25)
    const b = Math.max(a + 5, Math.round(p ? ((p.x + p.w / 2 - lo) / span) * (LIFT_W - 6) + 3 : a + 15))
    const top = lip
    const deepRow = LIFT_ROW - 5
    for (let d = 0; d < deepRow; d++) {
      const cut = t === SKY.levels - 1 ? d : d >> 1
      if (b - a - cut * 2 < 1) break
      g.fillStyle = STONE[t] ?? STONE[0]
      g.fillRect(a + cut, top + d, b - a - cut * 2, 1)
      g.fillStyle = '#00000038'
      g.fillRect(b - cut - Math.max(1, (b - a) >> 2), top + d, Math.max(1, (b - a) >> 2), 1)
    }
    const done = f !== null && f.done(t, i)
    g.fillStyle = done ? '#b7e884' : '#5f9d54'
    g.fillRect(a, top - 1, b - a, 2)
    // Copas de los árboles.
    g.fillStyle = done ? '#7fc45c' : '#3f7a48'
    for (let x = a + 1; x < b - 2; x += 4) g.fillRect(x, top - 2 - Math.floor(hash(x, t, v.seed) * 2), 3, 2)
    const next = row?.peaks[i + 1]
    if (!f || !next) continue
    const x1 = Math.round(((next.x - next.w / 2 - lo) / span) * (LIFT_W - 6)) + 3
    const br = f.bridge(t, i)
    if (br <= 0) continue
    if (wayOf(f, t, i) === 'zip') {
      // Canopy: dos postes y el cable por arriba.
      g.fillStyle = br >= 100 ? '#ffe9b0' : '#8a7356'
      g.fillRect(b - 1, top - 4, 1, 4)
      g.fillRect(x1, top - 4, 1, 4)
      g.fillRect(b, top - 4, 1, 1)
      g.fillRect(x1 - 1, top - 4, 1, 1)
      g.fillRect(b + 1, top - 3, x1 - b - 2, 1)
    } else {
      g.fillStyle = br >= 100 ? '#f0d09a' : '#8a7356'
      g.fillRect(b, top, x1 - b, 1)
    }
  }
  if (f && open) {
    const at = (x: number): number => Math.round(((x - lo) / span) * (LIFT_W - 6)) + 3
    // Corrientes, observatorio, refugio y helicóptero.
    for (const q of f.heights.thermals) if (q.tier === t) for (let k = 0; k < 5; k++) {
      g.fillStyle = k % 2 ? '#fff6cf' : '#ffffff'
      g.fillRect(at(q.x) + (k % 2), y + 9 - k * 2, 1, 2)
    }
    const home = row?.peaks[row.home]
    const hx = home ? at(home.x) : MID
    if (f.heights.dome === t) {
      g.fillStyle = f.isle.dome ? '#e7dcc0' : '#8d8577'
      g.fillRect(hx - 1, lip - 3, 5, 3)
      g.fillStyle = f.isle.dome ? '#55c2a8' : '#5d7d74'
      g.fillRect(hx, lip - 5, 3, 2)
    }
    if (t === RELAY.tier && v.relaySky) house(g, hx - 1, lip)
  }
  g.globalAlpha = 1
}

function house(g: CanvasRenderingContext2D, x: number, base: number): void {
  g.fillStyle = '#a5502f'
  g.fillRect(x, base - 4, 6, 1)
  g.fillRect(x + 1, base - 5, 4, 1)
  g.fillStyle = '#7a4b2c'
  g.fillRect(x + 1, base - 3, 4, 3)
  g.fillStyle = '#ffd27a'
  g.fillRect(x + 2, base - 2, 2, 2)
}

function paintGround(g: CanvasRenderingContext2D, v: LiftView, y: number): void {
  g.fillStyle = v.wet ? '#3f9cc0' : '#a9d3e6'
  g.fillRect(0, y, LIFT_W, LIFT_ROW)
  for (let x = 0; x < LIFT_W; x++) {
    const h = 3 + Math.round(Math.sin(x * 0.13 + v.seed) * 1.6 + hash(x >> 2, v.seed, 4) * 2)
    g.fillStyle = v.wet ? '#2f7f9e' : '#7fb0a0'
    g.fillRect(x, y + 6 - h, 1, h + 1)
  }
  for (let k = 0; k < 13; k++) {
    const x = Math.floor(hash(k, v.seed, 9) * (LIFT_W - 6)) + 2
    if (Math.abs(x - MID) < 11) continue
    const h = 2 + Math.floor(hash(k, v.seed, 10) * 3)
    g.fillStyle = v.wet ? '#e8748a' : '#7a5236'
    g.fillRect(x + 1, y + 7 - h, 1, h)
    g.fillStyle = v.wet ? '#ff9ab0' : hash(k, v.seed, 11) > 0.5 ? '#4f9148' : '#69ad52'
    g.fillRect(x, y + 5 - h, 3, 3)
  }
  g.fillStyle = v.wet ? '#e6d39a' : '#8fc45c'
  g.fillRect(0, y + 7, LIFT_W, 1)
  g.fillStyle = v.wet ? '#c9b178' : '#6b4a34'
  g.fillRect(0, y + 8, LIFT_W, 3)
  // Tienda del campamento y castillete.
  g.fillStyle = '#f0e2bc'
  for (let k = 0; k < 4; k++) g.fillRect(MID - 12 - k, y + 3 + k, 2 + k * 2, 1)
  if (v.mine) {
    g.fillStyle = '#b07a3c'
    g.fillRect(MID - 3, y + 2, 7, 1)
    g.fillRect(MID - 3, y + 2, 1, 5)
    g.fillRect(MID + 3, y + 2, 1, 5)
    g.fillStyle = '#cbd5e1'
    g.fillRect(MID - 1, y, 3, 2)
  }
}

function paintGallery(g: CanvasRenderingContext2D, v: LiftView, q: number, y: number): void {
  const zone = zoneOf(q)
  const [base, hi, lo] = ROCK[zone]
  g.fillStyle = base
  g.fillRect(0, y, LIFT_W, LIFT_ROW)
  for (let k = 0; k < 30; k++) {
    g.fillStyle = k % 2 ? hi : lo
    g.fillRect(Math.floor(hash(k, q, v.seed + 5) * LIFT_W), y + Math.floor(hash(k, q, v.seed + 6) * LIFT_ROW), 2 + (k % 3), 1)
  }
  const f = v.mine
  const open = f !== null && q < f.isle.deep
  const at = (c: number): number => Math.round(((c + MINE.half) / (MINE.half * 2)) * (LIFT_W - 1))
  if (f && open) {
    const a = at(f.west[q] ?? 0)
    const b = at(f.east[q] ?? 0)
    // Galería: techo irregular, luz y suelo con su vía.
    for (let x = a; x <= b; x++) {
      const up = hash(x, q, v.seed + 7) > 0.7 ? 1 : 0
      g.fillStyle = AIR[zone]
      g.fillRect(x, y + 3 - up, 1, 6 + up)
      g.fillStyle = '#00000030'
      g.fillRect(x, y + 3 - up, 1, 2)
    }
    g.fillStyle = lo
    g.fillRect(a, y + 9, b - a + 1, 1)
    for (const side of [1, -1] as const) {
      const n = railOf(f, q, side)
      if (n < 2) continue
      const x0 = side === 1 ? MID + 3 : at(-n)
      const x1 = side === 1 ? at(n) : MID - 2
      g.fillStyle = linked(f, q, side) ? '#f1f5f9' : '#94a3b8'
      g.fillRect(x0, y + 8, Math.max(1, x1 - x0), 1)
      if (!linked(f, q, side)) continue
      g.fillStyle = '#8a5a2a'
      g.fillRect(Math.round((x0 + x1) / 2) - 2, y + 6, 4, 2)
    }
    // Lo que asoma en las paredes.
    for (let c = -MINE.half; c <= MINE.half; c += 1) for (let r = topRow(q) - 1; r < topRow(q) + MINE.tall; r++) {
      const i = mineIndex(c, r)
      const what = f.what[i] ?? 0
      if (what < AMBER_VEIN || f.isle.dug[i] === 1 || !f.exposed(c, r) || (what !== AMBER_VEIN && what < ORE)) continue
      g.fillStyle = what === AMBER_VEIN ? '#ff9d1e' : '#8fe8ff'
      g.fillRect(at(c), y + 2 + (r - topRow(q) + 1), 1, 1)
    }
    for (const lake of f.depths.lakes) if (lake.gallery === q && bare(f, lake)) {
      g.fillStyle = '#2f8fc4'
      g.fillRect(at(lake.c), y + 7, Math.max(4, at(lake.c + lake.w) - at(lake.c)), 3)
      g.fillStyle = '#a8ecff'
      g.fillRect(at(lake.c), y + 7, Math.max(4, at(lake.c + lake.w) - at(lake.c)), 1)
    }
    const va = f.depths.vault
    if (va.gallery === q && f.isle.vault.open) {
      g.fillStyle = '#ffe08a'
      g.fillRect(at(va.c), y + 3, 4, 6)
      g.fillStyle = '#c084fc'
      g.fillRect(at(va.c) + 1, y + 5, 2, 4)
    }
    if (q === RELAY.gallery && v.relayMine) house(g, MID - 11, y + 9)
  } else {
    g.fillStyle = '#0d0a14'
    g.globalAlpha = 0.58
    g.fillRect(0, y, LIFT_W, LIFT_ROW)
    g.globalAlpha = 1
  }
  g.fillStyle = '#00000048'
  g.fillRect(0, y + LIFT_ROW - 1, LIFT_W, 1)
}

// ---------------------------------------------------------------- sismógrafo

export const TRACE_COLOR = { rich: '#fbbf24', vault: '#c084fc', lake: '#38bdf8', calm: '#7f8c86' } as const

/** Trazo de la aguja en `w`×`h` px: una veta rica lo hace temblar, una bóveda da un golpe seco y un lago lo mece. */
export function paintTrace(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, q: Sounding, seed: number): void {
  const mid = y + (h >> 1)
  const amp = (h - 1) / 2
  const third = w / 3
  let was = mid
  for (let i = 0; i < w; i++) {
    let v = (hash(i, seed, 3) - 0.5) * 0.22
    let hue: string = TRACE_COLOR.calm
    // El agua se nota al principio de la tira, el mineral en medio y el hueco al final.
    if (q.lake && i < third) {
      v = Math.sin((i / third) * Math.PI * 4) * 0.62
      hue = TRACE_COLOR.lake
    } else if (q.score > 0 && i >= third && i < third * 2) {
      const k = Math.min(1, q.score / SEISMO.rich) * (q.rich ? 1 : 0.5)
      v = (i % 2 ? 1 : -1) * k * (0.45 + hash(i, seed, 8) * 0.55)
      if (q.rich) hue = TRACE_COLOR.rich
    } else if (q.vault && i >= third * 2) {
      const u = (i - third * 2) / third
      v = u < 0.25 ? 0 : u < 0.42 ? -1 : u < 0.6 ? 0.95 : u < 0.74 ? -0.4 : 0
      hue = TRACE_COLOR.vault
    }
    const to = Math.round(mid + v * amp)
    g.fillStyle = hue
    g.fillRect(x + i, Math.min(was, to), 1, Math.abs(to - was) + 1)
    was = to
  }
}
