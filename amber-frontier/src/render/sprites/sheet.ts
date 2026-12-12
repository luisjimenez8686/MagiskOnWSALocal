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

/** Pose de una celda: dibuja a resolución nativa sobre un lienzo limpio de `fw`x`fh`. */
export type Pose = (ctx: CanvasRenderingContext2D) => void

/** Fila de animación: nombre y número de celdas. */
export interface AnimRow {
  readonly name: string
  readonly count: number
}

/** Hoja horneada con el índice de fila de cada animación (para dibujar sin buscar por nombre). */
export interface BakedSheet extends GeneratedSheet {
  readonly rows: Readonly<Record<string, number>>
}

/**
 * Hornea una hoja: una fila por animación. Se llama una vez por sprite al arrancar (o al cambiar
 * de equipo, vía caché LRU); nunca por frame.
 */
export function bakeSheet(
  fw: number,
  fh: number,
  rows: readonly AnimRow[],
  frameFn: (anim: string, i: number) => Pose,
  create: (w: number, h: number) => HTMLCanvasElement,
): BakedSheet {
  let cols = 1
  for (const r of rows) cols = Math.max(cols, r.count)
  const canvas = create(fw * cols, fh * rows.length)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  ctx.imageSmoothingEnabled = false
  const frames: Record<string, number> = {}
  const index: Record<string, number> = {}
  rows.forEach((r, row) => {
    frames[r.name] = r.count
    index[r.name] = row
    for (let i = 0; i < r.count; i++) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(i * fw, row * fh, fw, fh)
      ctx.clip()
      ctx.translate(i * fw, row * fh)
      frameFn(r.name, i)(ctx)
      ctx.restore()
    }
  })
  return { canvas, frameWidth: fw, frameHeight: fh, frames, rows: index }
}
