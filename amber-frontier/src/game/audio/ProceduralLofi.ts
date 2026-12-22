import { t } from '../../i18n'
import type { Rng } from '../types'
import type { BiomeId } from '../world/biomes'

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
  /** (L3·44) Fundido cruzado al cambiar de escenario (s). */
  crossfadeSeconds: 1.5,
  /** Techos de la melodía (D6, dentro del modo) y de la nota larga (A5). */
  topMidi: 86,
  bellMidi: 81,
  get trackName() { return t('music.lofiName') },
}

/** Grados de Re Dórico en semitonos sobre D. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10] as const
/** MIDI de D3. */
const D3 = 50

export type ChordName = 'Dm' | 'C' | 'G' | 'F' | 'Am' | 'Em'

/** Tríadas como grados de la escala (índices en DORIAN, pueden pasar de 7 = octava). */
const CHORDS: Readonly<Record<ChordName, readonly number[]>> = {
  Dm: [0, 2, 4],
  C: [6, 8, 10],
  G: [3, 5, 7],
  F: [2, 4, 6],
  Am: [4, 6, 8],
  Em: [1, 3, 5],
}

/** (L3·44) Cada escenario tiene su propia pieza generativa; todas en Re Dórico para poder fundirse. */
export type MusicScene = 'land' | 'lagoon' | 'frost' | 'sanctuary'
export const MUSIC_SCENES: readonly MusicScene[] = ['land', 'lagoon', 'frost', 'sanctuary']

export interface SceneScore {
  progressions: readonly (readonly ChordName[])[]
  /** 8 corcheas: 0–2 = nota del acorde, 3 = fundamental una octava arriba. */
  pattern: readonly number[]
  /** Probabilidad de silencio por corchea (la primera siempre suena). */
  rest: number
  /** Pulsos por minuto respecto al tempo base (día 72, noche 65). */
  bpm: number
  /** Desplazamiento de la melodía en semitonos (siempre octavas: no sale del modo). */
  octave: number
  /** Duración de cada nota en pulsos (las largas se solapan, como un arpa bajo el agua). */
  length: number
  /** Probabilidad de la nota larga aguda del final del compás. */
  bell: number
  /** Timbre: onda del punteo, segundo armónico (0–1), ataque (s) y envío al eco. */
  wave: 'triangle' | 'sine'
  overtone: number
  attack: number
  echo: number
}

export const SCENE_SCORES: Readonly<Record<MusicScene, SceneScore>> = {
  // Expedición Terrestre: arpegio sincopado que sube, sensación de avance.
  land: { progressions: [['F', 'G', 'Am', 'C'], ['Dm', 'G', 'C', 'F']], pattern: [0, 2, 1, 3, 2, 1, 3, 2], rest: 0.22, bpm: 0, octave: 0, length: 1, bell: 0.25, wave: 'triangle', overtone: 0, attack: 0.015, echo: 0.3 },
  // Laguna Submarina: ondas lentas de notas largas y redondas, con mucho eco.
  lagoon: { progressions: [['Dm', 'Am', 'F', 'C'], ['F', 'C', 'Em', 'Dm']], pattern: [0, 1, 2, 3, 2, 1, 2, 1], rest: 0.4, bpm: -10, octave: 0, length: 2.2, bell: 0.35, wave: 'sine', overtone: 0, attack: 0.06, echo: 0.55 },
  // Meseta Helada: pocas notas, altas y de cristal, con silencios de nieve.
  frost: { progressions: [['Am', 'Em', 'F', 'Dm'], ['Dm', 'Em', 'Am', 'G']], pattern: [0, 2, 3, 1, 0, 3, 2, 1], rest: 0.52, bpm: -6, octave: 12, length: 1.6, bell: 0.5, wave: 'sine', overtone: 0.35, attack: 0.008, echo: 0.5 },
  // Santuario: punteo tranquilo de marimba para el paseo.
  sanctuary: { progressions: [['Dm', 'C', 'G', 'Dm'], ['Dm', 'F', 'C', 'Am']], pattern: [0, 1, 2, 1, 2, 3, 1, 2], rest: 0.32, bpm: 0, octave: 0, length: 1, bell: 0.25, wave: 'triangle', overtone: 0, attack: 0.015, echo: 0.3 },
}

/** Escena musical del lugar: el parque, la laguna, la meseta o cualquier expedición en tierra. */
export function sceneFor(inPark: boolean, biome: BiomeId): MusicScene {
  if (inPark) return 'sanctuary'
  if (biome === 'coral_lagoon') return 'lagoon'
  // (L4) El Salar comparte las notas altas y espaciadas de la Meseta; las Magnolias, el punteo tranquilo del santuario.
  if (biome === 'magnolia_vale') return 'sanctuary'
  return biome === 'frost_plateau' || biome === 'mirror_salt' ? 'frost' : 'land'
}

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

export function bpmFor(night: boolean, scene: MusicScene = 'sanctuary'): number {
  return (night ? LOFI.bpmNight : LOFI.bpmDay) + SCENE_SCORES[scene].bpm
}

/**
 * Compás `bar` (0..∞) de una escena: arpegio suave del acorde con alguna nota de paso, nunca agudo.
 * La progresión cambia cada 4 compases (alterna entre las dos de la escena).
 */
export function composeBar(rng: Rng, bar: number, scene: MusicScene = 'sanctuary'): BarPlan {
  const score = SCENE_SCORES[scene]
  const prog = score.progressions[Math.floor(bar / 4) % score.progressions.length] ?? ['Dm' as const]
  const chord = prog[bar % 4] ?? 'Dm'
  const tones = CHORDS[chord]
  const root = tones[0] ?? 0
  const notes: LuteNote[] = []
  const lift = 12 + score.octave
  for (let i = 0; i < 8; i++) {
    if (i > 0 && rng() < score.rest) continue
    const slot = score.pattern[i] ?? 0
    let degree = slot === 3 ? root + 7 : (tones[slot % 3] ?? root)
    if (rng() < 0.12) degree += rng() < 0.5 ? 1 : -1 // nota de paso
    notes.push({
      beat: i * 0.5,
      midi: Math.min(LOFI.topMidi, degreeToMidi(degree) + lift),
      length: i === 0 ? score.length * 2 : score.length,
      velocity: i === 0 ? 0.9 : 0.5 + rng() * 0.3,
    })
  }
  // A veces una nota larga aguda al final del compás.
  if (rng() < score.bell) notes.push({ beat: 3, midi: Math.min(LOFI.bellMidi, degreeToMidi((tones[2] ?? 4) + 7) + lift), length: 1, velocity: 0.35 })
  return { chord, droneRoot: degreeToMidi(root, 38), notes }
}

/** Cadencia de 3 notas de arpa/campana al invocar al Jefe Pomodoro (A4 → C5 → D5). */
export const POMODORO_CADENCE: readonly { midi: number; at: number }[] = [
  { midi: 69, at: 0 },
  { midi: 72, at: 0.22 },
  { midi: 74, at: 0.44 },
]
