import { SKELETON_IDS, type SkeletonId } from '../game/sanctuary/Lab'
import { FESTIVAL_COLORS, type FestivalId, type StallId } from '../game/park/Sanctuary'
import { toonPass } from './backgrounds/toonPass'
import { skeletonMount } from './LabArt'
import { fill, ooval, orect, otri, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (L3·17–20) Arte del Santuario profundo, horneado UNA vez por estado (nunca por frame):
 * Museo de Esqueletos (gran salón neoclásico del Safari y fachada compacta del Parque clásico, con
 * los esqueletos restaurados tras sus ventanales), esqueletos montados sobre pedestal, tren del
 * monorraíl (día y noche), puestos de visitantes por nivel, banderines de festival y el escudo cálido
 * de la Cúpula de Refugio Climático.
 */

const STONE = '#e9dfc7'
const STONE_L = '#f8f2e2'
const STONE_D = '#cbb991'
const STONE_DD = '#9c8762'
const COPPER = '#4f9d86'
const COPPER_L = '#8fd3bf'
const COPPER_D = '#2f6b5a'
const BRONZE = '#7c4a1e'
const BRONZE_L = '#b07636'
const AMBER = '#f59e0b'
const AMBER_L = '#fde68a'
const AMBER_D = '#b45309'

// ------------------------------------------------------------------ esqueletos a escala

/** Recorta un lienzo a la caja de sus píxeles visibles. */
function cropAlpha(src: HTMLCanvasElement): HTMLCanvasElement {
  const g = ctx2d(src)
  const { width: w, height: h } = src
  const d = g.getImageData(0, 0, w, h).data
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((d[(y * w + x) * 4 + 3] ?? 0) < 40) continue
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (x1 < x0) return src
  const c = createCanvas(x1 - x0 + 1, y1 - y0 + 1)
  ctx2d(c).drawImage(src, x0, y0, c.width, c.height, 0, 0, c.width, c.height)
  return c
}

/**
 * Reduce con suavizado de alta calidad y luego umbraliza el alfa para conservar la silueta nítida del
 * pixel art (sin halos grises). Mantiene la proporción y cabe en `maxW`×`maxH`.
 */
export function shrink(src: HTMLCanvasElement, maxW: number, maxH: number): HTMLCanvasElement {
  const k = Math.min(maxW / src.width, maxH / src.height, 1)
  const w = Math.max(1, Math.round(src.width * k))
  const h = Math.max(1, Math.round(src.height * k))
  // Dos pasos para que las líneas finas (costillas, varillas) no desaparezcan.
  const mid = createCanvas(Math.max(w, Math.round(src.width * Math.sqrt(k))), Math.max(h, Math.round(src.height * Math.sqrt(k))))
  const mg = ctx2d(mid)
  mg.imageSmoothingEnabled = true
  mg.imageSmoothingQuality = 'high'
  mg.drawImage(src, 0, 0, mid.width, mid.height)
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = true
  g.imageSmoothingQuality = 'high'
  g.drawImage(mid, 0, 0, w, h)
  const img = g.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 3; i < d.length; i += 4) {
    const a = d[i] ?? 0
    if (a < 70) d[i] = 0
    else {
      // Recupera el brillo del hueso que el suavizado mezcló con el aire.
      const f = 255 / Math.max(a, 1)
      d[i - 3] = Math.min(255, Math.round((d[i - 3] ?? 0) * Math.min(f, 1.25)))
      d[i - 2] = Math.min(255, Math.round((d[i - 2] ?? 0) * Math.min(f, 1.25)))
      d[i - 1] = Math.min(255, Math.round((d[i - 1] ?? 0) * Math.min(f, 1.25)))
      d[i] = 255
    }
  }
  g.putImageData(img, 0, 0)
  return c
}

const smallBones = new Map<string, HTMLCanvasElement>()

/** Esqueleto completo reducido (caché por especie y tamaño). */
function skeletonSmall(id: SkeletonId, maxW: number, maxH: number, rods: boolean): HTMLCanvasElement {
  const key = `${id}:${maxW}:${maxH}:${rods ? 1 : 0}`
  let c = smallBones.get(key)
  if (!c) {
    c = shrink(cropAlpha(skeletonMount(id, rods)), maxW, maxH)
    smallBones.set(key, c)
  }
  return c
}

