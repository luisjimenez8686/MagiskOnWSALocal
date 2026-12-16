import { t } from '../../i18n'
import type { Rng } from '../types'

/**
 * Compositor de la "Marimba de Campo Lo-Fi · Re Dórico". Lógica pura: decide QUÉ suena en cada compás
 * (notas de la marimba, acorde de fondo). La síntesis con Web Audio vive en `src/audio/MusicPlayer.ts`.
 *
 * Re Dórico (D E F G A B C) con progresiones tranquilas de 4 compases. De noche el tempo baja
 * a ~65 BPM y el filtro se cierra un poco más.
 */

export const LOFI = {
  bpmDay: 72,
  bpmNight: 65,
  beatsPerBar: 4,
  /** Filtro paso bajo cálido (Hz). */
  lowpassDay: 1400,
  lowpassNight: 1000,
  delaySeconds: 0.38,
  delayFeedback: 0.25,
  get trackName() { return t('music.lofiName') },
}

/** Grados de Re Dórico en semitonos sobre D. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10] as const
/** MIDI de D3. */
const D3 = 50

export type ChordName = 'Dm' | 'C' | 'G' | 'F' | 'Am'

/** Tríadas como grados de la escala (índices en DORIAN, pueden pasar de 7 = octava). */
const CHORDS: Readonly<Record<ChordName, readonly number[]>> = {
  Dm: [0, 2, 4],
  C: [6, 8, 10],
  G: [3, 5, 7],
  F: [2, 4, 6],
  Am: [4, 6, 8],
}

export const PROGRESSIONS: readonly (readonly ChordName[])[] = [
  ['Dm', 'C', 'G', 'Dm'],
  ['Dm', 'F', 'C', 'Am'],
]

/** (F6·49) Exploración: progresiones más abiertas y un punteo sincopado que sube (sensación de avance). */
export const EXPLORE_PROGRESSIONS: readonly (readonly ChordName[])[] = [
  ['F', 'G', 'Am', 'C'],
  ['Dm', 'G', 'C', 'F'],
]
export type MusicMood = 'park' | 'explore'

export interface LuteNote {
  /** Tiempo dentro del compás, en pulsos (0..3.5). */
  beat: number
  midi: number
  /** Duración en pulsos. */
  length: number
  /** Volumen relativo 0..1. */
  velocity: number
}

export interface BarPlan {
  chord: ChordName
  /** MIDI de la fundamental del bordón (octava 2). */
  droneRoot: number
  notes: LuteNote[]
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/** Grado de la escala (puede ser >6 o negativo) → MIDI. */
export function degreeToMidi(degree: number, base = D3): number {
  const oct = Math.floor(degree / 7)
  const idx = ((degree % 7) + 7) % 7
  return base + oct * 12 + (DORIAN[idx] ?? 0)
}

export function bpmFor(night: boolean): number {
  return night ? LOFI.bpmNight : LOFI.bpmDay
}

/**
 * Compás `bar` (0..∞): arpegio suave del acorde con alguna nota de paso, nunca agudo.
 * La progresión cambia cada 4 compases (alterna entre las dos).
 */
export function composeBar(rng: Rng, bar: number, mood: MusicMood = 'park'): BarPlan {
  const list = mood === 'explore' ? EXPLORE_PROGRESSIONS : PROGRESSIONS
  const prog = list[Math.floor(bar / 4) % list.length] ?? PROGRESSIONS[0] ?? ['Dm']
  const chord = prog[bar % 4] ?? 'Dm'
  const tones = CHORDS[chord]
  const root = tones[0] ?? 0
  const notes: LuteNote[] = []
  // Patrón de 8 corcheas con silencios: punteo relajado (parque) o arpegio que sube (exploración).
  const pattern = mood === 'explore' ? EXPLORE_PATTERN : PARK_PATTERN
  const rest = mood === 'explore' ? 0.22 : 0.32
  for (let i = 0; i < 8; i++) {
    if (i > 0 && rng() < rest) continue
    const slot = pattern[i] ?? 0
    let degree = slot === 3 ? root + 7 : (tones[slot % 3] ?? root)
    if (rng() < 0.12) degree += rng() < 0.5 ? 1 : -1 // nota de paso
    notes.push({
      beat: i * 0.5,
      midi: degreeToMidi(degree) + 12,
      length: i === 0 ? 2 : 1,
      velocity: i === 0 ? 0.9 : 0.5 + rng() * 0.3,
    })
  }
  // A veces una nota larga aguda al final del compás (sin pasar de A5).
  if (rng() < 0.25) notes.push({ beat: 3, midi: Math.min(81, degreeToMidi((tones[2] ?? 4) + 7) + 12), length: 1, velocity: 0.35 })
  return { chord, droneRoot: degreeToMidi(root, 38), notes }
}

const PARK_PATTERN: readonly number[] = [0, 1, 2, 1, 2, 3, 1, 2]
const EXPLORE_PATTERN: readonly number[] = [0, 2, 1, 3, 2, 1, 3, 2]

/** Cadencia de 3 notas de arpa/campana al invocar al Jefe Pomodoro (A4 → C5 → D5). */
export const POMODORO_CADENCE: readonly { midi: number; at: number }[] = [
  { midi: 69, at: 0 },
  { midi: 72, at: 0.22 },
  { midi: 74, at: 0.44 },
]
