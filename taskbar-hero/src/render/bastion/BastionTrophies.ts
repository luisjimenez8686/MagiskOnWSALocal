import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { toonPass } from '../backgrounds/toonPass'

/**
 * Arte del Bastión vivo: el expositor de trofeos (horneado por máscara de jefes vencidos) y la llama
 * de la racha (3 fotogramas por escalón, horneados una vez). Resolución nativa; se escala x2.
 */

type Ctx = CanvasRenderingContext2D

function r(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}

export const TROPHY_RACK = { w: 60, h: 24 } as const

/** Cada trofeo ocupa 8x9 sobre su repisa; (x, y) es la esquina superior izquierda. */
const TROPHIES: readonly ((ctx: Ctx, x: number, y: number) => void)[] = [
  // Hacha del Caudillo Orco.
  (ctx, x, y) => {
    r(ctx, x + 3, y, 1, 9, '#78350f')
    r(ctx, x, y + 1, 3, 4, '#9ca3af')
    r(ctx, x, y + 1, 1, 4, '#e5e7eb')
    r(ctx, x + 4, y + 2, 2, 2, '#6b7280')
  },
  // Cráneo de trol.
  (ctx, x, y) => {
    r(ctx, x + 1, y + 2, 6, 5, '#e7e5e4')
    r(ctx, x + 2, y + 7, 4, 2, '#d6d3d1')
    r(ctx, x + 2, y + 4, 1, 2, '#1c1917')
    r(ctx, x + 5, y + 4, 1, 2, '#1c1917')
    r(ctx, x, y + 1, 1, 2, '#a8a29e')
    r(ctx, x + 7, y + 1, 1, 2, '#a8a29e')
  },
  // Cuerno del Dragón Carmesí.
  (ctx, x, y) => {
    r(ctx, x + 2, y + 6, 4, 3, '#991b1b')
    r(ctx, x + 3, y + 3, 3, 3, '#dc2626')
    r(ctx, x + 4, y + 1, 2, 2, '#f87171')
    r(ctx, x + 5, y, 1, 1, '#fecaca')
  },
  // Cristal de hielo del Dragón de Escarcha.
  (ctx, x, y) => {
    r(ctx, x + 3, y, 2, 9, '#7dd3fc')
    r(ctx, x + 2, y + 2, 4, 5, '#38bdf8')
    r(ctx, x + 3, y + 1, 1, 6, '#f0f9ff')
    r(ctx, x + 1, y + 4, 1, 2, '#bae6fd')
    r(ctx, x + 6, y + 4, 1, 2, '#bae6fd')
  },
  // Colmillo del Leviatán.
  (ctx, x, y) => {
    r(ctx, x + 2, y + 1, 4, 3, '#fefce8')
    r(ctx, x + 3, y + 4, 3, 3, '#fef9c3')
    r(ctx, x + 4, y + 7, 1, 2, '#fde68a')
    r(ctx, x + 2, y, 4, 1, '#0e7490')
  },
  // Corona rota del Rey Eclipsado.
  (ctx, x, y) => {
    r(ctx, x, y + 4, 8, 4, '#facc15')
    r(ctx, x, y + 2, 1, 2, '#facc15')
    r(ctx, x + 3, y + 1, 2, 3, '#facc15')
    r(ctx, x + 7, y + 3, 1, 1, '#facc15')
    r(ctx, x, y + 7, 8, 1, '#a16207')
    r(ctx, x + 5, y + 4, 1, 4, '#1c1917')
    r(ctx, x + 3, y + 5, 1, 1, '#7c3aed')
  },
]

/** Expositor de madera con 6 repisas; los trofeos ganados lucen, los demás dejan un clavo vacío. */
export function generateTrophyRack(mask: number): HTMLCanvasElement {
  const { w, h } = TROPHY_RACK
  const c = createCanvas(w, h)
  const ctx = ctx2d(c)
  // Postes, viga con tejadillo y tablero.
  r(ctx, 1, 4, 3, h - 4, '#5b3414')
  r(ctx, w - 4, 4, 3, h - 4, '#5b3414')
  r(ctx, 0, 2, w, 3, '#7f1d1d')
  r(ctx, 0, 2, w, 1, '#991b1b')
  r(ctx, 4, 5, w - 8, h - 8, '#92400e')
  for (let y = 8; y < h - 3; y += 4) r(ctx, 4, y, w - 8, 1, '#7c3a0e')
  for (let i = 0; i < 6; i++) {
    const x = 6 + i * 8
    r(ctx, x, 17, 8, 2, '#b45309')
    r(ctx, x, 19, 8, 1, '#5b3414')
    const draw = TROPHIES[i]
    if ((mask >> i) & 1 && draw) draw(ctx, x, 8)
    else r(ctx, x + 3, 12, 2, 2, '#57534e')
  }
  // Pie: losas de piedra.
  r(ctx, 0, h - 3, w, 3, '#6b7280')
  r(ctx, 0, h - 3, w, 1, '#9ca3af')
  toonPass(c, 'mid')
  return c
}

/** Colores de la llama por escalón de racha (exterior, interior); el 0 son brasas. */
const FLAME: readonly (readonly [string, string])[] = [
  ['#7c2d12', '#ea580c'],
  ['#fb923c', '#f97316'],
  ['#38bdf8', '#2563eb'],
  ['#c084fc', '#9333ea'],
  ['#fde047', '#f59e0b'],
]

export const BRAZIER = { w: 14, h: 22 } as const

/** Brasero con la llama de la racha: 5 escalones x 3 fotogramas, horneados una vez. */
export function generateBrazierFrames(): HTMLCanvasElement[][] {
  return FLAME.map(([outer, inner], tier) =>
    [0, 1, 2].map((f) => {
      const { w, h } = BRAZIER
      const c = createCanvas(w, h)
      const ctx = ctx2d(c)
      // Cuenco de hierro sobre trípode.
      r(ctx, 3, h - 8, 1, 8, '#374151')
      r(ctx, w - 4, h - 8, 1, 8, '#374151')
      r(ctx, 6, h - 7, 2, 7, '#4b5563')
      r(ctx, 1, h - 11, w - 2, 3, '#6b7280')
      r(ctx, 2, h - 9, w - 4, 2, '#4b5563')
      r(ctx, 1, h - 11, w - 2, 1, '#9ca3af')
      if (tier === 0) {
        // Brasas: solo puntos encendidos que parpadean.
        r(ctx, 3 + f, h - 12, 2, 1, inner)
        r(ctx, 8 - f, h - 12, 2, 1, outer)
      } else {
        const sway = f - 1
        r(ctx, 3, h - 15, 8, 4, outer)
        r(ctx, 4 + sway, h - 18, 6, 3, outer)
        r(ctx, 6 + sway, h - 21, 2, 3, outer)
        r(ctx, 5, h - 15, 4, 4, inner)
        r(ctx, 6 + sway, h - 17, 2, 2, inner)
        r(ctx, 6, h - 13, 2, 2, '#fffbeb')
        if (f === 2) r(ctx, 10, h - 20, 1, 1, outer)
      }
      toonPass(c, 'mid')
      return c
    }),
  )
}
