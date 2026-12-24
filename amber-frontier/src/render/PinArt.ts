import { fill } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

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
