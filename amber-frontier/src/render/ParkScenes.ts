import { ETHOLOGY, GROUND_Y } from '../game/config'
import { ParkSystem, type ParkWalker } from '../game/ParkSystem'
import type { StrikeSheet } from './sprites/HdDinosaurs'
import { ctx2d } from './sprites/pixelArt'
import type { BakedSheet } from './sprites/sheet'

/**
 * (L4·44) Pequeñas escenas del Parque: el tope amistoso de cabezas, el adulto que cobija a su cría, las hojas
 * que caen del comedero y el vuelo en círculo. La conducta la decide `ParkSystem`; aquí solo se le da postura
 * y se añade lo que la rodea. Nada guarda estado ni asigna memoria por frame.
 */
export class WalkerPoseView {
  /** Hoja de ataque (`true`) o la normal con la animación que toque. */
  strike = false
  row: 'wind' | 'strike' = 'wind'
  cell = 0
  /** Centro donde dibujar y escorzo horizontal (1 = de lado). */
  x = 0
  turn = 1
  /** 0–1 desde el último choque de cabezas (−1: ninguno). */
  hit = -1

  /** Tope: retrocede, agacha la cabeza, carga y choca justo en la linde entre los dos. */
  butt(w: ParkWalker, hit: StrikeSheet, k: number): void {
    const b = ParkSystem.buttAt(w)
    const mid = (w.minX + w.maxX) / 2
    const touch = mid - w.dir * (reachOf(hit) * k - 2)
    this.x = w.x + (touch - w.x) * b.ease + b.back * ETHOLOGY.buttBack * w.dir * b.ease
    this.turn = 1
    this.hit = b.hit
    // El rebote tras el choque lo da la propia hoja de golpe; entre asaltos se yergue.
    this.strike = b.p > 0.2 && b.p < 0.9
    this.row = b.p < 0.58 ? 'wind' : 'strike'
    this.cell = b.p < 0.4 ? 0 : b.p < 0.58 ? 1 : b.p < 0.68 ? 0 : b.p < 0.78 ? 1 : b.p < 0.84 ? 2 : 3
  }

  /** Vuelo en círculo: se estrecha al virar en cada extremo de la elipse. */
  circle(w: ParkWalker): void {
    this.strike = false
    this.x = w.x
    this.hit = -1
    this.turn = Math.max(0.34, Math.min(1, Math.abs(Math.sin(w.turn)) * 2.1))
  }

  plain(x: number): void {
    this.strike = false
    this.x = x
    this.turn = 1
    this.hit = -1
  }
}

/** Hasta dónde llega el morro (px de la hoja, desde el eje del animal) en plena embestida. Se mide una vez por hoja. */
const reaches = new WeakMap<HTMLCanvasElement, number>()
function reachOf(s: StrikeSheet): number {
  let r = reaches.get(s.canvas)
  if (r === undefined) {
    const { frameWidth: w, frameHeight: h } = s
    const d = ctx2d(s.canvas).getImageData(w, (s.rows['strike'] ?? 0) * h, w, h).data
    let c = 0
    // El dibujo mira a la izquierda: primera columna con algo más que una punta suelta.
    for (let n = 0; c < w && n < 3; c++) for (let y = 0; y < h; y++) if ((d[(y * w + c) * 4 + 3] ?? 0) > 0) n++
    r = w / 2 - c - s.ax
    reaches.set(s.canvas, r)
  }
  return r
}

/** Escala por la profundidad del círculo: por detrás, algo más pequeño. */
export const circleDepth = (w: ParkWalker): number => 1 - 0.1 * Math.sin(w.turn)

/** Choque amistoso: estrella que se abre y polvo a los pies. `t` va de 0 a 1. */
export function drawButtStar(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  const r = Math.round(3 + t * 8)
  if (t < 0.55) {
    const s = t < 0.25 ? 3 : 1
    ctx.fillStyle = '#fff7d6'
    ctx.fillRect(x - r, y, r * 2 + 1, 1)
    ctx.fillRect(x, y - r, 1, r * 2 + 1)
    ctx.fillRect(x - s, y - s, s * 2 + 1, s * 2 + 1)
  }
  ctx.fillStyle = t < 0.5 ? '#fbbf24' : '#f59e0b'
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.39
    const d = 4 + t * 13
    const q = t < 0.6 ? 2 : 1
    ctx.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d + t * t * 5), q, q)
  }
  // Polvo que levantan los pies al clavarse.
  ctx.globalAlpha = (1 - t) * 0.8
  ctx.fillStyle = '#d9c39a'
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1
    const d = 8 + (i * 5) % 17 + t * 15
    ctx.fillRect(Math.round(x + side * d), Math.round(GROUND_Y + 2 - ((i * 7) % 4) - t * 5), 3, 2)
  }
  ctx.globalAlpha = 1
}

