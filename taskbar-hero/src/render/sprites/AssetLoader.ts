import { ANIM_ROWS, type AnimName } from '../../game/graphics/SpriteAnimator'
import { integerScale, SPRITE_KEYS, SPRITE_MANIFEST, type FrameCounts, type SpriteKey } from './manifest'
import { whiteSilhouette } from './pixelArt'
import { generateProceduralSheet } from './ProceduralSprites'

export interface SpriteSheet {
  image: CanvasImageSource
  /** Silueta blanca para el destello de impacto. */
  white: CanvasImageSource
  frameWidth: number
  frameHeight: number
  frames: FrameCounts
  /** Filas presentes (un PNG con menos filas reutiliza la de idle). */
  rows: number
  scale: number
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

function proceduralSheet(key: SpriteKey): SpriteSheet {
  const meta = SPRITE_MANIFEST[key]
  const g = generateProceduralSheet(key)
  return {
    image: g.canvas,
    white: whiteSilhouette(g.canvas, g.canvas.width, g.canvas.height),
    frameWidth: g.frameWidth,
    frameHeight: g.frameHeight,
    frames: g.frames,
    rows: ANIM_ROWS.length,
    scale: integerScale({ frameHeight: g.frameHeight, displayHeight: meta.displayHeight }),
    source: 'procedural',
  }
}

function pngSheet(key: SpriteKey, img: HTMLImageElement): SpriteSheet | null {
  const meta = SPRITE_MANIFEST[key]
  const cols = Math.floor(img.naturalWidth / meta.frameWidth)
  const rows = Math.min(ANIM_ROWS.length, Math.floor(img.naturalHeight / meta.frameHeight))
  if (cols < 1 || rows < 1) {
    console.warn(`[sprites] ${key}: el PNG es más pequeño que un frame (${meta.frameWidth}x${meta.frameHeight})`)
    return null
  }
  const frames = {} as FrameCounts
  for (const anim of ANIM_ROWS) frames[anim] = Math.max(1, Math.min(meta.frames[anim], cols))
  return {
    image: img,
    white: whiteSilhouette(img, img.naturalWidth, img.naturalHeight),
    frameWidth: meta.frameWidth,
    frameHeight: meta.frameHeight,
    frames,
    rows,
    scale: integerScale(meta),
    source: 'png',
  }
}

/** Biblioteca inmediata con los respaldos procedurales (el juego puede dibujar desde el frame 1). */
export function createProceduralLibrary(): SpriteLibrary {
  const lib = {} as SpriteLibrary
  for (const key of SPRITE_KEYS) lib[key] = proceduralSheet(key)
  return lib
}

/**
 * Intenta cargar los PNG de public/assets/sprites/ y reemplaza en `lib` los que existan.
 * Los que falten conservan su versión procedural. Devuelve las claves reemplazadas.
 */
export async function loadExternalSprites(lib: SpriteLibrary): Promise<SpriteKey[]> {
  const replaced: SpriteKey[] = []
  await Promise.all(
    SPRITE_KEYS.map(async (key) => {
      for (const file of SPRITE_MANIFEST[key].files) {
        const img = await loadImage(SPRITE_DIR + file)
        if (!img) continue
        const sheet = pngSheet(key, img)
        if (sheet) {
          lib[key] = sheet
          replaced.push(key)
        }
        return
      }
    }),
  )
  return replaced
}

/** Fila del spritesheet para una animación. */
export function rowFor(sheet: SpriteSheet, anim: AnimName): number {
  const row = ANIM_ROWS.indexOf(anim)
  return row < sheet.rows ? row : 0
}
