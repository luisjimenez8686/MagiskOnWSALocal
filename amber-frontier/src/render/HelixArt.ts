import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import type { BiomeId } from '../game/world/biomes'
import { mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from './art/Painter'

/**
 * (L5·51) Doble hélice del Secuenciador: una tira de fotogramas (uno debajo de otro) que la Tableta pasa con CSS. Hay dos: la hebra
 * ya leída, con los colores de la isla de la especie, y la que falta por leer, apagada. Se hornea al abrir el panel.
 */
export const HELIX_W = 300
export const HELIX_H = 40
export const HELIX_FRAMES = 20
/** Media vuelta por tira: las dos hebras son iguales de forma, así que a los 180° el dibujo ya casa consigo mismo salvo el color. */
const TURN = Math.PI * 2
const PITCH = 50
const REACH = 14
const RUNG = 7

/** Las dos hebras de cada isla: la de su vegetación o su agua y la de su roca o su luz. */
const STRANDS: Readonly<Record<BiomeId, readonly [string, string]>> = {
  fern_valley: ['#6fc04a', '#f0b429'], amber_canyon: ['#f59e0b', '#d9643a'], tar_marsh: ['#8fae3e', '#a078c8'],
  frost_plateau: ['#8fd0f0', '#e8f2fb'], coral_lagoon: ['#2fc4c0', '#f58a7a'], ash_peaks: ['#f2703a', '#b8a8b0'],
  geothermal_rift: ['#34d8e8', '#b07cf0'], ochre_dunes: ['#eab04e', '#d06a3c'], primordial_canopy: ['#3fae62', '#c9e05a'],
  magnolia_vale: ['#f29ac0', '#7cc05a'], permian_basin: ['#e0683f', '#b9b04a'], mirror_salt: ['#b9b4f0', '#9fe0f0'],
  golden_grove: ['#f2c23a', '#b8733a'], twilight_deep: ['#5a86e8', '#58e0c0'],
}

const DIM: readonly [Ramp, Ramp] = [ramp('#35525a', 0.5, '#14252b', '#5f7f86'), ramp('#2d464e', 0.5, '#14252b', '#52707a')]
const DIM_RUNG: readonly RGB[] = [rgb('#2c454c'), rgb('#33505a')]

export function helixSheet(id: SpeciesId, lit: boolean): HTMLCanvasElement {
  const [ca, cb] = STRANDS[SPECIES[id].biome]
  const strands = lit ? ([ramp(ca, 1, mixHex(ca), '#ffffff'), ramp(cb, 1, mixHex(cb), '#ffffff')] as const) : DIM
  const bases = lit ? [mix(rgb(ca), rgb('#ffffff'), 0.25), mix(rgb(cb), rgb('#ffffff'), 0.25), rgb('#fde68a'), mix(rgb(ca), rgb(cb), 0.5)] : DIM_RUNG
  const p = new Painter(HELIX_W, HELIX_H * HELIX_FRAMES)
  const mid = HELIX_H / 2
  for (let f = 0; f < HELIX_FRAMES; f++) {
    const top = f * HELIX_H
    const spin = (f / HELIX_FRAMES) * TURN
    const at = (x: number, s: number): number => (x / PITCH) * TURN + spin + s * Math.PI
    /** Una hebra en una columna: `front` = solo si pasa por delante. */
    const strand = (s: 0 | 1, front: boolean): void => {
      for (let x = 0; x < HELIX_W; x++) {
        const a = at(x, s)
        const z = Math.cos(a)
        if (z >= 0 !== front) continue
        const y = mid + Math.sin(a) * REACH
        // Más gruesa cuanto más cerca, y con el grosor medido a través de la hebra, no de la columna.
        const slope = Math.abs(((Math.cos(a) * REACH) / PITCH) * TURN)
        const half = (1.25 + z * 0.55) * Math.min(2.2, Math.sqrt(1 + slope * slope))
        for (let dy = Math.ceil(-half - 0.5); dy <= half + 0.5; dy++) {
          const k = dy / (half + 0.5)
          p.put(x, Math.round(top + y + dy), tone(strands[s], (front ? 0.35 : -0.6) - k * 0.55 + z * 0.25))
        }
      }
    }
    strand(0, false)
    strand(1, false)
    for (let i = 0, x = 4; x < HELIX_W - 2; i++, x += RUNG) {
      const y1 = Math.sin(at(x, 0)) * REACH
      const depth = Math.cos(at(x, 0))
      const span = Math.abs(y1) - 1.5
      if (span < 1) continue
      const pick = (i * 7 + (i >> 2) * 3) % 4
      const one = bases[pick % bases.length] ?? bases[0]
      const two = bases[(pick + 2) % bases.length] ?? bases[0]
      if (!one || !two) continue
      for (let y = -Math.floor(span); y <= span; y++) {
        const c = y * Math.sign(y1) > 0 ? one : two
        // El hueco del puente entre las dos bases, que se ve al ponerse de lado.
        if (Math.abs(y) < 1 && span > 5) continue
        p.put(x, Math.round(top + mid + y), mix(c, rgb('#16282e'), 0.18 + (1 - Math.abs(depth)) * 0.12))
        p.put(x + 1, Math.round(top + mid + y), mix(c, rgb('#16282e'), 0.42))
      }
    }
    strand(0, true)
    strand(1, true)
  }
  return p.canvas()
}

/** Sombra de una hebra: su mismo tono, hundido hacia el azul de la pizarra. */
function mixHex(c: string): string {
  const [r, g, b] = mix(rgb(c), rgb('#1a1f4a'), 0.62)
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`
}
