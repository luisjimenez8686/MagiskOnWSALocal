import { ANIM_ROWS, type AnimName } from '../../game/graphics/SpriteAnimator'
import {
  SPRITE_KEYS,
  SPRITE_MANIFEST,
  type Facing,
  type FrameCounts,
  type SpriteEntry,
  type SpriteKey,
} from '../../game/graphics/SpriteManifest'
import { generateProceduralSheet } from './MedievalSprites'
import type { GeneratedSheet } from './ProceduralSprites'
import { refineFactor, refineSheet } from './refine'
import { createCanvas, ctx2d, whiteSilhouette } from './pixelArt'

export interface SpriteSheet {
  image: CanvasImageSource
  /** Silueta blanca para el destello de impacto. */
  white: CanvasImageSource
  frameWidth: number
  frameHeight: number
  frames: FrameCounts
  /** Filas presentes (un PNG con menos filas reutiliza la de idle). */
  rows: number
  /** Escala ENTERA (pixel-perfect). */
  scale: number
  /** Px vacíos (del arte) bajo los pies: se compensan al anclar. */
  footOffsetY: number
  defaultFacing: Facing
  source: 'png' | 'procedural'
}

export type SpriteLibrary = Record<SpriteKey, SpriteSheet>

const SPRITE_DIR = `${import.meta.env.BASE_URL}assets/sprites/`

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

const intScale = (v: number): number => Math.max(1, Math.round(v))

function proceduralSheet(key: SpriteKey): SpriteSheet {
  return sheetFromGenerated(key, generateProceduralSheet(key))
}

/** Hoja procedural ya generada → SpriteSheet refinado con la escala de la clave (también el Paper-Doll). */
export function sheetFromGenerated(key: SpriteKey, generated: GeneratedSheet): SpriteSheet {
  const meta = SPRITE_MANIFEST[key]
  // Sombreado + Scale2x/3x: más definición con la misma escala final en pantalla.
  const base = intScale(meta.procedural.scale)
  const factor = refineFactor(base)
  const g = refineSheet(generated, factor)
  return {
    image: g.canvas,
    white: whiteSilhouette(g.canvas, g.canvas.width, g.canvas.height),
    frameWidth: g.frameWidth,
    frameHeight: g.frameHeight,
    frames: g.frames,
    rows: ANIM_ROWS.length,
    scale: base / factor,
    footOffsetY: 0,
    defaultFacing: 'right',
    source: 'procedural',
  }
}

/** Modo grid: un PNG con 5 filas (idle, walk, attack, hit, death). */
function gridSheet(key: SpriteKey, meta: SpriteEntry, img: HTMLImageElement): SpriteSheet | null {
  const fw = meta.frameWidth > 0 ? meta.frameWidth : Math.floor(img.naturalWidth / Math.max(1, meta.frames.idle))
  const fh = meta.frameHeight > 0 ? meta.frameHeight : Math.floor(img.naturalHeight / ANIM_ROWS.length)
  const cols = Math.floor(img.naturalWidth / Math.max(1, fw))
  const rows = Math.min(ANIM_ROWS.length, Math.floor(img.naturalHeight / Math.max(1, fh)))
  if (cols < 1 || rows < 1) {
    console.warn(`[sprites] ${key}: el PNG es más pequeño que un frame (${fw}x${fh}); uso el procedural`)
    return null
  }
  const frames = {} as FrameCounts
  for (const anim of ANIM_ROWS) frames[anim] = Math.max(1, Math.min(meta.frames[anim], cols))
  return finish(meta, img, img.naturalWidth, img.naturalHeight, fw, fh, frames, rows)
}

/**
 * Modo strips (formato habitual de itch.io): un PNG horizontal por animación.
 * Se componen en una única rejilla en memoria para que el renderer no distinga modos.
 */
