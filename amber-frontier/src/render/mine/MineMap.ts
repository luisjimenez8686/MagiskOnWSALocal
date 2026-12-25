import { MINE } from '../../game/config'
import { AMBER_VEIN, BONE, colOf, floorRow, galleryOf, MINE_COLS, MINE_TILES, ORE, rowOf, topRow, type MineField } from '../../game/world/Mine'
import { MINERAL_COLOR } from '../../game/world/Minerals'
import { CAVE_TINT } from './strata'

/** Plano de toda la mina: una casilla, un píxel. */
export const MINE_PLAN_W = MINE_COLS
export const minePlanHeight = (f: MineField): number => Math.min(MINE.rows, floorRow(Math.min(MINE.galleries - 1, f.isle.deep)) + 1) + 1
/** Barra de recorrido: cinco niveles seguidos, una franja cada uno; el que se ve va lo más centrado que se puede. */
const LANE = 4
const LANES = 5
export const MINE_BAR_W = MINE_COLS
export const MINE_BAR_H = LANES * LANE

const ROCK = ['#5a4032', '#574f55', '#3e3a4c'] as const
const AIR = '#d9bd8a'
const DEEP_AIR = '#a98d66'

/** Color de lo que se sabe de una casilla: lo abierto, lo que asoma en la pared y, si no, la roca tal cual (null = sin interés). */
function known(f: MineField, i: number): string | null {
  const c = colOf(i)
  const r = rowOf(i)
  if (f.isle.dug[i] === 1) {
    const cave = f.caves[(f.room[i] ?? 0) - 1]
    return cave ? CAVE_TINT[cave.kind] : AIR
  }
  if (!f.exposed(c, r)) return null
  const what = f.what[i] ?? 0
  if (what === AMBER_VEIN) return '#ff9d1e'
  if (what === BONE) return '#fff6dc'
  if (what < ORE) return null
  const id = f.mineral(i)
  return id === null ? null : MINERAL_COLOR[id]
}

/** Corte de la mina entera: la superficie, el pozo, lo excavado, las antorchas y lo que asoma en las paredes. `now` = la galería en la que está el equipo (−1 = ninguna). */
export function paintMinePlan(canvas: HTMLCanvasElement, f: MineField, now: number): void {
  const g = canvas.getContext('2d')
  if (!g) return
  g.fillStyle = '#7fae5c'
  g.fillRect(0, 0, MINE_PLAN_W, 1)
  const shown = Math.min(MINE_TILES, (canvas.height - 1) * MINE_COLS)
  for (let i = 0; i < shown; i++) {
    const r = rowOf(i)
    g.globalAlpha = 1
    g.fillStyle = known(f, i) ?? ROCK[f.rock[i] ?? 1] ?? ROCK[1]
    // Lo que queda por debajo del pozo está a oscuras: aún no se sabe qué hay.
    if (galleryOf(r) >= f.isle.deep) g.fillStyle = r % 2 === 0 ? '#1d1a26' : '#1a1722'
    g.fillRect(colOf(i) + MINE.half, r + 1, 1, 1)
  }
  g.fillStyle = '#e2e8f0'
  g.fillRect(MINE.half, 0, 1, floorRow(f.isle.deep - 1))
  g.fillStyle = '#ff7a1e'
  for (const i of f.isle.torches) g.fillRect(colOf(i) + MINE.half, rowOf(i) + 1, 1, 1)
  if (now < 0) return
  // Dos puntas a los lados señalan el nivel del equipo.
  g.fillStyle = '#4ade80'
  const y = topRow(now) + 2
  for (let k = 0; k < 3; k++) {
    g.fillRect(0, y - 2 + k, 3 - Math.abs(2 - k), 1)
    g.fillRect(0, y + 2 - k, 3 - Math.abs(2 - k), 1)
    g.fillRect(MINE_PLAN_W - 3 + Math.abs(2 - k), y - 2 + k, 3 - Math.abs(2 - k), 1)
    g.fillRect(MINE_PLAN_W - 3 + Math.abs(2 - k), y + 2 - k, 3 - Math.abs(2 - k), 1)
  }
}

/** La barra: cada nivel en su franja, encendido el que se está viendo. */
export function paintMineBar(canvas: HTMLCanvasElement, f: MineField, now: number): void {
  const g = canvas.getContext('2d')
  if (!g) return
  g.globalAlpha = 1
  g.fillStyle = '#17141f'
  g.fillRect(0, 0, MINE_BAR_W, MINE_BAR_H)
  const first = Math.max(0, Math.min(MINE.galleries - LANES, now - 2))
  for (let n = first; n < first + LANES; n++) {
    const y = (n - first) * LANE
    const lit = n === now
    g.fillStyle = n >= f.isle.deep ? '#1f1b29' : lit ? '#5a4436' : '#3a2f33'
    g.fillRect(0, y, MINE_BAR_W, LANE - 1)
    if (n >= f.isle.deep) continue
    const top = topRow(n)
    g.fillStyle = lit ? AIR : DEEP_AIR
    const w = f.west[n] ?? 0
    g.fillRect(w + MINE.half, y, (f.east[n] ?? 0) - w + 1, LANE - 1)
    for (let c = -MINE.half; c <= MINE.half; c++) for (let r = top - 1; r <= top + MINE.tall; r++) {
      const i = (r * MINE_COLS) + c + MINE.half
      const hue = known(f, i)
      if (hue === null || hue === AIR) continue
      g.fillStyle = hue
      g.globalAlpha = lit ? 1 : 0.7
      g.fillRect(c + MINE.half, y + Math.max(0, Math.min(LANE - 2, r - top)), 1, 1)
      g.globalAlpha = 1
    }
  }
  g.fillStyle = '#e2e8f0'
  g.fillRect(MINE.half, 0, 1, Math.max(0, Math.min(LANES, f.isle.deep - first)) * LANE - 1)
}
