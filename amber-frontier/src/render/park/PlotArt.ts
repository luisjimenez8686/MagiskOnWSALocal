import type { FestivalId } from '../../game/park/Sanctuary'
import type { PieceId } from '../../game/park/Pedestals'
import type { DistrictId } from '../../game/park/Habitat'
import type { PlotKind } from '../../game/park/ParkMap'
import type { CladeId } from '../../game/progression/Cladogram'
import type { HabitatId } from '../../game/ParkSystem'
import type { SkeletonId } from '../../game/sanctuary/Lab'
import type { Diet, SpeciesId } from '../../game/speciesCatalog'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { tone, type Painter, type Ramp } from '../art/Painter'
import type { Depth, Motion, Sway } from '../Motion'
import { sway } from '../Motion'
import { ctx2d } from '../sprites/pixelArt'

/**
 * Láminas de un tramo del Santuario. El público camina por el paseo (z 0 por detrás de él, z 1 por delante) y
 * los animales van por delante del público y detrás de z 2. Una lámina con `amp` 0 no se mueve; las demás se
 * mecen con el viento o con el agua.
 */
export interface PlotLayers {
  readonly layers: readonly Sway[]
  readonly life: readonly Motion[]
  /** Público de las gradas, sentado y en pie (solo lagunas), y a qué altura se pinta la ola. */
  readonly crowd: readonly [HTMLCanvasElement, HTMLCanvasElement] | null
  /** Surtidores que solo se encienden durante la función del Oceanario. */
  readonly show: readonly Motion[]
}

export interface PlotSpec {
  readonly kind: PlotKind
  readonly id: SpeciesId | null
  readonly diet: Diet | null
  readonly w: number
  readonly phase: DayPhase
  readonly lit: boolean
  readonly level: number
  readonly seed: number
  readonly habitat: HabitatId
  readonly fence: number
  readonly amphibious: boolean
  readonly enrich: boolean
  /** Cerca de los recintos terrestres de cada lado (0 = no hay). */
  readonly fenceL: number
  readonly fenceR: number
  readonly prev: PlotKind | null
  readonly next: PlotKind | null
  readonly cafe: number
  readonly shop: number
  readonly museum: readonly SkeletonId[]
  /** (L5·2) Minerales expuestos, un bit por cada uno, y Jardinería Aérea en el recinto. */
  readonly minerals: number
  readonly aerial: boolean
  /** (L5·17) Arboleda fósil plantada con semillas de la mina (0 = no hay). */
  readonly flora: number
  /** (L5·10) Qué hay en cada pedestal de la plaza; vacío mientras no haya ninguna pieza puesta. */
  readonly honour: readonly (PieceId | null)[]
  readonly festival: FestivalId | null
  /** Decoraciones compradas (bit 0 estatua, 1 arco, 2 faroles). */
  readonly decor: number
  readonly dome: boolean
  /** (L4·71) Tecnologías investigadas, un bit por cada una, y (L4·72) si el barco sigue atracado. */
  readonly tech: number
  readonly docked: boolean
  /** (L4·61) Distrito temático del recinto; el que lo encabeza lleva además su nombre en un rótulo. */
  readonly district: DistrictId | null
  readonly districtName: string | null
  /** (L5·37) Pradera Mixta: con quién lo comparte y el nombre de su rótulo. */
  readonly mate: SpeciesId | null
  readonly meadowName: string | null
  /** (L5·43–45) Mirador Fotográfico, rama que expone el Museo esta semana y Favorito en el escaparate de la tienda. */
  readonly viewpoint: boolean
  readonly exhibit: CladeId | null
  readonly showcase: SpeciesId | null
}

/** Recoge las láminas de un tramo según se terminan. */
export class PlotBuilder {
  readonly layers: Sway[] = []
  life: Motion[] = []
  crowd: readonly [HTMLCanvasElement, HTMLCanvasElement] | null = null
  show: readonly Motion[] = []

  /** Lámina quieta. `x` = dónde empieza respecto al tramo. */
  still(p: Painter | HTMLCanvasElement, z: Depth, x = 0): void {
    const img = 'canvas' in p ? p.canvas() : p
    if ('life' in p) this.life.push(...p.life.map((m) => ({ ...m, x: m.x + x, z: z === 0 && m.z === 2 ? 2 : z })))
    this.layers.push({ img, x, base: img.height, top: 0, amp: 0, s: 0, z })
  }

  /** Lámina que se mece con el pie en `base`. */
  swing(p: Painter, z: Depth, base: number, amp: number, s: number, x = 0): void {
    const l = sway(p.canvas(), x, base, amp, s, z)
    if (l.top < l.img.height) this.layers.push(l)
  }

  add(...m: Motion[]): void {
    this.life.push(...m)
  }

  done(): PlotLayers {
    return { layers: this.layers, life: this.life, crowd: this.crowd, show: this.show }
  }
}

/** Estatua: el dibujo de un animal vaciado en metal o piedra, con el pie en `base`. */
export function statue(p: Painter, src: HTMLCanvasElement, cx: number, base: number, r: Ramp, flip = false): void {
  const d = ctx2d(src).getImageData(0, 0, src.width, src.height).data
  const x0 = Math.round(cx - src.width / 2)
  p.begin()
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) {
    const i = (y * src.width + (flip ? src.width - 1 - x : x)) * 4
    if ((d[i + 3] ?? 0) < 120) continue
    const l = ((d[i] ?? 0) * 0.3 + (d[i + 1] ?? 0) * 0.55 + (d[i + 2] ?? 0) * 0.15) / 255
    p.put(x0 + x, base - src.height + y, tone(r, (l - 0.5) * 2.3))
  }
  p.end({ ink: 0.6, shadow: 0.3 })
}