/** Silueta de un esqueleto en un color (sombra que lo despega del fondo cálido), cacheada. */
function boneShadow(sk: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const key = sk
  let c = shadows.get(key)
  if (!c) {
    c = createCanvas(sk.width, sk.height)
    const g = ctx2d(c)
    g.drawImage(sk, 0, 0)
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = color
    g.fillRect(0, 0, sk.width, sk.height)
    shadows.set(key, c)
  }
  return c
}
const shadows = new Map<HTMLCanvasElement, HTMLCanvasElement>()

/** Ventanal en arco con la sala iluminada y, si está restaurado, el esqueleto sobre su peana. */
function archWindow(g: Ctx2D, x: number, y: number, w: number, h: number, id: SkeletonId | null, plinth = 5): void {
  const r = Math.floor(w / 2)
  // Marco de piedra con dovelas y clave.
  orect(g, x - 2, y + r - 2, w + 4, h - r + 2, STONE_L)
  ooval(g, x + r, y + r, r + 2, r + 2, STONE_L, y + r)
  // Interior: sala iluminada (cálida) o en penumbra.
  const lit = id !== null
  // Fondo de sala cálido pero más oscuro abajo, para que los huesos claros destaquen.
  const top = lit ? '#ffe7a8' : '#6b5a44'
  const bot = lit ? '#8f5527' : '#3a2e22'
  for (let yy = 0; yy < h; yy++) {
    const t = yy / h
    const c = t < 0.28 ? top : t < 0.5 ? (lit ? '#e0a257' : '#54463a') : t < 0.75 ? (lit ? '#b8743a' : '#4a3c30') : bot
    if (yy < r) {
      const dy = r - yy
      const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)))
      fill(g, x + r - hw, y + yy, hw * 2, 1, c)
    } else fill(g, x, y + yy, w, 1, c)
  }
  // Foco del techo.
  if (lit) {
    g.globalAlpha = 0.16
    tri(g, x + r, y + 3, x + 2, y + h - 3, x + w - 2, y + h - 3, '#fffbeb')
    g.globalAlpha = 1
  }
  // Suelo de la sala y peana.
  fill(g, x, y + h - 4, w, 4, lit ? '#8a5a2b' : '#2b231b')
  if (id) {
    const sk = skeletonSmall(id, w - 4, h - Math.round(r * 0.4) - plinth - 1, false)
    const sx = x + Math.round((w - sk.width) / 2)
    const sy = y + h - plinth - sk.height
    if (plinth > 5) {
      // Peana alta de mármol (el esqueleto asoma por encima de la baranda del parque).
      orect(g, x + 5, y + h - plinth, w - 10, plinth - 3, STONE)
      fill(g, x + 6, y + h - plinth + 1, w - 12, 1, STONE_L)
      orect(g, x + r - 4, y + h - plinth + 3, 8, 3, BRONZE_L)
    } else fill(g, x + 4, y + h - 6, w - 8, 2, '#5c3a1c')
    // Contorno oscuro (sombra en las 4 direcciones) para leer bien los huesos claros.
    const sh = boneShadow(sk, '#3b2414')
    g.drawImage(sh, sx - 1, sy)
    g.drawImage(sh, sx + 1, sy)
    g.drawImage(sh, sx, sy - 1)
    g.drawImage(sh, sx, sy + 1)
    g.drawImage(sk, sx, sy)
  } else {
    // En restauración: bloque escayolado con arpillera y una lona.
    ooval(g, x + r, y + h - 9, Math.min(10, r - 3), 4, '#e7e2d5', y + h - 5)
    for (let k = -2; k <= 2; k++) fill(g, x + r + k * 3, y + h - 12, 1, 6, '#b9ab86')
    fill(g, x + 3, y + h - 5, w - 6, 1, '#4a3b2c')
  }
  // Parteluces y brillo del cristal.
  // Parteluces solo en la parte alta (no cruzan el esqueleto) y brillo del cristal.
  g.globalAlpha = 0.5
  fill(g, x + r, y + 1, 1, Math.max(2, Math.round(r * 0.55)), '#e7dcc6')
  if (!lit) fill(g, x, y + r + Math.floor((h - r) / 2), w, 1, '#e7dcc6')
  g.globalAlpha = 0.4
  for (let k = 0; k < 6; k++) px(g, x + 3 + k, y + r + 6 - k, '#ffffff')
  g.globalAlpha = 1
  // Clave dorada del arco.
  orect(g, x + r - 2, y - 4, 4, 4, AMBER)
}

