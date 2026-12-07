import type { BuildingId } from '../../game/bastion/BastionSystem'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { toonPass } from '../backgrounds/toonPass'

/**
 * Pixel art procedural del Bastión (respaldo si no hay PNG). Resolución nativa: 1 unidad = 1 píxel
 * del sprite; el renderer lo escala x2. Solo se dibuja al cambiar el nivel de un edificio.
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface BuildingArt {
  canvas: HTMLCanvasElement
  /** Ventanas que se iluminan en dorado al atardecer y de noche. */
  windows: Rect[]
}

/** Tamaño nativo de cada estructura (ancho x alto); el borde inferior apoya en el suelo. */
export const BUILDING_SIZE: Readonly<Record<BuildingId, { w: number; h: number }>> = {
  smithy: { w: 44, h: 34 },
  courtyard: { w: 72, h: 26 },
  tavern: { w: 52, h: 42 },
  arcane_tower: { w: 24, h: 58 },
}

/** Puntos dinámicos (nativos, relativos a la esquina superior izquierda del arte). */
export const ART_POINTS = {
  smithyForge: { x: 15, y: 24, w: 10, h: 6 },
  towerCrystal: { x: 12, y: 13 },
  tavernLantern: { x: 47, y: 24 },
  courtyardFire: { x: 36 },
  courtyardBanners: [8, 68] as const,
  /** Poste con travesaño: los escudos cuelgan en `x - 9 + i * 7`. */
  shieldPole: { x: 52, top: 6 },
} as const

const C = {
  outline: '#1f2937',
  stoneD: '#4b5563',
  stone: '#6b7280',
  stoneL: '#9ca3af',
  woodD: '#5b3414',
  wood: '#92400e',
  woodL: '#b45309',
  slate: '#334155',
  slateL: '#475569',
  roof: '#7f1d1d',
  roofL: '#991b1b',
  window: '#1e293b',
  gold: '#facc15',
  goldD: '#a16207',
  iron: '#374151',
  ironL: '#6b7280',
  red: '#b91c1c',
  blue: '#1d4ed8',
  violet: '#6d28d9',
  green: '#3f6212',
  moss: '#4d7c0f',
} as const

type Ctx = CanvasRenderingContext2D

function r(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

/** Muro de piedra con hiladas de ladrillo. */
function stoneWall(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  r(ctx, x, y, w, h, C.stone)
  for (let row = 0; row < h; row += 3) {
    r(ctx, x, y + row, w, 1, C.stoneD)
    const off = (row / 3) % 2 === 0 ? 0 : 3
    for (let col = off; col < w; col += 6) r(ctx, x + col, y + row, 1, 3, C.stoneD)
  }
  r(ctx, x, y, w, 1, C.stoneL)
  outlineRect(ctx, x, y, w, h)
}

function plankWall(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  r(ctx, x, y, w, h, C.wood)
  for (let col = 0; col < w; col += 4) r(ctx, x + col, y, 1, h, C.woodD)
  r(ctx, x, y, w, 1, C.woodL)
  outlineRect(ctx, x, y, w, h)
}

function outlineRect(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  r(ctx, x - 1, y, 1, h, C.outline)
  r(ctx, x + w, y, 1, h, C.outline)
}

/** Tejado a dos aguas (triángulo escalonado). */
function gableRoof(ctx: Ctx, cx: number, top: number, halfW: number, h: number, color: string, light: string): void {
  for (let i = 0; i < h; i++) {
    const half = Math.round((halfW * (i + 1)) / h)
    r(ctx, cx - half, top + i, half * 2, 1, i % 2 === 0 ? color : light)
    r(ctx, cx - half - 1, top + i, 1, 1, C.outline)
    r(ctx, cx + half, top + i, 1, 1, C.outline)
  }
}

function rubble(ctx: Ctx, x: number, bottom: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const w = 2 + ((i * 7) % 3)
    const px = x + ((i * 11) % 30)
    r(ctx, px, bottom - 2 - (i % 2), w, 2 + (i % 2), i % 3 === 0 ? C.stoneL : C.stoneD)
  }
}

