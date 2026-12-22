import { isNewFind, type UniqueDef } from '../game/progression/UniqueSystem'
import { iconCanvas } from '../render/IconArt'

const O = '#1a1c2c'

/** Icono pixel art 16×16 de un hallazgo único (se crea al construir la UI, nunca por frame). */
export function uniqueIcon(def: UniqueDef, color: string, known: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 16
  c.className = 'tb-unique-icon'
  const g = c.getContext('2d')
  if (!g) return c
  const f = (x: number, y: number, w: number, h: number, col: string): void => {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  const main = known ? color : '#475569'
  const light = known ? '#ffffffaa' : '#64748b'
  // (L4·40) Los hallazgos nuevos tienen icono propio; sin descubrir se ve solo su silueta.
  if (isNewFind(def.id)) {
    g.drawImage(iconCanvas(`find_${def.id}`), 0, 0)
    if (!known) {
      g.globalCompositeOperation = 'source-atop'
      f(0, 0, 16, 16, main)
    }
    return c
  }
  switch (def.shape) {
    case 'tooth':
      f(5, 2, 6, 2, O); f(4, 4, 8, 5, O); f(5, 9, 6, 3, O); f(6, 12, 4, 2, O); f(7, 14, 2, 1, O)
      f(5, 3, 6, 6, main); f(6, 9, 4, 3, main); f(7, 12, 2, 2, main); f(6, 4, 1, 4, light)
      break
    case 'amber':
      f(4, 3, 8, 10, O); f(3, 5, 10, 6, O)
      f(5, 4, 6, 8, main); f(4, 6, 8, 4, main); f(7, 7, 2, 1, O); f(6, 6, 1, 1, O); f(9, 8, 1, 1, O); f(5, 5, 1, 2, light)
      break
    case 'compass':
      f(3, 3, 10, 10, O); f(4, 4, 8, 8, main); f(5, 5, 6, 6, '#f8fafc'); f(7, 5, 2, 3, '#dc2626'); f(7, 8, 2, 3, '#334155'); f(5, 4, 2, 1, light)
      break
    case 'book':
      f(3, 3, 10, 11, O); f(4, 4, 8, 9, main); f(5, 5, 6, 1, '#fef3c7'); f(5, 7, 6, 1, '#fef3c7'); f(4, 4, 1, 9, light)
      break
    case 'feather':
      f(10, 2, 3, 3, O); f(8, 4, 4, 4, O); f(6, 7, 4, 4, O); f(4, 10, 3, 4, O)
      f(10, 3, 2, 2, main); f(9, 5, 2, 2, main); f(7, 8, 2, 2, main); f(5, 11, 1, 2, main); f(3, 13, 2, 1, O)
      break
    case 'egg':
      f(5, 2, 6, 2, O); f(4, 4, 8, 9, O); f(5, 13, 6, 1, O)
      f(5, 3, 6, 10, main); f(6, 4, 1, 3, light); f(8, 7, 2, 1, '#ffffff55'); f(6, 10, 1, 1, '#ffffff55')
      break
    case 'claw':
      f(3, 3, 4, 3, O); f(5, 5, 5, 3, O); f(8, 7, 4, 4, O); f(10, 10, 3, 4, O)
      f(4, 4, 2, 1, main); f(6, 6, 3, 1, main); f(9, 8, 2, 2, main); f(11, 11, 1, 2, main)
      break
    case 'lens':
      f(3, 3, 9, 9, O); f(4, 4, 7, 7, main); f(5, 5, 5, 5, '#bae6fd'); f(5, 5, 2, 2, '#ffffff'); f(11, 11, 3, 3, O); f(12, 12, 1, 1, main)
      break
    case 'shell':
      f(3, 4, 10, 9, O); f(4, 5, 8, 7, main); f(6, 7, 4, 3, O); f(7, 8, 2, 1, main); f(4, 5, 2, 1, light)
      break
    case 'map':
      f(2, 3, 12, 10, O); f(3, 4, 10, 8, main); f(5, 6, 3, 1, '#7c2d12'); f(8, 7, 2, 2, '#7c2d12'); f(10, 9, 1, 1, '#dc2626'); f(6, 4, 1, 8, '#00000022'); f(10, 4, 1, 8, '#00000022')
      break
    case 'badge':
      f(4, 2, 8, 9, O); f(6, 11, 4, 3, O); f(5, 3, 6, 7, main); f(7, 10, 2, 2, main); f(7, 5, 2, 2, '#fef3c7'); f(5, 3, 1, 3, light)
      break
    case 'skull':
      f(3, 3, 10, 8, O); f(5, 11, 6, 3, O); f(4, 4, 8, 6, main); f(6, 10, 4, 3, main); f(5, 6, 2, 2, O); f(9, 6, 2, 2, O)
      f(3, 1, 2, 3, '#fbbf24'); f(11, 1, 2, 3, '#fbbf24'); f(7, 1, 2, 2, '#fbbf24')
      break
  }
  return c
}