/** Amonites en relieve (emblema del Museo). */
function ammonite(g: Ctx2D, cx: number, cy: number, r: number): void {
  ooval(g, cx, cy, r, r, AMBER)
  oval(g, cx, cy, Math.max(1, r - 2), Math.max(1, r - 2), AMBER_L)
  // Espiral: puntos que se cierran hacia el centro.
  for (let a = 0; a < Math.PI * 5; a += 0.35) {
    const rr = (r - 1) * (1 - a / (Math.PI * 5.4))
    px(g, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), AMBER_D)
  }
  // Costillas radiales del caparazón.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2
    px(g, Math.round(cx + Math.cos(a) * (r - 1)), Math.round(cy + Math.sin(a) * (r - 1)), BRONZE)
  }
}

/** Columna dórica con estrías, capitel y basa. */
function column(g: Ctx2D, x: number, top: number, bottom: number, w: number): void {
  orect(g, x - 2, top, w + 4, 3, STONE_L)
  orect(g, x - 1, top + 3, w + 2, 2, STONE)
  orect(g, x, top + 5, w, bottom - top - 8, STONE)
  for (let k = 1; k < w; k += 2) fill(g, x + k, top + 6, 1, bottom - top - 10, STONE_D)
  fill(g, x, top + 5, 1, bottom - top - 8, STONE_L)
  orect(g, x - 2, bottom - 3, w + 4, 3, STONE_L)
}

/** Sillares: llagas horizontales y juntas verticales al tresbolillo. */
function ashlar(g: Ctx2D, x: number, y: number, w: number, h: number): void {
  for (let yy = y + 6, row = 0; yy < y + h; yy += 6, row++) {
    fill(g, x, yy, w, 1, STONE_D)
    for (let xx = x + (row % 2 ? 6 : 0); xx < x + w; xx += 12) fill(g, xx, yy - 5, 1, 5, STONE_D)
  }
}

/** Estandarte vertical colgado con la silueta de un cráneo. */
function banner(g: Ctx2D, x: number, y: number, h: number): void {
  fill(g, x - 1, y - 2, 12, 2, BRONZE)
  orect(g, x, y, 10, h, '#b4232a')
  fill(g, x, y, 2, h, '#dc2626')
  otri(g, x, y + h, x + 5, y + h + 4, x + 10, y + h, '#b4232a')
  // Cráneo de terópodo dorado.
  oval(g, x + 5, y + h / 2, 3, 2, AMBER_L)
  fill(g, x + 6, y + h / 2 + 1, 3, 2, AMBER_L)
  px(g, x + 4, y + h / 2 - 1, '#7c1d1d')
  for (let k = 0; k < 3; k++) px(g, x + 6 + k, y + h / 2 + 3, '#fffbeb')
}

export const MUSEUM_W = 380
export const MUSEUM_H = 124

/**
 * Gran salón del Museo para la isla del Safari: rotonda con cúpula de cobre, pórtico de seis columnas
 * con frontón y amonites, alas de sillería con seis ventanales (uno por esqueleto restaurado; los que
 * faltan, en penumbra con el bloque escayolado), estandartes y escalinata.
 */
