import type { Rng } from '../types'
import { THEMES, type MusicScene, type Section, type Theme, type Voice } from './Themes'

/**
 * Arreglista de la banda sonora. Lógica pura: toma la partitura de `Themes.ts` y decide QUÉ suena en cada
 * compás. La síntesis vive en `src/audio/`.
 *
 * La música respira: abre con acordes sueltos, canta el tema, lo deja descansar y, tras unos dos o tres
 * minutos, calla un rato antes de volver con otro arreglo. Y escucha al juego (`Mood`): casi un susurro en
 * el Pomodoro, serena en el Parque, con un pulso suave en la expedición y con tambores ante el Jefe Apex.
 */

export type Mood = 'focus' | 'calm' | 'field' | 'boss'

export const SCORE = {
  /** De noche todo va un poco más despacio y más oscuro. */
  nightTempo: 0.93,
  tempo: { focus: 0.94, calm: 1, field: 1.03, boss: 1.14 } as Readonly<Record<Mood, number>>,
  /** Volumen de cada estado: concentrarse pide menos música. */
  level: { focus: 0.72, calm: 0.92, field: 1, boss: 0.88 } as Readonly<Record<Mood, number>>,
  /** Notas de la melodía que se callan para dejar aire (0–1). */
  thin: { focus: 0.45, calm: 0.14, field: 0.1, boss: 0 } as Readonly<Record<Mood, number>>,
  /** Fundido cruzado al cambiar de lugar (s). */
  crossfadeSeconds: 3,
  /** Registro permitido (MIDI): del bajo a la última nota de cristal. */
  minMidi: 31,
  maxMidi: 91,
} as const

export interface Note {
  voice: Voice
  /** Tiempo dentro del compás, en pulsos. */
  beat: number
  midi: number
  /** Duración en pulsos. */
  length: number
  /** Volumen relativo 0..1. */
  velocity: number
  /** Desvío humano en segundos (nadie toca como un metrónomo). */
  shift: number
}

export type BarKind = 'open' | 'theme' | 'air' | 'close' | 'rest'

export interface BarPlan {
  kind: BarKind
  chord: string
  beats: number
  beatSeconds: number
  notes: Note[]
}

// ---------- Partitura ----------

const STEP: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

function pitchClass(name: string): number {
  const base = STEP[name[0] ?? 'C'] ?? 0
  return (base + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12
}

/** `F#5` → MIDI (Do central = C4 = 60). */
export function noteToMidi(name: string): number {
  const octave = Number(name.at(-1))
  const base = STEP[name[0] ?? 'C'] ?? 0
  return (octave + 1) * 12 + base + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0)
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

const QUALITY: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  add9: [0, 2, 4, 7],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  m9: [0, 2, 3, 10],
  7: [0, 4, 7, 10],
  9: [0, 2, 4, 10],
  '7sus4': [0, 5, 7, 10],
  sus4: [0, 5, 7],
}

export interface Chord {
  name: string
  /** Clases de altura (0–11) del acorde. */
  tones: readonly number[]
  bass: number
}

export function parseChord(name: string): Chord {
  const [body = 'C', slash] = name.split('/')
  const rootLen = body[1] === '#' || body[1] === 'b' ? 2 : 1
  const root = pitchClass(body)
  const shape = QUALITY[body.slice(rootLen)]
  if (!shape) throw new Error(`Acorde desconocido: ${name}`)
  return { name, tones: shape.map((i) => (root + i) % 12), bass: slash ? pitchClass(slash) : root }
}

interface MelodyNote { beat: number; midi: number; length: number }
interface ParsedSection { chords: readonly Chord[]; bars: readonly (readonly MelodyNote[])[] }

