import { COMBAT, JOURNEY, stationOfStage, type FieldStationType } from '../game/config'
import type { ExpeditionSystem } from '../game/ExpeditionSystem'
import { trailAfter, TRAIL_LENGTH } from '../game/world/Journey'
import { iconCanvas } from './IconArt'
import { fill } from './sprites/hdDraw'
import { OUTLINE } from './sprites/sheet'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/** Largo del camino en la tira, y lo que ocupa todo con el icono de la guarida y los metros (px). */
const TRACK = 108
export const ROUTE_W = 170
/** Lo que suba por la escena (textos flotantes) se queda por debajo de esta altura. */
export const ROUTE_BOTTOM = 56
const Y = 37
const PX_PER_M = 35
const FONT = 'bold 9px "Courier New", monospace'

const STATION_COLOR: Readonly<Record<FieldStationType, string>> = {
  excavation: '#d8a24a', safari: '#5fbf6a', rescue: '#5ab4e8', apex_milestone: '#2dd4bf',
}

/** Dónde queda cada estación en la tira: a la escala del camino de verdad. */
const NODES: readonly number[] = Array.from({ length: COMBAT.waves }, (_, i) => Math.round(TRACK * (1 - (trailAfter(i + 1) + (JOURNEY.roams[i] ? JOURNEY.herd.ground : 0)) / TRAIL_LENGTH)))

/**
 * El camino de la expedición de un vistazo: la guarida de la que se sale, las estaciones a su distancia real, por dónde va
 * el equipo y los metros que faltan hasta la guarida siguiente. Avanza al paso del equipo, no a saltos.
 */
export class RouteStrip {
  private metres = -1
  private text = ''
  /** Marcador, que alcanza su sitio con suavidad si el camino cambia de golpe (otra isla, otro destino). */
  private at = -1
  private last = 0

  draw(ctx: CanvasRenderingContext2D, exp: ExpeditionSystem, x: number, time: number): void {
    const left = exp.toLair
    const goal = TRACK * Math.max(0, Math.min(1, 1 - left / TRAIL_LENGTH))
    const dt = Math.max(0, Math.min(0.1, time - this.last))
    this.last = time
    this.at = this.at < 0 || goal < this.at - 30 ? goal : this.at + (goal - this.at) * Math.min(1, dt * 4)
    const m = Math.ceil(left / PX_PER_M)
    if (m !== this.metres) {
      this.metres = m
      this.text = `${m} m`
    }
    const here = Math.round(this.at)
    // Fondo y camino: lo andado en ámbar, lo que falta punteado.
    ctx.globalAlpha = 0.5
    fill(ctx, x - 5, Y - 9, ROUTE_W, 17, OUTLINE)
    ctx.globalAlpha = 1
    fill(ctx, x - 1, Y - 1, TRACK + 2, 4, OUTLINE)
    fill(ctx, x, Y, here, 2, '#f59e0b')
    for (let k = here + 2; k < TRACK; k += 4) fill(ctx, x + k, Y, 2, 2, '#64748b')
    const stage = exp.exploring ? 0 : exp.state.stage
    for (let i = 0; i < NODES.length - 1; i++) {
      const nx = x + (NODES[i] ?? 0)
      const done = i + 1 < stage
      const cur = i + 1 === stage
      fill(ctx, nx - 3, Y - 2, 7, 7, OUTLINE)
      fill(ctx, nx - 2, Y - 1, 5, 5, done ? '#f59e0b' : STATION_COLOR[stationOfStage(i + 1)])
      if (!done) fill(ctx, nx - 1, Y, 3, 3, cur && time % 1 < 0.5 ? '#ffffff' : OUTLINE)
    }
    ctx.drawImage(iconCanvas(`dest_${exp.state.destination}`), x + TRACK - 4, Y - 8)
    // El equipo.
    ctx.drawImage(marker(), x + here - 4, Y - 8)
    ctx.font = FONT
    ctx.fillStyle = '#fde68a'
    ctx.fillText(this.text, x + TRACK + 16, Y + 4)
  }
}

let mark: HTMLCanvasElement | null = null
/** Punta de flecha blanca con borde, sobre el camino. */
function marker(): HTMLCanvasElement {
  if (mark) return mark
  mark = createCanvas(9, 8)
  const c = ctx2d(mark)
  for (let j = 0; j < 7; j++) {
    const w = j < 2 ? 4 : 4 - (j - 2)
    fill(c, 4 - w, j, w * 2 + 1, 1, OUTLINE)
  }
  for (let j = 1; j < 6; j++) {
    const w = j < 2 ? 3 : 3 - (j - 2)
    if (w >= 0) fill(c, 4 - w, j, w * 2 + 1, 1, '#fff7e0')
  }
  return mark
}

let pin: HTMLCanvasElement | null = null
/** Distintivo de un paraje sin estudiar: chapa ámbar con una lupa. */
export function pinArt(): HTMLCanvasElement {
  if (pin) return pin
  pin = createCanvas(20, 20)
  const c = ctx2d(pin)
  const disc = (r: number, color: string): void => {
    for (let j = -r; j <= r; j++) {
      const hw = Math.round(Math.sqrt(r * r + r * 0.6 - j * j))
      fill(c, 10 - hw, 10 + j, hw * 2, 1, color)
    }
  }
  disc(9, OUTLINE)
  disc(8, '#f59e0b')
  disc(7, '#fcd34d')
  disc(6, '#fff3cf')
  // Lupa.
  for (const [x, y, w, h] of [[7, 5, 4, 1], [6, 6, 1, 4], [11, 6, 1, 4], [7, 10, 4, 1]] as const) fill(c, x, y, w, h, '#5b3a1a')
  fill(c, 7, 6, 4, 4, '#9fd8ee')
  fill(c, 7, 6, 2, 2, '#ffffff')
  for (let k = 0; k < 4; k++) fill(c, 11 + k, 10 + k, 2, 2, '#5b3a1a')
  return pin
}
