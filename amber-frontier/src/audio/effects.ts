import type { ChoirPart, VocalFamily } from '../game/events/FxEvents'
import type { Voice } from '../game/audio/Themes'
import { BAKE_RATE, bakeSample, noiseRng, zoneFor } from './instruments'
import { grain, NATURE_RATE, normalise, outdoors, whistle } from './nature'

/**
 * Efectos y voces de los dinosaurios, esculpidos con los mismos materiales que la música: láminas de madera y
 * metal, parche, agua y cáscara. Nada de pitidos ni de ráfagas de ruido: acompañan al piano, no lo pisan.
 *
 * Funciones puras (sin Web Audio): `npm run test:sim` las comprueba en Node.
 */
export type SoundName =
  | 'click' | 'pickup' | 'coin' | 'notify' | 'shutter' | 'sonar' | 'flow' | 'rescue' | 'hatch' | 'levelUp' | 'flare'
  | 'calm' | 'darts' | 'scan' | 'warn' | 'dome' | 'resolved' | 'chest'
  // (L4·83) La Tableta y los logros, y (L4·86) las tres campanas del Pomodoro.
  | 'tab' | 'skeleton' | 'inclusion' | 'combo' | 'eyeDone' | 'bellField' | 'bellHarp' | 'bellSonar'
  | 'pick' | 'stabilize' | 'alarm' | 'dart' | 'shock'
  | 'dig' | 'crumble' | 'gem' | 'torch' | 'timber' | 'cart' | 'lift' | 'clank' | 'discovery'
  | 'spool' | 'settle' | 'glide' | 'rope' | 'bridge' | 'chip'
  // (L5·11–19) El cable, la losa, la gruta, las semillas, la resina, la tirolina y el relevo.
  | 'cable' | 'slab' | 'unseal' | 'grotto' | 'seeds' | 'resin' | 'zipline' | 'landing' | 'rest' | 'chomp' | 'ram' | 'spill'
  // (L5·21) El pico en la roca firme y el cincel junto al fósil.
  | 'pickFirm' | 'pickBone'
  // «El Acecho»: el corazón, el resuello del animal, olfatea, clava la mirada, cruje una rama y todos quietos.
  | 'heart' | 'breath' | 'sniff' | 'stare' | 'twig' | 'hush'
  // «Cara a cara»: el galope que se acerca y la bengala que lo frena.
  | 'gallop' | 'flash'
  // (L5·26) El lápiz sobre el papel.
  | 'sketch'
  | 'fork'
export const SOUND_NAMES: readonly SoundName[] = [
  'click', 'pickup', 'coin', 'notify', 'shutter', 'sonar', 'flow', 'rescue', 'hatch', 'levelUp', 'flare',
  'calm', 'darts', 'scan', 'warn', 'dome', 'resolved', 'chest',
  'tab', 'skeleton', 'inclusion', 'combo', 'eyeDone', 'bellField', 'bellHarp', 'bellSonar',
  'pick', 'stabilize', 'alarm', 'dart', 'shock',
  'dig', 'crumble', 'gem', 'torch', 'timber', 'cart', 'lift', 'clank', 'discovery',
  'spool', 'settle', 'glide', 'rope', 'bridge', 'chip',
  'cable', 'slab', 'unseal', 'grotto', 'seeds', 'resin', 'zipline', 'landing', 'rest', 'chomp', 'ram', 'spill',
  'pickFirm', 'pickBone',
  'heart', 'breath', 'sniff', 'stare', 'twig', 'hush',
  'gallop', 'flash', 'sketch', 'fork',
]

export const FX_RATE = NATURE_RATE

const buffer = (s: number): Float32Array => new Float32Array(Math.floor(s * FX_RATE))

/** Coloca una nota de un instrumento dentro del efecto. */
function strike(x: Float32Array, voice: Voice, midi: number, at: number, gain: number): void {
  const zone = zoneFor(voice, midi)
  const src = bakeSample(voice, zone).channels[0]
  if (!src) return
  const step = (Math.pow(2, (midi - zone) / 12) * BAKE_RATE) / FX_RATE
  const from = Math.floor(at * FX_RATE)
  for (let i = from, p = 0; i < x.length && p < src.length - 1; i++, p += step) {
    const k = Math.floor(p)
    const f = p - k
    x[i] = (x[i] ?? 0) + ((src[k] ?? 0) * (1 - f) + (src[k + 1] ?? 0) * f) * gain
  }
}

/** Nota sostenida de un instrumento en bucle (cuerdas): entra desde el silencio, se mantiene y se va. */
function pad(x: Float32Array, voice: Voice, midi: number, seconds: number, gain: number): void {
  const zone = zoneFor(voice, midi)
  const src = bakeSample(voice, zone).channels[0]
  if (!src || src.length < 2) return
  const step = (Math.pow(2, (midi - zone) / 12) * BAKE_RATE) / FX_RATE
  const n = Math.min(x.length, Math.floor(seconds * FX_RATE))
  const last = src.length - 1
  for (let i = 0, p = 0; i < n; i++, p = (p + step) % last) {
    const k = Math.floor(p)
    const f = p - k
    const env = Math.min(1, i / (0.35 * FX_RATE)) * Math.min(1, (n - i) / (0.6 * n))
    x[i] = (x[i] ?? 0) + ((src[k] ?? 0) * (1 - f) + (src[k + 1] ?? 0) * f) * gain * env * env
  }
}

/** Notas seguidas, como pasar el dedo por las láminas. */
function run(x: Float32Array, voice: Voice, notes: readonly number[], gap: number, gain: number, at = 0): void {
  notes.forEach((m, i) => strike(x, voice, m, at + i * gap, gain * (0.85 + (0.15 * i) / notes.length)))
}

/** Final suave: ningún efecto termina de golpe. */
function fade(x: Float32Array, tail = 0.3): Float32Array {
  const n = Math.min(x.length, Math.floor(tail * FX_RATE))
  for (let i = 0; i < n; i++) {
    const j = x.length - 1 - i
    x[j] = (x[j] ?? 0) * (i / n) ** 1.5
  }
  return x
}

