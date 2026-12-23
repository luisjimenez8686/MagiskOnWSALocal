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
  flute: { zones: zones(64, 88, 4), gain: 0.36, pan: 0.16, reverb: 0.5, attack: 0.05, release: 0.28 },
  strings: { zones: zones(43, 79, 6), gain: 0.28, pan: 0, reverb: 0.4, attack: 0.9, release: 1.6 },
  choir: { zones: zones(49, 73, 6), gain: 0.27, pan: 0, reverb: 0.5, attack: 1.1, release: 1.9 },
  bass: { zones: zones(33, 58, 5), gain: 0.5, pan: 0, reverb: 0.08, attack: 0.004, release: 0.25 },
  drum: { zones: [38, 45], gain: 0.62, pan: 0, reverb: 0.3, attack: 0.001, release: 0.4 },
  tick: { zones: [66, 72, 80], gain: 0.42, pan: 0.22, reverb: 0.36, attack: 0.001, release: 0.2 },
  vibes: { zones: zones(62, 90, 4), gain: 0.56, pan: -0.14, reverb: 0.4, attack: 0.001, release: 0.7 },
  clarinet: { zones: zones(62, 90, 4), gain: 0.4, pan: 0.12, reverb: 0.4, attack: 0.02, release: 0.16 },
  pizz: { zones: zones(48, 84, 6), gain: 0.62, pan: -0.26, reverb: 0.34, attack: 0.001, release: 0.4 },
  stacc: { zones: zones(48, 90, 6), gain: 0.68, pan: 0.1, reverb: 0.3, attack: 0.001, release: 0.22 },
  horn: { zones: zones(48, 78, 5), gain: 0.62, pan: -0.2, reverb: 0.5, attack: 0.01, release: 0.26 },
  conga: { zones: [46, 53, 60, 67], gain: 0.52, pan: 0.24, reverb: 0.26, attack: 0.001, release: 0.3 },
  snare: { zones: [60], gain: 0.84, pan: -0.1, reverb: 0.3, attack: 0.001, release: 0.2 },
  shaker: { zones: [60], gain: 0.62, pan: -0.38, reverb: 0.2, attack: 0.001, release: 0.1 },
  bells: { zones: [60], gain: 0.5, pan: 0.38, reverb: 0.34, attack: 0.001, release: 0.2 },
  cymbal: { zones: [60], gain: 0.8, pan: 0.08, reverb: 0.4, attack: 0.001, release: 1.2 },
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

/** Tambor grande de parche: baja de tono al golpearlo y resuena corto. Cuanto más grave, más largo. */
function drum(midi: number): Float32Array {
  const f0 = 68 * Math.pow(2, (midi - 45) / 12)
  const x = seconds(1.6)
  const life = 0.3 * Math.pow(2, (45 - midi) / 12)
  let phase = 0
  for (let i = 0; i < x.length; i++) {
    const t = i / BAKE_RATE
    phase += (2 * Math.PI * f0 * (1 + 0.5 * Math.exp(-t / 0.045))) / BAKE_RATE
    x[i] = Math.sin(phase) * Math.exp(-t / life)
  }
  for (const [r, a, t] of [[1.59, 0.3, 0.12], [2.14, 0.18, 0.08], [2.65, 0.1, 0.05], [3.5, 0.06, 0.03]] as const) addMode(x, f0 * r, a, t, r)
  // El mazo contra el parche: lo que hace que se oiga también en unos altavoces pequeños.
  for (const [f, a, t] of [[310, 0.42, 0.022], [640, 0.26, 0.012], [1150, 0.14, 0.008], [2100, 0.06, 0.005]] as const) addMode(x, f, a, t, f)
  return finish(x, 2, 0.24)
}

/** Caja de madera, muy suave; por arriba suena a metal contra metal. */
function tick(midi: number): Float32Array {
  const k = Math.pow(2, (midi - 72) / 12)
  const x = seconds(0.6)
  for (const [f, a, t] of [[523, 1, 0.03], [1240, 0.35, 0.014], [2050, 0.12, 0.007]] as const) addMode(x, f * k, a, t)
  if (midi >= 78) for (const [f, a, t] of [[1410, 0.3, 0.09], [2270, 0.2, 0.07], [3390, 0.1, 0.05]] as const) addMode(x, f, a, t)
  return finish(x, 1.5, 0.12)
}