async function stripsSheet(key: SpriteKey, meta: SpriteEntry): Promise<SpriteSheet | null> {
  const loaded = new Map<AnimName, HTMLImageElement>()
  await Promise.all(
    ANIM_ROWS.map(async (anim) => {
      const file = meta.strips[anim]
      if (!file) return
      const img = await loadImage(SPRITE_DIR + file)
      if (img) loaded.set(anim, img)
    }),
  )
  const idle = loaded.get('idle') ?? loaded.values().next().value
  if (!idle) return null
  const fh = meta.frameHeight > 0 ? meta.frameHeight : idle.naturalHeight
  const fw = meta.frameWidth > 0 ? meta.frameWidth : Math.floor(idle.naturalWidth / Math.max(1, meta.frames.idle))
  if (fw < 1 || fh < 1) {
    console.warn(`[sprites] ${key}: tamaño de frame inválido en las tiras; uso el procedural`)
    return null
  }
  const frames = {} as FrameCounts
  for (const anim of ANIM_ROWS) {
    const img = loaded.get(anim) ?? idle
    frames[anim] = Math.max(1, Math.min(meta.frames[anim], Math.floor(img.naturalWidth / fw)))
  }
  const cols = Math.max(...ANIM_ROWS.map((a) => frames[a]))
  const canvas = createCanvas(cols * fw, ANIM_ROWS.length * fh)
  const ctx = ctx2d(canvas)
  ANIM_ROWS.forEach((anim, row) => {
    const img = loaded.get(anim) ?? idle
    ctx.drawImage(img, 0, 0, frames[anim] * fw, fh, 0, row * fh, frames[anim] * fw, fh)
  })
  return finish(meta, canvas, canvas.width, canvas.height, fw, fh, frames, ANIM_ROWS.length)
}

function finish(
  meta: SpriteEntry,
  image: CanvasImageSource,
  w: number,
  h: number,
  fw: number,
  fh: number,
  frames: FrameCounts,
  rows: number,
): SpriteSheet {
  return {
    image,
    white: whiteSilhouette(image, w, h),
    frameWidth: fw,
    frameHeight: fh,
    frames,
    rows,
    scale: intScale(meta.scale),
    footOffsetY: Math.max(0, Math.round(meta.footOffsetY)),
    defaultFacing: meta.defaultFacing,
    source: 'png',
  }
}

/** Biblioteca inmediata con los respaldos procedurales (el juego puede dibujar desde el frame 1). */
export function createProceduralLibrary(): SpriteLibrary {
  const lib = {} as SpriteLibrary
  for (const key of SPRITE_KEYS) lib[key] = proceduralSheet(key)
  return lib
}

async function loadEntry(key: SpriteKey): Promise<SpriteSheet | null> {
  const meta = SPRITE_MANIFEST[key]
  if (meta.mode === 'strips') return stripsSheet(key, meta)
  for (const file of meta.files) {
    const img = await loadImage(SPRITE_DIR + file)
    if (img) return gridSheet(key, meta, img)
  }
  return null
}

/**
 * Intenta cargar los PNG de public/assets/sprites/ y reemplaza en `lib` los que existan.
 * Los que falten conservan su versión procedural (aviso discreto en consola). Devuelve las claves reemplazadas.
 */
export async function loadExternalSprites(lib: SpriteLibrary): Promise<SpriteKey[]> {
  const replaced: SpriteKey[] = []
  const missing: SpriteKey[] = []
  await Promise.all(
    SPRITE_KEYS.map(async (key) => {
      const sheet = await loadEntry(key)
      if (sheet) {
        lib[key] = sheet
        replaced.push(key)
      } else {
        missing.push(key)
      }
    }),
  )
  if (missing.length > 0) {
    console.info(`[sprites] ${missing.length} sprites sin PNG: se usa el arte procedural (${missing.join(', ')})`)
  }
  return replaced
}

/** Fila del spritesheet para una animación. */
export function rowFor(sheet: SpriteSheet, anim: AnimName): number {
  const row = ANIM_ROWS.indexOf(anim)
  return row < sheet.rows ? row : 0
}
