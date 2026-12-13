import type { Diet } from '../../game/speciesCatalog'
import { fill, oval, ooval, orect } from './hdDraw'
import { createCanvas, ctx2d } from './pixelArt'
import { OUTLINE, type BakedSheet } from './sheet'

/*
 * Arte horneado (una sola vez) de los edificios del parque-safari: cúpula del aviario (capa trasera
 * y capa delantera de malla), edificio del laboratorio, cápsulas de incubación, huevos por dieta,
 * monitores de especie y cobertizo de la despensa. Nada de esto se crea por frame.
 */

type C2 = CanvasRenderingContext2D

// ---------------------------------------------------------------------------------------------
// Aviario: gran cúpula geodésica de malla (ancho AVIARY_W, alto AVIARY_H, base en AVIARY_H - 2).
// ---------------------------------------------------------------------------------------------
export const AVIARY_W = 500
export const AVIARY_H = 122
const AV_CX = AVIARY_W / 2
const AV_R = AVIARY_W / 2 - 6
const AV_BASE = AVIARY_H - 2
const AV_DOME = 106

/** Altura de la cúpula sobre la base en la columna x (0 fuera). */
function domeH(x: number): number {
  const d = (x - AV_CX) / AV_R
  return Math.abs(d) >= 1 ? 0 : AV_DOME * Math.sqrt(1 - d * d)
}

/** Media anchura de la cúpula a la altura h sobre la base. */
function domeW(h: number): number {
  const k = h / AV_DOME
  return k >= 1 ? 0 : AV_R * Math.sqrt(1 - k * k)
}

/** Meridiano k/4 de la cúpula, trazado de la base a la cima sin huecos. */
function meridian(g: C2, k: number, w: number, c: string): void {
  let px = -1
  for (let h = 0; h <= AV_DOME; h++) {
    const x = Math.round(AV_CX + (k / 4) * domeW(h))
    const y = AV_BASE - h
    if (px >= 0 && Math.abs(x - px) > 1) {
      const a = Math.min(x, px)
      fill(g, a, y, Math.abs(x - px) + w, w, c)
    } else fill(g, x - (w >> 1), y, w, 1, c)
    px = x
  }
}

/** Anillo de latitud (h relativo 0..1); la parte delantera cuelga un poco: perspectiva. */
function ring(g: C2, rel: number, w: number, c: string, front: boolean): void {
  const h = rel * AV_DOME
  const half = domeW(h)
  const y0 = AV_BASE - h
  for (let x = Math.ceil(AV_CX - half); x <= AV_CX + half; x++) {
    const t = (x - AV_CX) / half
    const sag = Math.round((front ? 5 : -5) * (1 - rel) * Math.sqrt(Math.max(0, 1 - t * t)))
    fill(g, x, Math.round(y0 + sag), 1, w, c)
  }
}

function tree(g: C2, x: number, base: number, h: number, leaf: string, dark: string): void {
  fill(g, x - 3, base - h, 6, h, OUTLINE)
  fill(g, x - 2, base - h, 4, h, '#7c5a3a')
  fill(g, x - 2, base - h, 1, h, '#9a7550')
  // Rama-percha.
  fill(g, x - 22, base - h + 18, 44, 4, OUTLINE)
  fill(g, x - 21, base - h + 19, 42, 2, '#8b6a43')
  ooval(g, x, base - h - 4, 22, 14, dark)
  oval(g, x - 8, base - h - 2, 12, 9, leaf)
  oval(g, x + 9, base - h - 6, 11, 8, leaf)
  oval(g, x - 4, base - h - 12, 9, 6, '#86c25a')
  fill(g, x - 10, base - h - 14, 3, 2, '#b7e08a')
}

