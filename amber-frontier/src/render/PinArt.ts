import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

let plain: HTMLCanvasElement | null = null
let undrawn: HTMLCanvasElement | null = null
/** Distintivo de un paraje sin estudiar: chapa ámbar con una lupa y, si aún no está en el cuaderno, un lápiz. */
export function pinArt(pencil: boolean): HTMLCanvasElement {
  return pencil ? (undrawn ??= bake(true)) : (plain ??= bake(false))
}

function bake(pencil: boolean): HTMLCanvasElement {
  const pin = createCanvas(24, 20)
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
  if (pencil) {
    // Lápiz cruzado sobre el borde de la chapa: goma, virola, madera pintada y punta.
    for (let k = 0; k < 9; k++) fill(c, 13 + k - 1, 9 - k - 1, 4, 4, OUTLINE)
    for (let k = 0; k < 9; k++) fill(c, 13 + k, 9 - k, 2, 2, k < 1 ? '#3b2a1c' : k < 3 ? '#f3dcae' : k < 7 ? (k % 2 === 0 ? '#3f9a6e' : '#4fb080') : k < 8 ? '#d9dee2' : '#f0868c')
  }
  return pin
}
