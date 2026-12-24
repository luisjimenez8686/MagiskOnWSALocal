import { createCanvas } from './pixelArt'
import type { BakedSheet } from './sheet'

/**
 * Un animal que se da la vuelta. Los ángulos intermedios no se sacan de estirar el perfil: se dibuja otra vez al
 * animal, con su propio esqueleto y sus propios colores, girado cada vez un poco más (`dino/TurnRaster.ts`) y dando
 * pasos. Quien hornea una hoja deja dicho aquí cómo se dibujan sus ángulos; se hornean la primera vez que hacen falta.
 */

/** Ángulos horneados: de casi de perfil (1) a de frente (5). */
export const DINO_ANGLES = 5
/** Pasos de media vuelta: 0 = de perfil, 5 = de frente, 10 = ya mira al otro lado. */
export const DINO_STEPS = DINO_ANGLES * 2

export const angleOf = (k: number): number => (k / DINO_ANGLES) * (Math.PI / 2)

type Draw = (angle: number) => HTMLCanvasElement
const draws = new WeakMap<HTMLCanvasElement, Draw>()

/** Deja dicho cómo se dibuja, en el ángulo `k` (1–5), el animal de la hoja `sheet`. */
export function setTurn(sheet: HTMLCanvasElement, draw: Draw): void {
  draws.set(sheet, draw)
}

export function turnOf(sheet: HTMLCanvasElement): Draw | undefined {
  return draws.get(sheet)
}

export class DinoTurn {
  private readonly frames: (HTMLCanvasElement | undefined)[] = []

  constructor(private readonly sheet: BakedSheet) {}

  get ready(): boolean {
    for (let k = 1; k <= DINO_ANGLES; k++) if (!this.frames[k]) return false
    return true
  }

  /** Hornea el siguiente ángulo que falte. */
  warm(): void {
    for (let k = 1; k <= DINO_ANGLES; k++) if (!this.frames[k]) { this.frame(k); return }
  }

  /** Lámina del ángulo `k`: su centro inferior coincide con el de la celda de perfil, aunque sea más ancha o más baja. */
  frame(k: number): HTMLCanvasElement {
    const at = Math.max(1, Math.min(DINO_ANGLES, k))
    return (this.frames[at] ??= turnOf(this.sheet.canvas)?.(at) ?? this.still())
  }

  /** Una hoja sin giro propio se queda de perfil. */
  private still(): HTMLCanvasElement {
    const { canvas, frameWidth, frameHeight } = this.sheet
    const c = createCanvas(frameWidth, frameHeight)
    c.getContext('2d')?.drawImage(canvas, 0, 0, frameWidth, frameHeight, 0, 0, frameWidth, frameHeight)
    return c
  }
}