function windowAt(ctx: Ctx, list: Rect[], x: number, y: number, w: number, h: number): void {
  r(ctx, x - 1, y - 1, w + 2, h + 2, C.woodD)
  r(ctx, x, y, w, h, C.window)
  list.push({ x, y, w, h })
}

function door(ctx: Ctx, x: number, y: number, w: number, h: number): void {
  r(ctx, x, y, w, h, C.woodD)
  r(ctx, x + 1, y + 1, w - 2, h - 1, C.wood)
  r(ctx, x + Math.floor(w / 2), y + 1, 1, h - 1, C.woodD)
  r(ctx, x + w - 2, y + Math.floor(h / 2), 1, 1, C.gold)
}

function anvil(ctx: Ctx, x: number, bottom: number, broken: boolean): void {
  r(ctx, x, bottom - 8, 10, 3, C.iron)
  r(ctx, x + 1, bottom - 8, 8, 1, C.ironL)
  r(ctx, x + 3, bottom - 5, 4, 3, C.iron)
  r(ctx, x + 1, bottom - 2, 8, 2, C.iron)
  if (broken) {
    ctx.clearRect(x + 7, bottom - 8, 3, 3)
    r(ctx, x + 11, bottom - 2, 3, 2, C.iron)
  }
}

// ---------- Edificios ----------

function smithy(ctx: Ctx, lv: number, win: Rect[]): void {
  const { w, h } = BUILDING_SIZE.smithy
  const b = h
  if (lv === 0) {
    rubble(ctx, 6, b, 9)
    anvil(ctx, 17, b, true)
    // Viga caída.
    for (let i = 0; i < 14; i++) r(ctx, 4 + i, b - 3 - Math.floor(i / 3), 2, 1, C.woodD)
    return
  }
  if (lv === 1) {
    // Cobertizo de madera con el yunque reparado.
    r(ctx, 6, b - 20, 2, 20, C.woodD)
    r(ctx, w - 8, b - 22, 2, 22, C.woodD)
    for (let i = 0; i < 4; i++) r(ctx, 4, b - 24 + i, w - 8, 1, i % 2 === 0 ? C.wood : C.woodL)
    anvil(ctx, 17, b, false)
    r(ctx, 31, b - 8, 6, 8, C.wood) // barril
    r(ctx, 31, b - 6, 6, 1, C.iron)
    r(ctx, 31, b - 3, 6, 1, C.iron)
    return
  }
  // Nv.2-3: forja de piedra con chimenea.
  stoneWall(ctx, 6, b - 20, 32, 20)
  gableRoof(ctx, 22, b - 26, 19, 6, C.slate, C.slateL)
  // Chimenea (debe coincidir con BASTION_ANCHORS.chimneyDx / chimneyTop).
  stoneWall(ctx, 28, 3, 6, b - 23)
  r(ctx, 27, 3, 8, 1, C.stoneD) // centro x=31 → (31-22)*2 = 18 px
  // Boca de la forja (el fuego se anima en el renderer).
  const f = ART_POINTS.smithyForge
  r(ctx, f.x - 1, f.y - 1, f.w + 2, f.h + 1, C.outline)
  r(ctx, f.x, f.y, f.w, f.h, '#451a03')
  anvil(ctx, 26, b, false)
  if (lv >= 3) {
    // Cartel con espada, estandarte y armero.
    r(ctx, 7, b - 30, 1, 12, C.woodD)
    r(ctx, 8, b - 30, 5, 7, C.red)
    r(ctx, 9, b - 28, 3, 1, C.gold)
    r(ctx, 1, b - 10, 4, 10, C.woodD)
    r(ctx, 2, b - 14, 1, 6, C.stoneL)
    r(ctx, 4, b - 13, 1, 5, C.stoneL)
    r(ctx, 6, b - 21, 32, 1, C.goldD)
    windowAt(ctx, win, 10, b - 15, 3, 3)
  }
}