/** Todas las melodías usan re pentatónica mayor (re mi fa# la si): encaja con cualquier pieza del juego. */
export function bakeEffect(name: SoundName): Float32Array {
  const rng = noiseRng(4000 + SOUND_NAMES.indexOf(name))
  switch (name) {
    case 'click': {
      // Botón de madera.
      const x = buffer(0.09)
      grain(x, 40, 690, 0.008, 0.8, -0.2)
      grain(x, 40, 1720, 0.0035, 0.3)
      return normalise(fade(x, 0.03), 0.05)
    }
    case 'pickup': {
      const x = buffer(0.8)
      run(x, 'kalimba', [81, 86], 0.06, 0.8)
      return normalise(fade(x), 0.035)
    }
    case 'coin': {
      // Dos monedas que se tocan: modos de disco metálico, muy cortos.
      const x = buffer(0.5)
      for (const [at, k] of [[0.002, 1], [0.045, 1.06]] as const) for (const [f, a, t] of [[2350, 0.5, 0.05], [3890, 0.26, 0.035], [5240, 0.1, 0.02]] as const) grain(x, Math.floor(at * FX_RATE), f * k, t, a)
      return normalise(fade(x, 0.2), 0.022)
    }
    case 'notify': {
      const x = buffer(2)
      run(x, 'celesta', [78, 81, 86], 0.13, 0.8)
      return normalise(fade(x, 0.8), 0.04)
    }
    case 'shutter': {
      // Obturador: resorte, cortinilla y tope.
      const x = buffer(0.22)
      for (const [at, f, a] of [[0.002, 2300, 0.7], [0.012, 1500, 0.4], [0.075, 1900, 0.6], [0.084, 980, 0.5]] as const) grain(x, Math.floor(at * FX_RATE), f, 0.0035, a)
      for (let i = 0; i < 26; i++) grain(x, Math.floor((0.018 + rng() * 0.055) * FX_RATE), 1500 + rng() * 2200, 0.0014, 0.12)
      return normalise(fade(x, 0.05), 0.045)
    }
    case 'sonar': {
      const x = buffer(2.2)
      for (let i = 0; i < 4; i++) whistle(x, 0.01 + i * 0.36, 0.34, 1175, 1160, 0.6 * 0.36 ** i)
      return normalise(fade(x, 0.5), 0.045)
    }
    case 'flow': {
      const x = buffer(2)
      run(x, 'harp', [62, 66, 69, 74, 78], 0.075, 0.8)
      return normalise(fade(x, 0.8), 0.05)
    }
    case 'rescue': {
      const x = buffer(1.6)
      run(x, 'marimba', [74, 78, 81], 0.1, 0.8)
      strike(x, 'celesta', 86, 0.3, 0.5)
      return normalise(fade(x, 0.5), 0.05)
    }
    case 'hatch': {
      // La cáscara cruje, se abre y alguien saluda.
      const x = buffer(1.7)
      for (const at of [0.01, 0.2, 0.27, 0.5]) {
        for (let i = 0; i < 9; i++) grain(x, Math.floor((at + rng() * 0.035) * FX_RATE), 1100 + rng() * 2300, 0.0018 + rng() * 0.002, 0.35 + rng() * 0.4)
      }
      whistle(x, 0.72, 0.12, 1500, 2050, 0.4, 0.01)
      whistle(x, 0.9, 0.17, 1650, 2300, 0.45, 0.012, 0.06)
      return normalise(outdoors(fade(x, 0.4), 0.3), 0.045)
    }
    case 'levelUp': {
      const x = buffer(2.2)
      run(x, 'marimba', [62, 66, 69, 74], 0.09, 0.9)
      run(x, 'celesta', [81, 86], 0.12, 0.6, 0.38)
      return normalise(fade(x, 0.8), 0.06)
    }
    case 'flare': {
      // Bengala: sube silbando y se abre en chispas.
      const x = buffer(1.7)
      whistle(x, 0.01, 0.42, 520, 1350, 0.4, 0.003)
      for (let i = 0; i < 90; i++) {
        const u = rng() ** 1.7
        grain(x, Math.floor((0.42 + u * 0.95) * FX_RATE), 1200 + rng() * 2400, 0.0022, 0.5 * (1 - u))
      }
      strike(x, 'celesta', 78, 0.42, 0.9)
      strike(x, 'celesta', 85, 0.46, 0.6)
      return normalise(fade(x, 0.4), 0.055)
    }
    case 'calm': {
      const x = buffer(3)
      run(x, 'kalimba', [62, 69, 74, 78, 76, 74], 0.2, 0.8)
      return normalise(fade(x, 0.9), 0.045)
    }
    case 'darts': {
      // Seis soplidos cortos de cerbatana, cada uno con su «toc».
      const x = buffer(1.3)
      for (let i = 0; i < 6; i++) {
        const at = 0.01 + i * 0.16 + rng() * 0.02
        whistle(x, at, 0.07, 700, 380, 0.5)
        grain(x, Math.floor((at + 0.075) * FX_RATE), 420 + rng() * 120, 0.012, 0.5, -0.2)
      }
      return normalise(fade(x, 0.2), 0.045)
    }
    case 'scan': {
      const x = buffer(1.2)
      ;[880, 988, 1175].forEach((f, i) => whistle(x, 0.01 + i * 0.15, 0.13, f, f * 1.01, 0.5))
      return normalise(outdoors(fade(x, 0.3), 0.6), 0.04)
    }
    case 'warn': {
      // Aviso: dos golpes de tambor y una lámina grave. Alerta, sin sobresalto.
      const x = buffer(1.5)
      strike(x, 'drum', 45, 0, 0.9)
      strike(x, 'drum', 47, 0.24, 1)
      strike(x, 'marimba', 57, 0.24, 0.7)
      return normalise(fade(x, 0.4), 0.075)
    }
    case 'dome': {
      const x = buffer(2)
      strike(x, 'drum', 40, 0, 1)
      whistle(x, 0.02, 0.9, 165, 330, 0.5)
      whistle(x, 0.12, 1.2, 494, 660, 0.18, 0.002)
      return normalise(fade(x, 0.5), 0.07)
    }
    case 'resolved': {
      const x = buffer(1.6)
      strike(x, 'marimba', 69, 0, 0.8)
      strike(x, 'marimba', 74, 0.12, 0.9)
      strike(x, 'celesta', 81, 0.12, 0.4)
      return normalise(fade(x, 0.5), 0.05)
    }
    case 'chest': {
      const x = buffer(2.8)
      run(x, 'harp', [62, 66, 69, 74, 78, 81], 0.075, 0.8)
      run(x, 'celesta', [86, 90], 0.14, 0.5, 0.46)
      strike(x, 'bass', 38, 0, 0.7)
      return normalise(fade(x, 1), 0.065)
    }
    case 'tab': {
      // Una ficha de cartón que se pasa: el roce de la hoja y dos toques de madera muy cortos.
      const x = buffer(0.13)
      for (let i = 0; i < 34; i++) {
        const u = i / 34
        grain(x, Math.floor((0.003 + u * 0.05 + rng() * 0.004) * FX_RATE), 900 + 1500 * u + rng() * 500, 0.0012 + rng() * 0.001, 0.16 * Math.sin(Math.PI * Math.min(1, u + 0.1)))
      }
      grain(x, Math.floor(0.052 * FX_RATE), 540, 0.009, 0.75, -0.15)
      grain(x, Math.floor(0.058 * FX_RATE), 1180, 0.004, 0.32)
      return normalise(fade(x, 0.04), 0.042)
    }
    case 'skeleton': {
      // Los huesos encajan uno a uno, de abajo arriba, y la sala entera se ilumina.
      const x = buffer(3.6)
      for (const [i, midi] of [50, 57, 62, 66, 69].entries()) {
        strike(x, 'marimba', midi, 0.02 + i * 0.13, 0.85)
        grain(x, Math.floor((0.02 + i * 0.13) * FX_RATE), 1250 + i * 130, 0.003, 0.05)
      }
      pad(x, 'strings', 62, 3.2, 0.26)
      strike(x, 'bass', 38, 0.72, 0.8)
      run(x, 'celesta', [74, 78, 81, 86], 0.11, 0.55, 0.76)
      return normalise(fade(outdoors(x, 0.4), 1.2), 0.06)
    }
    case 'inclusion': {
      // El ámbar cede con un crujido mínimo y suelta la luz que guardaba.
      const x = buffer(2.8)
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.004 + rng() * 0.16) * FX_RATE), 1500 + rng() * 1500, 0.0022, 0.1 + rng() * 0.16, -0.2)
      strike(x, 'kalimba', 66, 0.2, 0.7)
      run(x, 'kalimba', [73, 78, 81], 0.12, 0.6, 0.32)
      run(x, 'celesta', [85, 90], 0.2, 0.3, 0.7)
      return normalise(fade(outdoors(x, 0.7), 1.1), 0.042)
    }
    case 'combo': {
      // Dos manos a la vez que se cruzan: una sube, la otra baja y se encuentran en la tónica.
      const x = buffer(2.4)
      run(x, 'marimba', [57, 62, 66, 69], 0.055, 0.8)
      run(x, 'harp', [81, 78, 76, 74], 0.055, 0.7)
      strike(x, 'bass', 38, 0.24, 0.9)
      for (const midi of [62, 69, 74]) strike(x, 'marimba', midi, 0.26, 0.6)
      strike(x, 'celesta', 86, 0.34, 0.45)
      return normalise(fade(x, 0.9), 0.058)
    }
    case 'eyeDone': {
      // Soltar el aire: dos cuerdas que se abren despacio y una nota clara al final.
      const x = buffer(3.4)
      pad(x, 'strings', 62, 3.1, 0.5)
      pad(x, 'strings', 69, 3.1, 0.36)
      run(x, 'vibes', [74, 78], 0.34, 0.5, 0.5)
      strike(x, 'celesta', 81, 1.25, 0.34)
      return normalise(fade(outdoors(x, 0.5), 1.2), 0.042)
    }
    case 'bellField': {
      // Campana de campo: los parciales de una campana de bronce (zumbido, fundamental, tercera menor, quinta, octava).
      const x = buffer(4.6)
      for (const [at, force] of [[0.004, 1], [0.95, 0.62]] as const) {
        for (const [ratio, amp, tau] of [[0.5, 0.5, 0.75], [1, 0.62, 0.55], [1.183, 0.34, 0.42], [1.506, 0.2, 0.34], [2, 0.36, 0.3], [2.514, 0.12, 0.2], [2.662, 0.1, 0.18], [3.011, 0.07, 0.14]] as const) {
          grain(x, Math.floor(at * FX_RATE), 587.33 * ratio, tau, amp * force)
        }
        grain(x, Math.floor(at * FX_RATE), 1900, 0.004, 0.05 * force)
      }
      return normalise(fade(outdoors(x, 0.8), 1.6), 0.037)
    }
    case 'bellHarp': {
      // Arpa Lo-Fi: un acorde de novena que baja como quien cierra un cuaderno, con la cinta algo floja.
      const x = buffer(4.2)
      const soft = [81, 78, 76, 73, 69, 66, 62] as const
      soft.forEach((midi, i) => strike(x, 'harp', midi, 0.01 + i * 0.12 + i * i * 0.006, 0.85 - i * 0.03))
      strike(x, 'vibes', 74, 1.12, 0.42)
      strike(x, 'bass', 38, 1.12, 0.7)
      const wobble = new Float32Array(x.length)
      for (let i = 0; i < x.length; i++) {
        const p = i - (1 + Math.sin((i / FX_RATE) * Math.PI * 2 * 0.9)) * 9
        const k = Math.max(0, Math.floor(p))
        const f = Math.max(0, p) - k
        wobble[i] = (x[k] ?? 0) * (1 - f) + (x[k + 1] ?? 0) * f
      }
      return normalise(fade(wobble, 1.4), 0.068)
    }
    case 'bellSonar': {
      // Sonar suave: un pulso redondo que se aleja en el agua, cada eco más lejos y más oscuro.
      const x = buffer(4.4)
      for (const [i, g] of [1, 0.46, 0.2, 0.09].entries()) {
        const at = Math.floor((0.01 + i * 0.78) * FX_RATE)
        const n = Math.floor(1.5 * FX_RATE)
        for (let k = 0; k < n && at + k < x.length; k++) {
          const s = k / FX_RATE
          const env = Math.min(1, s / 0.03) * Math.exp(-s / 0.34)
          const w = Math.PI * 2 * s
          x[at + k] = (x[at + k] ?? 0) + g * env * (Math.sin(w * 587.33) + 0.3 * Math.sin(w * 440) + (0.16 / (i + 1)) * Math.sin(w * 1174.66))
        }
      }
      return normalise(fade(outdoors(x, 0.9), 1.4), 0.031)
    }
    case 'pick': {
      // Excavación: la punta del pico da en la piedra, el golpe sordo del suelo y cuatro chinas que ruedan.
      const x = buffer(0.6)
      grain(x, 40, 1240, 0.014, 0.55)
      grain(x, 40, 2060, 0.007, 0.26)
      grain(x, 60, 172, 0.034, 0.7, -0.25)
      for (let i = 0; i < 6; i++) grain(x, Math.floor((0.07 + rng() * 0.26) * FX_RATE), 640 + rng() * 900, 0.004 + rng() * 0.004, 0.16 * (1 - i / 8))
      return normalise(outdoors(fade(x, 0.2), 0.4), 0.03)
    }
    case 'pickFirm': {
      // Segunda capa: la roca está sana. Golpe más hondo y cerrado, un armónico de piedra y una lasca que cae.
      const x = buffer(0.75)
      grain(x, 40, 860, 0.018, 0.5)
      grain(x, 40, 1420, 0.009, 0.24)
      grain(x, 60, 118, 0.055, 0.85, -0.3)
      grain(x, Math.floor(0.006 * FX_RATE), 430, 0.05, 0.3)
      for (let i = 0; i < 3; i++) grain(x, Math.floor((0.16 + i * 0.075 + rng() * 0.03) * FX_RATE), 520 + rng() * 320, 0.009, 0.2 * (1 - i / 4))
      return normalise(outdoors(fade(x, 0.25), 0.5), 0.031)
    }
    case 'pickBone': {
      // Junto al fósil se cambia el pico por el cincel: tres toques finos y dos pasadas de cepillo.
      const x = buffer(1.05)
      for (const [at, f, g] of [[0.004, 1980, 0.5], [0.13, 2140, 0.42], [0.255, 1890, 0.36]] as const) {
        grain(x, Math.floor(at * FX_RATE), f, 0.01, g)
        grain(x, Math.floor(at * FX_RATE), f * 0.37, 0.02, g * 0.55)
        grain(x, Math.floor(at * FX_RATE), 236, 0.03, g * 0.4, -0.1)
      }
      for (let k = 0; k < 2; k++) for (let i = 0; i < 46; i++) {
        const u = i / 46
        grain(x, Math.floor((0.44 + k * 0.24 + u * 0.17) * FX_RATE), 900 + rng() * 1300, 0.003 + rng() * 0.003, 0.05 * Math.sin(u * Math.PI))
      }
      return normalise(outdoors(fade(x, 0.25), 0.4), 0.026)
    }
    case 'heart': {
      // Dos golpes de parche, sordos: el segundo, más corto y más hondo.
      const x = buffer(0.62)
      for (const [at, f, g, tau] of [[0.012, 62, 0.9, 0.055], [0.235, 52, 0.62, 0.045]] as const) {
        grain(x, Math.floor(at * FX_RATE), f, tau, g, -0.3)
        grain(x, Math.floor(at * FX_RATE), f * 2.1, tau * 0.6, g * 0.36, -0.3)
        grain(x, Math.floor(at * FX_RATE), f * 3.7, tau * 0.3, g * 0.12, -0.2)
      }
      return normalise(fade(x, 0.2), 0.06)
    }
    case 'breath': {
      // Un pecho enorme: aire que entra y sale más largo, con el ronquido debajo.
      const x = buffer(2.5)
      voice(x, rng, { at: 0.02, length: 0.8, pitch: arc(38, 46, 42, 0.6), force: hold(0.45, 0.6), cavities: [[430, 260, 1], [980, 380, 0.4]], rough: 0.9, breath: 2.2 })
      voice(x, rng, { at: 1.0, length: 1.2, pitch: arc(44, 40, 29, 0.2), force: hold(0.12, 0.3), cavities: [[190, 120, 1], [420, 220, 0.8], [900, 320, 0.22]], rough: 0.8, breath: 1.7 })
      return normalise(outdoors(fade(x, 0.4), 0.7), 0.04)
    }
    case 'sniff': {
      // Tres resoplidos cortos por la nariz.
      const x = buffer(1.1)
      for (const [at, len, g] of [[0.01, 0.11, 0.7], [0.2, 0.12, 0.85], [0.42, 0.26, 1]] as const) voice(x, rng, { at, length: len, pitch: () => 52, force: (u) => hold(0.3, 0.55)(u) * g, cavities: [[720, 300, 1], [1450, 420, 0.5]], rough: 0.8, breath: 2.6 })
      return normalise(outdoors(fade(x, 0.25), 0.5), 0.034)
    }
    case 'stare': {
      // Cuerdas graves a medio tono una de otra, y un golpe de parche: ha levantado la cabeza.
      const x = buffer(2.3)
      grain(x, 40, 56, 0.16, 0.5, -0.25)
      pad(x, 'strings', 50, 2.2, 0.5)
      pad(x, 'strings', 51, 2, 0.34)
      return normalise(fade(x, 0.8), 0.05)
    }
    case 'twig': {
      // Rama seca: el chasquido, y las astillas que caen.
      const x = buffer(0.55)
      for (const [at, f, tau, g] of [[0.004, 1240, 0.006, 0.9], [0.005, 610, 0.012, 0.7], [0.016, 1720, 0.004, 0.5], [0.021, 330, 0.02, 0.4]] as const) grain(x, Math.floor(at * FX_RATE), f, tau, g, -0.2)
      for (let i = 0; i < 12; i++) grain(x, Math.floor((0.05 + rng() * 0.3) * FX_RATE), 700 + rng() * 1300, 0.003 + rng() * 0.004, 0.16 * (1 - i / 14))
      return normalise(outdoors(fade(x, 0.15), 0.6), 0.04)
    }
    case 'hush': {
      // La mano en alto y todo el mundo contiene el aliento: dos notas graves de arpa, muy quedas.
      const x = buffer(1.5)
      run(x, 'harp', [57, 62], 0.09, 0.8)
      return normalise(fade(x, 0.7), 0.035)
    }
    case 'gallop': {
      // Patas pesadas que se acercan: cada golpe llega antes y más fuerte que el anterior, con la tierra que salta.
      const x = buffer(1.7)
      let at = 0.02
      for (let i = 0; i < 11 && at < 1.35; i++) {
        const g = 0.35 + 0.65 * (i / 10)
        grain(x, Math.floor(at * FX_RATE), 58 + (i % 2) * 9, 0.06, g, -0.35)
        grain(x, Math.floor((at + 0.004) * FX_RATE), 132 + rng() * 30, 0.028, g * 0.5, -0.3)
        for (let k = 0; k < 3; k++) grain(x, Math.floor((at + 0.02 + rng() * 0.06) * FX_RATE), 420 + rng() * 520, 0.005 + rng() * 0.006, g * 0.1)
        at += 0.17 - i * 0.006
      }
      return normalise(outdoors(fade(x, 0.3), 0.7), 0.065)
    }
    case 'flash': {
      // Una bengala: prende con un golpe seco y se queda siseando mientras cae.
      const x = buffer(1.6)
      grain(x, 30, 190, 0.05, 0.9, -0.3)
      grain(x, 60, 420, 0.02, 0.5, -0.2)
      for (let i = 0; i < 90; i++) {
        const u = i / 90
        grain(x, Math.floor((0.03 + u * 1.2) * FX_RATE), 1500 + rng() * 1900, 0.0025 + rng() * 0.003, 0.22 * (1 - u) ** 1.4 * (0.5 + rng() * 0.5))
      }
      strike(x, 'marimba', 69, 0.02, 0.4)
      strike(x, 'marimba', 76, 0.09, 0.4)
      return normalise(outdoors(fade(x, 0.4), 0.7), 0.045)
    }
    case 'stabilize': {
      // Rescate: acorde cálido que se abre despacio, como un suspiro de alivio.
      const x = buffer(3)
      pad(x, 'strings', 50, 2.8, 0.45)
      pad(x, 'strings', 57, 2.8, 0.3)
      run(x, 'harp', [57, 62, 66, 69], 0.09, 0.75)
      run(x, 'vibes', [74, 78], 0.16, 0.5, 0.42)
      return normalise(fade(x, 1.3), 0.05)
    }
    case 'alarm': {
      // Fuga en el Parque: dos toques de trompa, breves y sin estridencias, y un tambor debajo.
      const x = buffer(1.9)
      strike(x, 'drum', 45, 0, 0.8)
      strike(x, 'horn', 62, 0, 0.6)
      strike(x, 'horn', 69, 0.24, 0.75)
      strike(x, 'drum', 47, 0.62, 0.7)
      strike(x, 'horn', 62, 0.62, 0.5)
      strike(x, 'horn', 69, 0.86, 0.65)
      return normalise(fade(x, 0.8), 0.07)
    }
    case 'dart': {
      // Un dardo tranquilizante: soplido corto y el «toc» al clavarse.
      const x = buffer(0.4)
      whistle(x, 0.004, 0.08, 760, 400, 0.5)
      grain(x, Math.floor(0.084 * FX_RATE), 440, 0.013, 0.55, -0.2)
      grain(x, Math.floor(0.084 * FX_RATE), 150, 0.03, 0.4, -0.2)
      return normalise(fade(x, 0.12), 0.036)
    }
    case 'shock': {
      // Onda de calma: un golpe grave que se deshace en latidos cada vez más flojos.
      const x = buffer(1.5)
      strike(x, 'drum', 41, 0, 0.9)
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.03 + i * 0.055) * FX_RATE), 210 - i * 9, 0.03, 0.5 * 0.78 ** i, -0.1)
      whistle(x, 0.05, 0.8, 392, 262, 0.18, 0.004)
      strike(x, 'vibes', 69, 0.12, 0.4)
      return normalise(fade(x, 0.5), 0.055)
    }
    // ---- la mina: todo suena dentro de una galería, con su eco
    case 'dig': {
      // El pico en la roca: el filo, el golpe en el suelo y unas chinas.
      const x = buffer(0.9)
      grain(x, 40, 980, 0.012, 0.5)
      grain(x, 40, 1630, 0.006, 0.2)
      grain(x, 60, 138, 0.045, 0.8, -0.25)
      for (let i = 0; i < 5; i++) grain(x, Math.floor((0.08 + rng() * 0.2) * FX_RATE), 520 + rng() * 700, 0.004 + rng() * 0.004, 0.14 * (1 - i / 7))
      return normalise(fade(outdoors(x, 1.1), 0.35), 0.024)
    }
    case 'crumble': {
      // La casilla cede: un crujido hondo y piedras que ruedan hasta pararse.
      const x = buffer(1.3)
      grain(x, 40, 96, 0.08, 0.9, -0.35)
      grain(x, 60, 164, 0.05, 0.6, -0.3)
      for (let i = 0; i < 26; i++) {
        const u = rng() ** 1.6
        grain(x, Math.floor((0.02 + u * 0.75) * FX_RATE), 240 + rng() * 620, 0.006 + rng() * 0.012, 0.3 * (1 - u) + 0.04, -0.2)
      }
      return normalise(fade(outdoors(x, 0.9), 0.4), 0.034)
    }
    case 'gem': {
      // Un cristal que se suelta: dos láminas muy limpias.
      const x = buffer(1.9)
      run(x, 'celesta', [85, 90], 0.07, 0.7)
      strike(x, 'kalimba', 78, 0, 0.6)
      return normalise(fade(outdoors(x, 0.7), 0.8), 0.034)
    }
    case 'torch': {
      // Se prende: una bocanada que sube y chisporrotea.
      const x = buffer(1.4)
      whistle(x, 0.01, 0.36, 130, 250, 0.7, 0.01)
      for (let i = 0; i < 34; i++) grain(x, Math.floor((0.06 + rng() ** 1.4 * 1.05) * FX_RATE), 420 + rng() * 900, 0.003 + rng() * 0.004, 0.24 * rng() + 0.05)
      return normalise(fade(x, 0.5), 0.03)
    }
    case 'timber': {
      // Tres mazazos en madera hueca.
      const x = buffer(1.3)
      for (const [at, k] of [[0.01, 0.8], [0.3, 0.9], [0.58, 1]] as const) {
        grain(x, Math.floor(at * FX_RATE), 310, 0.03, 0.7 * k, -0.1)
        grain(x, Math.floor(at * FX_RATE), 640, 0.014, 0.3 * k)
        grain(x, Math.floor(at * FX_RATE), 128, 0.05, 0.4 * k, -0.2)
      }
      return normalise(fade(outdoors(x, 0.9), 0.35), 0.034)
    }
    case 'cart': {
      // La vagoneta se vacía: chapa grave y una tolva de piedras.
      const x = buffer(1.7)
      for (const [f, a, t] of [[212, 0.5, 0.16], [357, 0.28, 0.11], [538, 0.14, 0.07]] as const) grain(x, 40, f, t, a)
      for (let i = 0; i < 44; i++) {
        const u = rng() ** 1.3
        grain(x, Math.floor((0.05 + u * 1.05) * FX_RATE), 210 + rng() * 520, 0.008 + rng() * 0.012, 0.26 * (1 - u) + 0.03, -0.2)
      }
      return normalise(fade(outdoors(x, 0.8), 0.4), 0.032)
    }
    case 'lift': {
      // La polea arranca: un gemido de cable y los empalmes de las guías, cada vez más seguidos.
      const x = buffer(3)
      whistle(x, 0.02, 2.8, 82, 124, 0.6, 0.004)
      whistle(x, 0.1, 2.6, 246, 372, 0.12, 0.006)
      let t = 0.05
      for (let gap = 0.5; t < 2.5; gap = Math.max(0.2, gap * 0.86)) {
        grain(x, Math.floor(t * FX_RATE), 184, 0.03, 0.4, -0.15)
        grain(x, Math.floor((t + 0.045) * FX_RATE), 236, 0.02, 0.24, -0.1)
        t += gap
      }
      return normalise(fade(x, 1), 0.034)
    }
    case 'clank': {
      // La jaula se asienta: tope de hierro y cadena que se destensa.
      const x = buffer(1.6)
      for (const [f, a, t] of [[148, 0.8, 0.12], [331, 0.4, 0.2], [604, 0.18, 0.13], [917, 0.08, 0.09]] as const) grain(x, 40, f, t, a)
      for (let i = 0; i < 7; i++) grain(x, Math.floor((0.16 + i * 0.055 + rng() * 0.02) * FX_RATE), 700 + rng() * 420, 0.009, 0.14 * (1 - i / 9))
      return normalise(fade(outdoors(x, 1), 0.5), 0.036)
    }
    case 'discovery': {
      // Algo enorme en la oscuridad: cuerdas que se abren y campanas que suben.
      const x = buffer(4)
      pad(x, 'strings', 50, 3.7, 0.4)
      pad(x, 'strings', 57, 3.7, 0.28)
      run(x, 'harp', [62, 66, 69, 73, 78], 0.13, 0.6, 0.15)
      run(x, 'celesta', [81, 85, 90], 0.2, 0.42, 0.85)
      return normalise(fade(outdoors(x, 0.6), 1.5), 0.055)
    }
    // ---- el cielo: aire libre, madera y cuerda
    case 'spool': {
      // El helicóptero: la turbina que silba, las palas que cogen vueltas y se alejan hacia arriba.
      const x = buffer(9)
      whistle(x, 0.05, 3.4, 196, 440, 0.1, 0.004)
      whistle(x, 3.2, 5.4, 440, 415, 0.07, 0.004)
      let t = 0.15
      for (let gap = 0.42; t < 8.6; gap = Math.max(0.105, gap * 0.9)) {
        const force = Math.min(1, t / 2.6) * (t < 4 ? 1 : Math.max(0.12, 1 - (t - 4) / 5))
        grain(x, Math.floor(t * FX_RATE), 74, 0.034, 0.9 * force, -0.3)
        grain(x, Math.floor((t + 0.012) * FX_RATE), 148, 0.018, 0.28 * force, -0.2)
        t += gap
      }
      return normalise(fade(x, 2), 0.032)
    }
    case 'settle': {
      // Toca con los patines y las palas se van parando.
      const x = buffer(5)
      grain(x, 40, 118, 0.07, 0.8, -0.2)
      grain(x, Math.floor(0.05 * FX_RATE), 262, 0.05, 0.3)
      whistle(x, 0.05, 4, 415, 185, 0.07, 0.004)
      let t = 0.1
      for (let gap = 0.12; t < 4.4; gap *= 1.09) {
        const force = Math.max(0, 1 - t / 4.6)
        grain(x, Math.floor(t * FX_RATE), 74, 0.034, 0.8 * force, -0.3)
        t += gap
      }
      return normalise(fade(x, 1.2), 0.03)
    }
    case 'glide': {
      // La tela que se tensa y el viento que la levanta.
      const x = buffer(2.8)
      grain(x, 60, 210, 0.03, 0.6, -0.2)
      grain(x, Math.floor(0.07 * FX_RATE), 330, 0.02, 0.35, -0.2)
      whistle(x, 0.08, 2.5, 294, 392, 0.22, 0.012)
      whistle(x, 0.3, 2.1, 440, 587, 0.08, 0.01)
      run(x, 'harp', [69, 74, 78], 0.16, 0.34, 0.12)
      return normalise(fade(x, 1.1), 0.032)
    }
    case 'rope': {
      // La cuerda corre por la polea y queda tensa.
      const x = buffer(1.5)
      for (let i = 0; i < 16; i++) grain(x, Math.floor((0.02 + i * 0.036) * FX_RATE), 760 + rng() * 380, 0.004, 0.2)
      whistle(x, 0.6, 0.5, 147, 220, 0.4, 0.004)
      strike(x, 'kalimba', 62, 0.62, 0.6)
      return normalise(fade(x, 0.5), 0.034)
    }
    case 'bridge': {
      // El último tablón y un arpegio abierto, como quien mira el paso ya hecho.
      const x = buffer(3.4)
      grain(x, 40, 310, 0.03, 0.8, -0.1)
      grain(x, 40, 128, 0.05, 0.5, -0.2)
      run(x, 'harp', [62, 69, 74, 78, 81], 0.1, 0.6, 0.18)
      pad(x, 'strings', 57, 3.2, 0.24)
      strike(x, 'celesta', 86, 0.8, 0.4)
      return normalise(fade(outdoors(x, 0.4), 1.3), 0.046)
    }
    case 'chip': {
      // Trabajo fino: brocha, sobre y herramienta pequeña.
      const x = buffer(0.6)
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.01 + i * 0.04 + rng() * 0.012) * FX_RATE), 900 + rng() * 700, 0.003, 0.3 * (0.6 + rng() * 0.4))
      grain(x, Math.floor(0.42 * FX_RATE), 520, 0.012, 0.4)
      return normalise(fade(x, 0.2), 0.016)
    }
    // ---- (Lista 5) la mina y el cielo por dentro
    case 'cable': {
      // El cable se tensa, tira y la vagoneta coge los empalmes de la vía.
      const x = buffer(2.8)
      whistle(x, 0.02, 1.1, 110, 165, 0.5, 0.004)
      let t = 0.5
      for (let gap = 0.34; t < 2.4; gap = Math.max(0.17, gap * 0.88)) {
        grain(x, Math.floor(t * FX_RATE), 196, 0.03, 0.42, -0.12)
        grain(x, Math.floor((t + 0.05) * FX_RATE), 294, 0.018, 0.22, -0.1)
        t += gap
      }
      run(x, 'kalimba', [62, 69, 74], 0.14, 0.5, 0.6)
      return normalise(fade(outdoors(x, 0.7), 0.8), 0.034)
    }
    case 'slab': {
      // Una maza contra columnas de basalto: suena a hueco, porque lo está.
      const x = buffer(1.7)
      grain(x, 40, 88, 0.12, 0.9, -0.3)
      grain(x, 50, 176, 0.09, 0.5, -0.2)
      for (const [f, a] of [[523, 0.2], [698, 0.14], [831, 0.08]] as const) grain(x, 60, f, 0.16, a)
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.1 + rng() * 0.5) * FX_RATE), 300 + rng() * 480, 0.006 + rng() * 0.008, 0.14 * (1 - i / 11))
      return normalise(fade(outdoors(x, 1.3), 0.6), 0.034)
    }
    case 'unseal': {
      // Las columnas ceden, la piedra rueda y la cámara respira por primera vez.
      const x = buffer(5)
      for (let i = 0; i < 46; i++) {
        const u = rng() ** 1.3
        grain(x, Math.floor((0.01 + u * 1.5) * FX_RATE), 74 + rng() * 260, 0.02 + rng() * 0.05, 0.42 * (1 - u) + 0.05, -0.3)
      }
      pad(x, 'strings', 38, 4.6, 0.36)
      pad(x, 'strings', 57, 4.6, 0.26)
      run(x, 'harp', [50, 57, 62, 66, 69, 74, 78], 0.14, 0.6, 0.9)
      run(x, 'celesta', [86, 90, 93], 0.24, 0.36, 1.9)
      return normalise(fade(outdoors(x, 0.8), 1.8), 0.055)
    }
    case 'grotto': {
      // Un hueco enorme: gotas que caen en agua quieta y un acorde que se abre debajo.
      const x = buffer(4.2)
      pad(x, 'strings', 57, 3.8, 0.3)
      pad(x, 'strings', 64, 3.8, 0.18)
      for (const [at, m] of [[0.1, 86], [0.62, 81], [1.02, 90], [1.7, 83], [2.3, 86]] as const) strike(x, 'celesta', m, at, 0.42)
      run(x, 'harp', [62, 69, 73], 0.2, 0.4, 0.2)
      return normalise(fade(outdoors(x, 1.2), 1.6), 0.046)
    }
    case 'seeds': {
      // Cáscaras secas que ruedan en la palma.
      const x = buffer(0.9)
      for (let i = 0; i < 12; i++) grain(x, Math.floor((0.01 + rng() * 0.3) * FX_RATE), 620 + rng() * 520, 0.007, 0.26 * (0.5 + rng() * 0.5))
      run(x, 'kalimba', [74, 78, 81], 0.07, 0.6, 0.16)
      return normalise(fade(x, 0.35), 0.03)
    }
    case 'resin': {
      // Una gota espesa de ámbar: un toque redondo, sin brillo de más.
      const x = buffer(1.2)
      whistle(x, 0.005, 0.12, 330, 494, 0.4, 0.01)
      run(x, 'kalimba', [78, 85], 0.08, 0.7, 0.05)
      return normalise(fade(x, 0.5), 0.03)
    }
    case 'zipline': {
      // La polea corre por el cable: un zumbido que sube y baja y un arpegio que se deja llevar.
      const x = buffer(3.2)
      whistle(x, 0.05, 1.5, 220, 392, 0.4, 0.006)
      whistle(x, 1.45, 1.5, 392, 247, 0.32, 0.006)
      for (let i = 0; i < 40; i++) grain(x, Math.floor((0.05 + i * 0.066) * FX_RATE), 540 + 160 * Math.sin(i / 7), 0.004, 0.12)
      run(x, 'harp', [81, 78, 74, 69, 66, 62], 0.12, 0.5, 0.5)
      return normalise(fade(outdoors(x, 0.4), 1), 0.036)
    }
    case 'sketch': {
      // Tres trazos de lápiz, cada uno con su peso, y la hoja que se da por buena con una nota de madera.
      const x = buffer(1.5)
      for (const [at, long, f, a] of [[0.02, 0.13, 760, 0.5], [0.22, 0.09, 920, 0.42], [0.38, 0.2, 700, 0.56]] as const) {
        const n = Math.round(long * 210)
        for (let i = 0; i < n; i++) {
          const u = i / n
          grain(x, Math.floor((at + u * long + rng() * 0.002) * FX_RATE), f * (1 + 0.35 * u) + rng() * 160, 0.0034, a * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), -0.1)
        }
      }
      run(x, 'kalimba', [79, 84], 0.09, 0.55, 0.66)
      return normalise(fade(outdoors(x, 0.4), 0.4), 0.034)
    }
    case 'fork': {
      // El camino se divide: dos maderas que preguntan, una a cada lado, y el poste que queda resonando.
      const x = buffer(1.9)
      run(x, 'kalimba', [67, 74], 0.2, 0.6, 0.02)
      run(x, 'kalimba', [71, 79], 0.2, 0.42, 0.52)
      grain(x, 60, 196, 0.03, 0.3, -0.2)
      return normalise(fade(outdoors(x, 0.6), 0.7), 0.034)
    }
    case 'chomp': {
      // Las fauces se cierran: el golpe sordo del cuerpo, el chasquido de los dientes y lo que se desgarra de la mochila.
      const x = buffer(0.9)
      grain(x, 40, 74, 0.09, 0.95, -0.4)
      grain(x, 90, 148, 0.05, 0.5, -0.35)
      for (const [at, f, a] of [[0.03, 620, 0.3], [0.045, 910, 0.16], [0.075, 540, 0.2]] as const) grain(x, Math.floor(at * FX_RATE), f, 0.009, a, -0.2)
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.16 + i * 0.034 + rng() * 0.02) * FX_RATE), 190 + rng() * 240, 0.014, 0.16 * (1 - i / 10), -0.3)
      return normalise(fade(outdoors(x, 0.7), 0.3), 0.04)
    }
    case 'ram': {
      // Una embestida contra la jaula, oída desde dentro: el hierro que resuena hondo y despacio, y las burbujas que suben.
      const x = buffer(2.2)
      grain(x, 40, 58, 0.14, 0.9, -0.3)
      for (const [f, a, t] of [[112, 0.7, 0.34], [187, 0.4, 0.42], [301, 0.2, 0.3], [463, 0.08, 0.2]] as const) grain(x, 70, f, t, a, -0.02)
      for (let i = 0; i < 12; i++) grain(x, Math.floor((0.35 + i * 0.09 + rng() * 0.05) * FX_RATE), 330 + rng() * 420, 0.016, 0.1 * (1 - i / 14), 0.5)
      return normalise(fade(x, 0.7), 0.04)
    }
    case 'spill': {
      // La carga que se suelta: el tirón, las cajas que caen una tras otra y un frasco que rueda.
      const x = buffer(1.5)
      grain(x, 40, 104, 0.07, 0.8, -0.35)
      for (const [at, f, a] of [[0.12, 172, 0.55], [0.27, 146, 0.48], [0.46, 205, 0.36], [0.68, 160, 0.24]] as const) {
        grain(x, Math.floor(at * FX_RATE), f, 0.034, a, -0.25)
        grain(x, Math.floor((at + 0.008) * FX_RATE), f * 2.7, 0.012, a * 0.34, -0.2)
      }
      for (let i = 0; i < 6; i++) grain(x, Math.floor((0.74 + i * 0.07) * FX_RATE), 1180 + (i % 2) * 160, 0.01, 0.07 * (1 - i / 7))
      return normalise(fade(outdoors(x, 0.8), 0.4), 0.036)
    }
    case 'landing': {
      // Botas en la tierra y el mosquetón que se suelta.
      const x = buffer(0.6)
      grain(x, 40, 128, 0.04, 0.7, -0.2)
      grain(x, Math.floor(0.09 * FX_RATE), 116, 0.04, 0.5, -0.2)
      for (const [f, a] of [[1480, 0.12], [2210, 0.06]] as const) grain(x, Math.floor(0.2 * FX_RATE), f, 0.02, a)
      return normalise(fade(x, 0.2), 0.022)
    }
    case 'rest': {
      // La tetera al fuego, una taza y un suspiro de cuerdas.
      const x = buffer(3.4)
      pad(x, 'strings', 50, 3.1, 0.3)
      pad(x, 'strings', 62, 3.1, 0.18)
      for (let i = 0; i < 24; i++) grain(x, Math.floor((0.1 + rng() * 1.7) * FX_RATE), 380 + rng() * 260, 0.012, 0.1)
      run(x, 'harp', [62, 66, 69, 74], 0.22, 0.46, 0.3)
      return normalise(fade(x, 1.4), 0.04)
    }
  }
}

