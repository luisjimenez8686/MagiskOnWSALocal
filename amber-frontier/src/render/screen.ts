import { GAME_HEIGHT } from '../game/config'

/**
 * Densidad del lienzo de la franja. La escena lógica mide siempre 140 px de alto; el lienzo guarda `k` píxeles por
 * cada uno (entero, para que todos los píxeles del dibujo midan lo mismo) y el navegador lo ajusta al tamaño en
 * pantalla. Los lienzos sueltos (fotografía, postal) tienen 140 px de alto: ahí `k` es 1 y nada cambia.
 */
const MAX_DENSITY = 2

/** Densidad para una franja que ocupa `px` píxeles físicos de alto. */
export function densityFor(px: number): number {
  return Math.min(MAX_DENSITY, Math.max(1, Math.ceil(px / GAME_HEIGHT - 0.02)))
}

export function density(ctx: CanvasRenderingContext2D): number {
  return ctx.canvas.height / GAME_HEIGHT
}

/** Ancho visible en píxeles del juego. */
export function viewWidth(ctx: CanvasRenderingContext2D): number {
  return ctx.canvas.width / density(ctx)
}

/** Vuelve a las coordenadas de la franja, sin cámara ni sacudida. */
export function toScreen(ctx: CanvasRenderingContext2D): void {
  const k = density(ctx)
  ctx.setTransform(k, 0, 0, k, 0, 0)
}