export function parseSection(s: Section): ParsedSection {
  const bars = s.melody.split('|').map((bar) => {
    let beat = 0
    const out: MelodyNote[] = []
    for (const token of bar.trim().split(/\s+/)) {
      const [name = '-', len = '1'] = token.split('/')
      const length = Number(len)
      if (name !== '-') out.push({ beat, midi: noteToMidi(name), length })
      beat += length
    }
    return out
  })
  return { chords: s.chords.split(' ').map(parseChord), bars }
}

const PARSED = new Map<MusicScene, { a: ParsedSection; b: ParsedSection }>()
function scoreOf(scene: MusicScene): { a: ParsedSection; b: ParsedSection } {
  let p = PARSED.get(scene)
  if (!p) {
    p = { a: parseSection(THEMES[scene].a), b: parseSection(THEMES[scene].b) }
    PARSED.set(scene, p)
  }
  return p
}

// ---------- Acompañamiento ----------

/** Golpes [pulso, voz del acorde (0 = grave), duración]. Los acordes rotos dejan hueco a la melodía. */
type Hit = readonly [beat: number, tone: number, length: number]
const COMP: Readonly<Record<3 | 4 | 6, readonly (readonly Hit[])[]>> = {
  4: [
    [[0, 0, 4], [1, 2, 3], [2, 3, 2]],
    [[0, 0, 4], [0.5, 1, 3], [1, 2, 3], [2, 3, 2], [3, 2, 1]],
    [[0, 0, 4], [1.5, 2, 2.5], [2.5, 3, 1.5]],
    [[0, 0, 4], [0, 1, 4], [2, 3, 2], [3, 2, 1]],
  ],
  3: [
    [[0, 0, 3], [1, 2, 2], [2, 3, 1]],
    [[0, 0, 3], [1, 1, 2], [1.5, 2, 1.5], [2, 3, 1]],
    [[0, 0, 3], [0, 2, 3], [2, 3, 1]],
  ],
  6: [
    [[0, 0, 6], [2, 1, 4], [3, 2, 3], [5, 3, 1]],
    [[0, 0, 6], [1, 1, 5], [2, 2, 4], [3, 3, 3], [5, 2, 1]],
    [[0, 0, 6], [3, 2, 3], [4, 3, 2]],
  ],
}
/** Color del lugar en la expedición: un dibujo que se repite y se deshace. */
const OSTINATO: Readonly<Record<3 | 4 | 6, readonly Hit[]>> = {
  4: [[0, 0, 0.5], [0.5, 2, 0.5], [1.5, 1, 0.5], [2, 3, 0.5], [2.5, 2, 0.5], [3.5, 1, 0.5]],
  3: [[0, 0, 0.5], [0.5, 1, 0.5], [1, 2, 0.5], [1.5, 3, 0.5], [2, 2, 0.5], [2.5, 1, 0.5]],
  6: [[0, 0, 1], [1, 2, 1], [2, 1, 1], [3, 3, 1], [4, 2, 1], [5, 1, 1]],
}
/** Jefe Apex: tambor [pulso, golpe grave (1) o seco (0), fuerza] y bajo en marcha. */
const DRUMS: Readonly<Record<3 | 4 | 6, readonly Hit[]>> = {
  4: [[0, 1, 1], [1, 0, 0.35], [1.5, 1, 0.55], [2.5, 1, 0.75], [3, 0, 0.4], [3.5, 0, 0.25]],
  3: [[0, 1, 1], [1, 0, 0.35], [1.5, 1, 0.5], [2, 1, 0.65], [2.5, 0, 0.3]],
  6: [[0, 1, 1], [2, 0, 0.3], [3, 1, 0.7], [4, 0, 0.35], [5, 1, 0.45]],
}
const BASS_RUN: Readonly<Record<3 | 4 | 6, readonly number[]>> = { 4: [0, 1, 1.5, 2.5, 3], 3: [0, 1, 1.5, 2], 6: [0, 2, 3, 5] }

/** Voz que canta a otra octava para quedarse en su sitio. */
const LEAD_SHIFT: Readonly<Partial<Record<Voice, number>>> = { strings: -12 }

