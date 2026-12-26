import type { SCAPE } from '../../game/config'
import type { Growth } from '../../game/world/Scape'
import type { Painter } from '../art/Painter'
import type { Motion } from '../Motion'
import type { Env, Move, Plane } from '../backgrounds/biomeKit'
import type { Moves, Sheet } from '../backgrounds/bakeKit'
import type { Critters } from '../backgrounds/critters'

/**
 * Con qué se compone el paisaje de una isla (`game/world/Scape.ts` dice qué va dónde). Cada bioma declara sus planos y, en
 * cada uno, lo que crece: se hornean unas pocas variedades de cada planta o roca y se plantan una a una a lo largo de la isla.
 */
export type PlaneId = keyof typeof SCAPE.plane

/** Algo que crece. `w` es el sitio que ocupa; el lienzo es más ancho (`box`) para que quepan copas y frondas. */
export interface Stamp extends Growth {
  readonly box?: number
  /** Variedades que se hornean (2 si no se dice). */
  readonly n?: number
  /** Cómo se mueve; sin esto, está quieto. */
  readonly move?: Move
  /** `x` = su centro en el lienzo y `s` = semilla de la variedad. */
  paint(p: Painter, x: number, s: number, e: Env): void
  /** Luces propias, después del tinte de la hora. */
  glow?(p: Painter, x: number, s: number, e: Env): void
}

/** Una hilera: lo que puede salir y el aire que se deja en cada zona (en anchos). */
export interface Tier {
  readonly gap: readonly number[]
  readonly of: readonly Stamp[]
  /** Se pinta justo detrás de la hilera con este número; sin esto, en su propio orden. */
  readonly under?: number
}

export interface Layer {
  readonly plane: PlaneId
  /** Cuánto se funde con el horizonte. */
  readonly haze: number
  /** Terreno que se repite debajo (láminas de 480 px sin costura). */
  readonly base?: readonly Plane[]
  /** De atrás adelante. */
  readonly tiers: readonly Tier[]
  /** Bichos que van por este plano. */
  readonly critters?: Critters
  /** Por encima de lo plantado: copas, bruma, haces de luz. */
  readonly over?: readonly Plane[]
}

/** Una variedad ya horneada, recortada a lo pintado. */
export interface Sprite {
  readonly img: HTMLCanvasElement
  /** Del centro de la planta al borde izquierdo del recorte, y filas que ocupa. */
  readonly dx: number
  readonly top: number
  readonly bottom: number
  readonly move: Moves
  readonly amp: number
  readonly s: number
  readonly root: number
  readonly tip: number
  readonly life: readonly Motion[]
  /** Hasta dónde llega a cada lado del centro, con lo que se mueve. */
  readonly reach: number
}

export interface BakedLayer {
  readonly layer: Layer
  readonly base: readonly Sheet[]
  /** [hilera][planta][variedad] */
  readonly tiers: readonly (readonly (readonly Sprite[])[])[]
  readonly over: readonly Sheet[]
}
