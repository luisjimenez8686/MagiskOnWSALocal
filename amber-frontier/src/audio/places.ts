import { noiseRng } from './instruments'

/**
 * (L5·83) Cómo suena cada piso. Lo que pasa en la escena se oye donde pasa: bajo tierra, con un eco cálido; arriba, limpio y con la
 * respuesta lejana de los pilares; bajo el agua, apagado. La Tableta, los avisos y las campanas están en la mano del jugador: no
 * tienen eco nunca.
 *
 * Funciones puras (sin Web Audio): `npm run test:sim` las comprueba en Node.
 */
export type SoundPlace = 'open' | 'mine' | 'sky' | 'sea'
export const SOUND_PLACES: readonly SoundPlace[] = ['open', 'mine', 'sky', 'sea']

export interface PlaceTone {
  /** Corta los agudos por encima y los graves por debajo (Hz). */
  readonly low: number
  readonly high: number
  /** Cuánto vuelve de las paredes (volumen eficaz del eco frente al sonido). */
  readonly echo: number
}
/** Al aire libre, como siempre: los filtros quedan fuera de lo que se oye. */
export const PLACE_TONE: Readonly<Record<SoundPlace, PlaceTone>> = {
  open: { low: 20000, high: 10, echo: 0 },
  mine: { low: 5200, high: 10, echo: 0.5 },
  sky: { low: 20000, high: 130, echo: 0.2 },
  sea: { low: 950, high: 10, echo: 0.28 },
}

/** Eco de un sitio: [segundos, corte (Hz), primeros rebotes (s), fuerza de cada uno]. */
interface Walls { readonly seconds: number; readonly cut: number; readonly bounces: readonly number[]; readonly grain: number; readonly tail: number }
const WALLS: Readonly<Record<Exclude<SoundPlace, 'open'>, Walls>> = {
  // Galería de roca: rebotes muy seguidos y una cola corta y mullida.
  mine: { seconds: 1.5, cut: 1500, bounces: [0.013, 0.021, 0.034, 0.047, 0.071], grain: 0.004, tail: 1 },
  // Los pilares de enfrente devuelven el sonido una vez, y los de más atrás, otra más floja.
  sky: { seconds: 1.3, cut: 2300, bounces: [0.34, 0.61, 0.93], grain: 0.03, tail: 0 },
  // El agua lo pega todo: una nube corta, sin rebotes sueltos.
  sea: { seconds: 0.7, cut: 700, bounces: [0.006, 0.015], grain: 0.01, tail: 1 },
}

/** Lo que devuelven las paredes tras una palmada, a izquierda y derecha. Con energía 1 en cada lado: `echo` dice cuánto se oye. */
export function placeEcho(place: Exclude<SoundPlace, 'open'>, rate: number): [Float32Array, Float32Array] {
  const w = WALLS[place]
  const make = (seed: number): Float32Array => {
    const rng = noiseRng(seed)
    const x = new Float32Array(Math.floor(w.seconds * rate))
    const n = x.length
    if (w.tail > 0) for (let i = 0; i < n; i++) {
      const t = i / rate
      x[i] = (rng() * 2 - 1) * Math.exp((-6.9 * t) / w.seconds) * Math.min(1, t / 0.012)
    }
    // Cada rebote es una nube diminuta: la roca nunca devuelve un golpe seco.
    w.bounces.forEach((at, k) => {
      const from = Math.floor(at * (0.96 + rng() * 0.08) * rate)
      const len = Math.max(8, Math.floor(w.grain * rate))
      const force = (w.tail > 0 ? 2.4 : 6) * 0.62 ** k
      for (let i = 0; i < len && from + i < n; i++) x[from + i] = (x[from + i] ?? 0) + (rng() * 2 - 1) * force * Math.sin((Math.PI * i) / len)
    })
    const a = 1 - Math.exp((-2 * Math.PI * w.cut) / rate)
    let y1 = 0
    let y2 = 0
    let energy = 0
    for (let i = 0; i < n; i++) {
      y1 += a * ((x[i] ?? 0) - y1)
      y2 += a * (y1 - y2)
      const v = y2 * Math.min(1, (n - i) / (0.1 * rate))
      x[i] = v
      energy += v * v
    }
    const k = 1 / Math.sqrt(energy + 1e-12)
    for (let i = 0; i < n; i++) x[i] = (x[i] ?? 0) * k
    return x
  }
  return [make(301 + w.cut), make(702 + w.cut)]
}
