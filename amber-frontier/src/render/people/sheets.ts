import type { SpecialistId } from '../../game/SpecialistSystem'
import { Painter } from '../art/Painter'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import type { BakedSheet } from '../sprites/sheet'
import { AXIS, CELL_H, CELL_W, SOLE } from './Figure'
import type { Kit } from './kits'
import { MOVES, poseOf } from './moves'
import { drawSpecialist, type GearTiers } from './specialists'

/** Hoja de un especialista con su equipo y la ropa del bioma: una fila por animación, a resolución nativa. */
export function specialistSheet(id: SpecialistId, tiers: GearTiers, kit: Kit | null): BakedSheet {
  const cols = Math.max(...MOVES.map((r) => r.count))
  const canvas = createCanvas(CELL_W * cols, CELL_H * MOVES.length)
  const ctx = ctx2d(canvas)
  const frames: Record<string, number> = {}
  const rows: Record<string, number> = {}
  MOVES.forEach((r, row) => {
    frames[r.name] = r.count
    rows[r.name] = row
    for (let i = 0; i < r.count; i++) cell(id, tiers, kit, r.name, i).stamp(ctx, i * CELL_W, row * CELL_H, true)
  })
  return { canvas, frameWidth: CELL_W, frameHeight: CELL_H, frames, rows }
}

function cell(id: SpecialistId, tiers: GearTiers, kit: Kit | null, move: string, i: number): Painter {
  const p = new Painter(CELL_W, CELL_H)
  const load = id === 'vet' || id === 'paleontologist' || id === 'engineer'
  drawSpecialist(p, id, tiers, kit, poseOf(id, move, i, load), move)
  return p
}

/** Retrato de busto de 40×40 para la Tableta y las tarjetas. */
export function specialistPortrait(id: SpecialistId, tiers: GearTiers): HTMLCanvasElement {
  const c = createCanvas(40, 40)
  ctx2d(c).drawImage(cell(id, tiers, null, 'idle', 0).canvas(), AXIS - 20, SOLE - 74, 40, 40, 0, 0, 40, 40)
  return c
}
