import type { AnimName } from '../../game/graphics/SpriteAnimator'

/**
 * Manifiesto de spritesheets. Para usar arte externo (p. ej. de itch.io) coloca el PNG en
 * `public/assets/sprites/` con el nombre de `files[0]` y ajusta aquí el tamaño de frame
 * y cuántos frames tiene cada fila. Ver ASSETS.md en la raíz del proyecto.
 */
export type SpriteKey =
  | 'hero_warrior'
  | 'hero_archer'
  | 'hero_mage'
  | 'slime'
  | 'goblin'
  | 'boss'
  | 'pomodoro_boss'
  | 'treasure_goblin'
  | 'merchant'

export type FrameCounts = Record<AnimName, number>

export interface SpriteMeta {
  /** Archivos candidatos, en orden de preferencia. */
  files: readonly string[]
  frameWidth: number
  frameHeight: number
  /** Frames por fila (idle, walk, attack, hit, death). Se recortan al ancho real del PNG. */
  frames: FrameCounts
  /** Alto aproximado en pantalla (px). La escala entera se calcula a partir de él. */
  displayHeight: number
}

export const DEFAULT_FRAMES: FrameCounts = { idle: 4, walk: 4, attack: 4, hit: 2, death: 4 }

const normal = (files: string[]): SpriteMeta => ({
  files,
  frameWidth: 16,
  frameHeight: 16,
  frames: DEFAULT_FRAMES,
  displayHeight: 48,
})

const boss = (files: string[]): SpriteMeta => ({
  files,
  frameWidth: 24,
  frameHeight: 24,
  frames: DEFAULT_FRAMES,
  displayHeight: 72,
})

export const SPRITE_MANIFEST: Readonly<Record<SpriteKey, SpriteMeta>> = {
  hero_warrior: normal(['hero_warrior.png', 'hero.png']),
  hero_archer: normal(['hero_archer.png']),
  hero_mage: normal(['hero_mage.png']),
  slime: normal(['slime.png']),
  goblin: normal(['goblin.png']),
  boss: boss(['boss.png']),
  pomodoro_boss: boss(['pomodoro_boss.png']),
  treasure_goblin: normal(['treasure_goblin.png']),
  merchant: normal(['merchant.png']),
}

export const SPRITE_KEYS = Object.keys(SPRITE_MANIFEST) as SpriteKey[]

/** Escala entera (pixel-perfect) para que el frame mida ~displayHeight en pantalla. */
export function integerScale(meta: Pick<SpriteMeta, 'frameHeight' | 'displayHeight'>): number {
  return Math.max(1, Math.round(meta.displayHeight / meta.frameHeight))
}
