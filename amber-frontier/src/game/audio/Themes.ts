import type { BiomeId } from '../world/biomes'

/**
 * Ocho piezas originales, escritas a mano, una por paisaje. Música para tener de fondo: piano de fieltro, pocas
 * notas, mucho aire y colchones cálidos. Aquí solo está la partitura (acordes y melodía); `Score.ts` la arregla
 * compás a compás según lo que pase en el juego y `src/audio/MusicPlayer.ts` la toca.
 *
 * Melodía: `nota/pulsos` separadas por espacios, `-` = silencio y `|` = barra de compás (8 compases por sección).
 */

export type MusicScene = 'sanctuary' | 'jungle' | 'canyon' | 'lagoon' | 'frost' | 'ember' | 'mangrove' | 'blossom'
export const MUSIC_SCENES: readonly MusicScene[] = ['sanctuary', 'jungle', 'canyon', 'lagoon', 'frost', 'ember', 'mangrove', 'blossom']

/** Instrumentos horneados en `src/audio/instruments.ts`. */
export type Voice = 'piano' | 'marimba' | 'kalimba' | 'harp' | 'celesta' | 'flute' | 'strings' | 'choir' | 'bass' | 'drum' | 'tick'

export interface Section {
  chords: string
  melody: string
}

export interface Theme {
  /** Pulsos por minuto de día (de noche baja un 7 %). */
  bpm: number
  /** Pulsos por compás: 4 = 4/4, 3 = 3/4, 6 = 6/8 (el pulso es la corchea). */
  beats: 3 | 4 | 6
  a: Section
  b: Section
  /** Voz que canta el tema y la que lo recoge en la segunda parte. */
  lead: readonly [Voice, Voice]
  /** Color propio del lugar: ostinato suave que solo asoma cuando hay acción. */
  color: Voice
  /** Colchón de fondo. */
  pad: 'strings' | 'choir'
  /** 0 = corcheas rectas; 0.2 = con balanceo. */
  swing: number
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
  // «Luz de laguna» · Fa lidio en 3/4. Flotar: notas largas que se funden.
  lagoon: {
    bpm: 58, beats: 3, lead: ['celesta', 'piano'], color: 'harp', pad: 'choir', swing: 0,
    a: {
      chords: 'Fmaj7 G/F Em7 Am7 Fmaj7 Gadd9 Cmaj7 Cmaj7',
      melody: 'E5/2 C5/1 | D5/2 B4/1 | G5/2 D5/1 | E5/3 | A5/2 E5/1 | D5/1 G5/1 B5/1 | B5/1.5 G5/.5 E5/1 | E5/2 -/1',
    },
    b: {
      chords: 'Dm9 Em7 Fmaj7 Gadd9 Dm9 Em7 Fmaj7 G7sus4',
      melody: 'F5/2 E5/1 | D5/2 B4/1 | C5/1 E5/1 A5/1 | G5/3 | F5/2 A5/1 | G5/2 E5/1 | C5/1 A4/1 C5/1 | D5/2 -/1',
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
}

const SCENE_OF: Readonly<Record<BiomeId, MusicScene>> = {
  fern_valley: 'jungle',
  primordial_canopy: 'jungle',
  amber_canyon: 'canyon',
  ochre_dunes: 'canyon',
  coral_lagoon: 'lagoon',
  frost_plateau: 'frost',
  mirror_salt: 'frost',
  ash_peaks: 'ember',
  geothermal_rift: 'ember',
  permian_basin: 'ember',
  tar_marsh: 'mangrove',
  magnolia_vale: 'blossom',
}

/** Pieza del lugar: la del Parque o la de cada isla. */
export function sceneFor(inPark: boolean, biome: BiomeId): MusicScene {
  return inPark ? 'sanctuary' : SCENE_OF[biome]
}