/** Capa trasera: interior sombreado, costillas del fondo, árboles, estanque y nido. */
export function aviaryBackArt(): HTMLCanvasElement {
  const c = createCanvas(AVIARY_W, AVIARY_H)
  const g = ctx2d(c)
  // Interior: un velo verdoso dentro de la cúpula.
  for (let x = 0; x < AVIARY_W; x++) {
    const h = Math.floor(domeH(x))
    if (h > 0) fill(g, x, AV_BASE - h, 1, h, 'rgba(176,222,196,0.28)')
  }
  // Costillas del fondo (más finas y oscuras).
  for (let k = -3; k <= 3; k += 2) meridian(g, k, 1, 'rgba(47,74,58,0.55)')
  ring(g, 0.35, 1, 'rgba(47,74,58,0.5)', false)
  ring(g, 0.7, 1, 'rgba(47,74,58,0.5)', false)
  // Vegetación interior.
  tree(g, 92, AV_BASE, 58, '#4d9a3a', '#2f6a1a')
  tree(g, 410, AV_BASE, 66, '#55a540', '#2f6a1a')
  // Estanque.
  ooval(g, 300, AV_BASE - 3, 34, 5, '#38bdf8')
  fill(g, 280, AV_BASE - 5, 14, 1, '#bae6fd')
  // Nido con huevos sobre un tocón.
  fill(g, 196, AV_BASE - 14, 14, 14, OUTLINE)
  fill(g, 197, AV_BASE - 13, 12, 13, '#7c5a3a')
  ooval(g, 203, AV_BASE - 16, 13, 4, '#a07a44')
  oval(g, 199, AV_BASE - 19, 3, 3, '#fef3c7')
  oval(g, 206, AV_BASE - 19, 3, 3, '#e0f2fe')
  // Comedero colgante del anillo superior.
  fill(g, 250, AV_BASE - 74, 1, 22, '#64748b')
  orect(g, 243, AV_BASE - 53, 15, 7, '#d97706')
  fill(g, 245, AV_BASE - 55, 11, 2, '#fbbf24')
  // Perchas en T y columpio.
  for (const px of [150, 352]) {
    fill(g, px - 1, AV_BASE - 40, 3, 40, OUTLINE)
    fill(g, px, AV_BASE - 40, 1, 40, '#8b6a43')
    fill(g, px - 12, AV_BASE - 42, 25, 3, OUTLINE)
    fill(g, px - 11, AV_BASE - 41, 23, 1, '#a07a44')
  }
  fill(g, 318, AV_BASE - 84, 1, 26, '#64748b')
  fill(g, 334, AV_BASE - 84, 1, 26, '#64748b')
  fill(g, 316, AV_BASE - 58, 21, 3, '#8b6a43')
  // Arbustos con flores.
  for (const [bx, col] of [[40, '#f472b6'], [128, '#facc15'], [232, '#f87171'], [378, '#c084fc'], [460, '#fb923c']] as const) {
    ooval(g, bx, AV_BASE - 5, 12, 6, '#3f8a2a')
    oval(g, bx - 3, AV_BASE - 7, 6, 3, '#5fae44')
    for (const [ox, oy] of [[-6, -6], [2, -9], [7, -5], [-1, -3]] as const) fill(g, bx + ox, AV_BASE + oy, 2, 2, col)
  }
  // Hierba.
  for (let x = 30; x < AVIARY_W - 30; x += 11) fill(g, x, AV_BASE - 3, 2, 3, x % 3 === 0 ? '#3f8a2a' : '#5fae44')
  return c
}

