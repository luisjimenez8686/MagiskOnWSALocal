/** Utilidades para dibujar pixel art a resolución nativa (1 unidad = 1 píxel del sprite). */
export type Palette = Readonly<Record<string, string>>

export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c
}

export function ctx2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D no disponible')
  ctx.imageSmoothingEnabled = false
  return ctx
}

/** Quita filas vacías al final para que el contenido quede apoyado en el borde inferior. */
export function trimBottom(rows: readonly string[]): string[] {
  const out = [...rows]
  while (out.length > 0 && /^\.*$/.test(out[out.length - 1] ?? '')) out.pop()
  return out
}

/** Dibuja un mapa de caracteres. '.' = transparente; el resto se busca en la paleta. */
export function drawMap(ctx: Ctx2D, rows: readonly string[], palette: Palette, ox: number, oy: number): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y] ?? ''
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]
      if (!ch || ch === '.') continue
      const color = palette[ch]
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(ox + x, oy + y, 1, 1)
    }
  }
}

export function px(ctx: Ctx2D, x: number, y: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1)
}

/** Línea de píxeles (Bresenham). */
export function line(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, color: string): void {
  let ax = Math.round(x0)
  let ay = Math.round(y0)
  const bx = Math.round(x1)
  const by = Math.round(y1)
  const dx = Math.abs(bx - ax)
  const dy = -Math.abs(by - ay)
  const sx = ax < bx ? 1 : -1
  const sy = ay < by ? 1 : -1
  let err = dx + dy
  ctx.fillStyle = color
  for (;;) {
    ctx.fillRect(ax, ay, 1, 1)
    if (ax === bx && ay === by) break
    const e2 = 2 * err
    if (e2 >= dy) {
      err += dy
      ax += sx
    }
    if (e2 <= dx) {
      err += dx
      ay += sy
    }
  }
}

/** Versión blanca (silueta) de una imagen, para el destello de impacto. */
export function whiteSilhouette(source: CanvasImageSource, width: number, height: number): HTMLCanvasElement {
  const c = createCanvas(width, height)
  const ctx = ctx2d(c)
  ctx.drawImage(source, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, width, height)
  return c
}