// ---------- Voces ----------

type Curve = (u: number) => number
interface Throat {
  at: number
  length: number
  /** Tono de las cuerdas vocales (Hz). */
  pitch: Curve
  force: Curve
  /** Resonancias de garganta, boca y cráneo: [Hz, ancho, fuerza]. */
  cavities: readonly (readonly [number, number, number])[]
  /** Aspereza: pulsos desiguales, como un gruñido (0–1). */
  rough: number
  /** Aire que se escapa (0–1). */
  breath: number
}

/** Voz animal: pulsos de aire (fuente) que resuenan en el cuerpo (filtro). El tamaño lo dan las resonancias. */
function voice(x: Float32Array, rng: () => number, v: Throat): void {
  const n = Math.floor(v.length * FX_RATE)
  const from = Math.floor(v.at * FX_RATE)
  const src = new Float32Array(n)
  let phase = 0
  let beat = 1
  let wander = 0
  let soft = 0
  for (let i = 0; i < n; i++) {
    const u = i / n
    wander += 0.0006 * (rng() - 0.5) - wander * 0.0004
    phase += (v.pitch(u) * (1 + wander * 6)) / FX_RATE
    if (phase >= 1) {
      phase -= 1
      beat = 1 - v.rough * rng()
    }
    const open = phase < 0.55 ? Math.sin((Math.PI * phase) / 0.55) ** 2 : 0
    soft += 0.22 * (rng() * 2 - 1 - soft)
    src[i] = (open * beat - 0.27 + soft * v.breath * (0.3 + open)) * v.force(u)
  }
  for (const [hz, width, gain] of v.cavities) {
    const r = Math.exp((-Math.PI * width) / FX_RATE)
    const a1 = 2 * r * Math.cos((2 * Math.PI * hz) / FX_RATE)
    const a2 = -r * r
    const b = (1 - r * r) * gain
    let y1 = 0
    let y2 = 0
    let last = 0
    for (let i = 0; i < n; i++) {
      const s = src[i] ?? 0
      const y = b * (s - last * 0.92) + a1 * y1 + a2 * y2
      last = s
      y2 = y1
      y1 = y
      const j = from + i
      if (j < x.length) x[j] = (x[j] ?? 0) + y
    }
  }
}