/** Capa delantera: malla en rombos, costillas, anillos, remate, zócalo de piedra y puerta. */
export function aviaryFrontArt(): HTMLCanvasElement {
  const c = createCanvas(AVIARY_W, AVIARY_H)
  const g = ctx2d(c)
  // Malla en rombos.
  for (let x = 0; x < AVIARY_W; x++) {
    const h = Math.floor(domeH(x))
    for (let y = AV_BASE - h + 1; y < AV_BASE - 6; y++) {
      if ((x + y) % 7 === 0 || (x - y + 700) % 7 === 0) fill(g, x, y, 1, 1, 'rgba(226,240,232,0.42)')
    }
  }
  // Costillas delanteras con brillo.
  for (let k = -2; k <= 2; k += 2) {
    meridian(g, k, 3, '#2f4a3a')
    meridian(g, k, 1, '#7fa894')
  }
  ring(g, 0.35, 3, '#2f4a3a', true)
  ring(g, 0.35, 1, '#7fa894', true)
  ring(g, 0.7, 3, '#2f4a3a', true)
  ring(g, 0.7, 1, '#7fa894', true)
  // Contorno de la cúpula (arco grueso).
  for (let x = 0; x < AVIARY_W; x++) {
    const h = domeH(x)
    if (h <= 0) continue
    const y = Math.round(AV_BASE - h)
    const hn = domeH(x + 1)
    const dy = Math.max(1, Math.abs(Math.round(h - hn)) + 1)
    fill(g, x, y - 1, 1, dy + 3, OUTLINE)
    fill(g, x, y, 1, dy + 1, '#3d5e4a')
    fill(g, x, y, 1, 1, '#a9cdb8')
  }
  // Remate de la cima: esfera ámbar.
  ooval(g, AV_CX, AV_BASE - AV_DOME - 4, 5, 5, '#f59e0b')
  fill(g, AV_CX - 2, AV_BASE - AV_DOME - 7, 2, 2, '#fde68a')
  // Zócalo de piedra.
  orect(g, 4, AV_BASE - 7, AVIARY_W - 8, 9, '#a8a29e')
  for (let x = 8; x < AVIARY_W - 10; x += 16) {
    fill(g, x, AV_BASE - 6, 1, 7, '#78716c')
    fill(g, x + 8, AV_BASE - 3, 1, 4, '#78716c')
  }
  fill(g, 5, AV_BASE - 3, AVIARY_W - 10, 1, '#78716c')
  fill(g, 5, AV_BASE - 6, AVIARY_W - 10, 1, '#d6d3d1')
  // Puerta de doble hoja con arco, a la izquierda.
  const dx = 46
  const dTop = AV_BASE - 46
  fill(g, dx - 2, dTop, 32, 48, OUTLINE)
  fill(g, dx, dTop + 2, 28, 44, '#3d5e4a')
  fill(g, dx + 3, dTop + 5, 10, 38, 'rgba(226,240,232,0.25)')
  fill(g, dx + 15, dTop + 5, 10, 38, 'rgba(226,240,232,0.25)')
  fill(g, dx + 13, dTop + 2, 2, 44, OUTLINE)
  fill(g, dx + 10, dTop + 24, 2, 3, '#f59e0b')
  fill(g, dx + 16, dTop + 24, 2, 3, '#f59e0b')
  // Cartel colgante con una pluma.
  orect(g, dx + 2, dTop - 14, 24, 11, '#f5e6c8')
  fill(g, dx + 8, dTop - 11, 12, 2, '#0ea5e9')
  fill(g, dx + 10, dTop - 9, 9, 2, '#38bdf8')
  fill(g, dx + 7, dTop - 9, 2, 3, '#7c5a3a')
  return c
}

// ---------------------------------------------------------------------------------------------
// Laboratorio: edificio grande (LAB_W × LAB_H), base en LAB_H.
// ---------------------------------------------------------------------------------------------
export const LAB_W = 330
export const LAB_H = 112

