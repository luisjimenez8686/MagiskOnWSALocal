import { CALIBRATION, SPECIALIST } from '../../game/config'
import { AMBER } from '../art/build'
import { ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'

/**
 * (L5·30) Sellos de la calibración. Una pieza de nivel 5 que llega a C20, C50 o C100 se pinta con los niveles 6, 7 y 8:
 * herrajes pulidos sobre el oro, incrustaciones de ámbar y ámbar vivo, que de noche da su propia luz. Los detalles son de
 * uno a tres píxeles (3–8 cm a la escala de 62 px por persona) y van dentro de la silueta: la herramienta no crece.
 */
export type Seal = 0 | 1 | 2 | 3
export const SEALS = CALIBRATION.seals.length

export function sealOf(tier: number): Seal {
  const s = tier - SPECIALIST.maxGearTier
  return s >= 3 ? 3 : s === 2 ? 2 : s === 1 ? 1 : 0
}

/** Herraje: platino pulido, que se distingue del oro del nivel 5, y la ranura pavonada que lo remata. */
export const PLATE: Ramp = ramp('#dde8f4', 1, '#3c4a78', '#ffffff')
const GROOVE = rgb('#2b2c52')
/** Engaste de la gema. */
const SETTING = rgb('#4a2c30')

/** Colores del ámbar vivo. Son exactos y de uso exclusivo: `emberGlow` los busca en la lámina ya terminada. */
export const EMBER = [rgb('#fff1b8'), rgb('#ffc53d'), rgb('#ff931a')] as const

/** Ámbar de la pieza según su sello; `k` de −1 (sombra) a 1 (reflejo). */
export function amberOf(seal: Seal, k: number): RGB {
  return seal >= 3 ? (k > 0.45 ? EMBER[0] : k > -0.25 ? EMBER[1] : EMBER[2]) : tone(AMBER, k * 0.7 + 0.1)
}

/** Botón, hebilla o remate de un píxel o dos. */
export function studOf(tier: number, plain: RGB, k = 0.4): RGB {
  const s = sealOf(tier)
  return s === 0 ? plain : s === 1 ? tone(PLATE, 0.7) : amberOf(s, k)
}

/** Dónde lleva sus detalles una herramienta, en coordenadas propias (a = a lo largo, b = hacia abajo). */
export interface Fit {
  /** Anillas de metal que rodean la pieza en esos puntos de `a`. */
  readonly bands: readonly number[]
  /** Gemas [a, b, radio a, radio b]: la primera con el segundo sello, las demás con el tercero. */
  readonly gems: readonly (readonly [number, number, number, number])[]
  /** Veta de ámbar que recorre el metal con el tercer sello. */
  readonly vein?: (a: number, b: number) => boolean
}

/** Añade los detalles del sello a la pintura de una pieza, sin salirse de ella. Sin sello, devuelve la misma función. */
export function fitted(tier: number, fit: Fit, paint: (a: number, b: number) => RGB | null): (a: number, b: number) => RGB | null {
  const seal = sealOf(tier)
  if (seal === 0) return paint
  return (a, b) => {
    const base = paint(a, b)
    if (!base) return null
    if (seal >= 2) for (let i = 0; i < fit.gems.length && i < (seal === 2 ? 1 : 9); i++) {
      const g = fit.gems[i]
      if (!g) continue
      const u = (a - g[0]) / g[2]
      const v = (b - g[1]) / g[3]
      const d = u * u + v * v
      if (d <= 1) return amberOf(seal, 0.55 - u * 0.5 - v * 0.8)
      if (Math.hypot(Math.max(0, Math.abs(a - g[0]) - g[2]), Math.max(0, Math.abs(b - g[1]) - g[3])) < 0.75) return SETTING
    }
    if (seal >= 3 && fit.vein?.(a, b)) return amberOf(3, -0.1 - b * 0.1)
    for (const at of fit.bands) {
      if (a >= at && a < at + 1.5) return tone(PLATE, 0.6 - b * 0.18)
      if (a >= at + 1.5 && a < at + 2.3) return GROOVE
    }
    return base
  }
}

/** ¿Es uno de los tonos del ámbar vivo? */
const isEmber = (d: Uint8ClampedArray, i: number): boolean =>
  (d[i + 3] ?? 0) === 255 && EMBER.some((c) => Math.abs((d[i] ?? 0) - c[0]) < 1 && Math.abs((d[i + 1] ?? 0) - c[1]) < 1 && Math.abs((d[i + 2] ?? 0) - c[2]) < 1)

/** Halo de cada píxel vivo: [dx, dy, fuerza]. */
const HALO = [[1, 0, 0.3], [-1, 0, 0.3], [0, 1, 0.3], [0, -1, 0.3], [1, 1, 0.18], [-1, 1, 0.18], [1, -1, 0.18], [-1, -1, 0.18], [2, 0, 0.12], [-2, 0, 0.12], [0, 2, 0.12], [0, -2, 0.12]] as const

/** Lo que alumbra por sí mismo en una lámina de personas: los píxeles de ámbar vivo y su halo. Null si no hay ninguno. */
export function emberGlow(src: ImageData): ImageData | null {
  const { data, width: w, height: h } = src
  let out: Uint8ClampedArray<ArrayBuffer> | null = null
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (!isEmber(data, i)) continue
    out ??= new Uint8ClampedArray(new ArrayBuffer(data.length))
    for (let c = 0; c < 4; c++) out[i + c] = data[i + c] ?? 0
    for (const [dx, dy, k] of HALO) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const n = (ny * w + nx) * 4
      if (isEmber(data, n)) continue
      out[n] = EMBER[1][0]
      out[n + 1] = EMBER[1][1]
      out[n + 2] = EMBER[1][2]
      out[n + 3] = Math.min(150, (out[n + 3] ?? 0) + k * 255)
    }
  }
  return out ? new ImageData(out, w, h) : null
}
