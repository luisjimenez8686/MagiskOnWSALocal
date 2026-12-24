import { whiteSilhouette } from './sprites/pixelArt'

/** Siluetas blancas para el destello de impacto (horneadas la primera vez que se necesitan). */
export class Silhouettes {
  private readonly cache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

  of(src: HTMLCanvasElement): HTMLCanvasElement {
    let f = this.cache.get(src)
    if (!f) {
      f = whiteSilhouette(src, src.width, src.height)
      this.cache.set(src, f)
    }
    return f
  }
}
