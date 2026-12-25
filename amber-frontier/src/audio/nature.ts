import { noiseRng } from './instruments'

/**
 * Sonidos de la naturaleza esculpidos uno a uno (sin archivos). Un siseo continuo cansa y parece estática,
 * así que aquí casi nada es ruido: la lluvia son gotas, las hojas son crujidos diminutos, el mar son olas que
 * llegan y se retiran, y entre medias hay silencio y animales.
 *
 * Funciones puras (sin Web Audio): `npm run test:sim` las comprueba en Node.
 */

export const NATURE_RATE = 24000

/** Camas que se repiten sin costura. */
export type Bed = 'wind' | 'leaves' | 'rain' | 'rumble' | 'fire' | 'crickets' | 'deep' | 'sea' | 'cavern'
export const BEDS: readonly Bed[] = ['wind', 'leaves', 'rain', 'rumble', 'fire', 'crickets', 'deep', 'sea', 'cavern']
/** Sonidos sueltos. */
export type Call = 'whistle' | 'trill' | 'warble' | 'dove' | 'owl' | 'frog' | 'bubbles' | 'drip' | 'wave' | 'gust' | 'geyser' | 'crystal' | 'ice' | 'song' | 'echo'
export const CALLS: readonly Call[] = ['whistle', 'trill', 'warble', 'dove', 'owl', 'frog', 'bubbles', 'drip', 'wave', 'gust', 'geyser', 'crystal', 'ice', 'song', 'echo']
/** Versiones de cada llamada: nunca suena dos veces igual seguida. */
export const VARIANTS = 4

const TAU = Math.PI * 2

/** Curva lenta 0..1 que vuelve a su sitio al final del bucle: ráfagas irregulares sin salto. */
function swell(rng: () => number, cycles: readonly number[]): (u: number) => number {
  const parts = cycles.map((c, i) => ({ c, a: 1 / (i + 1.2), p: rng() * TAU }))
  const sum = parts.reduce((s, p) => s + p.a, 0)
  return (u) => {
    let v = 0
    for (const p of parts) v += p.a * Math.sin(TAU * p.c * u + p.p)
    return Math.min(1, Math.max(0, 0.5 + (0.75 * v) / sum))
  }
}

/** Grano: seno que nace y se apaga en milisegundos. Da la vuelta al final del bucle. */
export function grain(x: Float32Array, at: number, freq: number, tau: number, amp: number, slide = 0): void {
  const n = Math.ceil(tau * 6 * NATURE_RATE)
  const rise = Math.max(1, Math.min(n / 6, 0.0007 * NATURE_RATE))
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / NATURE_RATE
    phase += (TAU * freq * (1 + (slide * i) / n)) / NATURE_RATE
    const j = (at + i) % x.length
    x[j] = (x[j] ?? 0) + Math.sin(phase) * amp * Math.exp(-t / tau) * Math.min(1, i / rise)
  }
}

/** Aire: ruido muy filtrado cuyo tono y fuerza siguen a la ráfaga. Dos vueltas para que el bucle cierre. */
function air(x: Float32Array, rng: () => number, cut: (u: number) => number, level: (u: number) => number, resonance: number): void {
  const n = x.length
  const src = new Float32Array(n)
  for (let i = 0; i < n; i++) src[i] = rng() * 2 - 1
  let low = 0
  let band = 0
  let y = 0
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      const u = i / n
      const f = 2 * Math.sin((Math.PI * cut(u)) / NATURE_RATE)
      low += f * band
      band += f * ((src[i] ?? 0) - low - band / resonance)
      y += 0.35 * (low - y)
      if (pass === 1) x[i] = (x[i] ?? 0) + y * level(u)
    }
  }
}

export function normalise(x: Float32Array, rms: number, ceiling = 0.9): Float32Array {
  let e = 0
  let peak = 0
  for (const v of x) {
    e += v * v
    peak = Math.max(peak, Math.abs(v))
  }
  const g = Math.min(rms / Math.sqrt(e / x.length + 1e-12), ceiling / (peak + 1e-9))
  for (let i = 0; i < x.length; i++) x[i] = (x[i] ?? 0) * g
  return x
}