const LEAVES = ['#8fd05a', '#5fae3c', '#3f8a34', '#c8d85a'] as const

/** Hojas que se desprenden al mordisquear y se mecen hasta el suelo. */
export function drawFallingLeaves(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, n: number): void {
  const drop = GROUND_Y + 3 - y
  if (drop <= 0) return
  for (let i = 0; i < n; i++) {
    const f = (time * (0.34 + (i % 3) * 0.06) + i * 0.618) % 1
    const px = Math.round(x + ((i * 7) % 17) - 8 + Math.sin(f * 9 + i * 2) * 5)
    const py = Math.round(y + f * drop)
    ctx.fillStyle = LEAVES[i % LEAVES.length] ?? LEAVES[0]
    // Gira al caer: de canto o de plano.
    if (Math.sin(f * 14 + i) > 0) ctx.fillRect(px, py, 3, 1)
    else ctx.fillRect(px, py, 1, 2)
    if (i % 2 === 0) ctx.fillRect(px + 1, py - 1, 1, 1)
  }
}

/** Perfil del lomo: primera fila opaca de cada columna de la celda en reposo (−1: vacía). Se mide una vez por hoja. */
const backs = new WeakMap<HTMLCanvasElement, Int16Array>()
function backLine(s: BakedSheet): Int16Array {
  let l = backs.get(s.canvas)
  if (!l) {
    const { frameWidth: w, frameHeight: h } = s
    const d = ctx2d(s.canvas).getImageData(0, (s.rows['idle'] ?? 0) * h, w, h).data
    l = new Int16Array(w).fill(-1)
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if ((d[(y * w + x) * 4 + 3] ?? 0) > 0) {
      l[x] = y
      break
    }
    backs.set(s.canvas, l)
  }
  return l
}

/** La lluvia rompe sobre el lomo de cada animal, siguiendo su silueta. */
export function drawRainOnBack(ctx: CanvasRenderingContext2D, s: BakedSheet, cx: number, bottom: number, k: number, flip: boolean, time: number, seed: number): void {
  const l = backLine(s)
  const w = s.frameWidth
  const n = Math.ceil((w * k) / 8)
  const top = bottom - s.frameHeight * k
  for (let i = 0; i < n; i++) {
    const t = time * 3.1 + i * 0.37 + seed
    const p = t % 1
    if (p > 0.5) continue
    const col = Math.floor((((i * 977 + Math.floor(t) * 131) % 997) / 997) * w)
    const y0 = l[col] ?? -1
    if (y0 < 0) continue
    const x = Math.round(cx + (col - w / 2) * (flip ? -k : k))
    const y = Math.round(top + y0 * k) - 1
    const r = 1 + Math.round(p * 5)
    ctx.fillStyle = p < 0.28 ? '#f0faff' : '#b9dcf2'
    ctx.fillRect(x - r, y - Math.round(p * 5), 1, 1)
    ctx.fillRect(x + r, y - Math.round(p * 4), 1, 1)
    if (p < 0.2) ctx.fillRect(x, y, 1, 1)
  }
}

/** Cortina de goteo a los lados del adulto: dentro, la cría está seca. */
export function drawShelterDrips(ctx: CanvasRenderingContext2D, cx: number, bottom: number, half: number, belly: number, time: number): void {
  ctx.fillStyle = '#cfe8f8'
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1
    const f = (time * 1.7 + i * 0.29) % 1
    const x = Math.round(cx + side * (half + ((i * 3) % 7)))
    const y = Math.round(belly + f * f * (bottom - belly))
    ctx.fillRect(x, y, 1, f > 0.6 ? 3 : 2)
  }
}