/** Vibráfono: láminas de aluminio largas y el motor que las mece. La voz de las burbujas. */
function vibes(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(2.8)
  const life = 1.05 * Math.pow(2, -(midi - 72) / 26)
  addMode(x, f0, 1, life)
  addMode(x, f0 * 1.0008, 0.3, life * 1.3, 0.6)
  addMode(x, f0 * 3.99, 0.16, life * 0.22)
  addMode(x, f0 * 9.7, 0.02, life * 0.06)
  for (let i = 0; i < x.length; i++) x[i] = (x[i] ?? 0) * (0.84 + 0.16 * Math.cos((2 * Math.PI * 5.4 * i) / BAKE_RATE))
  return finish(x, 2.2, 0.165)
}

/** Suma de armónicos que giran solos (sin una sola llamada a `sin` por muestra): `amp(n, t)` les da forma. */
function blown(x: Float32Array, f0: number, count: number, vibrato: number, amp: (n: number, t: number) => number): void {
  const step = 64
  for (let n = 1; n <= count; n++) {
    const f = n * f0
    if (f > 9000) break
    let re = 1
    let im = 0
    for (let from = 0; from < x.length; from += step) {
      const t = from / BAKE_RATE
      const w = ((2 * Math.PI * f) / BAKE_RATE) * (1 + vibrato * Math.min(1, Math.max(0, (t - 0.3) / 0.6)) * Math.sin(2 * Math.PI * 5.1 * t))
      const c = Math.cos(w)
      const s = Math.sin(w)
      const a0 = amp(n, t)
      const a1 = amp(n, t + step / BAKE_RATE)
      const end = Math.min(x.length, from + step)
      for (let i = from; i < end; i++) {
        x[i] = (x[i] ?? 0) + im * (a0 + ((a1 - a0) * (i - from)) / step)
        const r = re * c - im * s
        im = re * s + im * c
        re = r
      }
      // La rotación acumula un error minúsculo: se corrige en cada tramo.
      const g = 1 / Math.hypot(re, im)
      re *= g
      im *= g
    }
  }
}

/** Clarinete: caña y tubo cilíndrico, casi solo armónicos impares. */
function clarinet(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(3)
  const body = [0, 1, 0.045, 0.34, 0.05, 0.15, 0.03, 0.07, 0.015, 0.03]
  blown(x, f0, 9, 0.0022, (n, t) => (body[n] ?? 0) * Math.exp(-(n * f0) / 6500) * (1 - Math.exp(-t / (0.012 + 0.006 * n))) * (0.86 + 0.14 * Math.exp(-t / 0.25)))
  return finish(x, 14, 0.15)
}

/** Trompas: el metal se abre al atacar y se redondea al sostener. */
function horn(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(2.8)
  const shape = (n: number, t: number): number => {
    const f = n * f0
    const open = 1250 + 1900 * Math.exp(-t / 0.18)
    return (Math.exp(-f / open) / Math.pow(n, 0.25)) * (1 - Math.exp(-t / (0.018 + 0.007 * n)))
  }
  // Dos músicos: nadie afina igual que el de al lado.
  blown(x, f0 * 0.9985, 14, 0.0014, shape)
  blown(x, f0 * 1.0016, 14, 0.0018, (n, t) => shape(n, t) * 0.8)
  return finish(x, 22, 0.16)
}

/** Cuerda pulsada con el dedo por toda la sección: redonda y corta. */
function pizz(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(1.1)
  const life = 0.27 * Math.pow(2, -(midi - 60) / 26)
  for (const [cents, g, ph] of [[-4, 0.7, 0], [3, 1, 0.3], [7, 0.5, 0.8]] as const) {
    const f1 = f0 * Math.pow(2, cents / 1200)
    for (let n = 1; n <= 9; n++) addMode(x, n * f1, (g * Math.sin(n * Math.PI * 0.27) * Math.exp((-n * f1) / 2600)) / Math.pow(n, 1.1), life / (1 + 0.5 * (n - 1)), ph * n)
  }
  addMode(x, 130, 0.1, 0.03)
  return finish(x, 2.4, 0.17)
}

/** Arcos cortos: la sección entera ataca y suelta. Es el motor de la tensión. */
function stacc(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(0.8)
  const rng = noiseRng(midi * 131)
  for (let k = 0; k < 5; k++) {
    const f1 = f0 * Math.pow(2, ((rng() - 0.5) * 16) / 1200)
    for (let n = 1; n <= 16; n++) {
      const f = n * f1
      if (f > 6500) break
      addMode(x, f, Math.exp(-f / 2600) / Math.pow(n, 0.6), 0.15 / (1 + 0.05 * n), rng() * 6.28)
    }
  }
  return finish(x, 11, 0.16)
}