export function museumHallArt(complete: readonly boolean[]): HTMLCanvasElement {
  const c = createCanvas(MUSEUM_W, MUSEUM_H)
  const g = ctx2d(c)
  const B = MUSEUM_H
  const cx = Math.round(MUSEUM_W / 2)
  // Rotonda con cúpula detrás del pórtico.
  orect(g, cx - 38, B - 102, 76, 16, STONE)
  for (let k = -3; k <= 3; k++) fill(g, cx + k * 10 - 1, B - 100, 2, 12, STONE_D)
  fill(g, cx - 38, B - 102, 76, 2, STONE_L)
  ooval(g, cx, B - 102, 36, 18, COPPER, B - 102)
  for (let k = -3; k <= 3; k++) {
    const x = cx + k * 10
    const hgt = Math.round(18 * Math.sqrt(Math.max(0, 1 - (k * 10 / 36) ** 2)))
    fill(g, x, B - 102 - hgt, 1, hgt, COPPER_D)
  }
  oval(g, cx - 14, B - 112, 8, 3, COPPER_L)
  orect(g, cx - 4, B - 124 + 2, 8, 8, STONE_L)
  fill(g, cx - 3, B - 120, 2, 4, AMBER_L)
  fill(g, cx + 1, B - 120, 2, 4, AMBER_L)
  fill(g, cx - 1, B - 124, 2, 2, AMBER)
  // Alas.
  const wingW = 134
  for (const wx of [6, MUSEUM_W - 6 - wingW]) {
    orect(g, wx, B - 80, wingW, 66, STONE)
    ashlar(g, wx, B - 80, wingW, 66)
    // Cornisa con dentículos y balaustrada.
    orect(g, wx - 3, B - 86, wingW + 6, 6, STONE_L)
    for (let x = wx; x < wx + wingW; x += 4) fill(g, x, B - 81, 2, 2, STONE_DD)
    fill(g, wx - 2, B - 94, wingW + 4, 2, STONE_L)
    for (let x = wx + 2; x < wx + wingW - 2; x += 6) orect(g, x, B - 92, 2, 6, STONE)
    // Zócalo.
    orect(g, wx - 1, B - 20, wingW + 2, 6, STONE_D)
  }
  // Seis ventanales: tres por ala.
  for (let i = 0; i < SKELETON_IDS.length; i++) {
    const id = SKELETON_IDS[i] ?? 'trex'
    const left = i < 3
    const k = i % 3
    const wx = (left ? 6 : MUSEUM_W - 6 - wingW) + 10 + k * 42
    archWindow(g, wx, B - 72, 34, 46, complete[i] ? id : null)
  }
  // Estandartes en los extremos de las alas.
  banner(g, 10, B - 78, 22)
  banner(g, MUSEUM_W - 20, B - 78, 22)
  // Pórtico: escalinata, columnas, entablamento y frontón.
  const px0 = cx - 56
  const pw = 112
  for (let s = 0; s < 3; s++) orect(g, px0 - 12 + s * 5, B - 4 - s * 4, pw + 24 - s * 10, 4, s === 0 ? STONE_D : STONE)
  orect(g, px0, B - 74, pw, 62, '#d9cba8')
  // Puerta de bronce con montante de cristal ámbar.
  orect(g, cx - 14, B - 48, 28, 36, BRONZE)
  ooval(g, cx, B - 48, 14, 9, AMBER_L, B - 48)
  for (let k = -2; k <= 2; k++) fill(g, cx + k * 5, B - 56, 1, 8, BRONZE)
  fill(g, cx, B - 48, 1, 36, OUTLINE)
  for (const dx of [-11, 3]) {
    orect(g, cx + dx, B - 44, 8, 12, BRONZE_L)
    orect(g, cx + dx, B - 29, 8, 12, BRONZE_L)
  }
  fill(g, cx - 3, B - 30, 2, 2, AMBER)
  fill(g, cx + 2, B - 30, 2, 2, AMBER)
  // Seis columnas.
  for (let k = 0; k < 6; k++) {
    if (k === 2 || k === 3) continue
    column(g, px0 + 6 + k * 19, B - 74, B - 12, 8)
  }
  column(g, cx - 24, B - 74, B - 12, 8)
  column(g, cx + 16, B - 74, B - 12, 8)
  // Entablamento con friso de amonites.
  orect(g, px0 - 6, B - 84, pw + 12, 10, STONE_L)
  fill(g, px0 - 6, B - 77, pw + 12, 1, STONE_D)
  for (let x = px0; x < px0 + pw; x += 14) ammonite(g, x + 6, B - 80, 2)
  // Frontón.
  otri(g, px0 - 10, B - 84, cx, B - 104, px0 + pw + 10, B - 84, STONE_L)
  tri(g, px0 + 2, B - 86, cx, B - 100, px0 + pw - 2, B - 86, '#ddd0ae')
  ammonite(g, cx, B - 91, 6)
  for (const s of [-1, 1]) {
    stroke(g, cx + s * 10, B - 88, cx + s * 30, B - 87, 1, AMBER_D)
    stroke(g, cx + s * 12, B - 90, cx + s * 22, B - 89, 1, AMBER_D)
  }
  // Acróteras doradas.
  ooval(g, px0 - 8, B - 87, 2, 2, AMBER)
  ooval(g, px0 + pw + 8, B - 87, 2, 2, AMBER)
  ooval(g, cx, B - 106, 2, 2, AMBER)
  // Farolas a los pies de la escalinata.
  for (const lx of [px0 - 16, px0 + pw + 14]) {
    fill(g, lx, B - 26, 2, 22, '#1f2937')
    orect(g, lx - 2, B - 32, 6, 6, '#fef3c7')
    fill(g, lx - 3, B - 33, 8, 1, '#1f2937')
  }
  toonPass(c, 'mid')
  return c
}