export function labBuildingArt(): HTMLCanvasElement {
  const c = createCanvas(LAB_W, LAB_H)
  const g = ctx2d(c)
  const B = LAB_H
  const wall = '#eef2f6'
  const trim = '#94a3b8'
  const glass = '#7dd3fc'
  // Torre izquierda con antena parabólica.
  orect(g, 0, B - 96, 72, 96, wall)
  fill(g, 1, B - 95, 70, 4, trim)
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 2; k++) {
      orect(g, 10 + k * 30, B - 84 + r * 24, 22, 15, glass)
      fill(g, 12 + k * 30, B - 82 + r * 24, 5, 2, '#e0f2fe')
      fill(g, 11 + k * 30, B - 76 + r * 24, 20, 1, '#38bdf8')
    }
  }
  fill(g, 34, B - 108, 3, 13, '#64748b')
  ooval(g, 36, B - 108, 11, 4, '#cbd5e1', B - 108)
  fill(g, 35, B - 112, 2, 3, '#ef4444')
  // Nave central con bóveda de cristal.
  orect(g, 70, B - 70, 190, 70, wall)
  fill(g, 71, B - 69, 188, 3, trim)
  ooval(g, 165, B - 70, 92, 30, glass, B - 70)
  for (let k = -3; k <= 3; k++) {
    const x = 165 + k * 26
    const h = Math.round(30 * Math.sqrt(Math.max(0, 1 - (k * 26 / 92) ** 2)))
    fill(g, x, B - 70 - h, 2, h, '#64748b')
  }
  fill(g, 90, B - 92, 30, 3, '#e0f2fe')
  fill(g, 82, B - 86, 8, 2, '#e0f2fe')
  // Franja ámbar y emblema de gota de ámbar con hélice de ADN.
  fill(g, 71, B - 60, 188, 4, '#f59e0b')
  fill(g, 71, B - 56, 188, 1, '#b45309')
  orect(g, 151, B - 66, 28, 18, '#fde68a')
  ooval(g, 165, B - 57, 7, 7, '#f59e0b')
  for (let i = 0; i < 6; i++) {
    fill(g, 162 + (i % 2 ? 4 : 0), B - 62 + i * 2, 2, 1, '#7c2d12')
    fill(g, 166 - (i % 2 ? 4 : 0), B - 62 + i * 2, 2, 1, '#7c2d12')
  }
  // Ventanal con el interior (estantes con tubos de ensayo de colores).
  for (const wx of [82, 192]) {
    orect(g, wx, B - 48, 56, 26, '#bae6fd')
    fill(g, wx + 1, B - 36, 54, 1, '#64748b')
    for (let i = 0; i < 7; i++) {
      const col = ['#4ade80', '#f472b6', '#a78bfa', '#fbbf24'][i % 4] ?? '#4ade80'
      fill(g, wx + 4 + i * 7, B - 44, 3, 7, col)
      fill(g, wx + 4 + i * 7, B - 33, 3, 6, col)
    }
    fill(g, wx + 2, B - 47, 8, 2, '#ffffffcc')
  }
  // Puertas de cristal correderas.
  orect(g, 145, B - 40, 40, 40, '#475569')
  fill(g, 148, B - 37, 16, 37, '#7dd3fc')
  fill(g, 166, B - 37, 16, 37, '#7dd3fc')
  fill(g, 150, B - 35, 3, 30, '#e0f2fe')
  fill(g, 168, B - 35, 3, 30, '#e0f2fe')
  fill(g, 141, B - 3, 48, 3, '#64748b')
  // Ala derecha: tanques de ADN que brillan.
  orect(g, 258, B - 60, 70, 60, '#e2e8f0')
  fill(g, 259, B - 59, 68, 3, trim)
  const tanks = ['#38bdf8', '#a78bfa', '#4ade80']
  for (let k = 0; k < 3; k++) {
    const tx = 265 + k * 21
    orect(g, tx, B - 50, 16, 44, '#334155')
    fill(g, tx + 2, B - 46, 12, 36, tanks[k] ?? '#38bdf8')
    fill(g, tx + 3, B - 44, 2, 30, '#ffffff88')
    for (let b = 0; b < 3; b++) fill(g, tx + 7 + (b % 2) * 3, B - 40 + b * 10, 2, 2, '#ffffffcc')
    fill(g, tx, B - 8, 16, 2, '#64748b')
  }
  // Tuberías entre nave y ala.
  fill(g, 250, B - 28, 16, 4, OUTLINE)
  fill(g, 250, B - 27, 16, 2, '#94a3b8')
  // Rejillas en el tejado de la nave y del ala.
  for (const vx of [96, 226]) {
    orect(g, vx, B - 76, 12, 6, '#cbd5e1')
    fill(g, vx + 2, B - 74, 8, 1, '#64748b')
  }
  orect(g, 292, B - 66, 16, 6, '#cbd5e1')
  // Bandera con la gota de ámbar en la torre.
  fill(g, 6, B - 112, 2, 16, '#64748b')
  orect(g, 8, B - 112, 14, 9, '#f59e0b')
  fill(g, 13, B - 109, 4, 3, '#fde68a')
  // Farolas junto a la puerta.
  for (const lx of [128, 200]) {
    fill(g, lx, B - 30, 2, 30, '#334155')
    orect(g, lx - 3, B - 35, 8, 6, '#fde68a')
    fill(g, lx - 1, B - 33, 4, 2, '#fffbeb')
  }
  // Macetas con helechos.
  for (const px of [114, 212]) {
    orect(g, px, B - 9, 12, 9, '#b45309')
    fill(g, px + 1, B - 7, 10, 1, '#92400e')
    oval(g, px + 6, B - 13, 7, 5, '#2f7d32')
    fill(g, px + 2, B - 17, 2, 5, '#4caf50')
    fill(g, px + 8, B - 18, 2, 6, '#4caf50')
    fill(g, px + 5, B - 19, 2, 4, '#66bb6a')
  }
  // Zócalo y camino de baldosas.
  fill(g, 0, B - 2, LAB_W, 2, '#64748b')
  for (let x = 140; x < 190; x += 8) fill(g, x, B - 1, 6, 1, '#cbd5e1')
  return c
}

// ---------------------------------------------------------------------------------------------
// Bahía de incubación: plataforma con 4 cápsulas de cristal (POD_W × POD_H cada una).
// ---------------------------------------------------------------------------------------------
export const POD_W = 34
export const POD_GAP = 4
export const POD_H = 58
/** Altura del suelo de cristal dentro de la cápsula (desde arriba). */
export const POD_FLOOR = 46