/** Sube en `a`, se mantiene y cae desde `b`. */
const hold = (a: number, b: number): Curve => (u) => Math.min(1, u / a) ** 1.3 * (u < b ? 1 : Math.max(0, (1 - u) / (1 - b)) ** 1.6)
const arc = (from: number, top: number, to: number, at = 0.4): Curve => (u) => (u < at ? from + (top - from) * Math.sin(((u / at) * Math.PI) / 2) : top + (to - top) * (1 - Math.cos((((u - at) / (1 - at)) * Math.PI) / 2)))

/** Cuántas versiones de cada voz: dos llamadas seguidas no suenan clavadas. */
export const VOICE_VARIANTS = 3

export function bakeVoice(family: VocalFamily, variant: number): Float32Array {
  const rng = noiseRng(7000 + family.length * 131 + family.charCodeAt(0) * 7 + variant)
  const k = 1 + (variant - 1) * 0.07
  switch (family) {
    case 'theropod': {
      // Boca cerrada: un trueno que sale del pecho.
      const x = buffer(2.4)
      voice(x, rng, { at: 0.01, length: 1.7, pitch: arc(46 * k, 74 * k, 38 * k, 0.35), force: hold(0.16, 0.5), cavities: [[120, 60, 1], [290, 90, 0.75], [620, 160, 0.32]], rough: 0.55, breath: 0.5 })
      return normalise(outdoors(fade(x, 0.4), 0.8), 0.075)
    }
    case 'raptor': {
      const x = buffer(1.2)
      for (const at of [0.01, 0.2, 0.44]) voice(x, rng, { at, length: 0.15, pitch: arc(330 * k, 470 * k, 260 * k, 0.3), force: hold(0.12, 0.45), cavities: [[760, 170, 1], [1500, 260, 0.6], [2500, 400, 0.2]], rough: 0.35, breath: 0.35 })
      return normalise(outdoors(fade(x), 0.7), 0.045)
    }
    case 'hadrosaur': {
      // La cresta es un trombón.
      const x = buffer(2.6)
      voice(x, rng, { at: 0.01, length: 1.9, pitch: arc(118 * k, 156 * k, 122 * k, 0.45), force: hold(0.22, 0.6), cavities: [[156 * k, 40, 1], [470, 90, 0.7], [790, 140, 0.3]], rough: 0.05, breath: 0.08 })
      return normalise(outdoors(fade(x, 0.4), 1), 0.065)
    }
    case 'sauropod': {
      const x = buffer(3.2)
      voice(x, rng, { at: 0.01, length: 2.6, pitch: arc(48 * k, 66 * k, 44 * k, 0.5), force: hold(0.25, 0.55), cavities: [[95, 40, 1], [198, 60, 0.8], [400, 120, 0.25]], rough: 0.08, breath: 0.12 })
      return normalise(outdoors(fade(x, 0.5), 1), 0.08)
    }
    case 'ceratopsian':
    case 'thyreophoran': {
      const low = family === 'thyreophoran' ? 0.82 : 1
      const x = buffer(1.5)
      voice(x, rng, { at: 0.01, length: 0.34, pitch: arc(92 * k * low, 104 * k * low, 70 * k * low, 0.25), force: hold(0.12, 0.4), cavities: [[210 * low, 90, 1], [520 * low, 160, 0.5]], rough: 0.4, breath: 0.6 })
      voice(x, rng, { at: 0.46, length: 0.52, pitch: arc(80 * k * low, 88 * k * low, 58 * k * low, 0.3), force: hold(0.15, 0.4), cavities: [[190 * low, 80, 1], [480 * low, 160, 0.4]], rough: 0.4, breath: 0.8 })
      return normalise(outdoors(fade(x), 0.6), 0.06)
    }
    case 'pterosaur': {
      const x = buffer(1.5)
      for (const [at, len] of [[0.01, 0.3], [0.42, 0.42]] as const) voice(x, rng, { at, length: len, pitch: arc(620 * k, 860 * k, 540 * k, 0.35), force: hold(0.15, 0.4), cavities: [[900, 200, 1], [1750, 300, 0.55], [2700, 420, 0.15]], rough: 0.3, breath: 0.25 })
      return normalise(outdoors(fade(x), 1), 0.04)
    }
    case 'marine': {
      const x = buffer(2.8)
      voice(x, rng, { at: 0.01, length: 2, pitch: arc(105 * k, 215 * k, 90 * k, 0.55), force: hold(0.3, 0.6), cavities: [[180, 60, 1], [390, 110, 0.4]], rough: 0.02, breath: 0.05 })
      for (let i = 0; i < 9; i++) grain(x, Math.floor((0.3 + rng() * 1.7) * FX_RATE), 260 + rng() * 380, 0.018, 0.01 + rng() * 0.02, 0.8)
      return normalise(outdoors(fade(x, 0.5), 1), 0.065)
    }
    case 'crocodilian': {
      // Bramido que hace vibrar el agua: ocho latidos por segundo.
      const x = buffer(2.2)
      voice(x, rng, { at: 0.01, length: 1.6, pitch: () => 54 * k, force: (u) => hold(0.15, 0.6)(u) * (0.35 + 0.65 * Math.sin(Math.PI * 8 * 1.6 * u) ** 2), cavities: [[108, 40, 1], [240, 80, 0.7], [470, 140, 0.25]], rough: 0.35, breath: 0.3 })
      return normalise(outdoors(fade(x, 0.4), 0.6), 0.075)
    }
    case 'glider': {
      const x = buffer(1.3)
      ;[1900, 2150, 2400, 2700].forEach((f, i) => whistle(x, 0.01 + i * 0.1, i === 3 ? 0.24 : 0.085, f * k, f * k * (i === 3 ? 0.72 : 1.2), 0.5, 0.012))
      return normalise(outdoors(fade(x), 0.8), 0.035)
    }
    case 'synapsid': {
      const x = buffer(1.7)
      voice(x, rng, { at: 0.01, length: 1, pitch: arc(84 * k, 118 * k, 66 * k, 0.3), force: hold(0.12, 0.45), cavities: [[260, 90, 1], [610, 160, 0.6], [1150, 260, 0.2]], rough: 0.6, breath: 0.55 })
      return normalise(outdoors(fade(x), 0.7), 0.06)
    }
    case 'fish': {
      // Placas de la mandíbula: dos golpes secos y su eco en el fondo.
      const x = buffer(1.5)
      for (const [at, a] of [[0.01, 0.8], [0.14, 0.7], [0.5, 0.16]] as const) {
        grain(x, Math.floor(at * FX_RATE), 240 * k, 0.016, a, -0.4)
        grain(x, Math.floor(at * FX_RATE), 96 * k, 0.09, a, -0.3)
      }
      return normalise(outdoors(fade(x), 0.5), 0.05)
    }
  }
}