export const MUSEUM_SMALL_W = 136
export const MUSEUM_SMALL_H = 66

/**
 * Fachada compacta del Museo para el horizonte del Parque clásico: pórtico de cuatro columnas,
 * cúpula, y dos ventanales que muestran los dos primeros esqueletos restaurados.
 */
export function museumFacadeArt(complete: readonly boolean[]): HTMLCanvasElement {
  const c = createCanvas(MUSEUM_SMALL_W, MUSEUM_SMALL_H)
  const g = ctx2d(c)
  const B = MUSEUM_SMALL_H
  const cx = MUSEUM_SMALL_W / 2
  // Cúpula.
  orect(g, cx - 20, B - 56, 40, 8, STONE)
  ooval(g, cx, B - 56, 18, 9, COPPER, B - 56)
  oval(g, cx - 7, B - 61, 4, 1, COPPER_L)
  orect(g, cx - 2, B - 66 + 1, 4, 4, STONE_L)
  // Alas.
  for (const wx of [2, MUSEUM_SMALL_W - 2 - 46]) {
    orect(g, wx, B - 44, 46, 42, STONE)
    ashlar(g, wx, B - 44, 46, 42)
    orect(g, wx - 2, B - 48, 50, 4, STONE_L)
  }
  const shown: SkeletonId[] = []
  for (let i = 0; i < SKELETON_IDS.length && shown.length < 2; i++) if (complete[i]) shown.push(SKELETON_IDS[i] ?? 'trex')
  archWindow(g, 6, B - 42, 38, 38, shown[0] ?? null, 17)
  archWindow(g, MUSEUM_SMALL_W - 44, B - 42, 38, 38, shown[1] ?? null, 17)
  // Pórtico.
  const px0 = cx - 22
  orect(g, px0, B - 44, 44, 42, '#d9cba8')
  orect(g, cx - 7, B - 24, 14, 22, BRONZE)
  ooval(g, cx, B - 24, 7, 5, AMBER_L, B - 24)
  fill(g, cx, B - 24, 1, 22, OUTLINE)
  for (let k = 0; k < 4; k++) column(g, px0 + 2 + k * 12 - (k > 1 ? 2 : 0), B - 44, B - 2, 5)
  orect(g, px0 - 4, B - 50, 52, 6, STONE_L)
  otri(g, px0 - 6, B - 50, cx, B - 62, px0 + 50, B - 50, STONE_L)
  ammonite(g, cx, B - 54, 3)
  for (let s = 0; s < 2; s++) orect(g, px0 - 6 + s * 3, B - 2 - s * 0, 56 - s * 6, 2, STONE_D)
  banner(g, 1, B - 40, 14)
  banner(g, MUSEUM_SMALL_W - 11, B - 40, 14)
  toonPass(c, 'mid')
  return c
}

export const MOUNT_W = 132
export const MOUNT_H = 74

/**
 * Esqueleto montado al aire libre sobre su pedestal de piedra con placa de bronce (paradas del
 * Museo en el Safari). Sin esqueleto: bloque escayolado entre postes con cordón («en restauración»).
 */
export function museumMountArt(id: SkeletonId | null): HTMLCanvasElement {
  const c = createCanvas(MOUNT_W, MOUNT_H)
  const g = ctx2d(c)
  const B = MOUNT_H
  // Pedestal escalonado.
  orect(g, 4, B - 8, MOUNT_W - 8, 8, STONE_D)
  orect(g, 10, B - 16, MOUNT_W - 20, 8, STONE)
  fill(g, 10, B - 16, MOUNT_W - 20, 2, STONE_L)
  orect(g, MOUNT_W / 2 - 14, B - 14, 28, 5, BRONZE_L)
  for (let k = 0; k < 6; k++) fill(g, MOUNT_W / 2 - 11 + k * 4, B - 12, 3, 1, BRONZE)
  if (id) {
    const sk = skeletonSmall(id, MOUNT_W - 14, B - 20, true)
    g.drawImage(sk, Math.round((MOUNT_W - sk.width) / 2), B - 16 - sk.height)
  } else {
    ooval(g, MOUNT_W / 2, B - 26, 24, 10, '#ece7da', B - 16)
    for (let k = -4; k <= 4; k++) fill(g, MOUNT_W / 2 + k * 5, B - 34, 1, 16, '#b9ab86')
    fill(g, MOUNT_W / 2 - 22, B - 26, 44, 1, '#b9ab86')
    for (const sx of [16, MOUNT_W - 18]) {
      orect(g, sx, B - 34, 2, 18, '#a16207')
      ooval(g, sx + 1, B - 35, 2, 2, AMBER)
    }
    for (let x = 18; x < MOUNT_W - 18; x += 2) px(g, x, B - 30 + Math.round(Math.sin(((x - 18) / (MOUNT_W - 36)) * Math.PI) * 4), '#b91c1c')
  }
  toonPass(c, 'mid')
  return c
}

