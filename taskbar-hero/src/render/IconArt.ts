import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'

/**
 * Iconos del menú y del HUD en pixel art 16x16, en el estilo del Dragón Carmesí: cada pieza con su
 * contorno oscuro y volumen con luz y sombra. Sustituyen a los emojis (que cambian según el
 * sistema y rompen la estética). Se generan una vez y se sirven como data URL.
 */

export type IconId =
  | 'map'
  | 'upgrades'
  | 'equipment'
  | 'kingdom'
  | 'progress'
  | 'settings'
  | 'menu'
  | 'castle'
  | 'flame'
  | 'bolt'
  | 'music'
  | 'sun'
  | 'storm'
  | 'fog'
  | 'ash'
  | 'snow'
  | 'lock_closed'
  | 'lock_open'

const SIZE = 16

const DRAW: Readonly<Record<IconId, (ctx: Ctx2D) => void>> = {
  lock_closed: (ctx) => {
    // Candado de hierro cerrado: arco gris y cuerpo de latón con ojo de cerradura.
    ostroke(ctx, 5, 8, 5, 4, 2, '#9ca3af')
    ostroke(ctx, 11, 8, 11, 4, 2, '#9ca3af')
    ostroke(ctx, 5, 3, 11, 3, 2, '#9ca3af')
    px(ctx, 6, 3, '#e5e7eb')
    orect(ctx, 3, 7, 10, 7, '#d97706')
    fill(ctx, 3, 7, 10, 1, '#fcd34d')
    fill(ctx, 3, 13, 10, 1, '#92400e')
    fill(ctx, 7, 9, 2, 2, '#1c1917')
    fill(ctx, 7, 11, 2, 1, '#44403c')
  },
  lock_open: (ctx) => {
    // Candado abierto: el arco se levanta a la derecha.
    ostroke(ctx, 11, 7, 11, 2, 2, '#9ca3af')
    ostroke(ctx, 11, 1, 15, 1, 2, '#9ca3af')
    ostroke(ctx, 15, 2, 15, 4, 2, '#9ca3af')
    orect(ctx, 2, 7, 10, 7, '#d97706')
    fill(ctx, 2, 7, 10, 1, '#fcd34d')
    fill(ctx, 2, 13, 10, 1, '#92400e')
    fill(ctx, 6, 9, 2, 2, '#1c1917')
  },
  map: (ctx) => {
    // Pergamino desplegado con ruta punteada y una X roja.
    orect(ctx, 3, 3, 10, 10, '#f5deb3')
    fill(ctx, 3, 3, 10, 1, '#fff4d6')
    fill(ctx, 3, 11, 10, 2, '#e0c08a')
    orect(ctx, 1, 2, 2, 12, '#c79a5b')
    orect(ctx, 13, 2, 2, 12, '#c79a5b')
    for (const [x, y] of [[4, 10], [6, 9], [7, 7], [9, 6]] as const) px(ctx, x, y, '#78350f')
    stroke(ctx, 10, 4, 12, 6, 1, '#dc2626')
    stroke(ctx, 12, 4, 10, 6, 1, '#dc2626')
    px(ctx, 5, 5, '#16a34a')
    px(ctx, 6, 4, '#16a34a')
  },
  upgrades: (ctx) => {
    // Martillo sobre yunque.
    orect(ctx, 2, 10, 12, 3, '#57534e')
    fill(ctx, 2, 10, 12, 1, '#a8a29e')
    orect(ctx, 5, 13, 6, 2, '#44403c')
    ostroke(ctx, 6, 8, 12, 2, 1, '#92400e')
    orect(ctx, 2, 5, 6, 3, '#9ca3af')
    fill(ctx, 2, 5, 6, 1, '#e5e7eb')
    px(ctx, 13, 9, '#fde047')
    px(ctx, 12, 8, '#fb923c')
  },
  equipment: (ctx) => {
    // Espada cruzada tras un escudo con emblema.
    ostroke(ctx, 2, 2, 12, 12, 1, '#e5e7eb')
    ostroke(ctx, 3, 9, 7, 13, 1, '#a16207')
    ooval(ctx, 9, 8, 4, 5, '#1d4ed8', 12)
    otri(ctx, 5, 11, 13, 11, 9, 15, '#1d4ed8')
    oval(ctx, 8, 6, 2, 1, '#60a5fa')
    fill(ctx, 8, 8, 2, 4, '#fde047')
    fill(ctx, 7, 9, 4, 1, '#fde047')
  },
  kingdom: (ctx) => {
    // Corona de oro con gemas.
    orect(ctx, 2, 9, 12, 4, '#facc15')
    otri(ctx, 2, 9, 5, 9, 2, 3, '#facc15')
    otri(ctx, 6, 9, 10, 9, 8, 2, '#facc15')
    otri(ctx, 11, 9, 14, 9, 14, 3, '#facc15')
    fill(ctx, 2, 9, 12, 1, '#fef08a')
    fill(ctx, 2, 12, 12, 1, '#ca8a04')
    ooval(ctx, 8, 10, 1, 1, '#dc2626')
    px(ctx, 4, 11, '#2563eb')
    px(ctx, 11, 11, '#16a34a')
  },
  progress: (ctx) => {
    // Libro de la Crónica abierto con marcapáginas.
    orect(ctx, 1, 4, 14, 9, '#7c2d12')
    orect(ctx, 2, 3, 5, 9, '#fef3c7')
    orect(ctx, 9, 3, 5, 9, '#fef3c7')
    fill(ctx, 7, 3, 2, 10, '#451a03')
    for (let y = 5; y < 11; y += 2) {
      fill(ctx, 3, y, 3, 1, '#a8a29e')
      fill(ctx, 10, y, 3, 1, '#a8a29e')
    }
    fill(ctx, 12, 1, 1, 4, '#dc2626')
  },
  settings: (ctx) => {
    // Engranaje de bronce.
    for (const [x, y] of [[7, 1], [7, 12], [1, 7], [12, 7], [3, 3], [11, 3], [3, 11], [11, 11]] as const) orect(ctx, x, y, 2, 2, '#b45309')
    ooval(ctx, 8, 8, 5, 5, '#d97706')
    oval(ctx, 7, 6, 2, 1, '#fcd34d')
    ooval(ctx, 8, 8, 2, 2, '#292524')
  },
  menu: (ctx) => {
    // Escudo heráldico del Reino.
    ooval(ctx, 8, 6, 6, 5, '#b91c1c', 8)
    otri(ctx, 2, 8, 14, 8, 8, 15, '#b91c1c')
    oval(ctx, 6, 3, 2, 1, '#f87171')
    tri(ctx, 5, 6, 11, 6, 8, 12, '#facc15')
    px(ctx, 8, 8, '#fef08a')
  },
  castle: (ctx) => {
    // Bastión: torre con almenas, puerta y bandera.
    orect(ctx, 3, 6, 10, 9, '#a8a29e')
    for (let x = 3; x < 13; x += 3) orect(ctx, x, 4, 2, 2, '#a8a29e')
    fill(ctx, 3, 6, 10, 1, '#e7e5e4')
    fill(ctx, 11, 7, 2, 8, '#78716c')
    orect(ctx, 6, 10, 4, 5, '#78350f')
    ostroke(ctx, 8, 4, 8, 1, 1, '#57534e')
    otri(ctx, 9, 0, 9, 3, 13, 1, '#dc2626')
  },
  flame: (ctx) => {
    // Llama de la racha.
    otri(ctx, 3, 14, 13, 14, 8, 1, '#f97316')
    ooval(ctx, 8, 11, 5, 3, '#f97316')
    tri(ctx, 5, 13, 11, 13, 8, 5, '#fde047')
    oval(ctx, 8, 12, 3, 1, '#fde047')
    fill(ctx, 8, 11, 1, 2, '#ffffff')
  },
  bolt: (ctx) => {
    // Rayo de la Definitiva.
    otri(ctx, 9, 0, 3, 9, 9, 9, '#facc15')
    otri(ctx, 7, 7, 13, 7, 6, 15, '#facc15')
    fill(ctx, 6, 7, 4, 2, '#facc15')
    tri(ctx, 8, 2, 5, 8, 8, 8, '#fef9c3')
  },
  music: (ctx) => {
    // Corchea doble.
    ooval(ctx, 4, 12, 2, 2, '#e9d5ff')
    ooval(ctx, 11, 10, 2, 2, '#e9d5ff')
    ostroke(ctx, 6, 12, 6, 3, 1, '#e9d5ff')
    ostroke(ctx, 13, 10, 13, 1, 1, '#e9d5ff')
    ostroke(ctx, 6, 3, 13, 1, 1, '#e9d5ff')
  },
  sun: (ctx) => {
    for (const [x, y] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]] as const) orect(ctx, x, y, 2, 2, '#f59e0b')
    ooval(ctx, 8, 8, 4, 4, '#facc15')
    oval(ctx, 7, 6, 2, 1, '#fef9c3')
  },
  storm: (ctx) => {
    ooval(ctx, 8, 6, 6, 4, '#64748b')
    oval(ctx, 7, 4, 3, 1, '#94a3b8')
    otri(ctx, 8, 9, 5, 13, 8, 13, '#facc15')
    otri(ctx, 7, 12, 10, 12, 6, 15, '#facc15')
  },
  fog: (ctx) => {
    for (let y = 3; y < 14; y += 4) ostroke(ctx, 2 + (y % 3), y, 13 - (y % 2), y, 1, '#cbd5e1')
  },
  ash: (ctx) => {
    otri(ctx, 1, 14, 15, 14, 8, 4, '#57534e')
    fill(ctx, 6, 5, 4, 2, '#f97316')
    for (const [x, y] of [[4, 2], [9, 1], [12, 3], [6, 0]] as const) px(ctx, x, y, '#a8a29e')
    stroke(ctx, 8, 7, 7, 12, 1, '#f97316')
  },
  snow: (ctx) => {
    ostroke(ctx, 8, 1, 8, 14, 1, '#e0f2fe')
    ostroke(ctx, 2, 4, 14, 11, 1, '#e0f2fe')
    ostroke(ctx, 2, 11, 14, 4, 1, '#e0f2fe')
    ooval(ctx, 8, 8, 1, 1, '#7dd3fc')
  },
}

const cache = new Map<IconId, string>()

/** Data URL PNG del icono (se genera una vez). */
export function iconUrl(id: IconId): string {
  const hit = cache.get(id)
  if (hit) return hit
  const c = createCanvas(SIZE, SIZE)
  DRAW[id](ctx2d(c))
  const url = c.toDataURL('image/png')
  cache.set(id, url)
  return url
}