const buffer = (s: number): Float32Array => new Float32Array(Math.floor(s * NATURE_RATE))

/** Volumen eficaz de cada cama a ganancia 1 (la mezcla cuenta con él para no pasarse). */
export const BED_RMS: Readonly<Record<Bed, number>> = { wind: 0.042, leaves: 0.045, rain: 0.042, rumble: 0.055, fire: 0.05, crickets: 0.03, deep: 0.05, sea: 0.05, cavern: 0.034 }

export function bakeBed(bed: Bed): Float32Array {
  const rng = noiseRng(9001 + BEDS.indexOf(bed) * 77)
  switch (bed) {
    case 'wind': {
      const x = buffer(15)
      const g = swell(rng, [1, 2, 3, 5])
      air(x, rng, (u) => 150 + 230 * g(u), (u) => 0.12 + g(u) ** 2, 1.6)
      return normalise(x, BED_RMS.wind)
    }
    case 'leaves': {
      // Follaje: cientos de roces diminutos que se agrupan cuando pasa la brisa.
      const x = buffer(13)
      const g = swell(rng, [1, 2, 3, 4])
      for (let i = 0; i < x.length; i += 24) {
        const v = g(i / x.length)
        if (rng() < 0.0025 + 0.13 * v ** 3) grain(x, i, 1300 * Math.pow(3, rng()), 0.0012 + rng() * 0.0028, rng() ** 3 * (0.3 + v))
      }
      return normalise(x, BED_RMS.leaves)
    }
    case 'rain': {
      // Gotas de verdad: muchas pequeñas sobre las hojas y alguna gorda que hace «ploc».
      const x = buffer(11)
      air(x, rng, () => 340, () => 0.05, 0.8)
      const drops = Math.floor(11 * 95)
      for (let k = 0; k < drops; k++) {
        const big = rng() < 0.07
        const at = Math.floor(rng() * x.length)
        if (big) grain(x, at, 480 + rng() * 700, 0.012 + rng() * 0.012, 0.25 + rng() * 0.3, 0.5)
        else grain(x, at, 1100 * Math.pow(3.2, rng()), 0.0015 + rng() * 0.003, 0.05 + rng() ** 4 * 0.5)
      }
      return normalise(x, BED_RMS.rain)
    }
    case 'rumble': {
      const x = buffer(14)
      const g = swell(rng, [1, 3, 4, 7])
      air(x, rng, () => 70, (u) => 0.25 + g(u), 1.4)
      return normalise(x, BED_RMS.rumble)
    }
    case 'fire': {
      const x = buffer(12)
      const g = swell(rng, [2, 5, 9])
      air(x, rng, (u) => 120 + 90 * g(u), (u) => 0.1 + 0.25 * g(u), 0.9)
      for (let k = 0; k < 12 * 6; k++) {
        // Un chasquido casi nunca viene solo.
        let at = rng() * x.length
        const n = 1 + Math.floor(rng() ** 2 * 5)
        for (let j = 0; j < n; j++) {
          grain(x, Math.floor(at), 700 * Math.pow(4, rng()), 0.0012 + rng() * 0.003, rng() ** 3 * 0.9)
          at += (0.008 + rng() * 0.05) * NATURE_RATE
        }
      }
      return normalise(x, BED_RMS.fire)
    }
    case 'crickets': {
      const x = buffer(9)
      for (const [freq, every, amp, off] of [[4150, 0.9, 0.5, 0], [4480, 1.29, 0.32, 0.4], [3820, 1.8, 0.24, 0.7]] as const) {
        for (let t = off; t < 9 - 0.01; t += every) {
          const chirps = 3
          for (let c = 0; c < chirps; c++) for (let p = 0; p < 5; p++) grain(x, Math.floor((t + c * 0.11 + p * 0.017) * NATURE_RATE), freq, 0.0045, amp * (0.7 + 0.3 * rng()))
        }
      }
      return normalise(x, BED_RMS.crickets)
    }
    case 'deep': {
      // Bajo el agua: presión grave que se mece.
      const x = buffer(15)
      const g = swell(rng, [1, 2, 3])
      air(x, rng, (u) => 90 + 60 * g(u), (u) => 0.3 + 0.7 * g(u), 1.8)
      return normalise(x, BED_RMS.deep)
    }
    case 'sea': {
      // (L4·81) La orilla de noche: tres olas distintas que llegan, rompen y se retiran, pisándose un poco.
      const x = buffer(26)
      const surf = [[0.02, 0.34, 1], [0.37, 0.4, 0.72], [0.69, 0.33, 0.9]] as const
      const env = (u: number): number => {
        let v = 0
        for (const [at, span, a] of surf) {
          const w = (((u - at) % 1) + 1) % 1 / span
          if (w < 1) v += a * (w < 0.36 ? (w / 0.36) ** 2 : ((1 - w) / 0.64) ** 1.7)
        }
        return v
      }
      air(x, rng, (u) => 170 + 560 * Math.min(1, env(u)), (u) => 0.07 + env(u), 0.8)
      // Espuma: burbujas diminutas mientras el agua se retira.
      for (let i = 0; i < x.length; i += 40) {
        const e = Math.min(1, env(i / x.length))
        if (rng() < 0.09 * e * e) grain(x, i, 1100 * Math.pow(2.3, rng()), 0.0014 + rng() * 0.002, 0.035 * e * rng() ** 2)
      }
      return normalise(x, BED_RMS.sea)
    }
    case 'cavern': {
      // (L5·9) Gruta: aire quieto y grave, y un hilo de agua que cae al fondo en gotitas sueltas, cada una con su rebote.
      const x = buffer(19)
      const g = swell(rng, [1, 2, 3])
      air(x, rng, (u) => 95 + 45 * g(u), (u) => 0.18 + 0.3 * g(u), 1.2)
      for (let k = 0; k < 19 * 3.2; k++) {
        const at = rng() * x.length
        const f = 720 * Math.pow(2.6, rng())
        const a = 0.05 + rng() ** 2 * 0.16
        const far = 0.09 + rng() * 0.05
        for (let j = 0; j < 4; j++) grain(x, Math.floor(at + j * far * NATURE_RATE) % x.length, f * (1 - j * 0.004), 0.012 + rng() * 0.006, a * 0.5 ** j, 0.3)
      }
      return normalise(x, BED_RMS.cavern)
    }
  }
}

