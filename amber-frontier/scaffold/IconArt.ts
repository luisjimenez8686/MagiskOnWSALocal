import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import type { RegionId } from '../game/world/RegionRegistry'
import type { Enchant, ItemSlot } from '../game/items/ItemCatalog'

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
  | 'region_forest'
  | 'region_catacombs'
  | 'region_forge'
  | 'region_frost'
  | 'region_coast'
  | 'region_astral'
  | 'region_void'
  | 'slot_weapon'
  | 'slot_armor'
  | 'slot_tool'
  | 'enchant_fire'
  | 'enchant_ice'
  | 'enchant_lightning'
  | 'relic'
  | 'rune'
  | 'rift'
  | 'vow'
  | 'vow_iron'
  | 'vow_purist'
  | 'vow_haste'
  | 'elixir'
  | 'codex'
  | 'scroll'
  | 'task'

const SIZE = 16

const DRAW: Readonly<Record<IconId, (ctx: Ctx2D) => void>> = {
  region_forest: (ctx) => {
    // Pino del Bosque del Reino.
    otri(ctx, 8, 1, 2, 8, 14, 8, '#16a34a')
    otri(ctx, 8, 4, 1, 12, 15, 12, '#15803d')
    tri(ctx, 8, 2, 5, 7, 8, 7, '#4ade80')
    orect(ctx, 7, 12, 2, 3, '#78350f')
  },
  region_catacombs: (ctx) => {
    // Calavera de las Catacumbas.
    ooval(ctx, 8, 7, 5, 5, '#e7e5e4')
    orect(ctx, 5, 11, 6, 3, '#d6d3d1')
    fill(ctx, 5, 6, 2, 3, '#1c1917')
    fill(ctx, 9, 6, 2, 3, '#1c1917')
    fill(ctx, 8, 9, 1, 1, '#44403c')
    for (let x = 6; x < 11; x += 2) px(ctx, x, 12, '#57534e')
    fill(ctx, 5, 3, 3, 1, '#ffffff')
  },
  region_forge: (ctx) => {
    // Volcán de la Fragua con lava.
    otri(ctx, 8, 4, 1, 15, 15, 15, '#57534e')
    tri(ctx, 8, 5, 4, 11, 8, 11, '#78716c')
    fill(ctx, 6, 4, 5, 2, '#f97316')
    fill(ctx, 7, 6, 2, 4, '#ea580c')
    fill(ctx, 9, 9, 1, 3, '#f97316')
    px(ctx, 6, 2, '#fde047')
    px(ctx, 9, 1, '#fb923c')
    px(ctx, 11, 2, '#fde047')
  },
  region_frost: (ctx) => {
    // Cristal de hielo del Páramo.
    otri(ctx, 8, 0, 4, 8, 12, 8, '#7dd3fc')
    otri(ctx, 4, 8, 12, 8, 8, 15, '#38bdf8')
    tri(ctx, 8, 2, 6, 8, 8, 8, '#f0f9ff')
    otri(ctx, 2, 6, 1, 12, 5, 11, '#bae6fd')
    otri(ctx, 14, 6, 15, 12, 11, 11, '#bae6fd')
  },
  region_coast: (ctx) => {
    // Ola de la Costa Abisal.
    ooval(ctx, 8, 11, 7, 3, '#0e7490')
    ooval(ctx, 6, 8, 4, 4, '#0891b2', 10)
    oval(ctx, 6, 7, 2, 2, '#22d3ee')
    fill(ctx, 3, 5, 3, 1, '#ecfeff')
    fill(ctx, 9, 6, 2, 1, '#ecfeff')
    fill(ctx, 2, 12, 12, 1, '#164e63')
  },
  region_astral: (ctx) => {
    // Estrella de la Ciudadela Astral.
    otri(ctx, 8, 0, 5, 9, 11, 9, '#fde047')
    otri(ctx, 0, 6, 16, 6, 8, 11, '#fde047')
    otri(ctx, 8, 9, 2, 15, 6, 8, '#facc15')
    otri(ctx, 8, 9, 14, 15, 10, 8, '#facc15')
    fill(ctx, 6, 5, 4, 4, '#fde047')
    fill(ctx, 7, 5, 2, 2, '#fef9c3')
    px(ctx, 14, 1, '#c4b5fd')
    px(ctx, 2, 2, '#c4b5fd')
  },
  region_void: (ctx) => {
    // Remolino del Trono del Vacío.
    ooval(ctx, 8, 8, 6, 6, '#4c1d95')
    oval(ctx, 8, 8, 4, 4, '#2e1065')
    oval(ctx, 8, 8, 2, 2, '#0c0a1a')
    fill(ctx, 3, 7, 3, 1, '#a78bfa')
    fill(ctx, 10, 9, 3, 1, '#a78bfa')
    px(ctx, 8, 3, '#c4b5fd')
    px(ctx, 8, 13, '#c4b5fd')
  },
  slot_weapon: (ctx) => {
    // Espada en diagonal.
    ostroke(ctx, 4, 12, 13, 3, 2, '#e5e7eb')
    stroke(ctx, 6, 10, 13, 3, 1, '#ffffff')
    ostroke(ctx, 2, 9, 7, 14, 1, '#ca8a04')
    ostroke(ctx, 2, 14, 4, 12, 2, '#78350f')
    px(ctx, 1, 15, '#facc15')
  },
  slot_armor: (ctx) => {
    // Coraza con hombreras.
    orect(ctx, 4, 4, 8, 10, '#9ca3af')
    ooval(ctx, 3, 5, 2, 2, '#6b7280')
    ooval(ctx, 12, 5, 2, 2, '#6b7280')
    fill(ctx, 6, 3, 4, 2, '#1f2937')
    fill(ctx, 5, 5, 2, 7, '#e5e7eb')
    fill(ctx, 7, 8, 2, 1, '#facc15')
    fill(ctx, 4, 12, 8, 1, '#4b5563')
  },
  slot_tool: (ctx) => {
    // Pico de minero.
    ostroke(ctx, 4, 14, 11, 5, 1, '#92400e')
    ostroke(ctx, 6, 2, 14, 9, 2, '#9ca3af')
    stroke(ctx, 7, 2, 13, 7, 1, '#e5e7eb')
    px(ctx, 3, 15, '#78350f')
  },
  enchant_fire: (ctx) => {
    // Encantamiento de Fuego.
    otri(ctx, 3, 13, 13, 13, 8, 1, '#ef4444')
    ooval(ctx, 8, 11, 5, 3, '#f97316')
    tri(ctx, 5, 12, 11, 12, 8, 5, '#fb923c')
    oval(ctx, 8, 12, 2, 1, '#fde047')
    px(ctx, 12, 3, '#fde047')
    px(ctx, 3, 5, '#fb923c')
  },
  enchant_ice: (ctx) => {
    // Encantamiento de Hielo: copo con cristal central.
    ostroke(ctx, 8, 1, 8, 15, 1, '#bae6fd')
    ostroke(ctx, 2, 4, 14, 12, 1, '#bae6fd')
    ostroke(ctx, 2, 12, 14, 4, 1, '#bae6fd')
    ooval(ctx, 8, 8, 2, 2, '#38bdf8')
    px(ctx, 8, 7, '#f0f9ff')
  },
  enchant_lightning: (ctx) => {
    // Encantamiento de Rayo (violeta eléctrico).
    otri(ctx, 10, 0, 3, 9, 9, 9, '#a78bfa')
    otri(ctx, 7, 7, 13, 7, 5, 15, '#a78bfa')
    fill(ctx, 6, 7, 4, 2, '#a78bfa')
    tri(ctx, 9, 2, 5, 8, 8, 8, '#ede9fe')
    px(ctx, 13, 2, '#facc15')
    px(ctx, 2, 13, '#facc15')
  },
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
  relic: (ctx) => {
    // Cáliz dorado de la Reliquia.
    otri(ctx, 3, 3, 13, 3, 8, 9, '#f59e0b')
    fill(ctx, 5, 4, 6, 2, '#fde68a')
    orect(ctx, 7, 9, 2, 3, '#d97706')
    orect(ctx, 4, 12, 8, 2, '#b45309')
    px(ctx, 8, 1, '#fef9c3')
  },
  rune: (ctx) => {
    // Piedra rúnica con glifo violeta.
    ooval(ctx, 8, 8, 6, 6, '#57534e')
    oval(ctx, 6, 5, 2, 1, '#a8a29e')
    stroke(ctx, 8, 4, 8, 12, 1, '#c084fc')
    stroke(ctx, 8, 6, 11, 4, 1, '#c084fc')
    stroke(ctx, 8, 9, 5, 7, 1, '#c084fc')
  },
  rift: (ctx) => {
    // Fisura del Vacío: grieta violeta con borde dorado.
    ooval(ctx, 8, 8, 5, 7, '#3b0764')
    oval(ctx, 8, 8, 3, 5, '#7e22ce')
    stroke(ctx, 8, 2, 7, 8, 1, '#fde68a')
    stroke(ctx, 7, 8, 9, 14, 1, '#fde68a')
  },
  vow: (ctx) => {
    // Juramento: espada sobre escudo.
    otri(ctx, 2, 3, 14, 3, 8, 15, '#1d4ed8')
    fill(ctx, 4, 4, 8, 3, '#3b82f6')
    ostroke(ctx, 8, 1, 8, 12, 1, '#e2e8f0')
    ostroke(ctx, 5, 4, 11, 4, 1, '#fbbf24')
  },
  vow_iron: (ctx) => {
    // Insignia del Voto de Hierro: yunque gris.
    otri(ctx, 2, 2, 14, 2, 8, 15, '#475569')
    orect(ctx, 4, 6, 8, 3, '#94a3b8')
    orect(ctx, 6, 9, 4, 2, '#64748b')
    px(ctx, 5, 6, '#e2e8f0')
  },
  vow_purist: (ctx) => {
    // Senda del Purista: hoja dorada.
    otri(ctx, 2, 2, 14, 2, 8, 15, '#a16207')
    ooval(ctx, 8, 7, 3, 4, '#fde68a')
    stroke(ctx, 8, 4, 8, 11, 1, '#ca8a04')
  },
  vow_haste: (ctx) => {
    // Prisa del Destino: reloj de arena rosa.
    otri(ctx, 2, 2, 14, 2, 8, 15, '#9d174d')
    otri(ctx, 5, 4, 11, 4, 8, 8, '#f9a8d4')
    otri(ctx, 5, 12, 11, 12, 8, 8, '#f472b6')
  },
  elixir: (ctx) => {
    // Frasco de alquimia.
    orect(ctx, 7, 1, 2, 3, '#a8a29e')
    ooval(ctx, 8, 10, 5, 5, '#e2e8f0')
    oval(ctx, 8, 11, 4, 3, '#22c55e')
    px(ctx, 6, 8, '#ffffff')
  },
  codex: (ctx) => {
    // Libro con mancha de té.
    orect(ctx, 2, 2, 12, 12, '#7c2d12')
    fill(ctx, 4, 3, 9, 10, '#fef3c7')
    oval(ctx, 9, 9, 2, 2, '#d6a35c')
    stroke(ctx, 5, 5, 10, 5, 1, '#a16207')
    stroke(ctx, 5, 7, 9, 7, 1, '#a16207')
  },
  scroll: (ctx) => {
    // Pergamino enrollado.
    orect(ctx, 3, 3, 10, 10, '#fde68a')
    ooval(ctx, 3, 8, 1, 5, '#d97706')
    ooval(ctx, 13, 8, 1, 5, '#d97706')
    stroke(ctx, 5, 6, 11, 6, 1, '#92400e')
    stroke(ctx, 5, 9, 10, 9, 1, '#92400e')
  },
  task: (ctx) => {
    // Casilla marcada.
    orect(ctx, 2, 2, 12, 12, '#e2e8f0')
    ostroke(ctx, 4, 8, 7, 11, 1, '#16a34a')
    ostroke(ctx, 7, 11, 12, 4, 1, '#16a34a')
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

/** Alias con el nombre del contrato de la UI: data URL del icono pixel art. */
export const getIconDataUrl = iconUrl

/** Icono de cada región del Mapa del Reino (incluido el Trono del Vacío). */
export const REGION_ICON: Readonly<Record<RegionId, IconId>> = {
  forest: 'region_forest',
  catacombs: 'region_catacombs',
  volcano: 'region_forge',
  tundra: 'region_frost',
  abyssal_coast: 'region_coast',
  astral_citadel: 'region_astral',
  void_throne: 'region_void',
}

export const SLOT_ICON: Readonly<Record<ItemSlot, IconId>> = { weapon: 'slot_weapon', armor: 'slot_armor', tool: 'slot_tool' }

export const ENCHANT_ICON: Readonly<Record<Enchant, IconId>> = { fire: 'enchant_fire', ice: 'enchant_ice', lightning: 'enchant_lightning' }

/** `<img>` pixel art listo para la UI (clase `pix-icon`). */
export function iconImg(id: IconId, extraClass = ''): HTMLImageElement {
  const img = document.createElement('img')
  img.className = extraClass ? `pix-icon ${extraClass}` : 'pix-icon'
  img.src = iconUrl(id)
  img.alt = ''
  img.draggable = false
  return img
}