function tavern(ctx: Ctx, lv: number, win: Rect[]): void {
  const { w, h } = BUILDING_SIZE.tavern
  const b = h
  if (lv === 0) {
    stoneWall(ctx, 4, b - 14, 6, 14)
    stoneWall(ctx, 10, b - 8, 4, 8)
    stoneWall(ctx, 38, b - 11, 8, 11)
    rubble(ctx, 14, b, 10)
    r(ctx, 26, b - 12, 1, 12, C.woodD) // poste del cartel roto
    r(ctx, 27, b - 12, 4, 1, C.woodD)
    r(ctx, 28, b - 11, 3, 2, C.wood)
    return
  }
  if (lv === 1) {
    plankWall(ctx, 8, b - 18, 36, 18)
    gableRoof(ctx, 26, b - 26, 21, 8, C.woodD, C.wood)
    door(ctx, 22, b - 11, 7, 11)
    windowAt(ctx, win, 34, b - 13, 5, 4)
    return
  }
  // Nv.2-3: posada de dos plantas.
  stoneWall(ctx, 5, b - 16, 42, 16)
  plankWall(ctx, 6, b - 28, 40, 12)
  // Entramado de vigas.
  for (let x = 6; x < 46; x += 8) r(ctx, x, b - 28, 1, 12, C.woodD)
  r(ctx, 6, b - 22, 40, 1, C.woodD)
  gableRoof(ctx, 26, b - 40, 24, 12, C.roof, C.roofL)
  door(ctx, 22, b - 11, 8, 11)
  windowAt(ctx, win, 10, b - 12, 5, 4)
  windowAt(ctx, win, 37, b - 12, 5, 4)
  windowAt(ctx, win, 12, b - 26, 4, 3)
  windowAt(ctx, win, 36, b - 26, 4, 3)
  // Cartel colgante con jarra.
  r(ctx, 31, b - 16, 6, 1, C.woodD)
  r(ctx, 32, b - 15, 4, 4, C.woodL)
  r(ctx, 33, b - 14, 2, 2, C.gold)
  if (lv >= 3) {
    stoneWall(ctx, 38, b - 42, 4, 8) // chimenea
    windowAt(ctx, win, 24, b - 26, 4, 3)
    // Jardineras.
    r(ctx, 9, b - 7, 7, 2, C.woodD)
    r(ctx, 9, b - 8, 7, 1, C.moss)
    r(ctx, 10, b - 9, 1, 1, C.red)
    r(ctx, 13, b - 9, 1, 1, C.gold)
    // Brazo del farol (la luz se anima en el renderer).
    const l = ART_POINTS.tavernLantern
    r(ctx, w - 6, l.y - 3, 4, 1, C.iron)
    r(ctx, l.x - 1, l.y - 2, 3, 4, C.iron)
  }
}

function tower(ctx: Ctx, lv: number, win: Rect[]): void {
  const { h } = BUILDING_SIZE.arcane_tower
  const b = h
  if (lv === 0) {
    stoneWall(ctx, 5, b - 9, 14, 9)
    ctx.clearRect(14, b - 9, 5, 4)
    rubble(ctx, 0, b, 6)
    return
  }
  const crenel = (y: number): void => {
    for (let x = 4; x < 20; x += 4) r(ctx, x, y, 2, 3, C.stone)
    r(ctx, 4, y + 3, 16, 1, C.stoneD)
  }
  if (lv === 1) {
    stoneWall(ctx, 5, b - 26, 14, 26)
    crenel(b - 30)
    door(ctx, 9, b - 9, 6, 9)
    return
  }
  if (lv === 2) {
    stoneWall(ctx, 5, b - 44, 14, 44)
    crenel(b - 48)
    door(ctx, 9, b - 9, 6, 9)
    windowAt(ctx, win, 10, b - 24, 3, 5)
    windowAt(ctx, win, 10, b - 38, 3, 4)
    return
  }
  // Nv.3: torre alta con templete abierto donde levita el cristal.
  stoneWall(ctx, 5, 22, 14, b - 22)
  door(ctx, 9, b - 9, 6, 9)
  windowAt(ctx, win, 10, b - 24, 3, 5)
  r(ctx, 4, 21, 16, 1, C.stoneL)
  // Pilares del templete.
  r(ctx, 5, 9, 2, 12, C.stoneL)
  r(ctx, 17, 9, 2, 12, C.stoneL)
  // Tejado cónico violeta con remate dorado.
  gableRoof(ctx, 12, 1, 9, 8, C.violet, '#7c3aed')
  r(ctx, 11, 0, 2, 1, C.gold)
  r(ctx, 4, 21, 16, 1, C.goldD)
}

