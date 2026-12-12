import { SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { fill, ooval, orect, ostroke, otri, oval, tri } from './hdDraw'
import { createCanvas, px, type Ctx2D } from './pixelArt'
import { refineSheet } from './refine'
import { bakeSheet, OUTLINE, type AnimRow, type BakedSheet } from './sheet'

/**
 * Los 6 dinosaurios en el estilo del juego (cada parte con contorno propio, sin antialias),
 * horneados UNA vez al arrancar con su variante de color rara y refinados x2. Miran a la izquierda
 * (hacia el equipo que llega); el render los voltea al pasear hacia la derecha.
 * Animaciones: idle (respira), walk (paso o aleteo), roar (mandíbula) y eat (cabeza al suelo).
 */
export const DINO_ROWS: readonly AnimRow[] = [
  { name: 'idle', count: 4 },
  { name: 'walk', count: 4 },
  { name: 'roar', count: 3 },
  { name: 'eat', count: 4 },
]

interface Pal {
  body: string
  dark: string
  light: string
  belly: string
  accent: string
  accent2: string
  eye: string
}

interface DPose {
  stride: number
  oy: number
  /** Cabeza hacia abajo (comer). */
  head: number
  /** Apertura de la mandíbula 0..3 (rugir). */
  jaw: number
  tail: number
  /** Fase de aleteo 0..3 (Pteranodon). */
  flap: number
}

const HORN = '#f5efe0'
const TEETH = '#ffffff'
const MOUTH = '#7f1d1d'

// ---------------------------------------------------------------- especies

function triceratops(ctx: Ctx2D, c: Pal, p: DPose): void {
  const hd = p.head
  otri(ctx, 30, 14 + p.oy, 39, 18 + p.tail, 30, 20 + p.oy, c.body)
  // Patas lejanas (más oscuras) y cercanas.
  ostroke(ctx, 28, 19, 28 - p.stride, 25, 4, c.dark)
  ostroke(ctx, 14, 19, 14 + p.stride, 25, 4, c.dark)
  ooval(ctx, 22, 15 + p.oy, 10, 7, c.body)
  oval(ctx, 22, 19 + p.oy, 8, 2, c.belly, 21 + p.oy)
  fill(ctx, 16, 10 + p.oy, 12, 1, c.light)
  ostroke(ctx, 25, 19, 25 + p.stride, 25, 4, c.body)
  orect(ctx, 23 + p.stride, 25, 5, 2, c.dark)
  ostroke(ctx, 11, 19, 11 - p.stride, 25, 4, c.body)
  orect(ctx, 9 - p.stride, 25, 5, 2, c.dark)
  // Gola, cabeza, pico y cuernos.
  ooval(ctx, 12, 10 + hd, 5, 6, c.accent)
  oval(ctx, 12, 10 + hd, 3, 4, c.accent2)
  for (let a = 0; a < 5; a++) px(ctx, 9 + a * 2, 4 + hd, c.accent2)
  ooval(ctx, 7, 15 + hd, 5, 4, c.body)
  otri(ctx, 1, 16 + hd, 4, 13 + hd, 4, 19 + hd, '#57534e')
  ostroke(ctx, 7, 11 + hd, 2, 7 + hd, 1, HORN)
  ostroke(ctx, 10, 11 + hd, 6, 6 + hd, 1, HORN)
  px(ctx, 3, 13 + hd, HORN)
  px(ctx, 7, 14 + hd, OUTLINE)
  px(ctx, 6, 13 + hd, c.eye)
  if (p.jaw > 0) {
    fill(ctx, 3, 18 + hd, 4, p.jaw, MOUTH)
    fill(ctx, 2, 18 + hd + p.jaw, 5, 1, '#57534e')
  }
}

function velociraptor(ctx: Ctx2D, c: Pal, p: DPose): void {
  const hd = p.head
  // Cola larga y rígida.
  otri(ctx, 16, 10 + p.oy, 29, 7 + p.tail, 16, 15 + p.oy, c.body)
  fill(ctx, 20, 10 + p.oy, 2, 1, c.dark)
  fill(ctx, 24, 9 + p.oy, 2, 1, c.dark)
  // Pata lejana.
  ostroke(ctx, 15, 16, 16 - p.stride, 22, 2, c.dark)
  orect(ctx, 14 - p.stride, 22, 4, 1, c.dark)
  ooval(ctx, 13, 13 + p.oy, 6, 4, c.body)
  oval(ctx, 12, 15 + p.oy, 4, 1, c.belly)
  fill(ctx, 10, 10 + p.oy, 2, 1, c.dark)
  fill(ctx, 14, 10 + p.oy, 2, 1, c.dark)
  // Plumas del lomo y del brazo.
  px(ctx, 12, 8 + p.oy, c.accent)
  px(ctx, 15, 9 + p.oy, c.accent)
  ostroke(ctx, 9, 14 + p.oy, 7, 17 + p.oy, 1, c.body)
  px(ctx, 8, 18 + p.oy, c.accent)
  // Pata cercana con garra.
  ooval(ctx, 17, 16 + p.oy, 3, 3, c.body)
  ostroke(ctx, 17, 18, 16 + p.stride, 22, 2, c.body)
  orect(ctx, 14 + p.stride, 22, 4, 1, c.dark)
  px(ctx, 14 + p.stride, 21, HORN)
  // Cuello y cabeza.
  ostroke(ctx, 9, 11 + p.oy, 7, 7 + hd, 3, c.body)
  ooval(ctx, 5, 7 + hd, 4, 2, c.body)
  orect(ctx, 1, 7 + hd, 3, 2, c.body)
  px(ctx, 5, 6 + hd, OUTLINE)
  px(ctx, 6, 5 + hd, c.accent)
  if (p.jaw > 0) {
    fill(ctx, 1, 9 + hd, 5, p.jaw, MOUTH)
    px(ctx, 2, 9 + hd, TEETH)
    px(ctx, 4, 9 + hd, TEETH)
    fill(ctx, 1, 9 + hd + p.jaw, 5, 1, c.body)
  }
}

function brachiosaurus(ctx: Ctx2D, c: Pal, p: DPose): void {
  const hd = p.head
  otri(ctx, 34, 26 + p.oy, 45, 31 + p.tail, 34, 33 + p.oy, c.body)
  ostroke(ctx, 32, 30, 32 - p.stride, 40, 5, c.dark)
  ostroke(ctx, 16, 28, 16 + p.stride, 40, 5, c.dark)
  ooval(ctx, 25, 28 + p.oy, 12, 7, c.body)
  oval(ctx, 25, 32 + p.oy, 9, 2, c.belly, 34 + p.oy)
  for (let x = 18; x < 34; x += 4) px(ctx, x, 23 + p.oy, c.light)
  ostroke(ctx, 29, 30, 29 + p.stride, 40, 5, c.body)
  orect(ctx, 26 + p.stride, 40, 7, 2, c.dark)
  ostroke(ctx, 13, 28, 13 - p.stride, 40, 5, c.body)
  orect(ctx, 10 - p.stride, 40, 7, 2, c.dark)
  // Cuello largo hacia arriba (por debajo del desvanecido de 24 px en pantalla).
  ostroke(ctx, 16, 25 + p.oy, 11, 9 + hd, 5, c.body)
  for (let i = 0; i < 4; i++) px(ctx, 14 - i, 22 - i * 4 + hd, c.light)
  ooval(ctx, 8, 6 + hd, 4, 3, c.body)
  ooval(ctx, 9, 3 + hd, 2, 1, c.accent)
  orect(ctx, 3, 7 + hd, 3, 2, c.body)
  px(ctx, 7, 5 + hd, OUTLINE)
  if (p.jaw > 0) fill(ctx, 3, 9 + hd, 5, Math.min(2, p.jaw), MOUTH)
  if (p.head > 0) {
    // Hojas en la boca al comer.
    px(ctx, 2, 8 + hd, '#65a30d')
    px(ctx, 1, 9 + hd, '#84cc16')
  }
}

function stegosaurus(ctx: Ctx2D, c: Pal, p: DPose): void {
  const hd = p.head
  // Cola con thagomizer.
  otri(ctx, 30, 15 + p.oy, 39, 20 + p.tail, 30, 21 + p.oy, c.body)
  ostroke(ctx, 37, 19 + p.tail, 39, 15 + p.tail, 1, HORN)
  ostroke(ctx, 35, 19 + p.tail, 36, 15 + p.tail, 1, HORN)
  ostroke(ctx, 27, 20, 27 - p.stride, 25, 4, c.dark)
  ostroke(ctx, 14, 21, 14 + p.stride, 25, 3, c.dark)
  // Placas del lomo (alternas, dos tonos).
  const plates: readonly (readonly [number, number])[] = [[12, 5], [16, 8], [20, 9], [24, 8], [28, 6]]
  plates.forEach(([x, h], i) => otri(ctx, x - 3, 13 + p.oy, x, 13 - h + p.oy, x + 3, 13 + p.oy, i % 2 === 0 ? c.accent : c.accent2))
  ooval(ctx, 21, 17 + p.oy, 11, 6, c.body)
  oval(ctx, 21, 21 + p.oy, 8, 1, c.belly)
  ostroke(ctx, 25, 20, 25 + p.stride, 25, 4, c.body)
  orect(ctx, 23 + p.stride, 25, 5, 2, c.dark)
  ostroke(ctx, 12, 21, 12 - p.stride, 25, 3, c.body)
  orect(ctx, 10 - p.stride, 25, 4, 2, c.dark)
  // Cabeza pequeña y baja.
  ostroke(ctx, 11, 18 + p.oy, 6, 19 + hd, 3, c.body)
  ooval(ctx, 4, 20 + hd, 3, 2, c.body)
  px(ctx, 4, 19 + hd, OUTLINE)
  if (p.jaw > 0) fill(ctx, 1, 21 + hd, 3, 1, MOUTH)
}

function pteranodon(ctx: Ctx2D, c: Pal, p: DPose): void {
  // Alas: el aleteo sube y baja las puntas.
  const tipY = [4, 9, 15, 9][p.flap] ?? 9
  const midY = 11 + p.oy
  otri(ctx, 15, midY - 1, 2, tipY, 17, midY + 3, c.accent)
  otri(ctx, 21, midY - 1, 34, tipY, 19, midY + 3, c.accent)
  tri(ctx, 15, midY, 6, tipY + 1, 16, midY + 2, c.accent2)
  tri(ctx, 21, midY, 30, tipY + 1, 20, midY + 2, c.accent2)
  ooval(ctx, 18, midY + 1, 4, 3, c.body)
  oval(ctx, 18, midY + 2, 2, 1, c.belly)
  // Patas colgando.
  px(ctx, 19, midY + 5, c.dark)
  px(ctx, 21, midY + 5, c.dark)
  // Cabeza, pico largo y cresta hacia atrás.
  ooval(ctx, 13, midY - 2 + p.head, 3, 2, c.body)
  otri(ctx, 15, midY - 4 + p.head, 21, midY - 7 + p.head, 16, midY - 2 + p.head, c.light)
  otri(ctx, 2, midY - 1 + p.head, 11, midY - 3 + p.head, 11, midY + p.head, '#fde68a')
  px(ctx, 13, midY - 3 + p.head, OUTLINE)
  if (p.jaw > 0) fill(ctx, 3, midY + p.head, 8, 1, MOUTH)
  if (p.head > 0) {
    // Pez en el pico.
    fill(ctx, 3, midY + 1 + p.head, 3, 1, '#93c5fd')
    px(ctx, 2, midY + 2 + p.head, '#60a5fa')
  }
}

function trex(ctx: Ctx2D, c: Pal, p: DPose): void {
  const hd = p.head
  otri(ctx, 26, 15 + p.oy, 43, 13 + p.tail, 26, 24 + p.oy, c.body)
  for (let x = 30; x < 42; x += 4) px(ctx, x, 15 + p.oy, c.dark)
  // Pata lejana.
  ooval(ctx, 22, 24 + p.oy, 4, 5, c.dark)
  ostroke(ctx, 22, 27, 23 - p.stride, 34, 4, c.dark)
  orect(ctx, 19 - p.stride, 34, 6, 2, c.dark)
  ooval(ctx, 20, 19 + p.oy, 9, 7, c.body)
  oval(ctx, 18, 23 + p.oy, 6, 2, c.belly)
  for (let x = 16; x < 28; x += 3) px(ctx, x, 13 + p.oy, c.dark)
  // Brazos diminutos.
  ostroke(ctx, 14, 21 + p.oy, 12, 24 + p.oy, 1, c.body)
  px(ctx, 11, 25 + p.oy, HORN)
  // Pata cercana poderosa.
  ooval(ctx, 26, 23 + p.oy, 6, 6, c.body)
  ostroke(ctx, 26, 27, 25 + p.stride, 34, 4, c.body)
  orect(ctx, 22 + p.stride, 34, 7, 2, c.dark)
  px(ctx, 22 + p.stride, 34, HORN)
  // Cabeza enorme con mandíbula.
  ooval(ctx, 10, 10 + hd, 8, 5, c.body)
  fill(ctx, 4, 7 + hd, 10, 1, c.light)
  fill(ctx, 9, 7 + hd, 4, 1, c.dark) // ceja
  px(ctx, 10, 8 + hd, c.eye)
  px(ctx, 11, 8 + hd, OUTLINE)
  const jaw = p.jaw
  orect(ctx, 3, 13 + hd + jaw, 11, 2, c.body)
  if (jaw > 0) {
    fill(ctx, 3, 13 + hd, 11, jaw, MOUTH)
    for (let x = 4; x < 13; x += 2) {
      px(ctx, x, 13 + hd, TEETH)
      px(ctx, x + 1, 12 + hd + jaw, TEETH)
    }
  } else {
    for (let x = 4; x < 12; x += 3) px(ctx, x, 13 + hd, TEETH)
  }
  px(ctx, 3, 10 + hd, OUTLINE) // fosa nasal
}

// ---------------------------------------------------------------- paletas y tamaños

interface DinoArt {
  w: number
  h: number
  draw: (ctx: Ctx2D, c: Pal, p: DPose) => void
  normal: Pal
  rare: Pal
}

const ART: Readonly<Record<SpeciesId, DinoArt>> = {
  triceratops: {
    w: 40, h: 28, draw: triceratops,
    normal: { body: '#7c9a5a', dark: '#55703c', light: '#a3c27a', belly: '#d9caa0', accent: '#c2703d', accent2: '#e59a5c', eye: '#fde047' },
    rare: { body: '#d6d3d1', dark: '#a8a29e', light: '#f5f5f4', belly: '#fafaf9', accent: '#7c3aed', accent2: '#a78bfa', eye: '#f472b6' },
  },
  velociraptor: {
    w: 30, h: 24, draw: velociraptor,
    normal: { body: '#a0703c', dark: '#5c3d1e', light: '#c79a63', belly: '#e7cfa5', accent: '#c2410c', accent2: '#f97316', eye: '#fde047' },
    rare: { body: '#2563eb', dark: '#1e3a8a', light: '#60a5fa', belly: '#bfdbfe', accent: '#22d3ee', accent2: '#67e8f9', eye: '#facc15' },
  },
  brachiosaurus: {
    w: 46, h: 44, draw: brachiosaurus,
    normal: { body: '#7a8c9e', dark: '#566576', light: '#a5b4c3', belly: '#cbd5e1', accent: '#64748b', accent2: '#94a3b8', eye: '#fde047' },
    rare: { body: '#0f766e', dark: '#134e4a', light: '#2dd4bf', belly: '#99f6e4', accent: '#f59e0b', accent2: '#fcd34d', eye: '#fde047' },
  },
  stegosaurus: {
    w: 40, h: 28, draw: stegosaurus,
    normal: { body: '#8a9a4a', dark: '#5f6b30', light: '#b5c46a', belly: '#d9d3a0', accent: '#c2410c', accent2: '#ea580c', eye: '#fde047' },
    rare: { body: '#57534e', dark: '#292524', light: '#78716c', belly: '#a8a29e', accent: '#facc15', accent2: '#fde68a', eye: '#22d3ee' },
  },
  pteranodon: {
    w: 36, h: 22, draw: pteranodon,
    normal: { body: '#b0603a', dark: '#6b3a22', light: '#b91c1c', belly: '#e7c6a5', accent: '#d4a373', accent2: '#e9c49a', eye: '#fde047' },
    rare: { body: '#f8fafc', dark: '#94a3b8', light: '#06b6d4', belly: '#ffffff', accent: '#bae6fd', accent2: '#e0f2fe', eye: '#f43f5e' },
  },
  trex: {
    w: 44, h: 38, draw: trex,
    normal: { body: '#6b5b3e', dark: '#4a3f2a', light: '#8c7a55', belly: '#c2b280', accent: '#6b5b3e', accent2: '#8c7a55', eye: '#f59e0b' },
    rare: { body: '#334155', dark: '#1e293b', light: '#ef4444', belly: '#94a3b8', accent: '#334155', accent2: '#475569', eye: '#ef4444' },
  },
}

function frame(art: DinoArt, pal: Pal, anim: string, i: number): (ctx: Ctx2D) => void {
  let p: DPose
  switch (anim) {
    case 'walk':
      p = { stride: [-2, 0, 2, 0][i] ?? 0, oy: [0, 1, 0, 1][i] ?? 0, head: 0, jaw: 0, tail: [0, 1, 0, -1][i] ?? 0, flap: i }
      break
    case 'roar':
      p = { stride: 0, oy: 0, head: -1, jaw: [1, 3, 3][i] ?? 1, tail: 1, flap: 0 }
      break
    case 'eat':
      p = { stride: 0, oy: 0, head: [2, 4, 4, 2][i] ?? 2, jaw: i === 2 ? 1 : 0, tail: 0, flap: 1 }
      break
    default:
      p = { stride: 0, oy: i === 1 || i === 2 ? 1 : 0, head: 0, jaw: 0, tail: i === 2 ? 1 : 0, flap: i === 2 ? 3 : 1 }
  }
  return (ctx) => art.draw(ctx, pal, p)
}

export interface DinoSheets {
  normal: BakedSheet
  rare: BakedSheet
}

function bake(art: DinoArt, pal: Pal): BakedSheet {
  const raw = bakeSheet(art.w, art.h, DINO_ROWS, (anim, i) => frame(art, pal, anim, i), createCanvas)
  return { ...refineSheet(raw, 2), rows: raw.rows }
}

/** Hornea las 12 hojas (6 especies × normal/rara). Una vez al arrancar. */
export function bakeDinosaurs(): Readonly<Record<SpeciesId, DinoSheets>> {
  const out = {} as Record<SpeciesId, DinoSheets>
  for (const id of SPECIES_IDS) {
    const art = ART[id]
    out[id] = { normal: bake(art, art.normal), rare: bake(art, art.rare) }
  }
  return out
}

/** Retrato del Álbum (primera celda de idle, sin refinar). */
export function dinoPortrait(id: SpeciesId, rare = false): HTMLCanvasElement {
  const art = ART[id]
  const c = createCanvas(art.w, art.h)
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    frame(art, rare ? art.rare : art.normal, 'idle', 0)(ctx)
  }
  return c
}