interface BarSlot {
  kind: BarKind
  part: 'a' | 'b'
  index: number
  lead: 0 | 1
  /** Segunda voz por debajo de la melodía. */
  duet: boolean
  bass: boolean
  thin: number
}

export class Composer {
  private readonly theme: Theme
  private queue: BarSlot[] = []
  private cycle = 0
  private voicing: number[] = [54, 57, 62, 66]
  private comp = 0
  private chord: Chord

  constructor(
    private readonly rng: Rng,
    readonly scene: MusicScene,
  ) {
    this.theme = THEMES[scene]
    this.chord = scoreOf(scene).a.chords[0] ?? parseChord('C')
  }

  /** Una vuelta completa: apertura, tema, respiro, segunda parte, reprise, cierre y silencio. */
  private plan(): void {
    const bars = (kind: BarKind, part: 'a' | 'b', from: number, n: number, lead: 0 | 1 = 0, duet = false, bass = true, thin = 0): void => {
      for (let i = 0; i < n; i++) this.queue.push({ kind, part, index: from + i, lead, duet, bass, thin })
    }
    const first = this.cycle === 0
    const swap: 0 | 1 = !first && this.rng() < 0.45 ? 1 : 0
    const other: 0 | 1 = swap === 0 ? 1 : 0
    bars('open', 'a', 0, first ? 2 : 4, 0, false, false)
    bars('theme', 'a', 0, 8, swap, false, false, 0.12)
    if (this.rng() < 0.6) bars('air', 'a', 4, 4)
    bars('theme', 'b', 0, 8, other, false, true)
    bars('theme', 'a', 0, 8, swap, true, true)
    bars('air', 'b', 0, 4)
    if (this.rng() < 0.5) bars('theme', 'b', 0, 8, swap, true, true, 0.1)
    bars('theme', 'a', 0, 8, other, false, false, 0.3)
    bars('close', 'a', 0, 2, 0, false, false)
    // Silencio largo: solo queda el lugar. Es parte de la música.
    bars('rest', 'a', 0, this.theme.beats === 3 ? 7 : 5)
    this.cycle++
  }

