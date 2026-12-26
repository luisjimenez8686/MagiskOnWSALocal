import type { BiomeId } from '../world/biomes'
import { DRIVES } from './Drives'

/**
 * Una pieza original por paisaje, escrita a mano: la del Parque, la del Oceanario, la del Safari, una para cada isla
 * y (L4·81) una segunda para las noches tranquilas de las Dunas, el Dosel y el Pérmico. Cada isla tiene dos caras: la serena (`a` y `b`, para el Modo Pacífico) y la de acción (`Drives.ts`), que
 * se va cargando de instrumentos según se tensa el combate. Aquí solo está la partitura; `Score.ts` la arregla
 * compás a compás según lo que pase en el juego y `src/audio/MusicPlayer.ts` la toca.
 *
 * Melodía: `nota/pulsos` separadas por espacios, `-` = silencio y `|` = barra de compás (8 compases por sección).
 */

export type MusicScene = 'sanctuary' | 'oceanarium' | 'safari' | 'jungle' | 'canopy' | 'canyon' | 'dunes' | 'lagoon' | 'frost' | 'salt' | 'ember' | 'rift' | 'permian' | 'mangrove' | 'blossom' | 'oasis' | 'mist' | 'tide' | 'autumn' | 'abyss'
export const MUSIC_SCENES: readonly MusicScene[] = ['sanctuary', 'oceanarium', 'safari', 'jungle', 'canopy', 'canyon', 'dunes', 'lagoon', 'frost', 'salt', 'ember', 'rift', 'permian', 'mangrove', 'blossom', 'oasis', 'mist', 'tide', 'autumn', 'abyss']

/** Instrumentos horneados en `src/audio/instruments.ts`. */
export type Voice =
  | 'piano' | 'marimba' | 'kalimba' | 'harp' | 'celesta' | 'flute' | 'strings' | 'choir' | 'bass' | 'drum' | 'tick'
  | 'vibes' | 'clarinet' | 'pizz' | 'stacc' | 'horn' | 'conga' | 'snare' | 'shaker' | 'bells' | 'cymbal'

export type Beats = 3 | 4 | 6

export interface Section {
  chords: string
  melody: string
}

/**
 * Línea de acompañamiento escrita en una rejilla que reparte el compás en partes iguales (los espacios no
 * cuentan y `|` alterna compases). Percusión: `X` fuerte, `x` normal, `o` suave. Con altura: `0`–`9` = voz del
 * acorde de grave a agudo, `*` = acorde entero, `-` = se mantiene y `.` = silencio.
 */
export interface Line {
  voice: Voice
  hits: string
  /** Tensión (0–1) desde la que entra. */
  from?: number
  /** Percusión: nota (tamaño del parche). Con altura: semitonos de traslado. */
  pitch?: number
  level?: number
}

/**
 * Bajo en la misma rejilla: `0` fundamental, `t` tercera, `q` quinta, `c` octava, `s` un tono por debajo,
 * `l` medio tono por debajo, `u` medio tono por encima y `w` = paso cromático hacia el acorde siguiente.
 */
export interface Groove {
  bass: string
  lines: readonly Line[]
}

/** Cara de acción de una isla: `c` = aventura, `d` = tensión, `e` = Jefe Apex. */
export interface Drive extends Groove {
  bpm: number
  beats: Beats
  swing: number
  /** Bajo cuando la cosa se pone seria. */
  hot: string
  c: Section
  d: Section
  e: Section
  /** Voz de la aventura, la que la recoge y la del Jefe. */
  lead: readonly [Voice, Voice, Voice]
}

export interface Theme {
  /** Pulsos por minuto de día (de noche baja un 7 %). */
  bpm: number
  /** Pulsos por compás: 4 = 4/4, 3 = 3/4, 6 = 6/8 (el pulso es la corchea). */
  beats: Beats
  a: Section
  b: Section
  /** Voz que canta el tema y la que lo recoge en la segunda parte. */
  lead: readonly [Voice, Voice]
  /** Color propio del lugar: respuestas sueltas entre frase y frase. */
  color: Voice
  /** Colchón de fondo. */
  pad: 'strings' | 'choir'
  /** 0 = corcheas rectas; 0.2 = con balanceo. */
  swing: number
  /** Acompañamiento propio de la cara serena (si no lo hay, acordes rotos de piano). */
  groove?: Groove
  /** Espejo: cada frase se repite un compás después, una octava más grave. */
  mirror?: boolean
}

