/**
 * Máquina de estados de animación. Lógica pura: solo decide QUÉ animación y en qué momento está.
 * El renderer traduce esto a un frame concreto del spritesheet con `frameIndex()`.
 */
export type AnimName = 'idle' | 'walk' | 'attack' | 'hit' | 'death'

/** Orden de filas en todos los spritesheets. */
export const ANIM_ROWS: readonly AnimName[] = ['idle', 'walk', 'attack', 'hit', 'death']

const LOOPING: Readonly<Record<AnimName, boolean>> = {
  idle: true,
  walk: true,
  attack: false,
  hit: false,
  death: false,
}

/** Velocidad de reproducción de las animaciones en bucle (frames por segundo). */
const LOOP_FPS: Readonly<Record<AnimName, number>> = {
  idle: 4,
  walk: 8,
  attack: 10,
  hit: 10,
  death: 10,
}

export class AnimState {
  name: AnimName = 'idle'
  time = 0
  /** Duración de las animaciones de un solo disparo (s). */
  duration = 0

  get looping(): boolean {
    return LOOPING[this.name]
  }

  /** Progreso 0..1 de una animación de un solo disparo. */
  get progress(): number {
    return this.duration > 0 ? Math.min(1, this.time / this.duration) : 1
  }

  get finished(): boolean {
    return !this.looping && this.time >= this.duration
  }

  /** Cambia a una animación en bucle (no reinicia si ya está en ella). */
  loop(name: 'idle' | 'walk'): void {
    if (this.name === name) return
    this.name = name
    this.time = 0
    this.duration = 0
  }

  /** Reproduce una animación de un solo disparo desde el inicio. */
  play(name: 'attack' | 'hit' | 'death', duration: number): void {
    this.name = name
    this.time = 0
    this.duration = duration
  }

  update(dt: number): void {
    this.time += dt
  }
}

/** Frame a dibujar para una animación con `frameCount` frames. */
export function frameIndex(anim: AnimState, frameCount: number): number {
  if (frameCount <= 1) return 0
  if (anim.looping) return Math.floor(anim.time * LOOP_FPS[anim.name]) % frameCount
  return Math.min(frameCount - 1, Math.floor(anim.progress * frameCount))
}
