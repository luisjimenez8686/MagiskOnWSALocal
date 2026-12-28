import type { SpecialistId } from '../../game/SpecialistSystem'
import { Painter } from '../art/Painter'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { helm } from './drivers'
import { AXIS, CELL_H, CELL_W, SOLE, type Face, type Pose } from './Figure'
import type { Kit } from './kits'
import { MOVES, poseOf, type Move } from './moves'
import { setGlow } from '../Emissive'
import { drawSpecialist, type GearTiers, type Prop } from './specialists'
import { emberGlow, sealOf } from './seals'

/** Tira horneada de una animación: `n` fotogramas en fila, a resolución nativa. */
export interface MoveStrip {
  readonly canvas: HTMLCanvasElement
  readonly move: Move
  readonly n: number
}

/** Una animación de un especialista con su equipo y la ropa del bioma. Se hornea la primera vez que hace falta. */
export function moveStrip(id: SpecialistId, tiers: GearTiers, kit: Kit | null, move: Move): MoveStrip {
  const n = MOVES[move].n
  const canvas = createCanvas(CELL_W * n, CELL_H)
  const ctx = ctx2d(canvas)
  for (let i = 0; i < n; i++) cell(id, tiers, kit, move, i).stamp(ctx, i * CELL_W, 0, true)
  kindle(canvas, tiers)
  return { canvas, move, n }
}

/** (L5·30) El ámbar vivo de las piezas calibradas al máximo sigue encendido de noche. */
export function kindle(sheet: HTMLCanvasElement, t: GearTiers): void {
  if (sealOf(t.gear) < 3 && sealOf(t.outfit) < 3 && sealOf(t.gadget) < 3) return
  const lit = emberGlow(ctx2d(sheet).getImageData(0, 0, sheet.width, sheet.height))
  if (!lit) return
  const glow = createCanvas(sheet.width, sheet.height)
  ctx2d(glow).putImageData(lit, 0, 0)
  setGlow(sheet, glow)
}

/** El volante, entre el cuerpo y el brazo cercano. */
const WHEEL: Prop = (p) => helm(p, 1)

function cell(id: SpecialistId, tiers: GearTiers, kit: Kit | null, move: Move, i: number): Painter {
  const p = new Painter(CELL_W, CELL_H)
  drawSpecialist(p, id, tiers, kit, poseOf(id, move, i), move, move === 'drive' ? WHEEL : undefined)
  return p
}

/** Quien viaja sentado, en un ángulo de la vuelta del vehículo: 0 de lado, 1 de cara, −1 de espaldas. */
export function seatedFigure(id: SpecialistId, tiers: GearTiers, kit: Kit | null, turn: number): HTMLCanvasElement {
  const p = new Painter(CELL_W, CELL_H)
  const k = Math.abs(turn)
  const rest = poseOf(id, 'ride', 0)
  drawSpecialist(p, id, tiers, kit, { ...rest, handN: [7 - k * 5, 14], handF: [8 - k * 10, 13.6], turn }, 'ride')
  const sheet = p.canvas()
  kindle(sheet, tiers)
  return sheet
}

/** (L5·69) Al volante (`drive`) o a los mandos (`pilot`), en un ángulo de la vuelta del vehículo: 0 de lado, 1 de cara, −1 de espaldas. */
export function drivingFigure(id: SpecialistId, tiers: GearTiers, kit: Kit | null, move: 'drive' | 'pilot', turn: number): HTMLCanvasElement {
  const p = new Painter(CELL_W, CELL_H)
  const k = Math.abs(turn)
  const s = 1 - k
  const rest = poseOf(id, move, 0)
  const [hx, hy] = HOLD[move]
  const reach = (a: number, b: number): number => a + (b - a) * k
  const pose: Pose = {
    ...rest,
    lean: rest.lean * s,
    handN: [reach(rest.handN[0], 5 + 1.7 * k - hx), reach(rest.handN[1], hy)],
    handF: [reach(rest.handF[0], hx - 5 - 1.7 * k), reach(rest.handF[1], hy)],
    footN: move === 'pilot' ? [-3.2 + 13 * s, 15 + k, 0] : rest.footN,
    footF: move === 'pilot' ? [3.4 + 10.6 * s, 17 - k, 0] : rest.footF,
    turn,
  }
  // De espaldas, el volante queda al otro lado del cuerpo.
  if (move === 'drive' && turn < 0) helm(p, s)
  drawSpecialist(p, id, tiers, kit, pose, move, move === 'drive' && turn >= 0 ? (q) => helm(q, s) : undefined)
  const sheet = p.canvas()
  kindle(sheet, tiers)
  return sheet
}

/** De cara, dónde quedan las manos respecto del centro del cuerpo y de los hombros. */
const HOLD = { drive: [6.4, 6.4], pilot: [5, 12.6] } as const

/** Retrato de busto de 40×40 para la Tableta y las tarjetas; (L5·66) con la ropa de donde estén y la cara que toque. */
export function specialistPortrait(id: SpecialistId, tiers: GearTiers, kit: Kit | null = null, face: Face = 'calm'): HTMLCanvasElement {
  const c = createCanvas(40, 40)
  const p = new Painter(CELL_W, CELL_H)
  drawSpecialist(p, id, tiers, kit, { ...poseOf(id, 'idle', 0), face }, 'idle')
  ctx2d(c).drawImage(p.canvas(), AXIS - 20, SOLE - 74, 40, 40, 0, 0, 40, 40)
  return c
}

/** Media vuelta en curso (`k` de 0 a 1 hacia `face`): fotograma y si va volteado. Mira al lado de antes hasta la mitad. */
export const turnFrame = (k: number): number => (k < 0.34 ? 0 : k < 0.67 ? 1 : 2)
export const turnFlip = (k: number, face: number): boolean => (k < 0.5 ? face > 0 : face < 0)

/** Dibuja el fotograma `i` de una tira con el cuerpo centrado en `cx`; `flip` = mirando a la izquierda. */
export function drawStrip(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, i: number, cx: number, top: number, flip: boolean): void {
  if (!flip) {
    ctx.drawImage(img, i * CELL_W, 0, CELL_W, CELL_H, cx - AXIS, top, CELL_W, CELL_H)
    return
  }
  ctx.save()
  ctx.translate(cx + AXIS, top)
  ctx.scale(-1, 1)
  ctx.drawImage(img, i * CELL_W, 0, CELL_W, CELL_H, 0, 0, CELL_W, CELL_H)
  ctx.restore()
}
