import type { Rng } from '../types'
import { driveOf, THEMES, type Beats, type Drive, type Line, type MusicScene, type Section, type Theme, type Voice } from './Themes'

/**
 * Arreglista de la banda sonora. Lógica pura: toma la partitura de `Themes.ts` y decide QUÉ suena en cada
 * compás. La síntesis vive en `src/audio/`.
 *
 * La cara serena respira: abre con acordes sueltos, canta el tema, lo deja descansar y, tras unos dos o tres
 * minutos, calla un rato antes de volver con otro arreglo. La de acción sigue la tensión del combate (0–1):
 * con el camino despejado va ligera, cada oleada suma instrumentos y cambia de la aventura a la parte tensa,
 * y el Jefe Apex llega con su aviso, su propio tema y subidas de tono. Nunca se corta: todo cambia en la barra
 * del compás.
 */

export type Mood = 'focus' | 'calm' | 'field' | 'boss'

export const SCORE = {
  /** De noche todo va un poco más despacio y más oscuro. */
  nightTempo: 0.93,
  /** En combate, la noche apenas frena. */
  nightDrive: 0.97,
  tempo: { focus: 0.94, calm: 1, field: 1, boss: 1.06 } as Readonly<Record<Mood, number>>,
  /** Volumen de cada estado: concentrarse pide menos música. */
  level: { focus: 0.72, calm: 0.92, field: 0.92, boss: 0.98 } as Readonly<Record<Mood, number>>,
  /** Notas de la melodía que se callan para dejar aire (0–1). */
  thin: { focus: 0.45, calm: 0.14, field: 0, boss: 0 } as Readonly<Record<Mood, number>>,
  /** Tensión a partir de la cual: viaje → aventura → parte tensa; bajo en marcha y último aliento del Jefe. */
  steady: 0.24,
  tense: 0.62,
  hotBass: 0.5,
  climax: 0.95,
  /** Lo que tarda en apagarse la pieza que se va, y en asomar la que entra en su compás (s). */
  crossfadeSeconds: 3,
  enterSeconds: 1,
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

export type BarKind = 'open' | 'theme' | 'air' | 'close' | 'rest' | 'intro' | 'drive' | 'break' | 'alarm'

export interface BarPlan {
  kind: BarKind
  chord: string
  beats: number
  beatSeconds: number
  notes: Note[]
}

/** (L5·82) Lo que se respira en el Parque: si llueve y cuánto hay de fiesta (0–1). */
export interface ParkAir {
  readonly rain: boolean
  readonly fest: number
}
export const PLAIN_AIR: ParkAir = { rain: false, fest: 0 }
/** Las dos piezas de paseo del Parque: las únicas que se arreglan según el aire que haga. */
export const ARRANGED: ReadonlySet<MusicScene> = new Set<MusicScene>(['sanctuary', 'oceanarium'])
/**
 * (L5·82) De noche y con lluvia, más despacio y con menos dedos: se callan golpes del acompañamiento y, si llueve, cae de vez en
 * cuando una gota de kalimba. En los festivales, al revés: un arpa que sube y más respuestas de cristal.
 */
export const AIR = {
  /** Cuánto recogen la noche y la lluvia (juntas, como mucho 1). */
  night: 0.6,
  rain: 0.6,
  tempo: 0.05,
  skip: 0.3,
  soften: 0.22,
  drop: 0.5,
  /** Una fiesta de noche o bajo la lluvia también se recoge. */
  indoors: 0.35,
  festTempo: 0.02,
  answer: 0.2,
  sparkle: 0.16,
  harp: 0.75,
} as const

/** (L5·80) Lo que solo adorna: es lo primero que se calla cuando hay que gastar menos. */
const GARNISH: ReadonlySet<Voice> = new Set<Voice>(['tick', 'shaker', 'bells', 'cymbal'])

/**
 * (L5·80) El compás con menos voces, para la batería: sin adornos y, de cada acorde de un mismo instrumento, solo sus dos
 * notas de fuera. La melodía, el bajo y el pulso quedan enteros, así que sigue siendo la misma pieza.
 */
export function lightNotes(notes: readonly Note[]): Note[] {
  return notes.filter((n) => {
    if (GARNISH.has(n.voice)) return false
    let below = false
    let above = false
    for (const o of notes) {
      if (o === n || o.voice !== n.voice || Math.abs(o.beat - n.beat) > 0.05) continue
      if (o.midi < n.midi) below = true
      else if (o.midi > n.midi) above = true
    }
    return !(below && above)
  })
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
  m: [0, 3, 7],
  6: [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  /** Sin fundamental arriba: la lleva el bajo. */
  '7b9': [1, 4, 7, 10],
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

type Part = 'a' | 'b' | 'c' | 'd' | 'e'
const PARSED = new Map<string, ParsedSection>()
function scoreOf(scene: MusicScene, part: Part): ParsedSection {
  const key = scene + part
  let p = PARSED.get(key)
  if (!p) {
    const drive = driveOf(scene)
    p = parseSection(part === 'a' || part === 'b' || !drive ? THEMES[scene][part === 'b' ? 'b' : 'a'] : drive[part])
    PARSED.set(key, p)
  }
  return p
}

// ---------- Rejillas ----------

/** Golpe de una rejilla: paso, signo y pasos que dura. */
interface Step { readonly at: number; readonly sign: string; readonly span: number }
interface Grid { readonly size: number; readonly steps: readonly Step[] }

const GRIDS = new Map<string, readonly Grid[]>()
/** Convierte `'0-.. q-..|…'` en golpes con su duración, un juego por compás alterno. */
export function parseGrid(text: string): readonly Grid[] {
  let g = GRIDS.get(text)
  if (!g) {
    g = text.split('|').map((bar) => {
      const row = bar.replace(/\s+/g, '')
      const steps: Step[] = []
      for (let i = 0; i < row.length; i++) {
        const sign = row[i] ?? '.'
        if (sign === '.' || sign === '-') continue
        let span = 1
        while (row[i + span] === '-') span++
        steps.push({ at: i, sign, span })
      }
      return { size: row.length, steps }
    })
    GRIDS.set(text, g)
  }
  return g
}

/** Instrumentos sin altura: en ellos la rejilla dice la fuerza del golpe. */
export const UNPITCHED: ReadonlySet<Voice> = new Set<Voice>(['drum', 'tick', 'conga', 'snare', 'shaker', 'bells', 'cymbal'])
const FORCE: Readonly<Record<string, number>> = { X: 1, x: 0.72, o: 0.42 }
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
/** Aviso del Jefe Apex: el mismo gesto en toda la banda, medio tono arriba y abajo. */
const ALARM: Readonly<Record<Beats, string>> = { 4: '0-0- u-0- 0-0- l-w-', 3: '0-0-u-|0-l-w-', 6: '0-0 u-- 0-l u--' }
/** Redoble que empuja hacia la sección siguiente (último pulso y medio del compás). */
const FILL: Readonly<Record<Beats, string>> = { 4: '.... .... ..xo xxXX', 3: '......xoxxXX', 6: '......xoxxXX' }

/**
 * (L4·82) Capa del Hito Apex, por encima de lo que esté sonando: bajo redondo (fundamental y una quinta a contratiempo),
 * bombo de fieltro, aro y arena. Tan floja que se nota más cuando se va que cuando llega.
 */
interface ApexLayer { readonly bass: readonly (readonly [beat: number, sign: '0' | 'q', length: number])[]; readonly kick: readonly number[]; readonly rim: readonly number[]; readonly sand: readonly number[] }
const APEX: Readonly<Record<Beats, ApexLayer>> = {
  4: { bass: [[0, '0', 1.9], [2.5, 'q', 1.2]], kick: [0, 2.5], rim: [1, 3], sand: [0.5, 1.5, 2, 3.5] },
  3: { bass: [[0, '0', 1.7], [2, 'q', 0.9]], kick: [0], rim: [2], sand: [1, 1.5] },
  6: { bass: [[0, '0', 2.7], [4, 'q', 1.7]], kick: [0, 4], rim: [3], sand: [1, 2, 5] },
}
/** Por debajo de este nivel la capa no toca. */
const APEX_FLOOR = 0.06

/** Voz que canta a otra octava para quedarse en su sitio. */
const LEAD_SHIFT: Readonly<Partial<Record<Voice, number>>> = { strings: -12, horn: -12 }

interface BarSlot {
  kind: BarKind
  part: Part
  index: number
  lead: 0 | 1 | 2
  /** Segunda voz por debajo de la melodía. */
  duet: boolean
  bass: boolean
  thin: number
  /** Semitonos que sube la sección entera. */
  lift: number
}

type Add = (voice: Voice, beat: number, midi: number, length: number, velocity: number, shift?: number) => void

export class Composer {
  private readonly theme: Theme
  private readonly drive: Drive | null
  private queue: BarSlot[] = []
  private cycle = 0
  /** Bloques de acción tocados desde que empezó este combate o este Jefe. */
  private turn = 0
  private phase: 'calm' | 'field' | 'boss' = 'calm'
  private voicing: number[] = [54, 57, 62, 66]
  private comp = 0
  private bar = 0
  private chord: Chord
  /** Frase anterior, para el reflejo del Salar Espejo. */
  private echo: readonly MelodyNote[] = []

  constructor(
    private readonly rng: Rng,
    readonly scene: MusicScene,
  ) {
    this.theme = THEMES[scene]
    this.drive = driveOf(scene)
    this.chord = scoreOf(scene, 'a').chords[0] ?? parseChord('C')
  }

  /** (L5·85) ¿Ha dado la cara serena su vuelta entera, silencio incluido? Es el momento de pasar a otra pieza. */
  get turned(): boolean {
    return this.phase === 'calm' && this.cycle > 0 && this.queue.length === 0
  }

  private push(kind: BarKind, part: Part, from: number, n: number, o: Partial<Omit<BarSlot, 'kind' | 'part' | 'index'>> = {}): void {
    for (let i = 0; i < n; i++) this.queue.push({ kind, part, index: from + i, lead: o.lead ?? 0, duet: o.duet ?? false, bass: o.bass ?? true, thin: o.thin ?? 0, lift: o.lift ?? 0 })
  }

  /** Cara serena, una vuelta completa: apertura, tema, respiro, segunda parte, reprise, cierre y silencio. */
  private plan(): void {
    const first = this.cycle === 0
    const swap: 0 | 1 = !first && this.rng() < 0.45 ? 1 : 0
    const other: 0 | 1 = swap === 0 ? 1 : 0
    this.push('open', 'a', 0, first ? 2 : 4, { bass: false })
    this.push('theme', 'a', 0, 8, { lead: swap, bass: false, thin: 0.12 })
    if (this.rng() < 0.6) this.push('air', 'a', 4, 4)
    this.push('theme', 'b', 0, 8, { lead: other })
    this.push('theme', 'a', 0, 8, { lead: swap, duet: true })
    this.push('air', 'b', 0, 4)
    if (this.rng() < 0.5) this.push('theme', 'b', 0, 8, { lead: swap, duet: true, thin: 0.1 })
    this.push('theme', 'a', 0, 8, { lead: other, bass: false, thin: 0.3 })
    this.push('close', 'a', 0, 2, { bass: false })
    // Silencio largo: solo queda el lugar. Es parte de la música.
    this.push('rest', 'a', 0, this.theme.beats === 3 ? 7 : 5)
    this.cycle++
  }

  /**
   * Cara de acción: bloques de ocho compases que se deciden sobre la marcha, para que la música siga a la
   * oleada. En calma tensa manda la aventura; cuando aprieta, la parte tensa; de vez en cuando, solo el ritmo.
   */
  private planField(tension: number): void {
    const k = this.turn++
    if (k === 0) this.push('intro', 'c', 0, 2)
    if (tension < SCORE.steady) {
      this.push('drive', 'c', 0, 8, { lead: k % 2 === 0 ? 0 : 1 })
      this.push('break', 'c', 0, 4)
      return
    }
    const hard = tension >= SCORE.tense
    switch (k % 4) {
      case 0: return this.push('drive', 'c', 0, 8, { duet: hard })
      case 1: return this.push('drive', hard ? 'd' : 'c', 0, 8, { lead: 1, duet: true })
      case 2: return this.push('drive', 'd', 0, 8, { duet: hard })
      default:
        this.push('break', hard ? 'd' : 'c', 0, 4)
        if (hard) this.push('drive', 'd', 0, 8, { lead: 1, duet: true, lift: 2 })
    }
  }

  /** Jefe Apex: aviso, su tema, la parte tensa y el tema otra vez un tono más arriba. */
  private planBoss(tension: number): void {
    const k = this.turn++
    const lift = tension >= SCORE.climax ? 1 : 0
    if (k === 0) this.push('alarm', 'e', 0, 2, { lead: 2 })
    switch (k % 4) {
      case 0: return this.push('drive', 'e', 0, 8, { lead: 2, lift })
      case 1: return this.push('drive', 'd', 0, 8, { duet: true, lift })
      case 2: return this.push('drive', 'e', 0, 8, { lead: 2, duet: true, lift: lift + 2 })
      default:
        this.push('alarm', 'e', 0, 2, { lead: 2, lift })
        this.push('break', 'd', 0, 2, { lift })
    }
  }

  /**
   * Siguiente compás. `mood`, `night` y `tension` (0 = camino despejado, 1 = último aliento del Jefe) pueden
   * cambiar en cualquier momento: se notan en este mismo compás. `apex` (0–1) es el nivel de la capa del Hito Apex y `air`, el
   * tiempo y la fiesta que haya en el Parque.
   */
  next(mood: Mood, night: boolean, tension = 0.4, apex = 0, air: ParkAir = PLAIN_AIR): BarPlan {
    const phase = this.drive && (mood === 'field' || mood === 'boss') ? mood : 'calm'
    if (phase !== this.phase) {
      // Otra situación: lo que quedaba por tocar ya no viene a cuento.
      this.phase = phase
      this.queue = []
      this.turn = 0
      this.cycle = 0
    }
    if (this.queue.length === 0) phase === 'calm' ? this.plan() : phase === 'boss' ? this.planBoss(tension) : this.planField(tension)
    const slot = this.queue.shift() as BarSlot
    const sec = scoreOf(this.scene, slot.part)
    const chord = raised(sec.chords[slot.index % 8] ?? this.chord, slot.lift)
    const after = this.queue[0]
    const next = after ? raised(scoreOf(this.scene, after.part).chords[after.index % 8] ?? chord, after.lift) : chord
    this.chord = chord
    const drive = phase === 'calm' ? null : this.drive
    const beats = drive ? drive.beats : this.theme.beats
    const swing = drive ? drive.swing : this.theme.swing
    const park = !drive && ARRANGED.has(this.scene)
    const hush = park ? Math.min(1, (night ? AIR.night : 0) + (air.rain ? AIR.rain : 0)) : 0
    const glow = park ? air.fest * (hush > 0 ? AIR.indoors : 1) : 0
    const pace = (1 - AIR.tempo * hush) * (1 + AIR.festTempo * glow)
    const beatSeconds = 60 / ((drive ? drive.bpm : this.theme.bpm) * SCORE.tempo[mood] * (night ? (drive ? SCORE.nightDrive : SCORE.nightTempo) : 1) * pace)
    const notes: Note[] = []
    const plan: BarPlan = { kind: slot.kind, chord: chord.name, beats, beatSeconds, notes }
    if (slot.kind === 'rest') return plan

    // Cuando toca más gente, cada cual toca un poco menos: la batalla suena llena, no a gritos.
    const level = SCORE.level[mood] * (night ? (drive ? 0.94 : 0.88) : 1) * (drive ? 0.95 - 0.16 * tension : 1)
    // En combate la banda toca apretada; en calma, cada uno a su aire.
    const loose = drive ? 0.009 : 0.022
    const add: Add = (voice, beat, midi, length, velocity, shift = 0) => {
      const late = swing > 0 && Math.abs((beat % 1) - 0.5) < 0.01 ? swing : 0
      notes.push({ voice, beat: beat + late, midi, length, velocity: Math.min(1, velocity * level), shift: shift + (this.rng() - 0.5) * loose })
    }
    this.voicing = voiceLead(chord.tones, this.voicing)
    if (drive) this.action(drive, slot, sec.bars[slot.index] ?? [], chord, next, tension, add)
    else this.serene(slot, sec.bars[slot.index] ?? [], mood, night, chord, next, add, hush, glow)
    if (park && air.rain) this.raindrops(beats, add)
    // En una contención ya suena la música de pelea entera.
    if (apex > APEX_FLOOR && phase !== 'boss') this.apexLayer(beats, apex, chord, next, add)
    this.bar++
    return plan
  }

  /** Voz `i` del acorde, de grave a agudo; pasada la última, sigue una octava más arriba. */
  private tone(i: number, shift = 0): number {
    const v = this.voicing
    let m = (v[i % v.length] ?? 60) + 12 * Math.floor(i / v.length) + shift
    while (m > SCORE.maxMidi) m -= 12
    return m
  }

  private apexLayer(beats: Beats, level: number, chord: Chord, next: Chord, add: Add): void {
    const l = APEX[beats]
    const low = nearest(chord.bass, 40)
    for (const [beat, sign, length] of l.bass) add('bass', beat, low + degree(sign, chord, next), length, (beat === 0 ? 0.44 : 0.36) * level)
    for (const beat of l.kick) add('drum', beat, 41, 1, (beat === 0 ? 0.34 : 0.26) * level)
    // El aro llega un pelo tarde: es lo que lo hace descansado.
    for (const beat of l.rim) add('tick', beat, 66, 1, 0.24 * level, 0.014)
    for (const beat of l.sand) if (this.rng() > 0.12) add('shaker', beat, 60, 1, (0.18 + this.rng() * 0.06) * level)
  }

  // ---------- Cara serena ----------

  private serene(slot: BarSlot, bar: readonly MelodyNote[], mood: Mood, night: boolean, chord: Chord, next: Chord, add: Add, hush: number, glow: number): void {
    const { theme, rng } = this
    const v = this.voicing
    const top = v.length - 1
    const { beats } = theme
    // Colchón: tres voces del acorde, muy suaves, que se funden de un compás al siguiente.
    const padLevel = slot.kind === 'theme' ? 0.42 : 0.5
    for (const i of [0, Math.min(1, top), top]) add(theme.pad, 0, v[i] ?? 60, beats, padLevel)

    const sparse = mood === 'focus' || slot.kind === 'open' || slot.kind === 'close'
    const { groove } = theme
    if (slot.index % 4 === 0 || rng() < 0.2) this.comp = Math.floor(rng() * COMP[beats].length)
    if (sparse) {
      // Un acorde desplegado por compás y a escuchar cómo se apaga.
      v.forEach((m, i) => add('piano', 0, m, beats, 0.4 + (i === top ? 0.08 : 0), i * (slot.kind === 'open' ? 0.09 : 0.05)))
    } else if (groove) {
      // El lugar tiene su propio vaivén (los valses del agua, el paseo en el Rover).
      for (const l of groove.lines) this.line(l, beats, 0.1 + AIR.skip * hush, add, 1 - AIR.soften * hush)
    } else {
      for (const [beat, i, len] of COMP[beats][this.comp] ?? []) {
        if (beat > 0 && rng() < 0.14 + AIR.skip * hush) continue
        add('piano', beat, v[Math.min(i, top)] ?? 60, len, (beat === 0 ? 0.44 : 0.34) * (1 - AIR.soften * hush))
      }
    }

    if (mood !== 'focus' && groove && !sparse) this.bassLine(groove.bass, beats, chord, next, 0.56, add)
    else if (mood !== 'focus' && slot.bass) add('bass', 0, nearest(chord.bass, 40), beats * 0.9, 0.6)

    // Una respuesta suelta, como una idea que se escapa.
    const color: Voice = night && theme.color === 'marimba' ? 'kalimba' : theme.color
    if (slot.kind === 'air' || (slot.kind === 'theme' && mood === 'calm' && rng() < 0.18 + AIR.answer * glow)) {
      const at = beats === 6 ? 3 : beats / 2
      const n = 2 + Math.floor(rng() * 2)
      for (let k = 0; k < n; k++) add(color, at + k * (beats === 6 ? 1 : 0.5), (v[Math.min(1 + k, top)] ?? 60) + 12, 1.5, 0.3 - k * 0.04)
    }
    // (L5·82) Fiesta: al empezar cada frase, el arpa sube como un puñado de banderines.
    if (glow > 0 && slot.kind === 'theme' && slot.index % 4 === 0 && rng() < AIR.harp) {
      for (let k = 0; k < 5; k++) add('harp', k * 0.25, this.tone(k + 1, 12), 1.6, (0.26 - k * 0.02) * (0.5 + 0.5 * glow))
    }
    if (theme.mirror && slot.kind === 'theme' && mood !== 'focus') {
      // El reflejo: la frase de antes, lejana y una octava por debajo.
      for (const n of this.echo) if (chord.tones.includes(n.midi % 12)) add(theme.color, n.beat, n.midi - 12, n.length, 0.3, 0.03)
      this.echo = bar
    } else this.echo = []
    if (slot.kind === 'theme') this.sing(slot, bar, mood, night, chord, add, glow)
  }

  /** (L5·82) Gotas sueltas, a contratiempo y en las notas del acorde: casi ningún compás lleva más de dos. */
  private raindrops(beats: Beats, add: Add): void {
    const { rng } = this
    for (let k = 0; k < 2; k++) {
      if (rng() >= AIR.drop) return
      add('kalimba', Math.floor(rng() * beats) + 0.5, this.tone(1 + Math.floor(rng() * 4), 12), 1.2, 0.15 + rng() * 0.07)
    }
  }

  /** La melodía: con fraseo, notas que a veces se callan y una segunda voz de vez en cuando. */
  private sing(slot: BarSlot, bar: readonly MelodyNote[], mood: Mood, night: boolean, chord: Chord, add: Add, glow: number): void {
    const { rng, theme } = this
    const voice: Voice = mood === 'focus' ? 'piano' : (theme.lead[slot.lead === 1 ? 1 : 0])
    const shift = LEAD_SHIFT[voice] ?? 0
    const thin = Math.min(0.6, SCORE.thin[mood] + slot.thin + (night ? 0.08 : 0))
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
    const loud = mood === 'focus' ? 0.5 : 0.68
    for (const n of kept) {
      const midi = n.midi + shift
      const vel = loud + (n.beat === 0 ? 0.08 : 0) + (n.midi - 72) * 0.005
      add(voice, n.beat, midi, n.length, vel)
      if (slot.duet && mood !== 'focus' && n.length >= 1 && n.beat % 1 === 0) {
        const under = below(chord.tones, midi)
        if (under > 0) add(voice === 'flute' ? 'piano' : voice, n.beat, under, n.length, vel * 0.5, 0.012)
      }
      // Un reflejo una octava arriba en las notas largas.
      if (mood === 'calm' && n.length >= 2 && rng() < 0.16 + AIR.sparkle * glow) add('celesta', n.beat + n.length / 2, Math.min(SCORE.maxMidi, n.midi + 12), 1.5, 0.22)
    }
  }

  // ---------- Cara de acción ----------

  private action(drive: Drive, slot: BarSlot, bar: readonly MelodyNote[], chord: Chord, next: Chord, tension: number, add: Add): void {
    const { beats } = drive
    const t = slot.kind === 'alarm' ? 1 : slot.kind === 'break' ? Math.max(0.3, tension * 0.9) : tension
    const v = this.voicing
    const top = v.length - 1
    const boss = this.phase === 'boss'
    const last = this.queue.length === 0 || this.queue[0]?.kind !== slot.kind || this.queue[0]?.part !== slot.part || this.queue[0]?.lift !== slot.lift

    if (slot.kind === 'alarm') {
      // Todos a una: bajo, cuerdas y trompas con el mismo gesto, y el parche grande debajo.
      const low = nearest(chord.bass, 40)
      const grid = pick(parseGrid(ALARM[beats]), slot.index)
      for (const s of grid.steps) {
        const at = (s.at / grid.size) * beats
        const len = (s.span / grid.size) * beats
        const m = low + degree(s.sign, chord, next)
        add('bass', at, m, len, 0.86)
        add('stacc', at, m + 12, len, 0.72)
        add('horn', at, m + 12, len, 0.5)
        add('drum', at, 41, 1, s.at === 0 ? 0.95 : 0.66)
      }
      add('strings', 0, m12(low), beats, 0.5)
      if (slot.index % 2 === 0) add('cymbal', 0, 60, 4, 0.6)
      else this.fill(beats, 0.9, add)
      return
    }

    // Colchón: sostiene por debajo; con el Jefe, más grave.
    const pad: Voice = boss ? 'strings' : this.theme.pad
    for (const i of [0, Math.min(1, top), top]) add(pad, 0, v[i] ?? 60, beats, 0.26 + 0.16 * t)
    if (boss) add('strings', 0, m12(nearest(chord.bass, 40)), beats, 0.5)

    this.bassLine(t >= SCORE.hotBass ? drive.hot : drive.bass, beats, chord, next, 0.6 + 0.22 * t, add)
    for (const l of drive.lines) {
      const from = l.from ?? 0
      if (t < from) continue
      // Quien acaba de entrar toca más bajo y se va creciendo: no hay escalones.
      if (last && t > 0.4 && l.voice === 'snare') continue
      this.line(l, beats, 0.04, add, 0.72 + 0.28 * Math.min(1, (t - from) / 0.2))
    }
    if (last && t > 0.4) this.fill(beats, 0.45 + 0.45 * t, add)
    if (slot.index === 0 && slot.kind === 'drive' && t > SCORE.hotBass) add('cymbal', 0, 60, 4, 0.3 + 0.35 * t)
    // Último aliento: el parche dobla el pulso.
    if (boss && tension >= SCORE.climax) for (let b = 0; b < beats; b += beats === 6 ? 1.5 : 1) add('drum', b + (beats === 6 ? 0.75 : 0.5), 46, 1, 0.55)
    if (slot.kind === 'drive') this.lead(drive, slot, bar, chord, t, boss, add)
  }

  /** La melodía en combate: entera, con acentos y doblada según aprieta. */
  private lead(drive: Drive, slot: BarSlot, bar: readonly MelodyNote[], chord: Chord, tension: number, boss: boolean, add: Add): void {
    const voice = drive.lead[slot.lead]
    const shift = LEAD_SHIFT[voice] ?? 0
    for (const n of bar) {
      const m = n.midi + slot.lift
      const vel = 0.77 + (n.beat === 0 ? 0.08 : 0) + (n.midi - 74) * 0.004 + 0.08 * tension
      add(voice, n.beat, m + shift, n.length, vel)
      // El tema del Jefe lo toca toda la cuerda; la aventura, si aprieta, se dobla una octava abajo.
      if (boss) {
        add('stacc', n.beat, m, n.length, vel * 0.6)
        add('strings', n.beat, m - 12, n.length, vel * 0.42)
      } else if (tension >= SCORE.tense && voice !== 'horn') add('horn', n.beat, m - 12, n.length, vel * 0.42)
      if (slot.duet && n.length >= 0.5 && n.beat % 0.5 === 0) {
        const under = below(chord.tones, m + shift)
        if (under > 0) add(voice, n.beat, under, n.length, vel * 0.5, 0.006)
      }
    }
  }

  private fill(beats: Beats, force: number, add: Add): void {
    const grid = pick(parseGrid(FILL[beats]), 0)
    for (const s of grid.steps) add('snare', (s.at / grid.size) * beats, 60, 0.5, (FORCE[s.sign] ?? 0.5) * force * (0.6 + 0.4 * (s.at / grid.size)))
  }

  /** Una línea de la rejilla. `skip` = golpes que se callan para que no suene a máquina. */
  private line(l: Line, beats: Beats, skip: number, add: Add, gain = 1): void {
    const grid = pick(parseGrid(l.hits), this.bar)
    const level = (l.level ?? 0.5) * gain
    const drum = UNPITCHED.has(l.voice)
    for (const s of grid.steps) {
      const at = (s.at / grid.size) * beats
      if (!drum && s.at > 0 && this.rng() < skip) continue
      if (drum) {
        add(l.voice, at, l.pitch ?? 60, 1, level * (FORCE[s.sign] ?? 0.5) * (0.92 + this.rng() * 0.16))
        continue
      }
      const len = Math.max(0.3, (s.span / grid.size) * beats)
      const accent = s.at === 0 ? 1.12 : 1
      if (s.sign === '*') for (let i = 0; i < 3; i++) add(l.voice, at, this.tone(Math.max(0, this.voicing.length - 3) + i, l.pitch ?? 0), len, level * 0.86 * accent, i * 0.006)
      else add(l.voice, at, this.tone(Number(s.sign), l.pitch ?? 0), len, level * accent)
    }
  }

  private bassLine(text: string, beats: Beats, chord: Chord, next: Chord, level: number, add: Add): void {
    const low = nearest(chord.bass, 40)
    const grid = pick(parseGrid(text), this.bar)
    for (const s of grid.steps) add('bass', (s.at / grid.size) * beats, low + degree(s.sign, chord, next), (s.span / grid.size) * beats * 0.94, level * (s.at === 0 ? 1.12 : 0.92))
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

const pick = <T>(list: readonly T[], i: number): T => list[i % list.length] as T
/** Octava de arriba. */
const m12 = (midi: number): number => midi + 12

/** Acorde transportado `lift` semitonos. */
function raised(c: Chord, lift: number): Chord {
  return lift === 0 ? c : { name: c.name, tones: c.tones.map((x) => (x + lift) % 12), bass: (c.bass + lift) % 12 }
}

/** Semitonos desde el bajo del acorde hasta el grado `sign` de la rejilla del bajo. */
function degree(sign: string, chord: Chord, next: Chord): number {
  const find = (lo: number, hi: number, or: number): number => {
    for (let k = lo; k <= hi; k++) if (chord.tones.includes((chord.bass + k) % 12)) return k
    return or
  }
  switch (sign) {
    case 't': return find(3, 5, 4)
    case 'q': return find(6, 8, 7)
    case 'c': return 12
    case 's': return -2
    case 'l': return -1
    case 'u': return 1
    case 'w': {
      // Paso cromático: medio tono por debajo de la nota a la que se va (o por encima, si ya se está ahí).
      const d = nearest(next.bass, 40) - nearest(chord.bass, 40)
      return d - 1 === 0 ? 2 : d - 1
    }
    default: return 0
  }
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