export const THEMES: Readonly<Record<MusicScene, Theme>> = {
  // «Paseo por la Reserva» · Re mayor. La casa: cálida y sin prisa.
  sanctuary: {
    bpm: 68, beats: 4, lead: ['piano', 'flute'], color: 'harp', pad: 'strings', swing: 0,
    a: {
      chords: 'Dadd9 A/C# Bm7 Gmaj7 Dadd9 F#m7 Gmaj7 A7sus4',
      melody: 'F#4/1 A4/1 D5/2 | E5/2 C#5/1 A4/1 | D5/2 B4/1 F#4/1 | A4/1 B4/1 D5/2 | F#4/1 A4/1 D5/1.5 E5/.5 | F#5/2 E5/1 C#5/1 | B4/1 D5/1 G5/1 F#5/1 | E5/3 -/1',
    },
    b: {
      chords: 'Gmaj7 A F#m7 Bm7 Em7 A7 Dadd9 Dadd9',
      melody: 'B4/1 D5/1 G5/2 | A5/1.5 G5/.5 E5/2 | A5/1.5 F#5/.5 E5/1 C#5/1 | D5/1 F#5/1 B4/2 | G4/1 B4/1 E5/1.5 F#5/.5 | G5/1 E5/1 C#5/2 | D5/3 A4/1 | F#5/1 E5/1 D5/2',
    },
  },
  // «Entre helechos» · Sol mixolidio. Curiosa, de sendero nuevo.
  jungle: {
    bpm: 74, beats: 4, lead: ['piano', 'flute'], color: 'marimba', pad: 'strings', swing: 0,
    a: {
      chords: 'Gadd9 Gadd9 Fmaj7 Cadd9 Gadd9 Dm7 Fmaj7 D7sus4',
      melody: 'D5/1 B4/.5 D5/.5 G5/2 | D5/1 B4/1 A4/2 | C5/1 A4/.5 C5/.5 E5/2 | E5/1 D5/.5 C5/.5 G4/2 | D5/1 B4/.5 D5/.5 G5/1.5 A5/.5 | A5/1 F5/1 D5/2 | C5/1 E5/1 A5/1 G5/1 | G5/3 -/1',
    },
    b: {
      chords: 'Em7 Cadd9 G/B Dsus4 Em7 Cadd9 Fmaj7 Fmaj7',
      melody: 'E5/1.5 D5/.5 B4/2 | C5/1 E5/1 G5/2 | D5/1.5 B4/.5 G4/2 | A4/1 D5/1 G5/2 | E5/1.5 G5/.5 B5/1 A5/1 | G5/1 E5/1 C5/2 | A4/1 C5/1 E5/1 A5/1 | G5/2 E5/2',
    },
  },
  // «Polvo de ámbar» · La menor en 6/8. Horizonte ancho y un poco de nostalgia.
  canyon: {
    bpm: 150, beats: 6, lead: ['harp', 'flute'], color: 'kalimba', pad: 'strings', swing: 0,
    a: {
      chords: 'Am9 G/A Fmaj7 Em7 Am9 Cadd9 Dm7 E7sus4',
      melody: 'A4/2 C5/1 E5/3 | D5/2 B4/1 G4/3 | A4/2 C5/1 E5/3 | E5/2 D5/1 B4/3 | A4/2 C5/1 E5/2 G5/1 | G5/2 E5/1 C5/3 | D5/2 F5/1 A5/3 | E5/5 -/1',
    },
    b: {
      chords: 'Fmaj7 Gadd9 Em7 Am7 Dm9 Gadd9 Fmaj7 E7sus4',
      melody: 'C5/2 A4/1 E5/3 | D5/2 B4/1 G4/3 | G5/2 E5/1 B4/3 | C5/3 A4/3 | F5/2 E5/1 A4/3 | B4/2 D5/1 G5/3 | A5/2 E5/1 C5/3 | D5/3 B4/3',
    },
  },
  // «Vals del arrecife» · Do mayor en 3/4. Bajo el agua todo se mece: un vals juguetón de láminas y burbujas.
  lagoon: {
    bpm: 126, beats: 3, lead: ['vibes', 'clarinet'], color: 'celesta', pad: 'choir', swing: 0,
    a: {
      chords: 'C6 C#dim7 Dm7 G7 Em7 A7 Dm7 G7',
      melody: 'G5/1.5 E5/.5 C5/1 | E5/1 G5/1 Bb5/1 | A5/2 F5/1 | D5/1 F5/1 B4/1 | G5/1.5 E5/.5 B4/1 | C#5/1 E5/1 G5/1 | F5/1 E5/.5 F5/.5 A5/1 | G5/2 -/1',
    },
    b: {
      chords: 'Fmaj7 F#dim7 C/G A7 Dm7 G7 C6 C6',
      melody: 'A5/1.5 C6/.5 A5/1 | C6/1 A5/1 F#5/1 | G5/2 E5/1 | G5/1 E5/1 C#5/1 | F5/1 A5/1 D6/1 | B5/1 A5/.5 G5/.5 F5/1 | E5/1 G5/.5 A5/.5 G5/1 | C5/2 -/1',
    },
    groove: {
      bass: '0-....|q-....',
      lines: [
        { voice: 'harp', hits: '..*.*.', level: 0.34 },
        { voice: 'marimba', hits: '......|......|......|.23454', pitch: 12, level: 0.26 },
      ],
    },
  },
  // «Aurora» · Mi mayor. Cristal y nieve, casi inmóvil.
  frost: {
    bpm: 56, beats: 4, lead: ['piano', 'celesta'], color: 'celesta', pad: 'choir', swing: 0,
    a: {
      chords: 'C#m7 Amaj7 Emaj7 Badd9 C#m7 Amaj7 F#m7 Bsus4',
      melody: 'G#5/2 E5/1 B4/1 | C#5/1 E5/1 A5/2 | G#5/2.5 F#5/.5 E5/1 | D#5/1 F#5/1 B5/2 | G#5/2 E5/1 C#5/1 | E5/1 C#5/1 B4/2 | A4/1 C#5/1 E5/2 | F#5/3 -/1',
    },
    b: {
      chords: 'Amaj7 B/A G#m7 C#m7 F#m7 G#m7 Amaj7 Badd9',
      melody: 'C#5/2 B4/1 G#4/1 | F#5/2 D#5/1 B4/1 | B5/2 F#5/1 D#5/1 | E5/3 G#5/1 | A5/2 F#5/1 C#5/1 | D#5/1 F#5/1 B5/2 | C#5/1 B4/1 G#5/1 E5/1 | D#5/3 -/1',
    },
  },
  // «Brasas» · Do menor. Grave y tibia, como una hoguera grande vista de lejos.
  ember: {
    bpm: 64, beats: 4, lead: ['piano', 'strings'], color: 'kalimba', pad: 'strings', swing: 0,
    a: {
      chords: 'Cm9 Cm9 Abmaj7 Bbadd9 Cm9 Eb/G Fm7 G7sus4',
      melody: 'G4/1.5 C5/.5 Eb5/2 | D5/1 C5/1 G4/2 | C5/1.5 Eb5/.5 G5/2 | F5/1 D5/1 Bb4/2 | Eb5/1.5 D5/.5 C5/1 G4/1 | Bb4/1 Eb5/1 G5/2 | Ab5/1 F5/1 C5/2 | D5/3 -/1',
    },
    b: {
      chords: 'Abmaj7 Bbadd9 Gm7 Cm7 Abmaj7 Bbadd9 Fm7 G7sus4',
      melody: 'C5/2 Eb5/1 G5/1 | F5/2 D5/1 Bb4/1 | D5/2 Bb4/1 G4/1 | Eb5/3 C5/1 | C5/1 Eb5/1 Ab5/2 | Bb5/1 F5/1 D5/2 | C5/1 Ab4/1 F4/1 Ab4/1 | G4/3 -/1',
    },
  },
  // «Raíces de agua» · Sol dórico con balanceo. Perezosa, de barca entre manglares.
  mangrove: {
    bpm: 66, beats: 4, lead: ['kalimba', 'piano'], color: 'marimba', pad: 'strings', swing: 0.16,
    a: {
      chords: 'Gm7 C9 Gm7 C9 Ebmaj7 Dm7 Cm7 D7sus4',
      melody: 'D5/1 Bb4/.5 D5/.5 F5/2 | E5/1 D5/.5 C5/.5 G4/2 | Bb4/1 D5/1 G5/1 F5/1 | E5/1.5 C5/.5 Bb4/2 | G5/1.5 F5/.5 D5/1 Bb4/1 | A4/1 D5/1 F5/2 | Eb5/1 C5/1 G4/2 | A4/3 -/1',
    },
    b: {
      chords: 'Bbmaj7 Fadd9 Gm7 Dm7 Ebmaj7 Fadd9 Gm7 D7sus4',
      melody: 'F5/1.5 D5/.5 Bb4/2 | C5/1 A4/1 F5/2 | D5/1 F5/.5 G5/.5 Bb5/2 | A5/1 F5/1 D5/2 | G5/1.5 F5/.5 D5/2 | C5/1 F5/1 A5/2 | G5/1 D5/1 Bb4/2 | D5/3 -/1',
    },
  },
  // «Primera flor» · Mi bemol mayor. Tierna y luminosa.
  blossom: {
    bpm: 64, beats: 4, lead: ['piano', 'flute'], color: 'harp', pad: 'strings', swing: 0,
    a: {
      chords: 'Ebmaj7 Cm7 Abmaj7 Bbadd9 Ebmaj7 Gm7 Abmaj7 Bbsus4',
      melody: 'Bb4/1 Eb5/1 F5/1 G5/1 | G5/1.5 F5/.5 Eb5/2 | C5/1 Eb5/1 G5/1 Eb5/1 | F5/3 D5/1 | G5/1 Bb5/2 G5/1 | F5/1 D5/1 Bb4/2 | C5/1 Eb5/1 C5/2 | Bb4/3 -/1',
    },
    b: {
      chords: 'Cm7 Gm7 Abmaj7 Ebmaj7 Fm7 Bb7sus4 Ebmaj7 Ebmaj7',
      melody: 'G5/2 Eb5/1 C5/1 | F5/1 G5/1 Bb5/2 | C5/1.5 Eb5/.5 Ab5/1 G5/1 | G5/3 D5/1 | Ab5/1 F5/1 C5/1 Eb5/1 | Eb5/1 F5/1 Ab5/2 | G5/3 F5/1 | Eb5/3 -/1',
    },
  },
  // «Cúpula azul» · Sol mayor en 3/4. El vals del Oceanario: más lento, mirando hacia arriba.
  oceanarium: {
    bpm: 104, beats: 3, lead: ['vibes', 'flute'], color: 'harp', pad: 'choir', swing: 0,
    a: {
      chords: 'G6 Bm7 C6 Cm6 Bm7 Em7 Am7 D7',
      melody: 'B4/1 D5/1 G5/1 | F#5/2 D5/1 | E5/1 G5/1 C6/1 | A5/1.5 G5/.5 Eb5/1 | D5/1 F#5/1 A5/1 | G5/2 E5/1 | C5/1 E5/1 G5/1 | F#5/2 -/1',
    },
    b: {
      chords: 'Em7 Bm7 C6 G/B Am7 Cm6 G6 D7sus4',
      melody: 'G5/2 B5/1 | A5/1 F#5/1 D5/1 | E5/1.5 G5/.5 A5/1 | G5/2 D5/1 | C5/1 E5/1 A5/1 | G5/1 Eb5/1 C5/1 | D5/1 E5/.5 G5/.5 B5/1 | A5/2 -/1',
    },
    groove: {
      bass: '0-----|q-----',
      lines: [
        { voice: 'harp', hits: '..*.*.|..*...', level: 0.32 },
        { voice: 'celesta', hits: '......|......|......|....34', pitch: 12, level: 0.2 },
      ],
    },
  },
  // «Rumbo a las islas» · Fa mayor. De paseo en el Rover, con las ventanillas bajadas.
  safari: {
    bpm: 104, beats: 4, lead: ['clarinet', 'flute'], color: 'kalimba', pad: 'strings', swing: 0.12,
    a: {
      chords: 'F6 Bbmaj7 F6 C7 Dm7 Bbmaj7 Gm7 C7sus4',
      melody: 'C5/.5 D5/.5 F5/1 A5/2 | A5/1 F5/.5 D5/.5 Bb4/2 | C5/.5 D5/.5 F5/1 A5/1 C6/1 | Bb5/1 G5/1 E5/2 | A5/1.5 F5/.5 D5/1 F5/1 | D5/1 F5/1 A5/1 Bb5/1 | Bb5/1 A5/.5 G5/.5 D5/2 | F5/1 G5/2 -/1',
    },
    b: {
      chords: 'Dm7 Am7 Bbmaj7 F/A Gm7 C7 F6 F6',
      melody: 'F5/1 A5/1 D6/1.5 C6/.5 | C6/1 A5/.5 G5/.5 E5/2 | D5/1 F5/1 Bb5/1.5 A5/.5 | A5/1 F5/1 C5/2 | Bb4/1 D5/1 G5/1.5 F5/.5 | E5/1 G5/1 Bb5/1 G5/1 | A5/2 F5/1 D5/1 | C5/1 F5/2 -/1',
    },
    groove: {
      bass: '0--. ..q. 0--. q-w-',
      lines: [
        { voice: 'pizz', hits: '.... *... .... *.*.', level: 0.36 },
        { voice: 'kalimba', hits: '0.2. ..3. 1.2. ....|.... 3.2. ..1. 2...', pitch: 12, level: 0.26 },
        { voice: 'shaker', hits: 'x.o. x.o. x.o. x.oo', level: 0.4 },
        { voice: 'conga', hits: 'x... ..o. ..x. ....', pitch: 52, level: 0.34 },
      ],
    },
  },
  // «Voces del dosel» · Re dórico en 6/8. Árboles inmensos: flauta, coro y madera.
  canopy: {
    bpm: 132, beats: 6, lead: ['flute', 'piano'], color: 'kalimba', pad: 'choir', swing: 0,
    a: {
      chords: 'Dm9 G/D Dm9 Cadd9 Bbmaj7 C Am7 Dm9',
      melody: 'D5/3 F5/2 E5/1 | D5/3 B4/3 | F5/2 G5/1 A5/3 | G5/2 E5/1 D5/3 | F5/2 D5/1 Bb4/3 | E5/2 G5/1 C5/3 | E5/2 C5/1 A4/3 | D5/5 -/1',
    },
    b: {
      chords: 'Fmaj7 C/E Dm7 Am7 Bbmaj7 F/A Gm7 A7sus4',
      melody: 'A5/3 C6/2 A5/1 | G5/3 E5/3 | F5/2 A5/1 D5/3 | E5/3 C5/2 E5/1 | D5/2 F5/1 A5/3 | A5/2 F5/1 C5/3 | Bb4/2 D5/1 G5/3 | E5/5 -/1',
    },
  },
  // «Caravana de ocre» · Re hijaz. Dunas largas y una cuerda pulsada que las cruza.
  dunes: {
    bpm: 72, beats: 4, lead: ['harp', 'flute'], color: 'kalimba', pad: 'strings', swing: 0,
    a: {
      chords: 'D Eb Cm D Gm Eb Cm D',
      melody: 'A4/1 D5/1 F#5/1.5 D5/.5 | G5/1.5 F#5/.5 Eb5/2 | Eb5/1 D5/.5 C5/.5 G4/2 | A4/1 D5/1 F#5/2 | G5/1 Bb5/1 A5/.5 G5/.5 D5/1 | G5/1.5 F#5/.5 Eb5/1 Bb4/1 | C5/1 Eb5/1 G5/1 Eb5/1 | D5/3 -/1',
    },
    b: {
      chords: 'Gm Gm Cm D Eb Cm D D',
      melody: 'Bb5/2 A5/.5 G5/.5 D5/1 | G5/1 Bb5/1 D5/2 | G5/1 Eb5/1 C5/1 Eb5/1 | F#5/3 A5/1 | Bb5/1.5 G5/.5 Eb5/2 | C5/.5 Eb5/.5 G5/1 Eb5/2 | D5/1 F#5/1 A5/1 F#5/1 | D5/3 -/1',
    },
  },
  // «Espejo del cielo» · La lidio en 6/8. Cada frase vuelve reflejada desde la sal.
  salt: {
    bpm: 126, beats: 6, lead: ['celesta', 'piano'], color: 'harp', pad: 'choir', swing: 0, mirror: true,
    a: {
      chords: 'Amaj7 B/A Amaj7 F#m7 Dmaj7 E F#m7 E7sus4',
      melody: 'E5/3 C#5/3 | F#5/3 D#5/3 | G#5/3 E5/3 | A5/3 F#5/3 | F#5/2 A5/1 C#6/3 | B5/3 G#5/3 | A5/2 E5/1 C#5/3 | B4/5 -/1',
    },
    b: {
      chords: 'Dmaj7 E/D C#m7 F#m7 Bm7 C#m7 Dmaj7 E7sus4',
      melody: 'A5/3 F#5/2 A5/1 | G#5/3 B5/3 | G#5/2 E5/1 C#5/3 | E5/2 F#5/1 A5/3 | D5/2 F#5/1 B5/3 | B5/2 G#5/1 E5/3 | F#5/3 C#5/2 D5/1 | E5/5 -/1',
    },
  },
  // «Corazón de vapor» · Mi menor. La tierra respira despacio bajo los géiseres.
  rift: {
    bpm: 70, beats: 4, lead: ['marimba', 'piano'], color: 'kalimba', pad: 'choir', swing: 0,
    a: {
      chords: 'Em9 Cmaj7 Em9 D Cmaj7 Bm7 Am7 B7sus4',
      melody: 'G4/1 B4/1 E5/2 | G5/1.5 E5/.5 B4/2 | D5/1 E5/1 G5/2 | F#5/1.5 D5/.5 A4/2 | E5/1 G5/1 B5/2 | A5/1 F#5/1 D5/2 | C5/1 E5/1 G5/1 E5/1 | F#5/3 -/1',
    },
    b: {
      chords: 'G D/F# Em7 Bm7 Cmaj7 G/B Am7 B7sus4',
      melody: 'B5/2 G5/1 D5/1 | A5/2 F#5/1 D5/1 | G5/1.5 E5/.5 B4/2 | D5/1 F#5/1 A5/2 | G5/2 E5/1 C5/1 | D5/1 G5/1 B5/2 | A5/1 G5/.5 E5/.5 C5/2 | E5/1 F#5/2 -/1',
    },
  },
  // «Antes del principio» · Fa menor. El mundo más viejo: voces graves y mucho espacio.
  permian: {
    bpm: 60, beats: 4, lead: ['clarinet', 'kalimba'], color: 'kalimba', pad: 'choir', swing: 0,
    a: {
      chords: 'Fm9 Dbmaj7 Fm9 Eb Bbm7 Fm7 Dbmaj7 C7sus4',
      melody: 'Ab4/2 C5/1 Eb5/1 | F5/2 C5/1 Ab4/1 | Eb5/2 G5/1 Ab5/1 | G5/3 Bb4/1 | F5/2 Db5/1 Bb4/1 | C5/1 Eb5/1 F5/2 | Ab5/1.5 F5/.5 Db5/2 | C5/3 -/1',
    },
    b: {
      chords: 'Db Eb Fm Cm7 Db Eb Bbm7 C7sus4',
      melody: 'F5/1 Ab5/1 Db5/2 | Bb5/1.5 G5/.5 Eb5/2 | C5/1 F5/1 Ab5/2 | G5/2 Eb5/1 C5/1 | Ab5/2 F5/1 Ab5/1 | G5/1 Bb5/1 Eb5/2 | Db5/1 F5/1 Ab5/1 F5/1 | G5/3 -/1',
    },
  },
  // «Pozo de estrellas» · Re hijaz en 3/4. La noche de las Dunas: una nana junto al agua.
  oasis: {
    bpm: 88, beats: 3, lead: ['flute', 'harp'], color: 'kalimba', pad: 'strings', swing: 0,
    a: {
      chords: 'Dsus4 D Ebmaj7 D Cm6 Ebmaj7 Gm D',
      melody: 'A4/2 G4/1 | F#4/1 A4/1 D5/1 | G5/1.5 F#5/.5 D5/1 | A5/2 F#5/1 | G5/1 Eb5/1 C5/1 | Bb4/1 D5/1 G5/1 | Bb5/1.5 A5/.5 G5/1 | A5/2 -/1',
    },
    b: {
      chords: 'Gm Cm6 D Ebmaj7 Gm Cm6 D Dsus4',
      melody: 'D5/1 G5/1 Bb5/1 | A5/1.5 G5/.5 Eb5/1 | F#5/1 A5/1 D6/1 | Bb5/1 G5/1 D5/1 | Bb5/1.5 A5/.5 G5/1 | G5/1 Eb5/.5 D5/.5 C5/1 | D5/1 F#5/1 A5/1 | G5/2 -/1',
    },
    groove: {
      bass: '0-----|q-----',
      lines: [
        { voice: 'harp', hits: '0.2.1.|..3.2.', level: 0.3 },
        { voice: 'kalimba', hits: '......|......|......|..2.34', pitch: 12, level: 0.2 },
      ],
    },
  },
  // «Niebla entre las copas» · Re dórico en 4/4. El Dosel cuando ya solo se oye gotear.
  mist: {
    bpm: 58, beats: 4, lead: ['piano', 'clarinet'], color: 'harp', pad: 'choir', swing: 0,
    a: {
      chords: 'Dm9 G6 Fmaj7 Em7 Dm9 Am7 Cadd9 G6',
      melody: 'A4/1.5 D5/.5 F5/2 | E5/1 D5/1 B4/2 | C5/1 E5/1 A5/2 | G5/1.5 E5/.5 D5/2 | F5/1 E5/1 D5/1 A4/1 | C5/1 E5/1 G5/2 | E5/1.5 D5/.5 C5/1 G4/1 | A4/1 B4/2 -/1',
    },
    b: {
      chords: 'Fmaj7 Cadd9 G/B Am7 Fmaj7 Em7 Dm9 Dm9',
      melody: 'A5/2 C6/1 A5/1 | G5/1.5 E5/.5 D5/2 | B4/1 D5/1 G5/2 | E5/3 C5/1 | A5/1 E5/1 C5/1 E5/1 | D5/1 G5/1 B5/2 | A5/1 F5/1 D5/2 | E5/1 D5/2 -/1',
    },
  },
  // «Marea sin orillas» · Fa menor en 6/8. El mar que rodeaba el único continente.
  tide: {
    bpm: 114, beats: 6, lead: ['piano', 'clarinet'], color: 'vibes', pad: 'strings', swing: 0,
    a: {
      chords: 'Fm9 Dbmaj7 Abmaj7 Eb Fm9 Bbm7 Dbmaj7 Csus4',
      melody: 'C5/2 F5/1 Ab5/3 | Ab5/2 F5/1 C5/3 | Eb5/2 G5/1 C6/3 | Bb5/3 G5/3 | Ab5/2 G5/1 F5/3 | Db5/2 F5/1 Bb4/3 | C5/2 F5/1 Ab5/2 F5/1 | G5/5 -/1',
    },
    b: {
      chords: 'Dbmaj7 Eb Cm7 Fm9 Bbm7 Eb Abmaj7 Abmaj7',
      melody: 'F5/2 Ab5/1 C6/3 | Bb5/2 G5/1 Eb5/3 | Eb5/2 G5/1 Bb5/3 | Ab5/3 F5/3 | F5/2 Db5/1 Bb4/3 | G4/2 Bb4/1 Eb5/3 | C5/2 Eb5/1 G5/3 | Eb5/3 C5/2 -/1',
    },
  },
  // «Hojas de ginkgo» · Fa mayor. Tarde de otoño: un piano sin prisa y un clarinete que lo recoge.
  autumn: {
    bpm: 66, beats: 4, lead: ['piano', 'clarinet'], color: 'harp', pad: 'strings', swing: 0.12,
    a: {
      chords: 'Fmaj7 Am7 Bbmaj7 C Fmaj7 Dm7 Gm7 C7sus4',
      melody: 'A4/1 C5/1 F5/2 | E5/1.5 C5/.5 A4/2 | D5/1 F5/1 A5/1 F5/1 | G5/2 E5/1 C5/1 | A5/1.5 G5/.5 F5/1 C5/1 | D5/1 F5/1 A4/2 | Bb4/1 D5/1 G5/1 F5/1 | G5/3 -/1',
    },
    b: {
      chords: 'Bbmaj7 C Am7 Dm7 Gm7 C7 Fmaj7 Fmaj7',
      melody: 'D5/1 F5/1 A5/2 | G5/1.5 E5/.5 C5/2 | E5/1 G5/1 C6/1 A5/1 | F5/1 D5/1 A4/2 | Bb4/1 D5/1 F5/1.5 G5/.5 | E5/1 G5/1 Bb5/1 G5/1 | A5/2 F5/1 C5/1 | A4/3 -/1',
    },
  },
  // «Faroles del abismo» · Mi bemol lidio en 3/4. Donde no llega el sol: notas sueltas que se encienden, como lo que vive allí.
  abyss: {
    bpm: 88, beats: 3, lead: ['kalimba', 'vibes'], color: 'bells', pad: 'choir', swing: 0,
    a: {
      chords: 'Ebmaj7 F/Eb Ebmaj7 Cm7 Abmaj7 Gm7 Fm7 Bb7sus4',
      melody: 'G4/1 Bb4/1 D5/1 | C5/2 A4/1 | Bb4/1 D5/1 Eb5/1 | G5/2 Eb5/1 | C5/1 Eb5/1 G5/1 | F5/2 D5/1 | Ab4/1 C5/1 F5/1 | F5/2 -/1',
    },
    b: {
      chords: 'Abmaj7 Bb Gm7 Cm7 Fm7 Bb7 Ebmaj7 Ebmaj7',
      melody: 'C5/1 Eb5/1 G5/1 | F5/1.5 D5/.5 Bb4/1 | D5/1 F5/1 Bb5/1 | G5/1 Eb5/1 C5/1 | Ab4/1 C5/1 Eb5/1 | D5/1 F5/1 Ab5/1 | G5/1.5 Eb5/.5 Bb4/1 | G4/2 -/1',
    },
  },
}