/** Cápsula vacía: base con piloto, cilindro de cristal con cúpula, lámpara térmica y proyector. */
export function podArt(): HTMLCanvasElement {
  const c = createCanvas(POD_W, POD_H)
  const g = ctx2d(c)
  // Base metálica.
  orect(g, 0, POD_FLOOR, POD_W, POD_H - POD_FLOOR, '#64748b')
  fill(g, 1, POD_FLOOR + 1, POD_W - 2, 2, '#94a3b8')
  // Cristal: lados, cúpula y reflejo.
  fill(g, 2, 10, 1, POD_FLOOR - 10, OUTLINE)
  fill(g, POD_W - 3, 10, 1, POD_FLOOR - 10, OUTLINE)
  fill(g, 3, 10, POD_W - 6, POD_FLOOR - 10, 'rgba(186,230,253,0.28)')
  for (let x = 3; x < POD_W - 3; x++) {
    const d = (x - POD_W / 2 + 0.5) / (POD_W / 2 - 3)
    const h = Math.round(9 * Math.sqrt(Math.max(0, 1 - d * d)))
    fill(g, x, 10 - h, 1, h, 'rgba(186,230,253,0.28)')
    fill(g, x, 9 - h, 1, 1, OUTLINE)
  }
  fill(g, 6, 10, 2, POD_FLOOR - 14, 'rgba(255,255,255,0.55)')
  fill(g, 9, 6, 4, 1, 'rgba(255,255,255,0.7)')
  // Lámpara térmica en la cima.
  fill(g, POD_W / 2 - 4, 0, 8, 3, OUTLINE)
  fill(g, POD_W / 2 - 3, 1, 6, 1, '#fb923c')
  // Plataforma de paja/arena para el huevo.
  fill(g, 4, POD_FLOOR - 3, POD_W - 8, 3, '#e5c07b')
  fill(g, 6, POD_FLOOR - 4, POD_W - 12, 1, '#f3d99c')
  return c
}

/** Huevo grande por dieta (manchas de color propias) o de ámbar. 18 × 24. */
export const EGG_W = 18
export const EGG_H = 24
export type EggLook = Diet | 'amber'

export function eggArt(look: EggLook): HTMLCanvasElement {
  const c = createCanvas(EGG_W, EGG_H)
  const g = ctx2d(c)
  const amber = look === 'amber'
  const base = amber ? '#fbbf24' : '#fbf5e6'
  const shade = amber ? '#d97706' : '#e3d2ad'
  // Forma de huevo: más estrecho arriba.
  for (let y = 0; y < EGG_H; y++) {
    const v = (y - EGG_H * 0.58) / (y < EGG_H * 0.58 ? EGG_H * 0.58 : EGG_H * 0.42)
    const half = Math.max(1, Math.round((EGG_W / 2 - 1) * Math.sqrt(Math.max(0, 1 - v * v))))
    const x0 = EGG_W / 2 - half
    fill(g, x0 - 1, y, half * 2 + 2, 1, OUTLINE)
    if (y > 0 && y < EGG_H - 1) {
      fill(g, x0, y, half * 2, 1, base)
      fill(g, x0 + Math.round(half * 1.3), y, Math.max(1, Math.round(half * 0.7)), 1, shade)
    }
  }
  // Brillo.
  fill(g, 5, 5, 2, 6, amber ? '#fef3c7' : '#ffffff')
  fill(g, 7, 4, 2, 2, amber ? '#fef3c7' : '#ffffff')
  const spots: Record<EggLook, string> = {
    herbivore: '#65a30d', carnivore: '#b91c1c', flyer: '#2563eb', swimmer: '#0891b2', amber: '#7c2d12',
  }
  const s = spots[look]
  if (look === 'swimmer') {
    // Rayas onduladas.
    for (const y of [10, 15, 19]) for (let x = 3; x < EGG_W - 3; x++) fill(g, x, y + ((x >> 1) % 2), 1, 1, s)
  } else if (look === 'flyer') {
    for (const [x, y] of [[9, 7], [12, 11], [6, 14], [10, 17], [13, 16], [7, 19]] as const) fill(g, x, y, 1, 1, s)
    for (const [x, y] of [[11, 8], [5, 16]] as const) fill(g, x, y, 2, 2, s)
  } else if (look === 'amber') {
    // Mosquito atrapado y burbujitas.
    fill(g, 9, 12, 3, 2, s)
    fill(g, 8, 11, 1, 1, s)
    fill(g, 12, 11, 1, 1, s)
    fill(g, 6, 17, 1, 1, '#fde68a')
    fill(g, 13, 8, 1, 1, '#fde68a')
  } else {
    const big = look === 'carnivore'
    for (const [x, y] of [[10, 6], [6, 11], [12, 13], [8, 17], [13, 19]] as const) fill(g, x, y, big ? 3 : 2, big ? 2 : 2, s)
  }
  return c
}

