import { midiToFreq } from '../game/audio/Score'
import type { Voice } from '../game/audio/Themes'

/**
 * Instrumentos esculpidos por síntesis física (sin archivos ni ruido): cada uno es la suma de los modos en
 * que vibra el objeto real (cuerda, lámina, tubo, parche). Se hornean una vez por zona del teclado, como el
 * arte del juego, y después solo se reproducen: tocar una nota cuesta lo mismo que copiar memoria.
 *
 * Funciones puras (sin Web Audio): `npm run test:sim` las comprueba en Node.
 */

/** Frecuencia de muestreo del horneado: cubre hasta 15 kHz y pesa un tercio menos que 48 kHz. */
export const BAKE_RATE = 32000

export interface Sample {
  /** Un canal, o dos en los colchones (estéreo real). */
  channels: Float32Array[]
  /** Nota a la que está afinado. */
  midi: number
  /** Se repite sin costura (colchones y cuerdas). */
  loop: boolean
}

export interface InstrumentSpec {
  /** Notas que se hornean; las intermedias se transportan un par de semitonos. */
  zones: readonly number[]
  /** Nivel en la mezcla. */
  gain: number
  /** −1 izquierda, 1 derecha. */
  pan: number
  /** Cuánto se va a la sala. */
  reverb: number
  /** Ataque y caída al soltar (s). */
  attack: number
  release: number
}

const zones = (from: number, to: number, step: number): number[] => {
  const out: number[] = []
  for (let m = from; m <= to; m += step) out.push(m)
  return out
}

export const INSTRUMENTS: Readonly<Record<Voice, InstrumentSpec>> = {
  piano: { zones: zones(50, 86, 4), gain: 0.62, pan: -0.06, reverb: 0.34, attack: 0.002, release: 0.5 },
  harp: { zones: zones(54, 86, 5), gain: 0.56, pan: 0.32, reverb: 0.4, attack: 0.001, release: 0.6 },
  marimba: { zones: zones(54, 84, 5), gain: 0.6, pan: 0.34, reverb: 0.3, attack: 0.001, release: 0.5 },
  kalimba: { zones: zones(54, 84, 5), gain: 0.6, pan: 0.28, reverb: 0.36, attack: 0.001, release: 0.5 },
  celesta: { zones: zones(62, 92, 5), gain: 0.4, pan: -0.34, reverb: 0.55, attack: 0.002, release: 0.9 },
  flute: { zones: zones(64, 84, 4), gain: 0.36, pan: 0.16, reverb: 0.5, attack: 0.05, release: 0.28 },
  strings: { zones: zones(43, 79, 6), gain: 0.28, pan: 0, reverb: 0.4, attack: 0.9, release: 1.6 },
  choir: { zones: zones(49, 73, 6), gain: 0.27, pan: 0, reverb: 0.5, attack: 1.1, release: 1.9 },
  bass: { zones: zones(33, 48, 5), gain: 0.5, pan: 0, reverb: 0.08, attack: 0.004, release: 0.25 },
  drum: { zones: [45], gain: 0.5, pan: 0, reverb: 0.3, attack: 0.001, release: 0.4 },
  tick: { zones: [72], gain: 0.42, pan: 0.22, reverb: 0.4, attack: 0.001, release: 0.2 },
}

/** Generador propio: dos horneados dan siempre el mismo instrumento. */
export function noiseRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Suma un modo de vibración: seno que se apaga con constante `tau`. Se corta al volverse inaudible. */
export function addMode(out: Float32Array, freq: number, amp: number, tau: number, phase = 0, from = 0, rate = BAKE_RATE): void {
  if (freq <= 0 || freq > rate * 0.46 || amp === 0) return
  const w = (2 * Math.PI * freq) / rate
  const k = Math.exp(-1 / (tau * rate))
  const c = Math.cos(w) * k
  const s = Math.sin(w) * k
  let re = Math.cos(phase) * amp
  let im = Math.sin(phase) * amp
  const n = Math.min(out.length - from, Math.ceil(tau * rate * Math.log(Math.abs(amp) / 2e-5)))
  for (let i = 0; i < n; i++) {
    out[from + i] = (out[from + i] ?? 0) + im
    const r = re * c - im * s
    im = re * s + im * c
    re = r
  }
}