/** (L4·81) Cara nocturna de tres islas: comparte tono y cara de acción con la de día. */
const NIGHT_OF: Readonly<Partial<Record<MusicScene, MusicScene>>> = { dunes: 'oasis', canopy: 'mist', permian: 'tide' }
const DAY_OF: Readonly<Partial<Record<MusicScene, MusicScene>>> = { oasis: 'dunes', mist: 'canopy', tide: 'permian' }

/** Pieza que toca de noche en ese lugar (la misma si no tiene otra). */
export function nightScene(scene: MusicScene): MusicScene {
  return NIGHT_OF[scene] ?? scene
}

const SCENE_OF: Readonly<Record<BiomeId, MusicScene>> = {
  fern_valley: 'jungle',
  primordial_canopy: 'canopy',
  amber_canyon: 'canyon',
  ochre_dunes: 'dunes',
  coral_lagoon: 'lagoon',
  frost_plateau: 'frost',
  mirror_salt: 'salt',
  ash_peaks: 'ember',
  geothermal_rift: 'rift',
  permian_basin: 'permian',
  tar_marsh: 'mangrove',
  magnolia_vale: 'blossom',
  golden_grove: 'autumn',
  twilight_deep: 'abyss',
}

/** Rincón del santuario en el que está la cámara. */
export type ParkCorner = 'park' | 'oceanarium' | 'safari'

/** Pieza del lugar: la del rincón del Parque o la de la isla. */
export function sceneFor(corner: ParkCorner | null, biome: BiomeId): MusicScene {
  if (corner) return corner === 'park' ? 'sanctuary' : corner
  return SCENE_OF[biome]
}

/** Dónde la pone el juego: las islas o el rincón del Parque, y si es la de la noche (para la gramola). */
export function placesOf(scene: MusicScene): { corner: ParkCorner | null; biomes: BiomeId[]; night: boolean } {
  const day = DAY_OF[scene] ?? scene
  const corner = day === 'sanctuary' ? 'park' : day === 'oceanarium' || day === 'safari' ? day : null
  return { corner, biomes: (Object.keys(SCENE_OF) as BiomeId[]).filter((b) => SCENE_OF[b] === day), night: day !== scene }
}

/** Cara de acción de una pieza (las del santuario no tienen). */
export function driveOf(scene: MusicScene): Drive | null {
  return DRIVES[DAY_OF[scene] ?? scene] ?? null
}