// ------------------------------------------------------------------ monorraíl

export const TRAIN_W = 74
export const TRAIN_H = 14

/** Tren del monorraíl (morro hacia la derecha): dos coches aerodinámicos con franja ámbar. */
export function trainArt(night: boolean): HTMLCanvasElement {
  const c = createCanvas(TRAIN_W, TRAIN_H + 2)
  const g = ctx2d(c)
  const body = night ? '#9aa7b8' : '#f1f5f9'
  const shade = night ? '#64748b' : '#cbd5e1'
  const glass = night ? '#fde68a' : '#7dd3fc'
  // Coche trasero y delantero (el delantero con morro redondeado).
  orect(g, 1, 2, 34, 9, body)
  orect(g, 37, 2, 30, 9, body)
  ooval(g, 66, 6, 6, 4, body)
  fill(g, 37, 2, 34, 9, body)
  // Techo y franja.
  fill(g, 1, 2, 70, 1, night ? '#cbd5e1' : '#ffffff')
  fill(g, 1, 8, 72, 2, AMBER)
  fill(g, 1, 10, 70, 1, shade)
  // Ventanillas.
  for (let x = 4; x < 32; x += 6) fill(g, x, 4, 4, 3, glass)
  for (let x = 40; x < 62; x += 6) fill(g, x, 4, 4, 3, glass)
  fill(g, 64, 4, 6, 3, night ? '#fef3c7' : '#0ea5e9')
  // Fuelle entre coches y bogies que abrazan la viga.
  fill(g, 35, 4, 2, 6, '#475569')
  for (const bx of [8, 26, 44, 60]) orect(g, bx, 11, 5, 3, '#334155')
  // Faro.
  fill(g, 72, 7, 1, 1, night ? '#ffffff' : '#fef9c3')
  toonPass(c, 'far')
  return c
}

/** Marcador dorado del Tour VIP (estrella con cinta), dos fotogramas. */
export function tourMarkerArt(frame: number): HTMLCanvasElement {
  const c = createCanvas(15, 15)
  const g = ctx2d(c)
  const s = frame === 0 ? 6 : 7
  otri(g, 7 - s, 6, 7, 6 - s, 7 + s, 6, AMBER_L)
  otri(g, 7 - s, 6, 7, 6 + s, 7 + s, 6, AMBER)
  fill(g, 6, 5, 3, 3, '#fffbeb')
  return c
}

// ------------------------------------------------------------------ puestos de visitantes

export const STALL_W = 60
export const STALL_H = 38