/** Monitor sobre la cápsula con el retrato a color de la especie que lleva el huevo (w × h). */
export function speciesScreenArt(sheet: BakedSheet, w: number, h: number): HTMLCanvasElement {
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = false
  // Marco y pantalla.
  orect(g, 0, 0, w, h - 4, '#0f2a3a')
  fill(g, 1, 1, w - 2, 1, '#22d3ee')
  fill(g, 2, 2, w - 4, h - 8, '#123b4f')
  for (let y = 3; y < h - 6; y += 3) fill(g, 2, y, w - 4, 1, 'rgba(103,232,249,0.12)')
  // Retrato: los animales muy alargados se encuadran por la cabeza (miran a la izquierda).
  const row = sheet.rows['idle'] ?? 0
  const iw = w - 6
  const ih = h - 10
  const k = Math.min(ih / sheet.frameHeight, (iw * 1.9) / sheet.frameWidth)
  const dw = Math.round(sheet.frameWidth * k)
  const dh = Math.round(sheet.frameHeight * k)
  g.save()
  g.beginPath()
  g.rect(2, 2, w - 4, h - 8)
  g.clip()
  const dx = dw > iw ? 3 : Math.round((w - dw) / 2)
  g.drawImage(sheet.canvas, 0, row * sheet.frameHeight, sheet.frameWidth, sheet.frameHeight, dx, h - 6 - dh, dw, dh)
  g.restore()
  // Brillo del cristal y soporte.
  fill(g, 3, 3, 6, 1, 'rgba(255,255,255,0.35)')
  fill(g, Math.round(w / 2) - 1, h - 4, 2, 4, '#475569')
  return c
}

// ---------------------------------------------------------------------------------------------
// Despensa: cobertizo de madera abierto con estantes, cajas y barriles (SHED_W × SHED_H).
// ---------------------------------------------------------------------------------------------
export const SHED_W = 86
export const SHED_H = 72

export function shedArt(): HTMLCanvasElement {
  const c = createCanvas(SHED_W, SHED_H)
  const g = ctx2d(c)
  const B = SHED_H
  // Tejado a dos aguas.
  for (let i = 0; i < 12; i++) {
    const half = 18 + i * 3
    fill(g, 40 - half, B - 72 + i, half * 2, 1, i === 0 || i === 11 ? OUTLINE : i % 3 === 0 ? '#9a3412' : '#c2410c')
  }
  // Estructura y fondo.
  orect(g, 6, B - 60, 68, 60, '#8b6a43')
  fill(g, 10, B - 56, 60, 56, '#5b4630')
  // Estantes con raciones.
  for (let r = 0; r < 3; r++) {
    const y = B - 42 + r * 15
    fill(g, 10, y, 60, 2, '#a07a44')
    for (let k = 0; k < 5; k++) {
      const col = ['#dc2626', '#16a34a', '#f59e0b', '#2563eb', '#a16207'][(k + r) % 5] ?? '#dc2626'
      orect(g, 12 + k * 11, y - 9, 9, 9, col)
      fill(g, 14 + k * 11, y - 6, 5, 1, '#ffffffaa')
    }
  }
  fill(g, 6, B - 60, 4, 60, '#7c5a3a')
  fill(g, 70, B - 60, 4, 60, '#7c5a3a')
  // Cartel con una hoja (comida).
  orect(g, 28, B - 70, 24, 10, '#f5e6c8')
  fill(g, 36, B - 67, 8, 4, '#16a34a')
  fill(g, 39, B - 68, 2, 6, '#15803d')
  // Barril y saco fuera.
  orect(g, 72, B - 20, 13, 20, '#a16207')
  fill(g, 73, B - 15, 11, 1, '#713f12')
  fill(g, 73, B - 7, 11, 1, '#713f12')
  return c
}

/** Ancho total de la plataforma de cápsulas, para centrarla. */
export const PODS_W = 4 * POD_W + 3 * POD_GAP
