import { GROUND_Y, INDICATORS } from '../../game/config'
import type { SupplyId } from '../../game/ParkSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, bar, barrel, board, cable, DARK_STEEL, OAK, PINE, post, roof, STEEL, wall, WHITE } from '../art/build'
import { clump, tuft } from '../art/nature'
import { Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { soft } from '../softLight'
import { AQUA, FERN, GREEN, LEAF, PINK, RED, STONE, TERRA, WARM, YEL } from './parkKit'

/**
 * (L4·50) Indicadores que viven en el decorado. La Despensa: un cobertizo abierto de tres metros y medio con
 * una nave por suministro —pacas de forraje, cajas de pescado con hielo y baterías— que se llenan y se vacían
 * de verdad, y un semáforo de tres pilotos en la viga. Y el faro del Laboratorio, cuyo color y nivel cuentan
 * cuánto le falta al huevo.
 */
export const PANTRY_W = 124
const G = GROUND_Y + 4
const FLOOR = G - 7
const STRAW = ramp('#e0b860', 0.95, '#7a4a30', '#fff4c8')
const TILE = ramp('#5f9a86', 1, '#1f3a4a', '#e0ffe0')
const PLANK = ramp('#a8744a', 0.9)
const ICE = ramp('#d8f0f8', 0.7, '#6a9ac0', '#ffffff')
const FISH = ramp('#8fb4cc', 0.9, '#33506e', '#ffffff')
const SACK = ramp('#d8bc8c', 0.8)

export function pantry(p: Painter, on: boolean): void {
  // Fondo de tablones, con ventanuco y tres naves separadas por pies derechos.
  wall(p, 6, 50, 118, FLOOR, 'log', PLANK, { size: 6, eave: 9, seed: 41, l: -0.35 })
  p.begin()
  p.area(52, 60, 74, 72, (x, y) => (x === 63 || y === 66 ? tone(OAK, 0.3) : tone(on ? ramp('#ffd27a') : AQUA, 0.6 - (x - 52) * 0.02 - (y - 60) * 0.03)))
  p.end({ ink: 0.55, shadow: 0.3 })
  // Balda corrida con tarros, calabazas y quesos.
  for (const [x0, x1] of [[12, 42], [48, 78]] as const) {
    p.begin()
    p.rect(x0, 82, x1 - x0, 2, tone(PINE, 0.5))
    p.rect(x0, 84, x1 - x0, 1, tone(PINE, -0.5))
    p.end({ ink: 0.55, shadow: 0.35 })
  }
  for (let i = 0; i < 4; i++) {
    const x = 14 + i * 7
    p.begin()
    p.rect(x, 75, 5, 7, tone([RED, YEL, GREEN, PINK][i] ?? RED, 0.1))
    p.rect(x, 75, 1, 7, tone(WHITE, 0.8))
    p.rect(x, 73, 5, 2, tone(TERRA, 0.4))
    p.end({ ink: 0.5, shadow: 0 })
  }
  for (const [x, r, c] of [[53, 4, ramp('#e88a3a')], [62, 3, ramp('#e8a04a')], [71, 4, YEL]] as const) {
    p.begin()
    p.area(x - r - 1, 82 - r * 2 + 1, x + r + 2, 82, (a, b) => {
      const u = (a - x) / (r + 0.6)
      const v = (b - 82 + r) / r
      return u * u + v * v > 1.1 ? null : tone(c, 0.35 - u * 0.5 - v * 0.4 + (Math.abs(a - x) % 2 ? -0.25 : 0))
    })
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(x, 80 - r * 2 + 1, 1, 2, tone(GREEN, -0.1))
  }
  // Bastidor de baterías (las celdas se encienden por fotograma) con su cuadro y su cableado.
  p.begin()
  p.rect(88, 74, 26, FLOOR - 74, tone(DARK_STEEL, -0.1))
  p.rect(88, 74, 26, 2, tone(STEEL, 0.6))
  p.rect(88, 74, 2, FLOOR - 74, tone(STEEL, 0.2))
  p.rect(112, 74, 2, FLOOR - 74, tone(DARK_STEEL, -0.7))
  for (let k = 0; k < CELLS; k++) p.rect(91, CELL_Y(k), 20, 6, rgb('#141c24'))
  p.end()
  cable(p, 101, 74, 104, 54, 2, [40, 44, 54])
  // Suelo de tarima sobre zócalo de piedra.
  wall(p, 3, FLOOR + 1, 121, G + 1, 'stone', STONE, { size: 6, seed: 47 })
  p.begin()
  p.rect(2, FLOOR - 1, 120, 3, tone(PINE, 0.35))
  p.rect(2, FLOOR - 1, 120, 1, tone(PINE, 0.8))
  for (let x = 10; x < 120; x += 12) p.rect(x, FLOOR, 1, 2, tone(PINE, -0.7))
  p.end({ ink: 0.5, shadow: 0.2 })
  // Pies derechos con tornapuntas, viga y cubierta de teja verde con placa y ventilador.
  for (const x of [8, 46, 84, 118]) post(p, x, 52, FLOOR, 5, OAK, { kind: 'wood' })
  for (const [a, b] of [[8, 1], [46, -1], [46, 1], [84, -1], [84, 1], [118, -1]] as const) bar(p, a + b * 2, 66, a + b * 11, 55, 2.4, OAK)
  p.begin()
  p.rect(2, 50, 121, 5, tone(OAK, 0.25))
  p.rect(2, 50, 121, 1, tone(OAK, 0.75))
  p.end({ ink: 0.55, shadow: 0.35 })
  roof(p, 0, 124, 29, 50, 11, 'shingle', TILE, { seed: 43 })
  p.begin()
  for (let j = 0; j < 11; j++) p.rect(88 - (j >> 2), 34 + j, 22, 1, tone(ramp('#2f5a9a', 1, '#101a44', '#cfe8ff'), (j % 5 === 0 ? 0.9 : 0.15) - j * 0.03))
  p.end({ ink: 0.55, shadow: 0.2 })
  // Rótulo colgado: hoja y pez.
  for (const x of [16, 38]) cable(p, x, 55, x, 59, 0, [70, 50, 40])
  board(p, 12, 58, 31, 12, OAK, AMBER)
  p.begin()
  p.area(16, 60, 26, 68, (x, y) => (Math.hypot((x - 21) / 4.4, (y - 64) / 2.7) > 1 ? null : tone(LEAF, 0.7 - (y - 61) * 0.2 - (y === 64 ? 0.7 : 0))))
  p.area(28, 60, 40, 68, (x, y) => (Math.hypot((x - 33) / 3.8, (y - 64) / 2.4) < 1 || (x > 36 && Math.abs(y - 64) <= x - 36) ? tone(ICE, 0.5 - (y - 62) * 0.2) : null))
  p.end({ ink: 0.4, shadow: 0 })
  p.rect(31, 63, 1, 1, rgb('#24303c'))
  // Caja del semáforo, en la viga del centro.
  p.begin()
  p.rect(LAMP_X - 13, LAMP_Y - 4, 27, 9, tone(DARK_STEEL, 0.1))
  p.rect(LAMP_X - 13, LAMP_Y - 4, 27, 1, tone(STEEL, 0.6))
  for (let k = 0; k < 3; k++) p.area(LAMP_X - 13 + k * 9, LAMP_Y - 4, LAMP_X - 4 + k * 9, LAMP_Y + 5, (x, y) => (Math.hypot(x - lampX(k), y - LAMP_Y) < 3.4 ? rgb('#0c1218') : null))
  p.end({ ink: 0.6, shadow: 0.35 })
  // Al pie: sacos de pienso, barril de agua y macizos.
  for (const [x, w, k] of [[3, 13, 1], [14, 12, 2]] as const) sack(p, x, G + 4, w, k)
  barrel(p, 116, G + 4, 13, 16, PINE, { hoops: STEEL, wood: true })
  clump(p, 60, G + 4, 11, 5, LEAF, 91, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.2 })
  clump(p, 78, G + 5, 9, 4, FERN, 92, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  tuft(p, 46, G + 4, 8, 6, FERN, 93, { spread: 0.9 })
  if (on) p.life.push(motion('glow', 63, 66, 50, 34, '#ffd27a', { s: 6 }))
}

export function pantryLight(p: Painter): void {
  p.glow(63, 72, 40, 30, WARM, 0.45)
  p.glow(28, 84, 30, 24, WARM, 0.25)
}

function sack(p: Painter, x: number, base: number, w: number, k: number): void {
  const h = 13
  p.begin()
  p.area(x, base - h, x + w, base, (a, b) => {
    const u = (a - x - w / 2 + 0.5) / (w / 2)
    const v = (b - base + h) / h
    if (Math.abs(u) > (v < 0.22 ? 0.42 + v : 0.98 - Math.max(0, v - 0.85) * 1.2)) return null
    return tone(SACK, 0.4 - u * 0.45 - v * 0.3 + (p.noise(a, b, 3, k) - 0.5) * 0.5)
  })
  p.end()
  p.rect(x + (w >> 1) - 2, base - h + 3, 4, 1, tone(RED, 0))
  p.rect(x + (w >> 1) - 2, base - 6, 4, 3, tone(GREEN, 0.2))
}

// ------------------------------------------------------------------ lo que cambia

const LAMP_X = 65
const LAMP_Y = 57
const lampX = (k: number): number => LAMP_X - 9 + k * 9
const CELLS = 6
const CELL_Y = (k: number): number => FLOOR - 9 - k * 7
/** Pacas y cajas, en orden de llenado [x del centro, pies]. */
const BALES: readonly (readonly [number, number])[] = [[18, FLOOR - 1], [36, FLOOR - 1], [27, FLOOR - 11]]
const CRATES: readonly (readonly [number, number])[] = [[56, FLOOR - 1], [74, FLOOR - 1], [56, FLOOR - 13], [74, FLOOR - 13]]

/** Paca de forraje atada con dos cuerdas y flores secas. */
function bale(): HTMLCanvasElement {
  const p = new Painter(22, 14)
  p.begin()
  p.area(2, 2, 20, 12, (x, y) => (x === 7 || x === 14 ? tone(TERRA, 0.2) : tone(STRAW, 0.35 - (y - 2) * 0.09 - (x > 17 ? 0.35 : 0) + (p.noise(x * 0.5, y * 2.4, 3, 7) - 0.5) * 1.5)))
  for (const [x, y] of [[4, 1], [11, 1], [17, 1], [1, 6], [20, 8]] as const) p.put(x, y, tone(STRAW, 0.7))
  p.end()
  for (const [x, y] of [[5, 5], [11, 8], [16, 4]] as const) p.put(x, y, tone(LEAF, 0.4))
  return p.canvas()
}

/** Caja de madera con hielo y pescado asomando. */
function fishBox(): HTMLCanvasElement {
  const p = new Painter(20, 16)
  p.begin()
  p.area(3, 3, 17, 8, (x, y) => (y < 5 + Math.sin(x * 1.7) ? null : tone(ICE, 0.5 + (p.noise(x, y, 2, 3) - 0.5))))
  p.end({ ink: 0.35, shadow: 0 })
  for (const [x, d] of [[5, 0], [9, -1], [13, 0]] as const) {
    p.begin()
    p.area(x - 1, 1 + d, x + 3, 9, (a, b) => (b < 4 + d ? (Math.abs(a - x - 0.5) <= 3 + d - b + 0.5 && b < 3 + d ? tone(FISH, 0) : a === x || a === x + 1 ? tone(FISH, 0.3) : null) : tone(FISH, 0.7 - (a - x) * 0.4)))
    p.end({ ink: 0.45, shadow: 0 })
  }
  p.begin()
  p.area(2, 8, 18, 14, (x, y) => tone(PINE, (y === 8 ? 0.7 : y === 11 ? -0.6 : 0.15) - (x === 2 || x === 17 ? 0.4 : 0) + (p.noise(x, y * 3, 5, 9) - 0.5) * 0.4))
  p.end()
  return p.canvas()
}

const LAMP: Readonly<Record<'ok' | 'low' | 'out', readonly [string, string]>> = { ok: ['#4ade80', '#dcfce7'], low: ['#fbbf24', '#fef9c3'], out: ['#f87171', '#fee2e2'] }
const SUPPLY_ORDER: readonly SupplyId[] = ['forage', 'protein', 'power']

/** Halo redondo tramado, para pilotos y faro. */
function halo(c: string, r: number): HTMLCanvasElement {
  const p = new Painter(r * 2 + 1, r * 2 + 1)
  p.glow(r, r, r, r, rgb(c), 0.8, true)
  return p.canvas()
}

const BEACON_C: readonly string[] = ['#7cc8ff', '#4adeb0', '#a3e635', '#fbbf24', '#ff8a5a']
const BEACON_W = 17
const BEACON_H = 24
/** Fanal del faro (px de la lámina): donde va el nivel de luz. */
const LENS = { x: 5, y: 7, w: 7, h: 10 } as const

/** Linterna de faro sobre pedestal de cobre: casquete, cuatro montantes y galería. */
function lantern(phase: DayPhase): HTMLCanvasElement {
  const COPPER = ramp('#c8794a', 1, '#5a2c34', '#ffd8a0')
  const p = new Painter(BEACON_W, BEACON_H)
  p.begin()
  p.rect(8, 0, 1, 3, tone(AMBER, 0.6))
  p.area(3, 2, 14, 7, (x, y) => (Math.abs(x - 8) > 1 + (y - 2) * 1.1 ? null : tone(COPPER, 0.5 - (x - 8) * 0.14)))
  p.rect(LENS.x - 1, LENS.y, LENS.w + 2, LENS.h, rgb('#22303c'))
  p.rect(2, LENS.y + LENS.h, 13, 2, tone(COPPER, 0.4))
  p.area(4, LENS.y + LENS.h + 2, 13, BEACON_H, (x) => tone(WHITE, 0.4 - (x - 8) * 0.18))
  p.rect(4, LENS.y + LENS.h + 4, 9, 2, tone(RED, 0.1))
  p.end()
  gradePhase(p, phase)
  return p.canvas()
}

/** Haz del faro: cuña que se apaga hacia fuera. */
function beam(c: string): HTMLCanvasElement {
  const p = new Painter(58, 22)
  const col: RGB = rgb(c)
  for (let x = 0; x < 58; x++) {
    const t = x / 58
    const half = 2 + t * 8
    for (let y = Math.floor(11 - half); y <= 11 + half; y++) p.put(x, y, col, Math.round((1 - t) ** 1.5 * (1 - (Math.abs(y - 11) / (half + 1)) ** 2) * 6) / 11)
  }
  return p.canvas()
}

interface Stock {
  readonly bale: HTMLCanvasElement
  readonly fish: HTMLCanvasElement
  readonly lantern: HTMLCanvasElement
}

/** Dibuja el estado: solo copias de imagen y rectángulos, sin guardar nada entre fotogramas. */
export class ParkSignals {
  private readonly stock = new Map<DayPhase, Stock>()
  private readonly halos = new Map<string, HTMLCanvasElement>()
  private readonly beams: (HTMLCanvasElement | undefined)[] = []

  private art(phase: DayPhase): Stock {
    let s = this.stock.get(phase)
    if (!s) {
      s = { bale: graded(bale(), phase), fish: graded(fishBox(), phase), lantern: lantern(phase) }
      this.stock.set(phase, s)
    }
    return s
  }

  private halo(c: string, r: number): HTMLCanvasElement {
    let h = this.halos.get(c)
    if (!h) this.halos.set(c, (h = halo(c, r)))
    return h
  }

  /** Existencias y semáforo; `x` es el borde izquierdo de la Despensa. */
  drawPantry(ctx: CanvasRenderingContext2D, sup: Readonly<Record<SupplyId, number>>, cap: number, x: number, phase: DayPhase, time: number): void {
    const a = this.art(phase)
    const bales = shown(sup.forage / cap, BALES.length)
    for (let i = 0; i < bales; i++) {
      const b = BALES[i]
      if (b) ctx.drawImage(a.bale, x + b[0] - 11, b[1] - 13)
    }
    const boxes = shown(sup.protein / cap, CRATES.length)
    for (let i = 0; i < boxes; i++) {
      const b = CRATES[i]
      if (b) ctx.drawImage(a.fish, x + b[0] - 10, b[1] - 15)
    }
    const cells = shown(sup.power / cap, CELLS)
    for (let k = 0; k < CELLS; k++) {
      const y = CELL_Y(k)
      const lit = k < cells
      ctx.fillStyle = lit ? (cells <= 1 ? '#b45309' : '#1f8f6a') : '#26323c'
      ctx.fillRect(x + 92, y + 1, 18, 4)
      if (!lit) continue
      ctx.fillStyle = cells <= 1 ? '#fbbf24' : '#5eead4'
      ctx.fillRect(x + 92, y + 1, 18, 1)
      // La carga recorre las celdas encendidas.
      ctx.fillStyle = '#f0fffa'
      ctx.fillRect(x + 92 + ((Math.floor(time * 7) + k * 5) % 17), y + 2, 2, 2)
    }
    for (let k = 0; k < 3; k++) {
      const id = SUPPLY_ORDER[k]
      if (!id) continue
      const r = sup[id] / cap
      const st = r <= INDICATORS.supplyOut ? 'out' : r < INDICATORS.supplyLow ? 'low' : 'ok'
      const c = LAMP[st]
      const lx = x + lampX(k)
      // Vacío, late despacio; bajo mínimos, respira; bien, fijo.
      const on = st === 'out' ? Math.max(0.25, Math.sin(time * 3.2)) : st === 'low' ? 0.7 + 0.3 * Math.sin(time * 1.8) : 0.85
      const h = this.halo(c[0], 9)
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = on * (phase === 'night' || phase === 'dusk' ? 0.9 : 0.5)
      ctx.drawImage(h, lx - 9, LAMP_Y - 9)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 0.35 + on * 0.65
      ctx.fillStyle = c[0]
      ctx.fillRect(lx - 2, LAMP_Y - 1, 5, 3)
      ctx.fillRect(lx - 1, LAMP_Y - 2, 3, 5)
      ctx.fillStyle = c[1]
      ctx.fillRect(lx - 1, LAMP_Y - 1, 1, 1)
      ctx.globalAlpha = 1
    }
  }

  /**
   * Faro de la incubadora: el color va del azul frío al coral según avanza el huevo y el nivel sube por el fanal.
   * Gira mientras hay enfoque; sin él, queda encendido y quieto; sin huevo, apagado. `y` son sus pies.
   */
  drawBeacon(ctx: CanvasRenderingContext2D, x: number, y: number, egg: boolean, ratio: number, focusing: boolean, phase: DayPhase, time: number): void {
    const x0 = x - (BEACON_W >> 1)
    const y0 = y - BEACON_H
    const i = Math.min(BEACON_C.length - 1, Math.floor(ratio * BEACON_C.length))
    const c = BEACON_C[i] ?? '#7cc8ff'
    const dark = phase === 'night' || phase === 'dusk'
    const ly = y0 + LENS.y + (LENS.h >> 1)
    if (egg && focusing) {
      const b = (this.beams[i] ??= beam(c))
      const turn = Math.cos(time * INDICATORS.beaconTurn)
      const w = Math.round(b.width * Math.abs(turn))
      if (w > 4) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = soft.beam * Math.abs(turn) * (dark ? 0.85 : 0.5)
        if (turn > 0) ctx.drawImage(b, x + 3, ly - 11, w, b.height)
        else {
          ctx.save()
          ctx.translate(x - 2, 0)
          ctx.scale(-1, 1)
          ctx.drawImage(b, 0, ly - 11, w, b.height)
          ctx.restore()
        }
        ctx.globalCompositeOperation = 'source-over'
        ctx.globalAlpha = 1
      }
    }
    ctx.drawImage(this.art(phase).lantern, x0, y0)
    if (!egg) return
    const pulse = focusing ? 0.8 + 0.2 * Math.sin(time * 5) : 0.6 + 0.12 * Math.sin(time * 1.4)
    const h = Math.max(2, Math.round(LENS.h * ratio))
    ctx.fillStyle = c
    ctx.globalAlpha = 0.35
    ctx.fillRect(x0 + LENS.x, y0 + LENS.y, LENS.w, LENS.h)
    ctx.globalAlpha = 0.6 + pulse * 0.4
    ctx.fillRect(x0 + LENS.x, y0 + LENS.y + LENS.h - h, LENS.w, h)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x0 + LENS.x + 1, y0 + LENS.y + LENS.h - h, 2, h)
    const g = this.halo(c, INDICATORS.beaconHalo)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = pulse * (dark ? 0.95 : 0.6)
    ctx.drawImage(g, x - (g.width >> 1), ly - (g.height >> 1))
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }

  /**
   * (L4·58) Resonancia Genética: ondas que salen del fanal y, alrededor de la incubadora, una doble hélice de luz que
   * gira y sube. `ex, ey` es el huevo; `bx, by`, los pies del faro.
   */
  drawResonance(ctx: CanvasRenderingContext2D, ex: number, ey: number, bx: number, by: number, phase: DayPhase, time: number): void {
    const dark = phase === 'night' || phase === 'dusk'
    const g = this.halo('#5eead4', INDICATORS.beaconHalo)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = (dark ? 0.8 : 0.5) * (0.8 + 0.2 * Math.sin(time * 3))
    ctx.drawImage(g, ex - (g.width >> 1), ey - (g.height >> 1))
    ctx.globalCompositeOperation = 'source-over'
    // Ondas: tres arcos que se abren desde el fanal y se apagan.
    const ly = by - BEACON_H + LENS.y + (LENS.h >> 1)
    ctx.strokeStyle = '#a7f3ea'
    ctx.lineWidth = 1
    for (let i = 0; i < 3; i++) {
      const f = (time * 0.45 + i / 3) % 1
      ctx.globalAlpha = (1 - f) * (dark ? 0.85 : 0.65)
      ctx.beginPath()
      ctx.ellipse(bx, ly, 5 + f * 24, 3 + f * 13, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    // Hélice: dos hebras que suben; la de delante brilla más, y los peldaños las unen.
    for (let i = 0; i < 13; i++) {
      const y = Math.round(ey + 13 - i * 3)
      const a = i * 0.55 + time * 2.2
      const s = Math.sin(a)
      const near = Math.cos(a)
      const x = Math.round(s * 15)
      ctx.globalAlpha = 0.28
      if (i % 3 === 1) {
        ctx.fillStyle = '#e0fffa'
        ctx.fillRect(ex - Math.abs(x), y, Math.abs(x) * 2, 1)
      }
      ctx.globalAlpha = near > 0 ? 1 : 0.45
      ctx.fillStyle = near > 0 ? '#5eead4' : '#2b9c90'
      ctx.fillRect(ex + x, y, 2, 2)
      ctx.globalAlpha = near > 0 ? 0.45 : 1
      ctx.fillStyle = near > 0 ? '#b9791c' : '#fbbf24'
      ctx.fillRect(ex - x, y, 2, 2)
    }
    ctx.globalAlpha = 1
  }
}

/** Unidades a la vista: la última no desaparece hasta que se acaba del todo. */
const shown = (r: number, n: number): number => (r <= 0 ? 0 : Math.min(n, Math.max(1, Math.round(r * n))))

function graded(c: HTMLCanvasElement, phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(c.width, c.height)
  p.paste(c, 0, 0)
  gradePhase(p, phase)
  return p.canvas()
}
