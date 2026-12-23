import type { SafariTask } from '../../game/park/SafariSystem'
import { createCanvas, ctx2d } from '../sprites/pixelArt'

/** Bocadillo con la tarea de cada especialista: chapa oscura de canto ámbar y un dibujo de 11×11. */
export type BadgeKind = SafariTask | 'lab' | 'museum'

export const BADGE_W = 17
export const BADGE_H = 20
const N = 11

const INK: Readonly<Record<string, string>> = {
  k: '#1a1c2c', w: '#f8fafc', s: '#cbd5e1', g: '#94a3b8', d: '#475569',
  L: '#86efac', G: '#22c55e', D: '#15803d', r: '#ef4444', R: '#991b1b', p: '#fecaca',
  a: '#f59e0b', y: '#fde68a', o: '#b45309', b: '#e9dcc0', B: '#a8875a', c: '#7dd3fc', C: '#0284c7',
}

const ART: Readonly<Record<BadgeKind, readonly string[]>> = {
  // Manojo de helechos atado.
  feed: [
    '..L..G..L..',
    '.LG.LG.GL..',
    'LG..LG..GL.',
    '.LGL.G.LGG.',
    '..GG.GLG.G.',
    '.L.GGGGD.G.',
    'LGG.GGD.GD.',
    '.DGGoooGD..',
    '....GDG....',
    '...GD.DG...',
    '...D...D...',
  ],
  // Fonendoscopio.
  checkup: [
    '.g.....g...',
    'gg.....gg..',
    'd.......d..',
    'd.......d..',
    'dd.....dd..',
    '.dd...dd...',
    '..ddddd....',
    '....d...rr.',
    '....d..rwwr',
    '....dd.rwwr',
    '.....ddrrr.',
  ],
  // Tubo de muestra con ámbar.
  sample: [
    '.......sss.',
    '......swwss',
    '......cwwss',
    '.....c.cws.',
    '....cw..c..',
    '...cwaac...',
    '..cwaaac...',
    '.cyaaac....',
    '.cyaac.....',
    '.caac......',
    '..cc.......',
  ],
  // Prismáticos.
  patrol: [
    '...........',
    '..dd...dd..',
    '.dggd.dggd.',
    '.dgsdddsgd.',
    '.dggdadggd.',
    'dgggdddgggd',
    'dggsgdgsggd',
    'ddddddddddd',
    'dCcCd.dCcCd',
    'dCwcd.dCwcd',
    '.ddd...ddd.',
  ],
  // Llave inglesa.
  repair: [
    '.......gg..',
    '......gw...',
    '.....gw..g.',
    '.....gwggwg',
    '.....gwwwg.',
    '....gwwgg..',
    '...gwwg....',
    '..gwwg.....',
    '.gwwg......',
    '.gwg.......',
    '..g........',
  ],
  // Cámara.
  photo: [
    '...........',
    '...sss.....',
    '.dddddddar.',
    'dgggggggggd',
    'dggdCCdgggd',
    'dgdCccCdggd',
    'dgdCcwCdggd',
    'dgdCCCCdggd',
    'dggddddgggd',
    'ddddddddddd',
    '...........',
  ],
  // Huevo con su grieta.
  lab: [
    '....yyy....',
    '...ywwby...',
    '..ywwbbbo..',
    '..wwbbabo..',
    '.ywbbkbbbo.',
    '.wbbkbkbko.',
    '.wbkbbbkbo.',
    '.wbbbabbbo.',
    '..bbbbbbo..',
    '..obbbboo..',
    '....ooo....',
  ],
  // Hueso.
  museum: [
    '.......bb..',
    '......bwwb.',
    '......bwwwb',
    '......bwwwB',
    '.....bwbBB.',
    '....bwbB...',
    '...bwbB....',
    '.bbwbB.....',
    'bwwwbB.....',
    'BwwwB......',
    '.BBB.......',
  ],
}

export function badgeArt(kind: BadgeKind): HTMLCanvasElement {
  const c = createCanvas(BADGE_W, BADGE_H)
  const x = ctx2d(c)
  const put = (px: number, py: number, w: number, h: number, col: string): void => {
    x.fillStyle = col
    x.fillRect(px, py, w, h)
  }
  put(1, 0, 15, 17, '#1a1c2c')
  put(0, 1, 17, 15, '#1a1c2c')
  put(1, 1, 15, 15, '#b45309')
  put(1, 1, 15, 1, '#fbbf24')
  put(1, 1, 1, 14, '#fbbf24')
  put(2, 2, 13, 13, '#33415a')
  put(2, 9, 13, 6, '#2a3548')
  // Pico hacia la persona.
  put(6, 16, 5, 1, '#1a1c2c')
  put(7, 16, 3, 1, '#b45309')
  put(7, 17, 3, 1, '#1a1c2c')
  put(8, 17, 1, 1, '#b45309')
  put(8, 18, 1, 1, '#1a1c2c')
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const col = INK[ART[kind][j]?.[i] ?? '.']
    if (col) put(3 + i, 3 + j, 1, 1, col)
  }
  return c
}