  /** Siguiente compás. `mood` y `night` pueden cambiar en cualquier momento: se notan en este mismo compás. */
  next(mood: Mood, night: boolean): BarPlan {
    if (this.queue.length === 0) this.plan()
    let slot = this.queue.shift() as BarSlot
    // Ante el Jefe no hay silencios ni respiros: la pieza vuelve al tema.
    if (mood === 'boss' && (slot.kind === 'rest' || slot.kind === 'open' || slot.kind === 'close')) {
      this.queue = []
      slot = { kind: 'theme', part: 'a', index: 0, lead: 0, duet: true, bass: true, thin: 0 }
      for (let i = 1; i < 8; i++) this.queue.push({ ...slot, index: i })
    }
    const { theme, rng } = this
    const sec = scoreOf(this.scene)[slot.part]
    const chord = sec.chords[slot.index % 8] ?? this.chord
    this.chord = chord
    const beats = theme.beats
    const beatSeconds = 60 / (theme.bpm * SCORE.tempo[mood] * (night ? SCORE.nightTempo : 1))
    const notes: Note[] = []
    const plan: BarPlan = { kind: slot.kind, chord: chord.name, beats, beatSeconds, notes }
    if (slot.kind === 'rest') return plan

    const level = SCORE.level[mood] * (night ? 0.88 : 1)
    const add = (voice: Voice, beat: number, midi: number, length: number, velocity: number, shift = 0): void => {
      const late = theme.swing > 0 && Math.abs((beat % 1) - 0.5) < 0.01 ? theme.swing : 0
      notes.push({ voice, beat: beat + late, midi, length, velocity: Math.min(1, velocity * level), shift: shift + (rng() - 0.5) * 0.022 })
    }

    const v = (this.voicing = voiceLead(chord.tones, this.voicing))
    const top = v.length - 1
    const tone = (i: number): number => v[Math.min(i, top)] ?? 60

    // Colchón: tres voces del acorde, muy suaves, que se funden de un compás al siguiente.
    const padLevel = mood === 'boss' ? 0.62 : slot.kind === 'theme' ? 0.42 : 0.5
    for (const i of [0, Math.min(1, top), top]) add(theme.pad, 0, tone(i), beats, padLevel)
    if (mood === 'boss') add('strings', 0, nearest(chord.bass, 45), beats, 0.6)

    // Piano: acordes rotos.
    if (slot.index % 4 === 0 || rng() < 0.2) this.comp = Math.floor(rng() * COMP[beats].length)
    const sparse = mood === 'focus' || slot.kind === 'open' || slot.kind === 'close'
    if (sparse) {
      // Un acorde desplegado por compás y a escuchar cómo se apaga.
      v.forEach((m, i) => add('piano', 0, m, beats, 0.4 + (i === top ? 0.08 : 0), i * (slot.kind === 'open' ? 0.09 : 0.05)))
    } else {
      for (const [beat, i, len] of COMP[beats][this.comp] ?? []) {
        if (beat > 0 && rng() < (mood === 'boss' ? 0 : 0.14)) continue
        add('piano', beat, tone(i), len, beat === 0 ? 0.44 : 0.34)
      }
    }

    // Bajo.
    const low = nearest(chord.bass, 40)
    if (mood === 'boss') {
      for (const beat of BASS_RUN[beats]) add('bass', beat, beat === 1.5 || beat === 5 ? low + 7 : low, 0.8, beat === 0 ? 0.9 : 0.6)
      for (const [beat, kind, force] of DRUMS[beats]) add(kind === 1 ? 'drum' : 'tick', beat, kind === 1 ? 45 : 72, 1, force * 0.8)
    } else if (mood !== 'focus' && slot.bass) {
      add('bass', 0, low, beats * 0.9, 0.6)
      if (mood === 'field' && rng() < 0.6) add('bass', beats === 6 ? 3 : beats / 2, rng() < 0.6 ? low + 7 : low, beats / 2.2, 0.4)
    }

    // Color del lugar: solo cuando el equipo está en marcha.
    const color: Voice = night && theme.color === 'marimba' ? 'kalimba' : theme.color
    if ((mood === 'field' && slot.kind !== 'close') || mood === 'boss') {
      for (const [beat, i, len] of OSTINATO[beats]) {
        if (rng() < (mood === 'boss' ? 0.1 : 0.36)) continue
        add(color, beat, tone(i) + 12, len, beat === 0 ? 0.34 : 0.26)
      }
    } else if (slot.kind === 'air' || (mood === 'calm' && slot.kind === 'theme' && rng() < 0.18)) {
      // Una respuesta suelta, como una idea que se escapa.
      const at = beats === 6 ? 3 : beats / 2
      const n = 2 + Math.floor(rng() * 2)
      for (let k = 0; k < n; k++) add(color, at + k * (beats === 6 ? 1 : 0.5), tone(1 + k) + 12, 1.5, 0.3 - k * 0.04)
    }

    if (slot.kind === 'theme') this.sing(slot, sec.bars[slot.index] ?? [], mood, night, chord, add)
    return plan
  }