// ---------- (L5·88) La Tableta en madera ----------

/** Los sonidos de la Tableta: los únicos que cambian con el perfil elegido. */
export type TabletSound = 'click' | 'tab' | 'coin' | 'notify' | 'pickup'
export const TABLET_SOUNDS: readonly TabletSound[] = ['click', 'tab', 'coin', 'notify', 'pickup']
export const isTabletSound = (n: SoundName): n is TabletSound => (TABLET_SOUNDS as readonly SoundName[]).includes(n)

/** Los mismos avisos con láminas de madera y nudillos: más graves, sin metal ni brillo, y un poco más bajos. */
export function bakeWood(name: TabletSound): Float32Array {
  switch (name) {
    case 'click': {
      // Un nudillo sobre la mesa.
      const x = buffer(0.12)
      grain(x, 40, 310, 0.014, 0.8, -0.2)
      grain(x, 44, 640, 0.006, 0.25, -0.1)
      return normalise(fade(x, 0.04), 0.036)
    }
    case 'tab': {
      // Una regla de madera que se apoya: dos toques seguidos.
      const x = buffer(0.2)
      grain(x, 40, 262, 0.016, 0.7, -0.15)
      grain(x, Math.floor(0.045 * FX_RATE), 349, 0.014, 0.6, -0.15)
      return normalise(fade(x, 0.05), 0.03)
    }
    case 'coin': {
      const x = buffer(0.6)
      run(x, 'marimba', [69, 74], 0.05, 0.7)
      return normalise(fade(x, 0.25), 0.02)
    }
    case 'notify': {
      const x = buffer(1.6)
      run(x, 'marimba', [62, 66, 69], 0.15, 0.7)
      return normalise(fade(x, 0.6), 0.032)
    }
    case 'pickup': {
      const x = buffer(0.8)
      run(x, 'marimba', [69, 74], 0.07, 0.7)
      return normalise(fade(x), 0.028)
    }
  }
}

