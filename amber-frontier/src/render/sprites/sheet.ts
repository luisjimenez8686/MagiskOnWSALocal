/** Tipos comunes de los sprites procedurales (horneados una vez al arrancar, nunca por frame). */

/** Color de contorno «tinta» del estilo Dragón Carmesí (casi negro azulado). */
export const OUTLINE = '#1a1c2c'

/** Hoja de sprites horneada: una fila por animación, `frames[anim]` celdas por fila. */
export interface GeneratedSheet {
  canvas: HTMLCanvasElement
  frameWidth: number
  frameHeight: number
  frames: Readonly<Record<string, number>>
}