/** Puesto de visitantes por nivel (1–5): más mesas, luces, pizarra y estrella dorada. */
export function stallArt(kind: StallId, level: number): HTMLCanvasElement {
  const c = createCanvas(STALL_W, STALL_H)
  const g = ctx2d(c)
  const B = STALL_H
  const cafe = kind === 'cafe'
  const stripeA = cafe ? '#dc2626' : '#15803d'
  const stripeB = '#fff7ed'
  const x0 = 12
  const w = 34
  // Mostrador de madera y estructura.
  orect(g, x0, B - 16, w, 15, '#a16207')
  fill(g, x0, B - 16, w, 2, '#ca8a04')
  for (let x = x0 + 5; x < x0 + w; x += 6) fill(g, x, B - 13, 1, 11, '#854d0e')
  orect(g, x0 + 1, B - 30, 2, 14, '#78350f')
  orect(g, x0 + w - 3, B - 30, 2, 14, '#78350f')
  // Toldo a rayas con festón.
  fill(g, x0 - 3, B - 33, w + 6, 6, OUTLINE)
  for (let i = 0; i < w + 4; i += 4) fill(g, x0 - 2 + i, B - 32, 4, 4, (i / 4) % 2 ? stripeB : stripeA)
  for (let i = 0; i < w + 4; i += 4) {
    oval(g, x0 + i, B - 28, 2, 1, OUTLINE, B - 27)
    oval(g, x0 + i, B - 28, 1, 1, (i / 4) % 2 ? stripeB : stripeA, B - 28)
  }
  // Letrero con el icono del puesto.
  orect(g, x0 + w / 2 - 7, B - 38 + 1, 14, 5, '#fef3c7')
  if (cafe) {
    fill(g, x0 + w / 2 - 3, B - 36, 5, 3, '#7c2d12')
    fill(g, x0 + w / 2 + 2, B - 35, 1, 1, '#7c2d12')
  } else ammonite(g, x0 + w / 2, B - 35, 1)
  // Género sobre el mostrador.
  if (cafe) {
    for (let k = 0; k < 4; k++) {
      orect(g, x0 + 4 + k * 7, B - 20, 3, 3, '#f8fafc')
      fill(g, x0 + 5 + k * 7, B - 23, 1, 2, '#e2e8f0')
    }
    orect(g, x0 + w - 8, B - 22, 5, 5, '#a8a29e')
  } else {
    for (let k = 0; k < 4; k++) ooval(g, x0 + 5 + k * 7, B - 19, 2, 2, k % 2 ? AMBER : '#fbbf24')
    oval(g, x0 + w - 6, B - 19, 3, 2, '#eee3c8')
    px(g, x0 + w - 7, B - 20, '#2a1f17')
  }
  // Nv. 2: mesa con sombrilla (café) o vitrina de cristal (fósiles).
  if (level >= 2) {
    if (cafe) {
      fill(g, 53, B - 22, 1, 20, '#475569')
      ooval(g, 53, B - 22, 7, 3, '#f97316', B - 22)
      orect(g, 49, B - 8, 9, 2, '#78350f')
      fill(g, 50, B - 6, 1, 5, '#78350f')
      fill(g, 56, B - 6, 1, 5, '#78350f')
    } else {
      orect(g, 48, B - 14, 10, 13, '#bae6fd')
      fill(g, 49, B - 9, 8, 1, '#64748b')
      ooval(g, 53, B - 11, 1, 1, AMBER)
      fill(g, 49, B - 13, 2, 3, '#ffffff')
    }
  }
  // Nv. 3: guirnalda de bombillas bajo el toldo.
  if (level >= 3) for (let i = 0; i < w + 2; i += 5) fill(g, x0 - 1 + i, B - 26 + (i % 10 ? 1 : 0), 2, 2, '#fde047')
  // Nv. 4: pizarra de caballete (café) o peluche de dinosaurio en el techo (fósiles).
  if (level >= 4) {
    if (cafe) {
      otri(g, 2, B - 1, 6, B - 16, 10, B - 1, '#1f2937')
      fill(g, 4, B - 11, 4, 1, '#f8fafc')
      fill(g, 4, B - 8, 3, 1, '#fde68a')
    } else {
      ooval(g, 6, B - 6, 5, 4, '#4ade80')
      ooval(g, 9, B - 10, 3, 3, '#4ade80')
      px(g, 10, B - 11, OUTLINE)
      for (let k = 0; k < 3; k++) px(g, 3 + k * 2, B - 10 - (k % 2), '#16a34a')
    }
  }
  // Nv. 5: estrella dorada y macetas.
  if (level >= 5) {
    otri(g, x0 + w / 2 - 4, B - 37, x0 + w / 2, B - 42 + 4, x0 + w / 2 + 4, B - 37, AMBER_L)
    for (const mx of [x0 - 6, x0 + w + 2]) {
      orect(g, mx, B - 5, 4, 4, '#b45309')
      ooval(g, mx + 2, B - 7, 3, 2, '#22c55e')
    }
  }
  toonPass(c, 'mid')
  return c
}

// ------------------------------------------------------------------ festival y cúpula

/**
 * Banderines del festival entre `x0` y `x1` colgando de una cuerda en catenaria a la altura `y`
 * (se hornean en la capa delantera del Parque).
 */