// ---------- (L5·86) El viaje de un piso a otro ----------

export type RideName = 'pulley' | 'rotor'
export const RIDES: readonly RideName[] = ['pulley', 'rotor']

/** Se repite sin costura mientras dura el trayecto: cada tono da un número entero de vueltas en el bucle. */
export function bakeRide(name: RideName): Float32Array {
  const rng = noiseRng(8300 + RIDES.indexOf(name) * 41)
  const drone = (x: Float32Array, hz: number, amp: number, sway: number): void => {
    const s = x.length / FX_RATE
    const turns = Math.round(hz * s)
    for (let i = 0; i < x.length; i++) {
      const u = i / x.length
      x[i] = (x[i] ?? 0) + Math.sin(2 * Math.PI * turns * u) * amp * (0.72 + 0.28 * Math.sin(2 * Math.PI * sway * u + hz))
    }
  }
  if (name === 'pulley') {
    // Una rueda grande y bien engrasada: el cable que canta bajito, los radios que pasan y los empalmes de la guía.
    const x = buffer(4)
    drone(x, 98, 0.2, 2)
    drone(x, 147, 0.09, 3)
    drone(x, 294, 0.022, 5)
    for (let k = 0; k < 8; k++) {
      const at = Math.floor((k * 0.5 + 0.04 + rng() * 0.012) * FX_RATE)
      const soft = k % 2 === 0 ? 1 : 0.6
      grain(x, at, 184, 0.03, 0.34 * soft, -0.12)
      grain(x, at + Math.floor(0.05 * FX_RATE), 233, 0.02, 0.2 * soft, -0.1)
    }
    return normalise(x, 0.024)
  }
  // El rotor desde dentro de la cabina: nada de silbido, solo las palas que laten a través del casco.
  const x = buffer(3)
  drone(x, 74, 0.16, 1)
  drone(x, 111, 0.06, 2)
  for (let k = 0; k < 30; k++) {
    const at = Math.floor((k * 0.1 + 0.003 * rng()) * FX_RATE)
    const force = k % 2 === 0 ? 1 : 0.82
    grain(x, at, 74, 0.03, 0.62 * force, -0.25)
    grain(x, at + Math.floor(0.011 * FX_RATE), 148, 0.015, 0.13 * force, -0.2)
  }
  return normalise(x, 0.026)
}

