/**
 * (L5·90) La última puerta del sonido. El juego tiene cuatro salidas (música, pistas del jugador, efectos y lugar), cada una con
 * su propio audio para poder dormirse por separado, y el sistema las suma sin mirar. Aquí se reparte el techo entre ellas: suene lo
 * que suene a la vez, la suma nunca llega al tope y nada se recorta.
 *
 * Cada salida pasa por un compresor muy ligero (solo trabaja en los picos) y por una curva que se redondea antes del techo.
 */

/** Las salidas que pueden sonar a la vez. La música del juego y las pistas propias se turnan: cuentan como una. */
export type Output = 'music' | 'fx' | 'nature'
export const OUTPUTS: readonly Output[] = ['music', 'fx', 'nature']

/**
 * Pico que puede dar cada salida con su volumen al máximo (medido con el juego sonando): la música en calma, la de una contención,
 * los efectos y el paisaje.
 */
export const PEAK = { music: 0.9, battle: 1.5, fx: 0.6, nature: 0.5 } as const
/** Lo que suman todas a la vez, como mucho: un pelo por debajo del tope digital. */
export const CEILING = 0.97

/**
 * Techo de cada salida según el pico que puede dar ahora (`PEAK` × su volumen): se reparten el tope en proporción. Con los volúmenes
 * de fábrica la música en calma casi no nota el limitador; a la que está en silencio no se le guarda sitio.
 */
export function shareOut(needs: Readonly<Record<Output, number>>): Record<Output, number> {
  const out: Record<Output, number> = { music: 0, fx: 0, nature: 0 }
  let sum = 0
  for (const o of OUTPUTS) sum += out[o] = Math.max(0, needs[o])
  if (sum > 0) for (const o of OUTPUTS) out[o] *= CEILING / sum
  return out
}

/** Lo que tarda una salida que se calla en ceder su sitio (s): más que cualquier fundido, para no estrujar lo que aún se apaga. */
const YIELD = 5

/**
 * Los techos de las tres salidas en cada momento. Una que sube recibe su parte enseguida; una que baja la va soltando poco a poco,
 * mientras lo que sonaba se apaga.
 */
export class Shares {
  private readonly held: Record<Output, number> = { music: 0, fx: 0, nature: 0 }

  update(needs: Readonly<Record<Output, number>>, dt: number): Record<Output, number> {
    for (const o of OUTPUTS) this.held[o] = Math.max(needs[o], this.held[o] - dt / YIELD)
    return shareOut(this.held)
  }
}

/** El compresor: entra 2,5 dB antes del techo, sin codo, aprieta deprisa y suelta despacio (no bombea). */
export const COMP = { threshold: -2.5, knee: 0, ratio: 12, attack: 0.004, release: 0.22 } as const

/**
 * Lo que el compresor de Web Audio sube por su cuenta (la «compensación» de la norma: la inversa de lo que baja un sonido a tope,
 * elevada a 0,6). Se quita después: lo que no llega al umbral debe sonar exactamente igual que sin limitador.
 */
export function makeup(threshold: number = COMP.threshold, ratio: number = COMP.ratio): number {
  return Math.pow(10, (-threshold * (1 - 1 / ratio) * 0.6) / 20)
}

/** Curva recta hasta `from` y redondeada después: por fuerte que entre, no pasa de 1. */
export function softCeiling(from = 0.8, n = 4097): Float32Array<ArrayBuffer> {
  const c = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1
    const a = Math.abs(x)
    c[i] = a <= from ? x : Math.sign(x) * (from + (1 - from) * Math.tanh((a - from) / (1 - from)))
  }
  return c
}

/** Hueco mínimo (el de una salida en silencio) y lo que tarda un techo en moverse (s). */
const FLOOR = 0.01
const GLIDE = 0.25

/** Puerta de una salida: se conecta a `input` lo que tenga que sonar. */
export class Limiter {
  readonly input: GainNode
  private readonly out: GainNode
  private top = 1

  constructor(private readonly ctx: BaseAudioContext) {
    // Se trabaja en una escala en la que el techo vale 1: subir antes y bajar después lo mismo.
    this.input = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = COMP.threshold
    comp.knee.value = COMP.knee
    comp.ratio.value = COMP.ratio
    comp.attack.value = COMP.attack
    comp.release.value = COMP.release
    const trim = ctx.createGain()
    trim.gain.value = 1 / makeup()
    const round = ctx.createWaveShaper()
    round.curve = softCeiling()
    this.out = ctx.createGain()
    this.input.connect(comp)
    comp.connect(trim)
    trim.connect(round)
    round.connect(this.out)
    this.out.connect(ctx.destination)
  }

  /** Techo de esta salida (0–1), de `shareOut`. */
  set ceiling(v: number) {
    const top = Math.min(1, Math.max(FLOOR, v))
    if (Math.abs(top - this.top) < 0.002) return
    this.top = top
    const now = this.ctx.currentTime
    // Todas las salidas se mueven a la vez y al mismo paso: por el camino la suma tampoco pasa del tope.
    this.input.gain.setTargetAtTime(1 / top, now, GLIDE)
    this.out.gain.setTargetAtTime(top, now, GLIDE)
  }
}