/** Entrada y salida sin chasquidos, y mismo volumen percibido en todas las notas. */
function finish(x: Float32Array, attackMs: number, level: number): Float32Array {
  const a = Math.max(1, Math.floor((attackMs / 1000) * BAKE_RATE))
  for (let i = 0; i < a; i++) x[i] = (x[i] ?? 0) * (0.5 - 0.5 * Math.cos((Math.PI * i) / a))
  const f = Math.floor(0.25 * BAKE_RATE)
  for (let i = 0; i < f; i++) {
    const j = x.length - 1 - i
    if (j >= 0) x[j] = (x[j] ?? 0) * (i / f)
  }
  const n = Math.min(x.length, Math.floor(0.35 * BAKE_RATE))
  let e = 0
  let peak = 0
  for (let i = 0; i < n; i++) {
    const v = x[i] ?? 0
    e += v * v
    peak = Math.max(peak, Math.abs(v))
  }
  const g = Math.min(level / Math.sqrt(e / n + 1e-12), 0.95 / (peak + 1e-9))
  for (let i = 0; i < x.length; i++) x[i] = (x[i] ?? 0) * g
  return x
}

const seconds = (s: number): Float32Array => new Float32Array(Math.floor(s * BAKE_RATE))

/** Piano de fieltro: cuerda rígida (parciales algo estirados), macillo blando y dos cuerdas casi iguales por nota. */
function piano(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(Math.max(2.6, 5.4 - (midi - 48) * 0.07))
  const stiff = 0.00032 * Math.pow(2, (midi - 60) / 14)
  const life = 2.5 * Math.pow(2, -(midi - 60) / 17)
  const felt = 980 + f0 * 1.3
  for (let n = 1; n <= 18; n++) {
    const f = n * f0 * Math.sqrt(1 + stiff * n * n)
    if (f > 7000) break
    const a = (Math.exp(-(f - f0) / felt) * Math.abs(Math.sin((n * Math.PI) / 7.6))) / Math.pow(n, 0.7)
    const tau = life / (1 + 0.42 * (n - 1))
    // La cuerda suelta mucha energía al principio y canta bajito después.
    addMode(x, f * 0.99985, a * 0.66, tau * 0.45, n * 0.7)
    addMode(x, f * 1.00022, a * 0.34, tau * 1.5, n * 1.3)
  }
  // Madera del mueble al recibir el macillo.
  for (const [f, a, t] of [[92, 0.05, 0.03], [171, 0.04, 0.022], [263, 0.025, 0.016]] as const) addMode(x, f, a, t)
  return finish(x, 5, 0.17)
}

/** Arpa / guitarra de nailon: cuerda pulsada a un quinto de su largo, con la yema del dedo. */
function harp(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(Math.max(2, 3.8 - (midi - 54) * 0.05))
  const life = 1.35 * Math.pow(2, -(midi - 60) / 19)
  for (let n = 1; n <= 16; n++) {
    const f = n * f0 * (1 + 0.00006 * n * n)
    if (f > 7500) break
    const a = (Math.sin(n * Math.PI * 0.21) / Math.pow(n, 1.35)) * Math.exp(-f / 3600)
    addMode(x, f, a, life / (1 + 0.16 * (n - 1) + 0.012 * n * n), 0)
  }
  // Caja: dos resonancias suaves.
  addMode(x, 108, 0.05, 0.09)
  addMode(x, 214, 0.04, 0.06)
  return finish(x, 2.2, 0.16)
}

/** Marimba: lámina de palosanto afinada (modos 1 : 4 : 9,2) sobre un tubo, con baqueta de lana. */
function marimba(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(1.9)
  const life = 0.5 * Math.pow(2, -(midi - 60) / 20)
  addMode(x, f0, 1, life)
  addMode(x, f0 * 1.0013, 0.35, life * 1.3, 0.4)
  addMode(x, f0 * 3.98, 0.17, life * 0.2)
  addMode(x, f0 * 9.2, 0.03, life * 0.07)
  addMode(x, 145, 0.08, 0.014)
  return finish(x, 2.6, 0.17)
}

/** Kalimba: lengüeta metálica pulsada con el pulgar en una calabaza. */
function kalimba(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(2.4)
  const life = 0.72 * Math.pow(2, -(midi - 60) / 21)
  addMode(x, f0, 1, life)
  addMode(x, f0 * 2.001, 0.09, life * 0.6)
  addMode(x, f0 * 5.42, 0.055, life * 0.12)
  addMode(x, 196, 0.07, 0.035)
  addMode(x, 320, 0.03, 0.02)
  return finish(x, 2, 0.165)
}

/** Celesta: lámina de acero y resonador. Es el cristal de la nieve y los guiños. */
function celesta(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(3.4)
  const life = 1.25 * Math.pow(2, -(midi - 72) / 24)
  addMode(x, f0, 0.8, life)
  addMode(x, f0 * 1.0011, 0.5, life * 1.2, 0.5)
  addMode(x, f0 * 2, 0.1, life * 0.55)
  addMode(x, f0 * 4.02, 0.06, life * 0.25)
  addMode(x, f0 * 6.3, 0.015, life * 0.08)
  return finish(x, 2.4, 0.14)
}