/** Silbido con cuerpo: tono que se desliza, algo de vibrato y un armónico tenue. */
export function whistle(x: Float32Array, at: number, length: number, from: number, to: number, amp: number, vibrato = 0, bend = 0): void {
  const n = Math.floor(length * NATURE_RATE)
  const start = Math.floor(at * NATURE_RATE)
  let phase = 0
  for (let i = 0; i < n && start + i < x.length; i++) {
    const u = i / n
    const f = from * Math.pow(to / from, u) * (1 + bend * Math.sin(Math.PI * u) + vibrato * Math.sin(TAU * 26 * (i / NATURE_RATE)))
    phase += (TAU * f) / NATURE_RATE
    const env = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 1.4
    x[start + i] = (x[start + i] ?? 0) + amp * env * (Math.sin(phase) + 0.12 * Math.sin(2 * phase))
  }
}

/** Aire libre: tres rebotes lejanos y apagados. Sin esto, un pájaro suena a juguete. */
export function outdoors(x: Float32Array, amount: number): Float32Array {
  for (const [ms, g] of [[83, 0.5], [149, 0.34], [241, 0.22], [370, 0.12]] as const) {
    const d = Math.floor((ms / 1000) * NATURE_RATE)
    let low = 0
    for (let i = x.length - 1; i >= d; i--) {
      low += 0.42 * ((x[i - d] ?? 0) - low)
      x[i] = (x[i] ?? 0) + low * g * amount
    }
  }
  return x
}

