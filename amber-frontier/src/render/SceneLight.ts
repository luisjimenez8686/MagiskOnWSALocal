import { glowOf } from './Emissive'
import type { DayPhase } from '../game/world/DayNightSystem'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/** Color que multiplica a personajes, animales y vehículos: más suave que el del paisaje, para que destaquen. */
const TINT: Readonly<Record<DayPhase, readonly [number, number, number]>> = {
  dawn: [1, 0.95, 0.95],
  day: [1, 1, 1],
  dusk: [1, 0.86, 0.8],
  night: [0.62, 0.71, 0.92],
}

interface Lit {
  phase: DayPhase
  k: number
  readonly canvas: HTMLCanvasElement
}

/**
 * Luz de la escena sobre lo que se mueve. Las láminas se hornean a plena luz y aquí se guarda una copia teñida por
 * cada una; solo se rehace al cambiar la fase del día o la fuerza `k` (0 en interiores, media bajo el agua).
 */
export class SceneLight {
  private phase: DayPhase = 'day'
  private k = 1
  private readonly cache = new WeakMap<HTMLCanvasElement, Lit>()

  set(phase: DayPhase, k: number): void {
    this.phase = phase
    this.k = k
  }

  /** Ejecuta `fn` a plena luz: para componer una lámina nueva a partir de otras. */
  plain(fn: () => void): void {
    const k = this.k
    this.k = 0
    fn()
    this.k = k
  }

  of(img: HTMLCanvasElement): HTMLCanvasElement {
    if (this.phase === 'day' || this.k <= 0) return img
    let lit = this.cache.get(img)
    if (lit && lit.phase === this.phase && lit.k === this.k) return lit.canvas
    if (!lit) {
      lit = { phase: this.phase, k: this.k, canvas: createCanvas(img.width, img.height) }
      this.cache.set(img, lit)
    }
    lit.phase = this.phase
    lit.k = this.k
    const g = ctx2d(lit.canvas)
    const c = TINT[this.phase]
    g.globalCompositeOperation = 'copy'
    g.drawImage(img, 0, 0)
    if (this.phase === 'night') {
      // A la luz de la luna los colores se apagan un poco.
      g.globalCompositeOperation = 'saturation'
      g.globalAlpha = 0.34 * this.k
      g.fillStyle = '#808080'
      g.fillRect(0, 0, img.width, img.height)
      g.globalAlpha = 1
    }
    g.globalCompositeOperation = 'multiply'
    g.fillStyle = `rgb(${c.map((v) => Math.round(255 * (1 - (1 - v) * this.k))).join(',')})`
    g.fillRect(0, 0, img.width, img.height)
    // Multiplicar también pinta lo transparente: se recorta con la lámina original.
    g.globalCompositeOperation = 'destination-in'
    g.drawImage(img, 0, 0)
    g.globalCompositeOperation = 'source-over'
    // (L4·51–52) Lo que da luz propia no se apaga con la noche.
    const glow = glowOf(img)
    if (glow) {
      g.globalAlpha = this.phase === 'night' ? this.k : 0.4 * this.k
      g.drawImage(glow, 0, 0)
      g.globalAlpha = 1
    }
    return lit.canvas
  }
}
