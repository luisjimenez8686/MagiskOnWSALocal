/**
 * (L4·51–52) Lo que da luz propia en una lámina (las vetas del Ámbar Cristalino, las brasas del basalto, las motas
 * bioluminiscentes): un lienzo del mismo tamaño que `SceneLight` pinta encima cuando apaga los colores de noche.
 */
const glows = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()

export function setGlow(sheet: HTMLCanvasElement, glow: HTMLCanvasElement): void {
  glows.set(sheet, glow)
}

export function glowOf(sheet: HTMLCanvasElement): HTMLCanvasElement | undefined {
  return glows.get(sheet)
}