/** Flauta de madera: casi un seno, con el vibrato que llega cuando la nota ya está asentada. */
function flute(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(4.2)
  let phase = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / BAKE_RATE
    const vib = Math.min(1, Math.max(0, (t - 0.35) / 0.9))
    const wave = Math.sin(2 * Math.PI * (4.7 + 0.25 * Math.sin(t * 1.3)) * t)
    phase += (2 * Math.PI * f0 * (1 + 0.0038 * vib * wave - 0.006 * Math.exp(-t / 0.035))) / BAKE_RATE
    const bright = 0.75 + 0.25 * Math.min(1, t / 0.4) + 0.12 * vib * wave
    x[i] = (Math.sin(phase) + bright * (0.2 * Math.sin(2 * phase + 0.4) + 0.085 * Math.sin(3 * phase + 1.1) + 0.02 * Math.sin(4 * phase))) * (1 + 0.07 * vib * wave)
  }
  return finish(x, 45, 0.16)
}

/** Contrabajo pellizcado, redondo. */
function bass(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(2.6)
  const life = 0.95 * Math.pow(2, -(midi - 40) / 26)
  ;[1, 0.52, 0.24, 0.1, 0.05, 0.02].forEach((a, i) => addMode(x, f0 * (i + 1) * (1 + 0.0001 * i * i), a, life / (1 + 0.45 * i), i * 0.5))
  return finish(x, 7, 0.2)
}

/** Tambor grande de parche: baja de tono al golpearlo y resuena corto. */
function drum(): Float32Array {
  const x = seconds(1.5)
  let phase = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / BAKE_RATE
    phase += (2 * Math.PI * (68 + 34 * Math.exp(-t / 0.045))) / BAKE_RATE
    x[i] = Math.sin(phase) * Math.exp(-t / 0.3)
  }
  for (const [r, a, t] of [[1.59, 0.3, 0.12], [2.14, 0.18, 0.08], [2.65, 0.1, 0.05], [3.5, 0.06, 0.03]] as const) addMode(x, 68 * r, a, t, r)
  return finish(x, 2, 0.24)
}

/** Caja de madera, muy suave. */
function tick(): Float32Array {
  const x = seconds(0.45)
  for (const [f, a, t] of [[523, 1, 0.03], [1240, 0.35, 0.014], [2050, 0.12, 0.007]] as const) addMode(x, f, a, t)
  return finish(x, 1.5, 0.12)
}

// ---------- Colchones ----------

/** FFT inversa compleja en el sitio (radix 2). */
function inverseFft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const a = re[i] ?? 0
      re[i] = re[j] ?? 0
      re[j] = a
      const b = im[i] ?? 0
      im[i] = im[j] ?? 0
      im[j] = b
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1
    const ang = (2 * Math.PI) / len
    const cos = new Float64Array(half)
    const sin = new Float64Array(half)
    for (let k = 0; k < half; k++) {
      cos[k] = Math.cos(ang * k)
      sin[k] = Math.sin(ang * k)
    }
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < half; k++) {
        const a = i + k
        const b = a + half
        const c = cos[k] as number
        const s = sin[k] as number
        const br = re[b] as number
        const bi = im[b] as number
        const xr = br * c - bi * s
        const xi = br * s + bi * c
        const ar = re[a] as number
        const ai = im[a] as number
        re[b] = ar - xr
        im[b] = ai - xi
        re[a] = ar + xr
        im[a] = ai + xi
      }
    }
  }
}

/** Largo del bucle de los colchones: 4,1 s, tan largo que no se nota que vuelve. */
const PAD_SIZE = 1 << 17

/**
 * Conjunto de muchos músicos a la vez: cada armónico se reparte en una campana estrecha de frecuencias (nadie
 * afina igual que el de al lado) y se pasa al tiempo con una sola FFT. Sale en estéreo y se repite sin costura.
 */