export function bunting(g: Ctx2D, x0: number, x1: number, y: number, fest: FestivalId, span = 48): void {
  const [a, b, accent] = FESTIVAL_COLORS[fest]
  for (let s = x0; s < x1; s += span) {
    const e = Math.min(x1, s + span)
    const len = e - s
    for (let x = s; x < e; x++) {
      const t = (x - s) / len
      px(g, x, Math.round(y + Math.sin(t * Math.PI) * 5), '#3b2414')
    }
    for (let k = 0, x = s + 4; x < e - 4; x += 7, k++) {
      const t = (x - s) / len
      const yy = Math.round(y + Math.sin(t * Math.PI) * 5) + 1
      const c = k % 3 === 2 ? accent : k % 2 ? b : a
      tri(g, x - 2, yy, x + 2, yy, x, yy + 5, c)
      px(g, x - 1, yy, '#ffffff')
    }
    // Poste con gallardete en cada apoyo.
    fill(g, s - 1, y - 10, 2, 12, '#78350f')
    tri(g, s + 1, y - 10, s + 1, y - 5, s + 7, y - 8, a)
  }
}

/** Escudo cálido de la Cúpula (semielipse translúcida con retícula hexagonal), horneado por tamaño. */
export function domeShieldArt(w: number, h: number): HTMLCanvasElement {
  const c = createCanvas(Math.max(2, w), Math.max(2, h))
  const g = ctx2d(c)
  const cx = w / 2
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - t * t))
    g.globalAlpha = 0.2 + 0.16 * (1 - t)
    fill(g, Math.round(cx - half), y, Math.round(half * 2), 1, '#fdba74')
  }
  // Retícula: paralelos y meridianos suaves, y borde brillante.
  g.globalAlpha = 0.55
  for (const f of [0.35, 0.65, 0.88]) {
    const y = Math.round(h * (1 - f))
    const half = (w / 2) * Math.sqrt(Math.max(0, 1 - f * f))
    for (let x = Math.round(cx - half); x < cx + half; x += 3) px(g, x, y, '#fed7aa')
  }
  for (let k = -4; k <= 4; k++) {
    for (let y = 0; y < h; y += 3) {
      const t = 1 - y / h
      const half = (w / 2) * Math.sqrt(Math.max(0, 1 - t * t))
      px(g, Math.round(cx + half * (k / 5)), y, '#fed7aa')
    }
  }
  // Borde: halo exterior de 3 px y filo brillante.
  for (let k = 0; k < 3; k++) {
    g.globalAlpha = 0.5 - k * 0.15
    for (let a = 0; a <= Math.PI; a += 0.004) px(g, Math.round(cx + Math.cos(a) * (w / 2 - 1 - k)), Math.round(h - Math.sin(a) * (h - 1 - k)), k === 0 ? '#fff7ed' : '#fb923c')
  }
  g.globalAlpha = 1
  for (let a = 0; a <= Math.PI; a += 0.004) px(g, Math.round(cx + Math.cos(a) * (w / 2 - 2)), Math.round(h - Math.sin(a) * (h - 2)), '#fdba74')
  g.globalAlpha = 1
  return c
}

/** Emisor de la Cúpula: mástil con farol cálido (se dibuja en las islas y entre recintos). */
export function domeLampArt(): HTMLCanvasElement {
  const c = createCanvas(12, 34)
  const g = ctx2d(c)
  orect(g, 5, 8, 2, 25, '#334155')
  orect(g, 2, 31, 8, 2, '#475569')
  orect(g, 2, 2, 8, 7, '#fdba74')
  fill(g, 3, 3, 2, 5, '#fff7ed')
  fill(g, 1, 1, 10, 1, '#1f2937')
  fill(g, 4, 0, 4, 1, '#1f2937')
  return c
}

/** Una esquina del visor (dos barras de 2 px). */
function corner(ctx: Ctx2D, x: number, y: number, dx: 1 | -1, dy: 1 | -1, len: number, c: string): void {
  fill(ctx, dx === 1 ? x : x - len + 2, y, len, 2, c)
  fill(ctx, x, dy === 1 ? y : y - len + 2, 2, len, c)
}

function cornerInk(ctx: Ctx2D, x: number, y: number, dx: 1 | -1, dy: 1 | -1, len: number): void {
  corner(ctx, x + dx, y + dy, dx, dy, len, OUTLINE)
  corner(ctx, x, y, dx, dy, len, '#fef3c7')
}

/** Esquinas del visor panorámico con contorno (por frame: solo fillRect, sin asignar memoria). */
export function viewfinder(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, len: number): void {
  cornerInk(ctx, x0, y0, 1, 1, len)
  cornerInk(ctx, x1, y0, -1, 1, len)
  cornerInk(ctx, x0, y1, 1, -1, len)
  cornerInk(ctx, x1, y1, -1, -1, len)
}