// ---------- (L5·84) Los coros del Parque ----------

export const CHOIR_PARTS: readonly ChoirPart[] = ['duskCall', 'duskAnswer', 'rainCall', 'rainAnswer']

/** Canto flojo de un animal tranquilo, en las notas de la música del Parque (re mayor): llama uno y contesta el otro. */
export function bakeChoir(part: ChoirPart): Float32Array {
  const rng = noiseRng(8800 + CHOIR_PARTS.indexOf(part) * 29)
  switch (part) {
    case 'duskCall': {
      // Una cresta grande: la3 grave que sube a re y se deja caer.
      const x = buffer(3.4)
      voice(x, rng, { at: 0.02, length: 2.4, pitch: arc(110, 146.8, 110, 0.4), force: hold(0.34, 0.55), cavities: [[147, 40, 1], [440, 80, 0.5], [735, 130, 0.14]], rough: 0.02, breath: 0.05 })
      return normalise(outdoors(fade(x, 0.8), 1.2), 0.05)
    }
    case 'duskAnswer': {
      // Otra más joven, una tercera por encima, que acaba donde empezó la primera.
      const x = buffer(3.2)
      voice(x, rng, { at: 0.02, length: 2.1, pitch: arc(146.8, 185, 146.8, 0.45), force: hold(0.32, 0.5), cavities: [[185, 46, 1], [555, 90, 0.45], [920, 150, 0.12]], rough: 0.02, breath: 0.05 })
      return normalise(outdoors(fade(x, 0.8), 1.2), 0.042)
    }
    case 'rainCall':
    case 'rainAnswer': {
      // Contentos con el agua: tres croares hondos y cortos; el otro contesta con dos, más agudos.
      const up = part === 'rainAnswer'
      const x = buffer(1.9)
      const k = up ? 1.335 : 1
      ;(up ? [0.02, 0.36] : [0.02, 0.34, 0.66]).forEach((at, i) => voice(x, rng, {
        at, length: 0.24, pitch: arc(73.4 * k, 82 * k, 65 * k, 0.3), force: (u) => hold(0.16, 0.5)(u) * (0.45 + 0.55 * Math.sin(Math.PI * 7 * u) ** 2) * (1 - i * 0.16),
        cavities: [[220 * k, 60, 1], [440 * k, 100, 0.45], [780, 170, 0.1]], rough: 0.12, breath: 0.12,
      }))
      return normalise(outdoors(fade(x, 0.5), 0.9), 0.04)
    }
  }
}

/** (L5·81) La voz de un animal que no se ve: solo llega el cuerpo del sonido y lo que devuelve el valle. */
export function bakeFar(family: VocalFamily, variant: number): Float32Array {
  const near = bakeVoice(family, variant)
  const x = new Float32Array(near.length + Math.floor(1.4 * FX_RATE))
  // Los que cantan agudo (planeadores, pterosaurios) conservan su silbido; a los grandes la distancia les deja el pecho.
  const cut = family === 'glider' || family === 'pterosaur' || family === 'raptor' ? 1500 : 520
  const a = 1 - Math.exp((-2 * Math.PI * cut) / FX_RATE)
  let y1 = 0
  let y2 = 0
  for (let i = 0; i < near.length; i++) {
    y1 += a * ((near[i] ?? 0) - y1)
    y2 += a * (y1 - y2)
    x[i] = y2 * Math.min(1, i / (0.12 * FX_RATE))
  }
  return normalise(outdoors(outdoors(fade(x, 0.8), 1.3), 0.8), 0.03)
}
