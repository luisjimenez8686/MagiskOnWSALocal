import { wayOf } from '../../game/world/Heights'
import { SKY } from '../../game/config'
import { SKY_COLOR } from '../../game/GameWorld'
import type { SkyField, SkyRow } from '../../game/world/Sky'

/** Barra de recorrido del cielo: la altura en la que están, de punta a punta, con sus cimas, puentes y hallazgos. */
export const SKY_BAR_W = 169
export const SKY_BAR_H = 20

/** Plano de todo el cielo: una fila por altura, la más alta arriba, y la isla al pie. */
export const SKY_PLAN_W = 169
const ROW_H = 15
export const SKY_PLAN_H = SKY.levels * ROW_H + 6

const STONE = ['#b58a68', '#a89a90', '#9fb0c4', '#b09bc4', '#8ea6dd'] as const

/** Una altura dibujada en `h` px a partir de `y`, con la escala de `row`. */
function paintRow(g: CanvasRenderingContext2D, f: SkyField, row: SkyRow, w: number, y: number, h: number, lo: number, span: number): void {
  const at = (x: number): number => ((x - lo) / span) * w
  const top = y + h - Math.max(4, Math.round(h * 0.42))
  for (let i = 0; i < row.peaks.length; i++) {
    const p = row.peaks[i]
    if (!p) continue
    const a = Math.round(at(p.x - p.w / 2))
    const b = Math.max(a + 2, Math.round(at(p.x + p.w / 2)))
    // El pilar se afina hacia las nubes.
    g.fillStyle = STONE[row.tier] ?? STONE[0]
    for (let k = 0; k < y + h - top; k++) g.fillRect(a + Math.min(3, k >> 1), top + k, b - a - Math.min(6, (k >> 1) * 2), 1)
    g.fillStyle = f.done(row.tier, i) ? '#a3e08a' : '#5f9d54'
    g.fillRect(a, top, b - a, 1)
    const next = row.peaks[i + 1]
    if (next) {
      const v = f.bridge(row.tier, i)
      const x0 = b
      const x1 = Math.round(at(next.x - next.w / 2))
      if (v > 0 && wayOf(f, row.tier, i) === 'zip') {
        // Canopy: un poste a cada lado y el cable, que cede en el medio.
        const up = h > 16 ? 5 : 3
        g.fillStyle = v >= 100 ? '#ffe9b0' : '#8a7356'
        g.fillRect(x0 - 1, top - up, 1, up)
        g.fillRect(x1, top - up, 1, up)
        g.fillRect(x0, top - up, 1, 1)
        g.fillRect(x1 - 1, top - up, 1, 1)
        g.fillRect(x0 + 1, top - up + 1, x1 - x0 - 2, 1)
      } else if (v > 0) {
        g.fillStyle = v >= 100 ? '#e8c48a' : '#8a7356'
        g.fillRect(x0, top + 1, x1 - x0, 1)
      }
    }
    // Lo que espera: su color, apagado si ya está visto.
    const sx = Math.round(at(p.site))
    g.globalAlpha = f.done(row.tier, i) ? 0.45 : 1
    g.fillStyle = SKY_COLOR[p.kind]
    if (h > 16) {
      g.fillRect(sx - 1, top - 5, 3, 3)
      g.fillRect(sx, top - 6, 1, 5)
    } else g.fillRect(sx - 1, top - 3, 2, 2)
    g.globalAlpha = 1
  }
  // El helicóptero.
  const hx = Math.round(at(row.pad))
  g.fillStyle = '#f8fafc'
  g.fillRect(hx - 3, top - (h > 16 ? 5 : 4), 7, 1)
  g.fillStyle = '#e8a33d'
  g.fillRect(hx - 1, top - (h > 16 ? 4 : 3), 3, h > 16 ? 3 : 2)
}

function backdrop(g: CanvasRenderingContext2D, w: number, y: number, h: number, on: boolean): void {
  for (let k = 0; k < h; k++) {
    const u = k / h
    g.fillStyle = on ? (u < 0.4 ? '#4f86b8' : u < 0.7 ? '#79abd0' : '#b9d6e6') : (u < 0.55 ? '#22304a' : '#2c3c58')
    g.fillRect(0, y + k, w, 1)
  }
}

/** La barra: la altura que se está viendo. */
export function paintSkyBar(canvas: HTMLCanvasElement, f: SkyField, tier: number): void {
  const g = canvas.getContext('2d')
  if (!g) return
  g.globalAlpha = 1
  backdrop(g, SKY_BAR_W, 0, SKY_BAR_H, true)
  const row = f.row(tier)
  paintRow(g, f, row, SKY_BAR_W, 0, SKY_BAR_H, row.lo, row.hi - row.lo)
}

/** Todo el cielo: las alturas ya abiertas, con lo hecho en ellas. `now` = en la que está el equipo (−1 = ninguna). */
export function paintSkyPlan(canvas: HTMLCanvasElement, f: SkyField, now: number): void {
  const g = canvas.getContext('2d')
  if (!g) return
  g.globalAlpha = 1
  let lo = Infinity
  let hi = -Infinity
  for (const r of f.rows) {
    lo = Math.min(lo, r.lo)
    hi = Math.max(hi, r.hi)
  }
  for (let q = 0; q < SKY.levels; q++) {
    const y = (SKY.levels - 1 - q) * ROW_H
    const open = q < f.isle.high
    backdrop(g, SKY_PLAN_W, y, ROW_H, open)
    if (!open) continue
    paintRow(g, f, f.row(q), SKY_PLAN_W, y, ROW_H - 1, lo, hi - lo)
    if (q !== now) continue
    g.fillStyle = '#4ade80'
    for (let k = 0; k < 3; k++) {
      g.fillRect(0, y + 5 + k, k + 1, 1)
      g.fillRect(0, y + 9 - k, k + 1, 1)
      g.fillRect(SKY_PLAN_W - k - 1, y + 5 + k, k + 1, 1)
      g.fillRect(SKY_PLAN_W - k - 1, y + 9 - k, k + 1, 1)
    }
  }
  g.fillStyle = '#7fae5c'
  g.fillRect(0, SKY_PLAN_H - 6, SKY_PLAN_W, 2)
  g.fillStyle = '#7a5236'
  g.fillRect(0, SKY_PLAN_H - 4, SKY_PLAN_W, 4)
  g.fillStyle = '#f8fafc'
  g.fillRect(Math.round(((0 - lo) / (hi - lo)) * SKY_PLAN_W) - 3, SKY_PLAN_H - 7, 7, 1)
}
