/** Constantes de gameplay y rendimiento. Cambiar aquí, nunca con números mágicos sueltos. */
export const TARGET_FPS = 30
/** dt máximo por frame (s): evita saltos enormes tras suspender el PC. */
export const MAX_DT = 0.1

export const HERO = {
  size: 32,
  walkSpeed: 45, // px/s
  jumpVelocity: 300, // px/s hacia arriba
  gravity: 1100, // px/s²
  flashDuration: 0.35, // s
  hitPadding: 4, // px extra alrededor del héroe para que sea fácil clicarlo
  colors: {
    body: '#3b82f6',
    outline: '#0f2a80',
    flash: '#facc15',
    flashOutline: '#a16207',
    eye: '#ffffff',
  },
} as const

/** Distancia (px) entre el suelo del héroe y el borde inferior de la ventana (la barra de tareas). */
export const GROUND_OFFSET = 2

export const REWARD = {
  goldPerClick: 10,
} as const

export const FLOATING_TEXT = {
  life: 1.1, // s
  riseSpeed: 36, // px/s
  /** Aparece por encima del punto más alto del salto (v²/2g ≈ 41px) para no taparse con el héroe. */
  spawnOffsetY: 46, // px sobre la cabeza del héroe
  font: 'bold 12px monospace',
  color: '#fde047',
  outline: '#422006',
} as const
