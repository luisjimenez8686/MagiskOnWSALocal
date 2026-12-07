import { translatedRecord } from '../../i18n'
import type { BiomeId } from './BiomeSystem'
import type { DayPhase } from './DayNightSystem'

/**
 * Escenario con parallax detrás del combate. Lógica pura: velocidades de capa, scroll suavizado
 * (frena con inercia cuando el héroe se detiene a pelear), reloj de animaciones ambientales y la
 * fase visual (reloj real o forzada desde Ajustes, sin tocar la jugabilidad nocturna).
 *
 * El dibujo (tiles en caché + elementos animados) vive en `src/render/backgrounds/`.
 */

export type BackgroundMode = 'full' | 'ground'
export type SceneTime = 'auto' | DayPhase

export const BACKGROUND = {
  /** Velocidades relativas al suelo (1.0x). */
  farSpeed: 0.15,
  midSpeed: 0.45,
  /** Escala del pixel art del escenario (1 píxel de arte = 2 px de pantalla). */
  scale: 2,
  /** Ancho del tile repetible en píxeles de arte (640 px en pantalla). */
  tileWidth: 320,
  /** Alto de las capas en píxeles de arte (128 px de pantalla, justo encima del suelo de 12 px). */
  layerHeight: 64,
  /** Desvanecido superior hacia el escritorio (px de pantalla). */
  fadePx: 24,
  /** Rapidez con la que el scroll visual alcanza al suelo (1/s); da el frenado suave. */
  easing: 5,
  opacityMin: 0.35,
  opacityMax: 1,
  opacityDefault: 0.85,
} as const

/** Nombre de la fase en los archivos PNG externos (`<bioma>_<hora>_layerN.png`). */
export const PHASE_FILE: Readonly<Record<DayPhase, string>> = { day: 'day', dusk: 'sunset', night: 'night' }

export const SCENE_TIME_LABEL: Readonly<Record<SceneTime, string>> = translatedRecord(
  ['auto', 'day', 'dusk', 'night'],
  (k) => `settings.sceneTime.${k}`,
)

export function isSceneTime(v: unknown): v is SceneTime {
  return v === 'auto' || v === 'day' || v === 'dusk' || v === 'night'
}

export function clampOpacity(v: number): number {
  return Math.min(BACKGROUND.opacityMax, Math.max(BACKGROUND.opacityMin, v))
}

export class BackgroundSystem {
  /** Scroll visual suavizado (px de pantalla a velocidad 1.0x). */
  scroll = 0
  /** Reloj de animaciones ambientales (nubes, estrellas, antorchas, aurora): nunca se detiene. */
  time = 0
  private velocity = 0
  private pending = 0

  /** El mundo avanzó `dx` px (solo ocurre mientras el héroe camina). */
  push(dx: number): void {
    this.pending += dx
  }

  update(dt: number): void {
    this.time += dt
    if (dt <= 0) return
    const target = this.pending / dt
    this.pending = 0
    const k = 1 - Math.exp(-BACKGROUND.easing * dt)
    this.velocity += (target - this.velocity) * k
    if (Math.abs(this.velocity) < 0.5 && target === 0) this.velocity = 0
    this.scroll += this.velocity * dt
  }

  /** Desplazamiento de una capa (px de pantalla) para tiles de `tilePx` px. */
  offset(speed: number, tilePx: number): number {
    const s = (this.scroll * speed) % tilePx
    return s < 0 ? s + tilePx : s
  }

  /** Fase que se dibuja: la real o la forzada en Ajustes. */
  static visualPhase(real: DayPhase, forced: SceneTime): DayPhase {
    return forced === 'auto' ? real : forced
  }

  static cacheKey(biome: BiomeId, phase: DayPhase): string {
    return `${biome}_${PHASE_FILE[phase]}`
  }
}