/** Tambor de mano: parche pequeño, seco y con tono. */
function conga(midi: number): Float32Array {
  const f0 = midiToFreq(midi)
  const x = seconds(0.9)
  let phase = 0
  const life = 0.17 * Math.pow(2, (53 - midi) / 16)
  for (let i = 0; i < x.length; i++) {
    const t = i / BAKE_RATE
    phase += (2 * Math.PI * f0 * (1 + 0.16 * Math.exp(-t / 0.018))) / BAKE_RATE
    x[i] = Math.sin(phase) * Math.exp(-t / life)
  }
  for (const [r, a, t] of [[1.59, 0.34, 0.06], [2.14, 0.24, 0.04], [2.92, 0.14, 0.026], [3.6, 0.09, 0.018], [6.1, 0.09, 0.01], [9.3, 0.05, 0.006]] as const) addMode(x, f0 * r, a, t, r * 2)
  return finish(x, 1.6, 0.19)
}

/** Grano filtrado que se apaga en milésimas: el roce de las semillas, los bordones de la caja. Nunca suena sostenido. */
function grain(x: Float32Array, seed: number, at: number, low: number, high: number, tau: number, rise: number, amp: number): void {
  const rng = noiseRng(seed)
  const kl = 1 - Math.exp((-2 * Math.PI * high) / BAKE_RATE)
  const kh = 1 - Math.exp((-2 * Math.PI * low) / BAKE_RATE)
  let a = 0
  let b = 0
  let h = 0
  const from = Math.floor(at * BAKE_RATE)
  const n = Math.min(x.length - from, Math.floor(tau * 7 * BAKE_RATE))
  for (let i = 0; i < n; i++) {
    const t = i / BAKE_RATE
    a += kl * (rng() * 2 - 1 - a)
    b += kl * (a - b)
    h += kh * (b - h)
    x[from + i] = (x[from + i] ?? 0) + (b - h) * amp * Math.min(1, t / rise) * Math.exp(-t / tau)
  }
}

/** Caja de marcha con bordones flojos. */
function snare(): Float32Array {
  const x = seconds(0.6)
  for (const [f, a, t] of [[188, 1, 0.06], [331, 0.5, 0.04], [474, 0.22, 0.028], [702, 0.12, 0.016]] as const) addMode(x, f, a, t, f)
  grain(x, 41, 0, 900, 4200, 0.042, 0.001, 2.4)
  return finish(x, 1.2, 0.15)
}

/** Maraca de semillas: un «chs» de cuatro centésimas. */
function shaker(): Float32Array {
  const x = seconds(0.4)
  grain(x, 17, 0, 2600, 6200, 0.02, 0.012, 1)
  return finish(x, 2, 0.05)
}

/** Cascabeles y pandereta: un puñado de láminas de latón. */
function bells(): Float32Array {
  const x = seconds(0.7)
  const rng = noiseRng(23)
  for (let k = 0; k < 16; k++) addMode(x, 2700 + rng() * 4300, 0.4 + rng() * 0.6, 0.035 + rng() * 0.07, rng() * 6.28, Math.floor(rng() * 0.012 * BAKE_RATE))
  return finish(x, 1.5, 0.07)
}

/** Plato con maza blanda: se abre despacio y se va. Son modos de metal, no ruido. */
function cymbal(): Float32Array {
  const x = seconds(3.2)
  const rng = noiseRng(59)
  for (let k = 0; k < 90; k++) {
    const f = 300 * Math.pow(2, rng() * 4.3)
    addMode(x, f, (0.3 + rng() * 0.7) * Math.exp(-f / 4200), 1.1 * Math.exp(-f / 5200) + 0.12, rng() * 6.28)
  }
  return finish(x, 38, 0.1)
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
    case 'drum': return { channels: [drum(midi)], midi, loop: false }
    case 'tick': return { channels: [tick(midi)], midi, loop: false }
    case 'vibes': return { channels: [vibes(midi)], midi, loop: false }
    case 'clarinet': return { channels: [clarinet(midi)], midi, loop: false }
    case 'pizz': return { channels: [pizz(midi)], midi, loop: false }
    case 'stacc': return { channels: [stacc(midi)], midi, loop: false }
    case 'horn': return { channels: [horn(midi)], midi, loop: false }
    case 'conga': return { channels: [conga(midi)], midi, loop: false }
    case 'snare': return { channels: [snare()], midi, loop: false }
    case 'shaker': return { channels: [shaker()], midi, loop: false }
    case 'bells': return { channels: [bells()], midi, loop: false }
    case 'cymbal': return { channels: [cymbal()], midi, loop: false }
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
