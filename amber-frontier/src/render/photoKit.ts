/** (L3·42) Rejilla y herramientas de los marcos del Modo Fotografía. */
export const PHOTO_W = 1200
export const PHOTO_H = 640
/** El marco se dibuja en una rejilla de 300×160 (bloques de 4 px, como el resto del arte). */
export const K = 4
export const GW = PHOTO_W / K
export const GH = PHOTO_H / K
/** Ventana de la escena dentro del marco (en la rejilla). */
export const PHOTO_SCENE = { x: 10, y: 8, w: 280, h: 122 } as const

export interface FramePaint {
  base: string
  text: string
  sub: string
  /** Tinta del matasellos, si no vale la del título. */
  ink?: string
  /** `stamped` = llevará matasellos: su esquina (abajo a la derecha) queda libre de adornos. */
  draw(ctx: CanvasRenderingContext2D, stamped: boolean): void
  /** Lo que va por encima de la escena (un clip, la cinta adhesiva). */
  over?(ctx: CanvasRenderingContext2D, stamped: boolean): void
}

export type Box = (x: number, y: number, w: number, h: number, c: string) => void
export const boxer = (ctx: CanvasRenderingContext2D): Box => (x, y, w, h, c) => {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

/** Filete de `t` px alrededor de la escena, `d` px hacia fuera. */
export function ring(b: Box, d: number, t: number, c: string): void {
  const { x, y, w, h } = PHOTO_SCENE
  b(x - d - t, y - d - t, w + 2 * (d + t), t, c)
  b(x - d - t, y + h + d, w + 2 * (d + t), t, c)
  b(x - d - t, y - d, t, h + 2 * d, c)
  b(x + w + d, y - d, t, h + 2 * d, c)
}

/** ¿Cae en el marco y no bajo la escena? Evita pintar lo que no se verá. */
export function onFrame(x: number, y: number): boolean {
  const s = PHOTO_SCENE
  return x < s.x || x >= s.x + s.w || y < s.y || y >= s.y + s.h
}