  /** La melodía: con fraseo, notas que a veces se callan y una segunda voz de vez en cuando. */
  private sing(slot: BarSlot, bar: readonly MelodyNote[], mood: Mood, night: boolean, chord: Chord, add: (voice: Voice, beat: number, midi: number, length: number, velocity: number, shift?: number) => void): void {
    const { rng, theme } = this
    const voice: Voice = mood === 'focus' || mood === 'boss' ? 'piano' : theme.lead[slot.lead]
    const shift = LEAD_SHIFT[voice] ?? 0
    const thin = Math.min(0.6, SCORE.thin[mood] + (mood === 'boss' ? 0 : slot.thin) + (night ? 0.08 : 0))
    let held: MelodyNote | null = null
    const kept: MelodyNote[] = []
    for (const n of bar) {
      // Al callar una nota, la anterior se queda sonando: no se oye un hueco, se oye aire.
      if (held && n.beat > 0 && rng() < thin) {
        held.length += n.length
        continue
      }
      held = { ...n }
      kept.push(held)
    }
    const loud = mood === 'focus' ? 0.5 : mood === 'boss' ? 0.74 : 0.68
    for (const n of kept) {
      const midi = n.midi + shift
      const vel = loud + (n.beat === 0 ? 0.08 : 0) + (n.midi - 72) * 0.005
      add(voice, n.beat, midi, n.length, vel)
      if (mood === 'boss') add('piano', n.beat, midi - 12, n.length, vel * 0.62)
      else if (slot.duet && mood !== 'focus' && n.length >= 1 && n.beat % 1 === 0) {
        const under = below(chord.tones, midi)
        if (under > 0) add(voice === 'flute' ? 'piano' : voice, n.beat, under, n.length, vel * 0.5, 0.012)
      }
      // Un reflejo una octava arriba en las notas largas.
      if (mood === 'calm' && n.length >= 2 && rng() < 0.16) add('celesta', n.beat + n.length / 2, Math.min(SCORE.maxMidi, n.midi + 12), 1.5, 0.22)
    }
  }

  /** Guiño al terminar algo bueno (Jefe calmado, isla completada): el acorde que suena, subiendo como luz. */
  flourish(): Note[] {
    const up = [...this.voicing.map((m) => m + 12), (this.voicing[0] ?? 60) + 24, (this.voicing[1] ?? 64) + 24]
    return up.map((midi, i) => ({ voice: 'celesta' as const, beat: 0, midi: Math.min(SCORE.maxMidi, midi), length: 2, velocity: 0.42 + i * 0.03, shift: i * 0.11 }))
  }
}

/** Nota de la clase `pc` más cercana a `around`. */
function nearest(pc: number, around: number): number {
  const d = (((pc - around) % 12) + 12) % 12
  return around + (d > 6 ? d - 12 : d)
}

/** Nota del acorde entre una tercera y una sexta por debajo de la melodía (0 si no hay). */
function below(tones: readonly number[], midi: number): number {
  for (let k = 3; k <= 9; k++) if (tones.includes((((midi - k) % 12) + 12) % 12)) return midi - k
  return 0
}

/**
 * Conducción de voces: de todas las posiciones del acorde en el registro del piano, la que menos se mueve
 * desde la anterior y no junta semitonos. Por eso los acordes fluyen en lugar de saltar.
 */
export function voiceLead(tones: readonly number[], prev: readonly number[]): number[] {
  const LOW = 48
  const HIGH = 72
  let best: number[] = []
  let bestCost = Infinity
  const walk = (i: number, acc: number[]): void => {
    if (i === tones.length) {
      const s = [...acc].sort((a, b) => a - b)
      let cost = 0
      for (let k = 0; k < s.length; k++) {
        cost += Math.abs((s[k] ?? 0) - (prev[Math.min(k, prev.length - 1)] ?? 60))
        const gap = k > 0 ? (s[k] ?? 0) - (s[k - 1] ?? 0) : 9
        if (gap < 2) cost += 60
        // Abajo, las notas muy juntas suenan turbias.
        if (k > 0 && (s[k - 1] ?? 0) < 55 && gap < 3) cost += 12
      }
      cost += Math.abs(((s[0] ?? 0) + (s.at(-1) ?? 0)) / 2 - 59) * 0.5
      if (cost < bestCost) {
        bestCost = cost
        best = s
      }
      return
    }
    for (let m = LOW; m <= HIGH; m++) if (m % 12 === tones[i]) walk(i + 1, [...acc, m])
  }
  walk(0, [])
  return best
}