export function bakeCall(call: Call, variant: number): Float32Array {
  const rng = noiseRng(500 + CALLS.indexOf(call) * 101 + variant * 17)
  const r = (a: number, b: number): number => a + rng() * (b - a)
  switch (call) {
    case 'whistle': {
      const x = buffer(1.9)
      const f = r(2300, 3100)
      let t = 0.02
      for (let i = 0; i < 2 + Math.floor(rng() * 3); i++) {
        const len = r(0.1, 0.24)
        whistle(x, t, len, f * r(0.85, 1.2), f * r(0.8, 1.15), 0.5, 0, r(-0.05, 0.08))
        t += len + r(0.05, 0.16)
      }
      return normalise(outdoors(x, 0.7), 0.06)
    }
    case 'trill': {
      const x = buffer(1.8)
      const f = r(3000, 3900)
      const n = 7 + Math.floor(rng() * 6)
      for (let i = 0; i < n; i++) whistle(x, 0.02 + i * 0.075, 0.055, f * (1 - i * 0.008), f * 0.9, 0.5 * (0.5 + 0.5 * Math.sin((Math.PI * (i + 1)) / (n + 1))))
      return normalise(outdoors(x, 0.8), 0.05)
    }
    case 'warble': {
      const x = buffer(2.2)
      let t = 0.02
      const f = r(1900, 2500)
      for (let i = 0; i < 5; i++) {
        const len = r(0.09, 0.2)
        whistle(x, t, len, f * r(0.8, 1.35), f * r(0.8, 1.35), 0.45, 0.02, r(-0.12, 0.12))
        t += len + r(0.02, 0.07)
      }
      return normalise(outdoors(x, 0.8), 0.055)
    }
    case 'dove': {
      const x = buffer(2.6)
      const f = r(470, 560)
      whistle(x, 0.03, 0.22, f, f * 1.12, 0.5)
      whistle(x, 0.36, 0.5, f * 1.16, f * 0.98, 0.7, 0.004)
      whistle(x, 0.98, 0.4, f, f * 0.95, 0.45, 0.004)
      return normalise(outdoors(x, 0.5), 0.06)
    }
    case 'owl': {
      const x = buffer(3)
      const f = r(330, 400)
      whistle(x, 0.03, 0.26, f, f * 0.98, 0.6)
      whistle(x, 0.48, 0.18, f, f, 0.4)
      whistle(x, 0.78, 0.75, f * 1.02, f * 0.92, 0.7, 0.003)
      return normalise(outdoors(x, 0.9), 0.06)
    }
    case 'frog': {
      const x = buffer(1.6)
      const f = r(380, 620)
      for (let c = 0; c < 1 + Math.floor(rng() * 3); c++) {
        for (let p = 0; p < 9; p++) grain(x, Math.floor((0.02 + c * 0.34 + p * 0.021) * NATURE_RATE), f * (1 + p * 0.012), 0.009, 0.6 * Math.sin((Math.PI * (p + 1)) / 10))
      }
      return normalise(outdoors(x, 0.4), 0.06)
    }
    case 'bubbles': {
      const x = buffer(2)
      let t = 0.02
      for (let i = 0; i < 5 + Math.floor(rng() * 8); i++) {
        const f = r(280, 760)
        grain(x, Math.floor(t * NATURE_RATE), f, r(0.012, 0.03), r(0.2, 0.7), r(0.5, 1.1))
        t += r(0.03, 0.16)
      }
      return normalise(x, 0.06)
    }
    case 'drip': {
      const x = buffer(2)
      const f = r(820, 1350)
      ;[1, 0.4, 0.17, 0.07].forEach((a, i) => grain(x, Math.floor((0.02 + i * 0.27) * NATURE_RATE), f, 0.03, a * 0.6, 0.35))
      return normalise(x, 0.05)
    }
    case 'wave': {
      // Una ola: crece, rompe y se retira entre espuma. Después, silencio.
      const x = buffer(8)
      const top = r(0.28, 0.36)
      const env = (u: number): number => (u < top ? (u / top) ** 2.2 : Math.exp(-(u - top) * 5.2)) * Math.min(1, (1 - u) * 6)
      air(x, rng, (u) => 190 + 720 * env(u), env, 0.8)
      for (let k = 0; k < 420; k++) {
        const u = top + rng() ** 1.6 * 0.6
        grain(x, Math.floor(u * x.length * 0.98), 1400 * Math.pow(2.2, rng()), 0.0015 + rng() * 0.002, 0.09 * env(Math.min(1, u)) * rng() ** 2)
      }
      return normalise(x, 0.07)
    }
    case 'gust': {
      const x = buffer(6)
      const mid = r(0.35, 0.55)
      const env = (u: number): number => Math.exp(-(((u - mid) / 0.2) ** 2)) * Math.min(1, u * 12, (1 - u) * 12)
      air(x, rng, (u) => 230 + 420 * env(u), env, 1.5)
      return normalise(x, 0.045)
    }
    case 'geyser': {
      const x = buffer(4.5)
      const env = (u: number): number => Math.min(1, u * 7) * Math.exp(-u * 3.4) * Math.min(1, (1 - u) * 8)
      air(x, rng, (u) => 420 + 620 * env(u), env, 0.9)
      for (let i = 0; i < 26; i++) grain(x, Math.floor(rng() ** 1.5 * 0.7 * x.length), r(240, 620), r(0.01, 0.024), r(0.02, 0.1), 0.8)
      return normalise(x, 0.06)
    }
    case 'crystal': {
      // Las mismas notas que la pieza de la nieve: el paisaje también está afinado.
      const x = buffer(3.2)
      const f = [1318.5, 1661.2, 1975.5, 2489][variant % 4] ?? 1318.5
      const n = Math.floor(2.9 * NATURE_RATE)
      for (const [m, a, tau] of [[1, 0.5, 0.7], [1.003, 0.3, 0.9], [2.01, 0.08, 0.3]] as const) {
        for (let i = 0; i < n; i++) x[i] = (x[i] ?? 0) + Math.sin((TAU * f * m * i) / NATURE_RATE) * a * Math.exp(-i / NATURE_RATE / tau) * Math.min(1, i / 120)
      }
      return normalise(x, 0.04)
    }
    case 'ice': {
      // El hielo cruje lejos: golpes graves con cola.
      const x = buffer(2.6)
      let t = 0.02
      for (let i = 0; i < 2 + Math.floor(rng() * 3); i++) {
        const f = r(120, 260)
        grain(x, Math.floor(t * NATURE_RATE), f, 0.07, 0.6, -0.25)
        grain(x, Math.floor(t * NATURE_RATE), f * 2.7, 0.02, 0.2, -0.2)
        t += r(0.08, 0.5)
      }
      return normalise(outdoors(x, 1), 0.06)
    }
    case 'song': {
      // Canto de un gigante marino, muy lejos.
      const x = buffer(6)
      const f = r(150, 210)
      whistle(x, 0.05, 1.6, f, f * 1.5, 0.5, 0, 0.05)
      whistle(x, 1.9, 2.2, f * 1.42, f * 0.8, 0.6, 0, 0.08)
      return normalise(outdoors(outdoors(x, 1), 0.8), 0.07)
    }
    case 'echo': {
      // (L5·9) Una gota gorda en un charco de la gruta: el «ploc» y seis rebotes que se van apagando y oscureciendo.
      const x = buffer(3.4)
      const f = r(620, 1080)
      const wall = r(0.27, 0.36)
      for (let i = 0; i < 7; i++) {
        const at = Math.floor((0.02 + i * wall * (1 + i * 0.03)) * NATURE_RATE)
        const a = 0.6 * 0.52 ** i
        grain(x, at, f * (1 - i * 0.012), 0.034, a, 0.4)
        grain(x, at + Math.floor(0.021 * NATURE_RATE), f * 1.62, 0.014, a * 0.35 * 0.6 ** i, 0.2)
      }
      return normalise(x, 0.05)
    }
  }
}
