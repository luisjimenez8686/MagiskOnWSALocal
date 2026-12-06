import { BASTION } from '../config'

/** Escena visible: la expedición (combate) o el Bastión (descanso). Lógica pura. */
export type SceneMode = 'expedition' | 'bastion'

export class SceneSystem {
  mode: SceneMode = 'expedition'
  /** Mezcla del fundido: 0 = expedición, 1 = Bastión. */
  blend = 0
  /** Se entró automáticamente por inactividad (AFK). */
  enteredViaAfk = false
  /** Segundos de esta visita al Bastión. */
  visitSeconds = 0
  /** Si > 0, se vuelve a la expedición sola al acabar (visita del lunes). */
  autoReturn = 0

  get inBastion(): boolean {
    return this.mode === 'bastion'
  }

  enter(viaAfk: boolean, autoReturnSeconds = 0): boolean {
    if (this.mode === 'bastion') return false
    this.mode = 'bastion'
    this.enteredViaAfk = viaAfk
    this.visitSeconds = 0
    this.autoReturn = autoReturnSeconds
    return true
  }

  /** Devuelve los segundos de la visita (0 si no estaba en el Bastión). */
  leave(): number {
    if (this.mode !== 'bastion') return 0
    this.mode = 'expedition'
    this.enteredViaAfk = false
    this.autoReturn = 0
    return this.visitSeconds
  }

  /** Avanza el fundido. Devuelve true cuando la visita automática termina. */
  update(dt: number): boolean {
    const target = this.mode === 'bastion' ? 1 : 0
    const step = dt / BASTION.fadeSeconds
    this.blend = target > this.blend ? Math.min(target, this.blend + step) : Math.max(target, this.blend - step)
    if (this.mode !== 'bastion') return false
    this.visitSeconds += dt
    if (this.autoReturn > 0 && this.visitSeconds >= this.autoReturn) return true
    return false
  }
}

/**
 * Distribución horizontal de las estructuras (fracción del ancho). La comparten la lógica
 * (partículas de humo/chispas) y el renderer.
 */
export const BASTION_LAYOUT = {
  // Empieza a la derecha del mini HUD (≈ 450 px) para no quedar tapado en pantallas de 1280 px.
  smithy: 0.42,
  courtyard: 0.58,
  tavern: 0.75,
  arcane_tower: 0.91,
} as const

/** Puntos de las estructuras (px desde su centro / desde la línea de suelo). */
export const BASTION_ANCHORS = {
  /** Altura de la llama de la fogata. */
  fireTop: 8,
  /** Chimenea de la forja: desplazamiento X desde el centro y altura sobre el suelo. */
  chimneyDx: 18,
  chimneyTop: 62,
} as const