function courtyard(ctx: Ctx, lv: number): void {
  const { h } = BUILDING_SIZE.courtyard
  const b = h
  const fx = ART_POINTS.courtyardFire.x
  // Anillo de piedras de la fogata (siempre).
  for (let i = -4; i <= 4; i += 2) r(ctx, fx + i * 1.5 - 1, b - 2, 2, 2, i % 4 === 0 ? C.stoneL : C.stoneD)
  // Poste de los Escudos de Racha (los escudos se dibujan según la cantidad real).
  const p = ART_POINTS.shieldPole
  r(ctx, p.x, p.top, 2, b - p.top, C.woodD)
  r(ctx, p.x - 10, p.top, 22, 1, C.woodD)
  if (lv === 0) {
    rubble(ctx, 4, b, 5)
    return
  }
  // Bancos de tronco.
  r(ctx, fx - 22, b - 3, 10, 3, C.wood)
  r(ctx, fx - 22, b - 3, 10, 1, C.woodL)
  r(ctx, fx + 12, b - 3, 10, 3, C.wood)
  r(ctx, fx + 12, b - 3, 10, 1, C.woodL)
  if (lv >= 2) {
    // Mástiles de los estandartes (la tela ondea en el renderer).
    for (const x of ART_POINTS.courtyardBanners.slice(0, lv >= 3 ? 2 : 1)) {
      r(ctx, x, 0, 1, b, C.woodD)
      r(ctx, x - 1, 0, 3, 1, C.gold)
    }
  }
  if (lv >= 3) {
    // Empedrado de la plaza.
    for (let x = 14; x < 60; x += 5) r(ctx, x, b - 1, 4, 1, x % 2 === 0 ? C.stoneL : C.stone)
  }
}

/** Genera el arte nativo de una estructura en un nivel. */
export function generateBuilding(id: BuildingId, level: number): BuildingArt {
  const size = BUILDING_SIZE[id]
  const canvas = createCanvas(size.w, size.h)
  const ctx = ctx2d(canvas)
  const windows: Rect[] = []
  switch (id) {
    case 'smithy':
      smithy(ctx, level, windows)
      break
    case 'tavern':
      tavern(ctx, level, windows)
      break
    case 'arcane_tower':
      tower(ctx, level, windows)
      break
    case 'courtyard':
      courtyard(ctx, level)
      break
  }
  toonPass(canvas, 'mid')
  return { canvas, windows }
}

/** Baldosa del suelo del Bastión (16 x 6 nativo): tierra apisonada con adoquines. */
export function generateGroundTile(): HTMLCanvasElement {
  const canvas = createCanvas(16, 6)
  const ctx = ctx2d(canvas)
  r(ctx, 0, 0, 16, 6, '#57534e')
  r(ctx, 0, 0, 16, 1, C.moss)
  r(ctx, 0, 1, 16, 1, C.green)
  for (let x = 0; x < 16; x += 4) {
    r(ctx, x, 2, 3, 2, '#78716c')
    r(ctx, x + 2, 4, 3, 2, '#78716c')
  }
  r(ctx, 5, 3, 1, 1, '#a8a29e')
  r(ctx, 12, 5, 1, 1, '#a8a29e')
  return canvas
}

/** Escudo dorado de racha (6 x 7 nativo). */
export function drawStreakShield(ctx: Ctx, x: number, y: number, s: number): void {
  const rows = ['.oooo.', 'oggggo', 'oggygo', 'oggggo', 'oggggo', '.oggo.', '..oo..']
  const pal: Record<string, string> = { o: '#713f12', g: C.gold, y: '#fef9c3' }
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j] ?? ''
    for (let i = 0; i < row.length; i++) {
      const color = pal[row[i] ?? '.']
      if (!color) continue
      ctx.fillStyle = color
      ctx.fillRect(x + i * s, y + j * s, s, s)
    }
  }
}