function ensemble(midi: number, kind: 'strings' | 'choir'): Float32Array[] {
  const f0 = midiToFreq(midi)
  const re = new Float64Array(PAD_SIZE)
  const im = new Float64Array(PAD_SIZE)
  const rng = noiseRng(midi * 7919 + (kind === 'choir' ? 13 : 0))
  const binHz = BAKE_RATE / PAD_SIZE
  const cents = kind === 'choir' ? 17 : 13
  for (let n = 1; n <= 28; n++) {
    const f = n * f0
    if (f > 5200) break
    const body = kind === 'choir'
      // Vocal «u» que se abre hacia la «a»: dos formantes anchos.
      ? (Math.exp(-(((f - 420) / 260) ** 2)) + 0.32 * Math.exp(-(((f - 900) / 330) ** 2)) + 0.05 * Math.exp(-(((f - 2600) / 600) ** 2)) + 0.05) / Math.pow(n, 0.55)
      : Math.exp(-f / 1050) / Math.pow(n, 0.75)
    const width = f * (Math.pow(2, cents / 1200) - 1)
    const half = Math.ceil((width * 3) / binHz)
    const mid = f / binHz
    for (let k = Math.max(1, Math.floor(mid - half)); k <= mid + half; k++) {
      const d = ((k - mid) * binHz) / width
      const a = body * Math.exp(-d * d) / Math.sqrt(width / binHz)
      // Dos espectros independientes (izquierda y derecha) en una sola transformada: L + iR.
      const pl = rng() * 2 * Math.PI
      const pr = rng() * 2 * Math.PI
      const lr = a * Math.cos(pl)
      const li = a * Math.sin(pl)
      const rr = a * Math.cos(pr)
      const ri = a * Math.sin(pr)
      re[k] = (re[k] ?? 0) + lr - ri
      im[k] = (im[k] ?? 0) + li + rr
      const m = PAD_SIZE - k
      re[m] = (re[m] ?? 0) + lr + ri
      im[m] = (im[m] ?? 0) - li + rr
    }
  }
  inverseFft(re, im)
  let e = 0
  for (let i = 0; i < PAD_SIZE; i++) e += (re[i] as number) ** 2 + (im[i] as number) ** 2
  const g = 0.14 / Math.sqrt(e / (2 * PAD_SIZE) + 1e-12)
  const L = new Float32Array(PAD_SIZE)
  const R = new Float32Array(PAD_SIZE)
  for (let i = 0; i < PAD_SIZE; i++) {
    // Un poco de centro común: ancho, pero que también suene bien en un solo altavoz.
    const l = (re[i] as number) * g
    const r = (im[i] as number) * g
    L[i] = l * 0.85 + r * 0.3
    R[i] = r * 0.85 + l * 0.3
  }
  return [L, R]
}

/** Hornea una zona del teclado de un instrumento. */
export function bakeSample(voice: Voice, midi: number): Sample {
  switch (voice) {
    case 'piano': return { channels: [piano(midi)], midi, loop: false }
    case 'harp': return { channels: [harp(midi)], midi, loop: false }
    case 'marimba': return { channels: [marimba(midi)], midi, loop: false }
    case 'kalimba': return { channels: [kalimba(midi)], midi, loop: false }
    case 'celesta': return { channels: [celesta(midi)], midi, loop: false }
    case 'flute': return { channels: [flute(midi)], midi, loop: false }
    case 'strings': return { channels: ensemble(midi, 'strings'), midi, loop: true }
    case 'choir': return { channels: ensemble(midi, 'choir'), midi, loop: true }
    case 'bass': return { channels: [bass(midi)], midi, loop: false }
    case 'drum': return { channels: [drum()], midi, loop: false }
    case 'tick': return { channels: [tick()], midi, loop: false }
  }
}

/** Zona horneada más cercana a una nota. */
export function zoneFor(voice: Voice, midi: number): number {
  const z = INSTRUMENTS[voice].zones
  let best = z[0] ?? midi
  for (const m of z) if (Math.abs(m - midi) < Math.abs(best - midi)) best = m
  return best
}

/**
 * Respuesta de una sala de madera grande (2,8 s): reflejos sueltos al principio y una cola que se oscurece.
 * No se oye nunca sola: es lo que deja flotando el piano.
 */
export function roomImpulse(rate: number): [Float32Array, Float32Array] {
  const len = Math.floor(rate * 2.8)
  const make = (seed: number): Float32Array => {
    const rng = noiseRng(seed)
    const x = new Float32Array(len)
    const pre = Math.floor(rate * 0.022)
    let y1 = 0
    let y2 = 0
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / rate
      const cut = 500 + 4200 * Math.exp(-t / 0.55)
      const a = 1 - Math.exp((-2 * Math.PI * cut) / rate)
      y1 += a * (rng() * 2 - 1 - y1)
      y2 += a * (y1 - y2)
      x[i] = y2 * Math.exp((-6.9 * t) / 2.6) * Math.min(1, t / 0.03)
    }
    for (let k = 0; k < 7; k++) {
      const at = Math.floor(rate * (0.011 + rng() * 0.06))
      x[at] = (x[at] ?? 0) + (0.16 - k * 0.018) * (rng() < 0.5 ? -1 : 1)
    }
    return x
  }
  return [make(101), make(202)]
}
