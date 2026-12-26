import type { Drive, MusicScene } from './Themes'

/**
 * La cara de acción de cada isla: su aventura (`c`), su tensión (`d`) y su Jefe Apex (`e`), con el ritmo y los
 * instrumentos que solo tiene ella. Cada línea dice desde qué tensión entra: con el camino despejado suena
 * ligera, con cada oleada se suma alguien y ante el Jefe toca la banda entera.
 *
 * La notación está explicada en `Themes.ts`.
 */
export const DRIVES: Readonly<Partial<Record<MusicScene, Drive>>> = {
  // Valle de Helechos · Sol mixolidio → Mi menor. Marimba y tambores de mano: explorar corriendo.
  jungle: {
    bpm: 116, beats: 4, swing: 0, lead: ['flute', 'marimba', 'horn'],
    c: {
      chords: 'G F C G Em7 D C D7sus4',
      melody: 'D5/.5 B4/.5 D5/.5 G5/1 A5/.5 B5/1 | A5/.5 F5/.5 C5/1 F5/.5 G5/.5 A5/1 | G5/1 E5/.5 C5/.5 E5/1 G5/1 | D5/2.5 B4/.5 D5/1 | E5/.5 G5/.5 B5/1 A5/.5 G5/.5 E5/1 | F#5/1 A5/1 D5/1 F#5/1 | G5/.5 E5/.5 C5/.5 E5/1 G5/.5 C6/1 | A5/1.5 G5/.5 D5/2',
    },
    d: {
      chords: 'Em Em F Em C D Bm7 B7',
      melody: 'E5/.5 E5/.5 G5/.5 E5/.5 B5/1 A5/.5 G5/.5 | E5/.5 G5/.5 B5/.5 E6/1.5 D6/1 | C6/1 A5/.5 F5/.5 A5/1 C6/1 | B5/1.5 G5/.5 E5/2 | E5/.5 G5/.5 C6/1 B5/.5 G5/.5 E5/1 | D5/.5 F#5/.5 A5/1 D6/2 | D6/1 B5/.5 A5/.5 F#5/1 D5/1 | D#5/1 F#5/1 A5/1 B5/1',
    },
    e: {
      chords: 'Em C Am B7 Em C F B7',
      melody: 'E5/1 B4/.5 E5/.5 G5/1 F#5/1 | E5/1 C5/.5 E5/.5 G5/2 | A5/1 E5/.5 A5/.5 C6/1 B5/.5 A5/.5 | F#5/1 D#5/.5 F#5/.5 B5/2 | E6/1 B5/.5 G5/.5 E5/1 G5/1 | G5/1 E5/.5 G5/.5 C6/2 | A5/1 C6/1 F5/1 A5/1 | B5/1 A5/.5 F#5/.5 D#5/1 F#5/1',
    },
    bass: '0--0 --q- 0--- c-q-',
    hot: '0-0- q-0- c-0- q-w-',
    lines: [
      { voice: 'marimba', hits: '0.2. 1.3. 2.1. 3.2.|0.2. 3.1. 2.4. 3.1.', pitch: 12, level: 0.34 },
      { voice: 'shaker', hits: 'x.o. x.o. x.o. x.oo', from: 0.12, level: 0.5 },
      { voice: 'conga', hits: 'X... ..x. X... ....', pitch: 52, from: 0.2, level: 0.62 },
      { voice: 'conga', hits: '..x. x..x ..x. x.xo', pitch: 64, from: 0.2, level: 0.5 },
      { voice: 'pizz', hits: '.... *... .... *.*.', from: 0.34, level: 0.42 },
      { voice: 'drum', hits: 'X... .... x.x. ....', pitch: 43, from: 0.4, level: 0.72 },
      { voice: 'snare', hits: '.... x... .... x..o', from: 0.54, level: 0.5 },
      { voice: 'stacc', hits: '0.00 0.0. 0.00 1.0.', from: 0.6, level: 0.48 },
      { voice: 'horn', hits: '*-.. .... ..*- ....|.... .... *-.. *-..', from: 0.74, level: 0.42 },
    ],
  },
  // Dosel Primordial · Re dórico en 6/8. Troncos huecos, coro y una flauta que manda.
  canopy: {
    bpm: 236, beats: 6, swing: 0, lead: ['flute', 'kalimba', 'horn'],
    c: {
      chords: 'Dm C Dm G Bb C Dm Dm',
      melody: 'D5/1 F5/1 A5/1 D6/2 C6/1 | G5/2 E5/1 C5/3 | D5/1 F5/1 A5/1 B5/2 A5/1 | G5/2 D5/1 B4/3 | F5/1 D5/1 F5/1 Bb5/3 | G5/1 E5/1 G5/1 C6/3 | A5/2 F5/1 D5/2 E5/1 | D5/5 -/1',
    },
    d: {
      chords: 'Dm Eb Dm Eb Gm Dm Em7b5 A7',
      melody: 'A5/1 A5/1 A5/1 F5/2 D5/1 | Bb5/1 Bb5/1 Bb5/1 G5/2 Eb5/1 | A5/1 F5/1 D5/1 F5/1 A5/1 D6/1 | Eb6/2 Bb5/1 G5/3 | D6/2 Bb5/1 G5/3 | A5/2 F5/1 D5/3 | G5/1 Bb5/1 D6/1 Bb5/1 G5/1 E5/1 | C#5/2 E5/1 A5/3',
    },
    e: {
      chords: 'Dm Bb Gm A7 Dm Bb Eb A7',
      melody: 'D5/3 A5/3 | Bb5/2 F5/1 D5/3 | G5/1 Bb5/1 D6/1 Bb5/2 G5/1 | A5/3 C#5/2 E5/1 | D6/2 A5/1 F5/2 D5/1 | F5/1 Bb5/1 D6/1 F5/3 | G5/2 Eb5/1 Bb5/3 | A5/1 G5/1 E5/1 C#5/3',
    },
    bass: '0-- 0-q',
    hot: '00q 0cq',
    lines: [
      { voice: 'kalimba', hits: '0 2 1 3 2 1|0 2 4 3 1 2', pitch: 12, level: 0.32 },
      { voice: 'shaker', hits: 'x o o x o o', from: 0.12, level: 0.46 },
      { voice: 'conga', hits: 'X . . X . x|X . o X . .', pitch: 50, from: 0.2, level: 0.64 },
      { voice: 'conga', hits: '. o x . x .', pitch: 62, from: 0.24, level: 0.46 },
      { voice: 'tick', hits: 'x . x . x .', pitch: 70, from: 0.36, level: 0.44 },
      { voice: 'drum', hits: 'X . . . . .|X . . x . x', pitch: 41, from: 0.42, level: 0.78 },
      { voice: 'choir', hits: '* - - - - -', from: 0.56, level: 0.44 },
      { voice: 'stacc', hits: '0 0 1 0 0 2', from: 0.6, level: 0.46 },
      { voice: 'snare', hits: '. . . X . o', from: 0.7, level: 0.46 },
    ],
  },
  // Cañón Ámbar · La menor. Galope de cuerda pulsada y silbido de vaquero.
  canyon: {
    bpm: 124, beats: 4, swing: 0, lead: ['flute', 'harp', 'horn'],
    c: {
      chords: 'Am Am F C G Am F E',
      melody: 'A4/.5 C5/.5 E5/1 E5/.5 D5/.5 C5/1 | E5/1.5 D5/.5 A4/2 | A4/.5 C5/.5 F5/1 A5/.5 G5/.5 F5/1 | G5/1.5 E5/.5 C5/2 | B4/.5 D5/.5 G5/1 B5/1 G5/1 | A5/1.5 G5/.5 E5/2 | F5/1 A5/1 C6/1 A5/1 | B5/2 G#5/1 E5/1',
    },
    d: {
      chords: 'Am G F E Am Bb F E7',
      melody: 'A5/.5 A5/.5 E5/.5 A5/.5 C6/1 B5/.5 A5/.5 | B5/.5 B5/.5 G5/.5 B5/.5 D6/2 | C6/.5 C6/.5 A5/.5 C6/.5 F5/1 A5/1 | G#5/1 B5/1 E5/2 | C6/1 A5/.5 E5/.5 A5/2 | Bb5/1 F5/.5 D5/.5 Bb5/2 | A5/1 C6/.5 A5/.5 F5/1 A5/1 | G#5/.5 B5/.5 D6/1 B5/1 G#5/1',
    },
    e: {
      chords: 'Am F Dm E Am F Bb E7',
      melody: 'E5/1.5 A5/.5 C6/1 B5/1 | A5/2 F5/1 C5/1 | D5/1.5 F5/.5 A5/1 D6/1 | B5/3 G#5/1 | A5/.5 B5/.5 C6/1 E6/2 | C6/1 A5/1 F5/2 | D6/1 Bb5/1 F5/1 D5/1 | E5/1 G#5/1 B5/1 D6/1',
    },
    bass: '0-.. q-.. 0-.. q-..',
    hot: '0.00 0.00 q.qq 0.w.',
    lines: [
      { voice: 'harp', hits: '*..* *..* *..* *.*.', level: 0.3 },
      { voice: 'tick', hits: 'x.oo x.oo x.oo x.oo', pitch: 74, from: 0.14, level: 0.5 },
      { voice: 'conga', hits: 'X..x X..x X..x X.xx', pitch: 55, from: 0.24, level: 0.5 },
      { voice: 'snare', hits: '..oo x.oo ..oo x.oo', from: 0.38, level: 0.44 },
      { voice: 'drum', hits: 'X... .... X... ..x.', pitch: 43, from: 0.4, level: 0.74 },
      { voice: 'stacc', hits: '0.00 0.00 0.00 1.11', from: 0.56, level: 0.48 },
      { voice: 'horn', hits: '*-.. ..*- *-.. ....|.... .... *--- ----', from: 0.7, level: 0.44 },
    ],
  },
  // Dunas Ocres · Re hijaz. Darbuka, cuerda pulsada y clarinete serpenteando.
  dunes: {
    bpm: 108, beats: 4, swing: 0, lead: ['clarinet', 'harp', 'horn'],
    c: {
      chords: 'D D Eb D Cm Gm Eb D',
      melody: 'D5/.5 Eb5/.25 D5/.25 F#5/1 A5/1 G5/.5 F#5/.5 | A5/.5 G5/.25 F#5/.25 D5/1 A4/1 D5/1 | Eb5/.5 G5/.5 Bb5/1 A5/.5 G5/.5 F#5/1 | A5/1 F#5/.5 D5/.5 F#5/2 | G5/.5 F#5/.25 G5/.25 Eb5/1 C5/1 Eb5/1 | D5/.5 G5/.5 Bb5/1 A5/.5 G5/.5 D5/1 | Bb5/1 G5/.5 Eb5/.5 G5/1 Bb5/1 | A5/.5 F#5/.5 D5/1 D5/2',
    },
    d: {
      chords: 'D Eb D Eb Gm Cm Eb D7b9',
      melody: 'D6/1 A5/.5 F#5/.5 D5/.5 F#5/.5 A5/1 | Eb6/1 Bb5/.5 G5/.5 Eb5/.5 G5/.5 Bb5/1 | D6/.5 C6/.5 A5/.5 C6/.5 D6/1 A5/1 | Bb5/1.5 G5/.5 Eb5/2 | D6/.5 Bb5/.5 G5/1 Bb5/.5 A5/.5 G5/1 | C6/.5 G5/.5 Eb5/1 G5/1 C6/1 | Bb5/.5 G5/.5 Eb5/1 F#5/1 G5/1 | F#5/.5 A5/.5 C6/1 Eb6/1 D6/1',
    },
    e: {
      chords: 'Dm Eb Dm Bb Gm Eb Cm D7b9',
      melody: 'D5/1 A5/1.5 G#5/.5 A5/1 | G5/1 Bb5/1 Eb5/2 | F5/1 A5/1 D6/1.5 C6/.5 | Bb5/2 F5/1 D5/1 | G5/1 Bb5/1 D6/1 Bb5/1 | Eb6/1.5 D6/.5 Bb5/1 G5/1 | C6/1 G5/1 Eb5/1 G5/1 | A5/1 F#5/1 Eb5/1 D5/1',
    },
    bass: '0--- ..0. q--- ..q.',
    hot: '0-00 ..0. q-0. u-0.',
    lines: [
      { voice: 'conga', hits: 'X... ..X. X... ....', pitch: 50, from: 0.1, level: 0.68 },
      { voice: 'conga', hits: '..x. x.o. ..x. x.oo', pitch: 67, from: 0.1, level: 0.5 },
      { voice: 'harp', hits: '0.10 2.1. 0.10 3.2.', pitch: 0, level: 0.34 },
      { voice: 'bells', hits: 'x... x... x... x.x.', from: 0.32, level: 0.4 },
      { voice: 'pizz', hits: '..*. .... ..*. *...', from: 0.4, level: 0.4 },
      { voice: 'drum', hits: 'X... ..x. X... ....', pitch: 41, from: 0.46, level: 0.76 },
      { voice: 'stacc', hits: '0.0. 0010 0.0. 0010', from: 0.6, level: 0.48 },
      { voice: 'snare', hits: '..oo x.o. ..oo x.xx', from: 0.72, level: 0.44 },
    ],
  },
  // Laguna de Coral · Do mayor → La menor en 3/4. El vals submarino, ahora a todo nadar.
  lagoon: {
    bpm: 178, beats: 3, swing: 0, lead: ['vibes', 'clarinet', 'horn'],
    c: {
      chords: 'C6 C#dim7 Dm7 G7 C6 E7 Am7 G7',
      melody: 'E5/1 G5/1 C6/1 | Bb5/1 G5/1 E5/1 | F5/1 A5/1 D6/1 | B5/2 G5/1 | E5/1 G5/1 C6/1 | B5/1 G#5/1 E5/1 | A5/1 C6/.5 B5/.5 A5/1 | G5/2 -/1',
    },
    d: {
      chords: 'Am E7/G# Am7/G F#m7b5 Fmaj7 Dm7 E7 E7',
      melody: 'A5/1 E5/.5 A5/.5 C6/1 | B5/1 G#5/.5 E5/.5 B5/1 | C6/1 A5/.5 E5/.5 G5/1 | A5/1 F#5/.5 C5/.5 E5/1 | F5/1 A5/.5 C6/.5 A5/1 | D6/1 C6/.5 A5/.5 F5/1 | E5/.5 G#5/.5 B5/1 D6/1 | B5/1 G#5/1 E5/1',
    },
    e: {
      chords: 'Am Bb Am Bb F Dm6 E7b9 E7',
      melody: 'A4/.5 C5/.5 E5/1 D#5/1 | D5/.5 F5/.5 Bb5/2 | A5/.5 E5/.5 C6/1 B5/.5 A5/.5 | Bb5/1 F5/1 D5/1 | A5/1 C6/.5 A5/.5 F5/1 | D6/1 B5/.5 A5/.5 F5/1 | B5/.5 D6/.5 B5/.5 G#5/.5 F5/1 | E5/1 G#5/1 B5/1',
    },
    bass: '0-....|q-....',
    hot: '0-0.q.|0-0.w.',
    lines: [
      { voice: 'pizz', hits: '..*.*.', level: 0.44 },
      { voice: 'harp', hits: '012345|......|543210|......', pitch: 12, level: 0.24 },
      { voice: 'shaker', hits: 'o.x.x.', from: 0.12, level: 0.46 },
      { voice: 'conga', hits: 'X..o.o|X...x.', pitch: 57, from: 0.2, level: 0.54 },
      { voice: 'marimba', hits: '..4.3.|..3.2.', pitch: 12, from: 0.3, level: 0.32 },
      { voice: 'drum', hits: 'X.....|X...x.', pitch: 43, from: 0.4, level: 0.7 },
      { voice: 'snare', hits: '..x.x.|..x.xo', from: 0.54, level: 0.42 },
      { voice: 'stacc', hits: '001021', from: 0.6, level: 0.46 },
      { voice: 'horn', hits: '..*.*.|*-----', from: 0.78, level: 0.4 },
    ],
  },
  // Meseta Helada · Do♯ menor. Cascabeles, cristal y una trompa que cruza la ventisca.
  frost: {
    bpm: 118, beats: 4, swing: 0, lead: ['celesta', 'flute', 'horn'],
    c: {
      chords: 'C#m A E B C#m A F#m B',
      melody: 'G#5/.5 E5/.5 C#5/.5 E5/.5 G#5/1 B5/1 | A5/1 E5/.5 C#5/.5 E5/2 | B5/.5 G#5/.5 E5/.5 G#5/.5 B5/1 E6/1 | D#6/1 B5/.5 F#5/.5 D#5/2 | E5/.5 G#5/.5 C#6/1 B5/.5 G#5/.5 E5/1 | C#6/1 A5/.5 E5/.5 A5/2 | A5/.5 F#5/.5 C#5/1 F#5/.5 A5/.5 C#6/1 | B5/2 F#5/1 D#5/1',
    },
    d: {
      chords: 'C#m D C#m D A F#m G#7 G#7',
      melody: 'C#6/.5 C#6/.5 G#5/.5 C#6/.5 E6/1 D#6/.5 C#6/.5 | D6/1 A5/.5 F#5/.5 D5/2 | G#5/.5 G#5/.5 E5/.5 G#5/.5 C#6/1 B5/.5 G#5/.5 | A5/1 F#5/.5 D5/.5 A5/2 | E6/1 C#6/.5 A5/.5 E5/1 A5/1 | C#6/1 A5/.5 F#5/.5 C#5/1 F#5/1 | G#5/.5 C6/.5 D#6/1 C6/1 G#5/1 | F#5/1 D#5/1 C5/1 G#5/1',
    },
    e: {
      chords: 'C#m A F#m G#7 C#m A D G#7',
      melody: 'C#5/1.5 G#5/.5 E5/1 C#5/1 | E5/1.5 A5/.5 C#6/2 | F#5/1 A5/1 C#6/1 A5/1 | G#5/2 C6/1 D#6/1 | E6/1.5 D#6/.5 C#6/1 G#5/1 | A5/1 C#6/1 E5/2 | F#5/1 A5/1 D6/1.5 A5/.5 | C6/1 G#5/1 F#5/1 D#5/1',
    },
    bass: '0--- q--- 0--- q-0-',
    hot: '0-0- 0-0- q-0- c-w-',
    lines: [
      { voice: 'bells', hits: 'x.o. x.o. x.o. x.o.', level: 0.4 },
      { voice: 'harp', hits: '0.2. 3.2. 1.2. 3.2.', pitch: 12, level: 0.28 },
      { voice: 'pizz', hits: '.... *... .... *...', from: 0.2, level: 0.42 },
      { voice: 'drum', hits: 'X... .... X... ....', pitch: 45, from: 0.28, level: 0.66 },
      { voice: 'stacc', hits: '0.0. 1.0. 0.0. 2.1.', from: 0.4, level: 0.46 },
      { voice: 'snare', hits: '..o. x.o. ..o. x.oo', from: 0.52, level: 0.46 },
      { voice: 'choir', hits: '*--- ---- ---- ----', from: 0.6, level: 0.4 },
      { voice: 'horn', hits: '*--- .... *-.. *-..|.... .... *--- ----', from: 0.72, level: 0.42 },
    ],
  },
  // Salar Espejo · Fa♯ menor en 6/8. Cristales en carrera, con su reflejo detrás.
  salt: {
    bpm: 228, beats: 6, swing: 0, lead: ['vibes', 'celesta', 'horn'],
    c: {
      chords: 'F#m D A E F#m D Bm E',
      melody: 'C#5/1 F#5/1 A5/1 C#6/2 B5/1 | A5/2 F#5/1 D5/3 | E5/1 A5/1 C#6/1 E6/2 C#6/1 | B5/2 G#5/1 E5/3 | C#6/1 B5/1 A5/1 F#5/2 A5/1 | D6/2 A5/1 F#5/3 | B5/1 F#5/1 D5/1 F#5/2 B5/1 | G#5/3 B5/3',
    },
    d: {
      chords: 'F#m G F#m G Bm F#m G#m7b5 C#7',
      melody: 'F#5/1 F#5/1 C#6/1 A5/2 F#5/1 | G5/1 G5/1 D6/1 B5/2 G5/1 | A5/1 C#6/1 F#5/1 A5/1 C#6/1 A5/1 | B5/2 G5/1 D6/3 | D6/1 B5/1 F#5/1 B5/3 | C#6/1 A5/1 F#5/1 A5/3 | B5/1 D6/1 B5/1 G#5/2 F#5/1 | G#5/1 F5/1 C#5/1 B5/3',
    },
    e: {
      chords: 'F#m D Bm C#7 F#m D G C#7',
      melody: 'F#5/2 A5/1 C#6/3 | D6/2 A5/1 F#5/3 | B5/2 D6/1 F#5/3 | C#6/3 G#5/3 | A5/1 F#5/1 A5/1 C#6/2 F#5/1 | A5/1 F#5/1 A5/1 D6/3 | B5/2 G5/1 D5/3 | F5/1 G#5/1 B5/1 C#6/3',
    },
    bass: '0-- q--',
    hot: '0-0 q-w',
    lines: [
      { voice: 'celesta', hits: '0 1 2 3 2 1|3 2 1 0 1 2', pitch: 12, level: 0.26 },
      { voice: 'harp', hits: '* . . . * .', level: 0.3 },
      { voice: 'shaker', hits: 'x o o x o o', from: 0.16, level: 0.42 },
      { voice: 'conga', hits: 'X . o . x .', pitch: 57, from: 0.24, level: 0.5 },
      { voice: 'pizz', hits: '. . * . . *', from: 0.32, level: 0.4 },
      { voice: 'drum', hits: 'X . . x . .', pitch: 43, from: 0.42, level: 0.72 },
      { voice: 'stacc', hits: '0 1 0 2 0 1', from: 0.54, level: 0.46 },
      { voice: 'snare', hits: '. . . X . o', from: 0.62, level: 0.46 },
      { voice: 'horn', hits: '* - - . . .|. . . * - -', from: 0.76, level: 0.42 },
    ],
  },
  // Cumbres de Ceniza · Do menor. Tambores de guerra, metal y cuerda: la épica del volcán.
  ember: {
    bpm: 132, beats: 4, swing: 0, lead: ['horn', 'strings', 'horn'],
    c: {
      chords: 'Cm Ab Bb Cm Cm Ab Fm G',
      melody: 'C5/.5 C5/.5 G5/1 F5/.5 Eb5/.5 G5/1 | Ab5/1 Eb5/.5 C5/.5 Eb5/2 | D5/.5 D5/.5 Bb5/1 Ab5/.5 F5/.5 D5/1 | G5/1.5 Eb5/.5 C5/2 | Eb5/.5 G5/.5 C6/1 Bb5/.5 G5/.5 Eb5/1 | C6/1 Ab5/.5 Eb5/.5 Ab5/2 | F5/.5 Ab5/.5 C6/1 Ab5/1 F5/1 | D5/1 G5/1 B5/2',
    },
    d: {
      chords: 'Cm Db Cm Db Ab Fm Db G7',
      melody: 'G5/.5 G5/.5 Eb5/.5 G5/.5 C6/1 G5/1 | Ab5/.5 Ab5/.5 F5/.5 Ab5/.5 Db6/2 | C6/.5 G5/.5 Eb5/.5 G5/.5 C6/1 Eb6/1 | Db6/1 Ab5/1 F5/2 | Eb6/1 C6/.5 Ab5/.5 Eb5/1 Ab5/1 | C6/1 Ab5/.5 F5/.5 C5/1 F5/1 | Ab5/1 F5/.5 Db5/.5 F5/1 Ab5/1 | B5/1 G5/.5 F5/.5 D5/1 B4/1',
    },
    e: {
      chords: 'Cm Ab Fm G Cm Db Ab G7',
      melody: 'C5/2 Eb5/1 G5/1 | Ab5/3 Eb5/1 | F5/1 Ab5/1 C6/1.5 Ab5/.5 | G5/3 D5/1 | C6/2 G5/1 Eb5/1 | F5/1 Ab5/1 Db6/2 | C6/1 Eb6/1 C6/1 Ab5/1 | B5/1 D6/1 G5/2',
    },
    bass: '0-0. 0-0. q-0. 0-0.',
    hot: '0000 0.00 qq00 0.w.',
    lines: [
      { voice: 'drum', hits: 'X... ..x. x... ....', pitch: 40, from: 0.14, level: 0.7 },
      { voice: 'stacc', hits: '0.0. 1.0. 0.0. 2.1.', from: 0.1, level: 0.46 },
      { voice: 'conga', hits: '..x. x.x. ..x. x.xx', pitch: 48, from: 0.24, level: 0.6 },
      { voice: 'tick', hits: 'x... x... x... x...', pitch: 66, from: 0.3, level: 0.44 },
      { voice: 'snare', hits: '..oo x.oo ..oo x.xx', from: 0.42, level: 0.5 },
      { voice: 'drum', hits: '.... X... ..X. X...', pitch: 46, from: 0.5, level: 0.7 },
      { voice: 'choir', hits: '*--- ---- ---- ----', from: 0.58, level: 0.46 },
      { voice: 'horn', hits: '.... *-.. .... *-*-', from: 0.72, level: 0.44 },
    ],
  },
  // Sima Geotérmica · Mi menor. Ritmo de máquina de vapor: tres, tres y dos.
  rift: {
    bpm: 122, beats: 4, swing: 0, lead: ['marimba', 'clarinet', 'horn'],
    c: {
      chords: 'Em Em G A Em Em C B',
      melody: 'E5/.75 G5/.75 B5/.5 A5/.5 G5/.5 E5/1 | D5/.75 E5/.75 G5/.5 E5/2 | B5/.75 G5/.75 D5/.5 G5/1 B5/1 | A5/.75 E5/.75 C#5/.5 E5/2 | E5/.75 G5/.75 B5/.5 D6/.5 B5/.5 G5/1 | E6/1.5 B5/.5 G5/2 | C6/.75 G5/.75 E5/.5 G5/1 C6/1 | B5/.75 F#5/.75 D#5/.5 F#5/2',
    },
    d: {
      chords: 'Em F Em F Am Em C B7',
      melody: 'B5/.5 B5/.25 B5/.25 G5/.5 E5/.5 B5/1 G5/1 | C6/.5 C6/.25 C6/.25 A5/.5 F5/.5 C6/2 | E6/.75 D6/.75 B5/.5 G5/1 B5/1 | A5/.75 C6/.75 A5/.5 F5/2 | C6/.75 A5/.75 E5/.5 A5/1 C6/1 | B5/.75 G5/.75 E5/.5 G5/1 B5/1 | G5/.75 C6/.75 E6/.5 C6/1 G5/1 | A5/.75 F#5/.75 D#5/.5 B4/1 D#5/1',
    },
    e: {
      chords: 'Em C F B7 Em Am F B7',
      melody: 'E5/1.5 B5/1.5 G5/1 | C6/1.5 G5/1.5 E5/1 | F5/1.5 C6/1.5 A5/1 | B5/2 A5/1 F#5/1 | E6/1.5 B5/1.5 E5/1 | A5/1 C6/1 E5/2 | A5/1.5 F5/1.5 C6/1 | D#5/1 F#5/1 A5/1 B5/1',
    },
    bass: '0--0 --c- 0--0 --q-',
    hot: '0.c0 .c0. 0.c0 .cw.',
    lines: [
      { voice: 'tick', hits: 'X..X ..X. X..X ..X.', pitch: 80, level: 0.42 },
      { voice: 'kalimba', hits: '0..2 ..1. 0..3 ..2.', pitch: 12, level: 0.32 },
      { voice: 'shaker', hits: 'xoxo xoxo xoxo xoxo', from: 0.14, level: 0.4 },
      { voice: 'drum', hits: 'X..x .... X..x ..x.', pitch: 43, from: 0.24, level: 0.7 },
      { voice: 'conga', hits: '...x ..x. ..xx ..x.', pitch: 60, from: 0.3, level: 0.5 },
      { voice: 'pizz', hits: '*..* ..*. .... ....', from: 0.38, level: 0.42 },
      { voice: 'snare', hits: '.... X... .... X..o', from: 0.5, level: 0.48 },
      { voice: 'stacc', hits: '0010 0100 0010 0120', from: 0.6, level: 0.46 },
      { voice: 'horn', hits: '*..* ..*- .... ....', from: 0.74, level: 0.42 },
    ],
  },
  // Cuenca Pérmica · Fa menor. Pasos de gigante: parches hondos, coro y tierra.
  permian: {
    bpm: 100, beats: 4, swing: 0, lead: ['clarinet', 'kalimba', 'horn'],
    c: {
      chords: 'Fm Fm Eb Fm Db Eb Fm C',
      melody: 'F5/1 C5/.5 F5/.5 Ab5/1 G5/.5 F5/.5 | C5/1 Ab4/.5 C5/.5 F5/2 | G5/1 Eb5/.5 G5/.5 Bb5/2 | Ab5/1.5 F5/.5 C5/2 | F5/1 Db5/.5 F5/.5 Ab5/2 | G5/1 Bb5/1 Eb5/2 | C6/1 Ab5/.5 F5/.5 C5/1 F5/1 | E5/2 G5/2',
    },
    d: {
      chords: 'Fm Gb Fm Gb Bbm Fm Gb C7',
      melody: 'C6/.5 C6/.5 Ab5/1 F5/.5 Ab5/.5 C6/1 | Db6/1 Bb5/1 Gb5/2 | C6/.5 Ab5/.5 F5/1 C5/1 F5/1 | Bb5/1.5 Gb5/.5 Db5/2 | F5/.5 Bb5/.5 Db6/1 Bb5/1 F5/1 | Ab5/1 F5/.5 C5/.5 F5/2 | Gb5/1 Bb5/1 Db6/1 Bb5/1 | G5/1 E5/1 Bb5/2',
    },
    e: {
      chords: 'Fm Db Bbm C Fm Gb Db C7',
      melody: 'F5/2 C6/1.5 Ab5/.5 | Ab5/2 F5/1 Db5/1 | Bb5/2 F5/1 Db5/1 | C5/1 E5/1 G5/2 | F5/1 Ab5/1 C6/2 | Db6/1.5 Bb5/.5 Gb5/2 | F5/1 Ab5/1 Db6/1 Ab5/1 | G5/1 Bb5/1 E5/2',
    },
    bass: '0--- --0- 0--- q---',
    hot: '0--0 0-0- u--0 0-0-',
    lines: [
      { voice: 'drum', hits: 'X... .... X... ....', pitch: 38, level: 0.8 },
      { voice: 'kalimba', hits: '0... 1... 2... 1...|0... 2... 3... ....', pitch: 12, level: 0.32 },
      { voice: 'conga', hits: '..x. ..x. ..xx ..x.', pitch: 46, from: 0.16, level: 0.62 },
      { voice: 'conga', hits: 'x.xx x.xx x.xx xxxx', pitch: 55, from: 0.3, level: 0.44 },
      { voice: 'choir', hits: '*--- ---- ---- ----', from: 0.36, level: 0.46 },
      { voice: 'tick', hits: '.... x... .... x.x.', pitch: 64, from: 0.44, level: 0.5 },
      { voice: 'drum', hits: '.... ..X. .... X.X.', pitch: 45, from: 0.5, level: 0.72 },
      { voice: 'stacc', hits: '0.00 0.00 0.00 0.10', from: 0.6, level: 0.48 },
      { voice: 'horn', hits: '*--- .... *--- ....', from: 0.72, level: 0.44 },
    ],
  },
  // Pantano de Brea · Sol menor con balanceo. Contrabajo andante y clarinete: sigilo entre la niebla.
  mangrove: {
    bpm: 136, beats: 4, swing: 0.16, lead: ['clarinet', 'vibes', 'horn'],
    c: {
      chords: 'Gm7 C7 Gm7 C7 Eb7 D7 Gm7 D7',
      melody: 'D5/.5 F5/.5 G5/1 Bb5/.5 G5/.5 F5/1 | E5/1.5 G5/.5 C5/2 | G5/.5 F5/.5 D5/1 Bb4/.5 D5/.5 F5/1 | G5/1 E5/.5 C5/.5 Bb4/2 | Bb5/1 G5/.5 Eb5/.5 Db5/1 Eb5/1 | F#5/.5 A5/.5 C6/1 A5/1 F#5/1 | G5/1.5 Bb5/.5 D5/2 | A5/1 F#5/1 D5/2',
    },
    d: {
      chords: 'Gm Ab7 Gm Ab7 Cm7 Gm Ab7 D7',
      melody: 'G5/.5 G5/.5 Bb5/.5 G5/.5 D6/1 Bb5/1 | C6/.5 Ab5/.5 Gb5/1 Eb5/2 | D6/.5 Bb5/.5 G5/.5 Bb5/.5 D5/1 G5/1 | Eb5/.5 Gb5/.5 Ab5/1 C6/2 | Eb6/1 C6/.5 Bb5/.5 G5/1 Eb5/1 | D5/1 G5/.5 Bb5/.5 D6/2 | C6/1 Ab5/.5 Gb5/.5 Eb5/1 Ab5/1 | A5/1 C6/1 F#5/1 D5/1',
    },
    e: {
      chords: 'Gm Eb Cm D7 Gm Eb Ab D7',
      melody: 'G5/1.5 Bb5/.5 D6/2 | Eb6/1 Bb5/1 G5/2 | C6/1 G5/.5 C6/.5 Eb5/2 | D5/1 F#5/1 A5/2 | Bb5/1 D6/.5 Bb5/.5 G5/1 D5/1 | G5/1 Bb5/1 Eb5/2 | C6/1 Ab5/1 Eb5/1 Ab5/1 | C6/1 A5/.5 F#5/.5 D5/2',
    },
    bass: '0- t- q- w-',
    hot: '0- tq c- qw',
    lines: [
      { voice: 'pizz', hits: '.. *. .. *.', level: 0.4 },
      { voice: 'shaker', hits: 'x. xo x. xo', level: 0.44 },
      { voice: 'tick', hits: '.. x. .. x.', pitch: 70, from: 0.16, level: 0.48 },
      { voice: 'marimba', hits: '0. .2 .. 1.|.. 3. .2 ..', pitch: 12, from: 0.24, level: 0.34 },
      { voice: 'conga', hits: 'X. .x .. xx', pitch: 52, from: 0.3, level: 0.54 },
      { voice: 'drum', hits: 'X. .. X. .x', pitch: 43, from: 0.42, level: 0.7 },
      { voice: 'snare', hits: '.o x. .o xo', from: 0.5, level: 0.46 },
      { voice: 'stacc', hits: '00 10 00 21', from: 0.6, level: 0.46 },
      { voice: 'horn', hits: '.* -. .. *-', from: 0.74, level: 0.42 },
    ],
  },
  // Valle de Magnolias · Mi♭ mayor → Do menor. Danza de primavera con pandereta.
  blossom: {
    bpm: 126, beats: 4, swing: 0, lead: ['flute', 'clarinet', 'horn'],
    c: {
      chords: 'Eb Bb Cm Ab Eb Bb Ab Bb',
      melody: 'Bb4/.5 Eb5/.5 G5/1 F5/.5 Eb5/.5 G5/1 | F5/1 D5/.5 Bb4/.5 F5/2 | G5/.5 Eb5/.5 C5/1 Eb5/.5 G5/.5 C6/1 | C6/1 Ab5/.5 Eb5/.5 Ab5/2 | Bb5/.5 G5/.5 Eb5/1 G5/.5 Bb5/.5 Eb6/1 | D6/1 Bb5/.5 F5/.5 Bb5/2 | C6/.5 Bb5/.5 Ab5/1 Eb5/1 C5/1 | D5/1 F5/1 Bb5/2',
    },
    d: {
      chords: 'Cm Ab Fm G Cm Db Ab G7',
      melody: 'C6/.5 G5/.5 Eb5/1 G5/.5 C6/.5 Eb6/1 | Eb6/1 C6/.5 Ab5/.5 Eb5/2 | F5/.5 Ab5/.5 C6/1 Ab5/.5 F5/.5 C5/1 | D5/1 G5/1 B5/2 | G5/1 Eb5/.5 C5/.5 G5/1 C6/1 | Db6/1 Ab5/.5 F5/.5 Db5/2 | Eb5/1 Ab5/1 C6/1 Ab5/1 | B5/1 F5/1 D5/1 G5/1',
    },
    e: {
      chords: 'Cm Fm Ab G Cm Ab Db G7',
      melody: 'C5/1 Eb5/1 G5/1.5 Eb5/.5 | Ab5/2 F5/1 C5/1 | C6/1.5 Ab5/.5 Eb5/2 | B5/1 G5/1 D5/2 | Eb6/1 C6/1 G5/1 Eb5/1 | Ab5/1 C6/1 Eb5/2 | F5/1 Ab5/1 Db6/1.5 Ab5/.5 | G5/1 B5/1 D6/2',
    },
    bass: '0-.. q-.. 0-.. q-w-',
    hot: '0-0. q-0. c-0. q-w-',
    lines: [
      { voice: 'pizz', hits: '..*. ..*. ..*. ..*.', level: 0.4 },
      { voice: 'harp', hits: '0.1. 2.3. 4.3. 2.1.', pitch: 12, level: 0.24 },
      { voice: 'bells', hits: '..x. x.x. ..x. x.xo', from: 0.14, level: 0.42 },
      { voice: 'conga', hits: 'X..x ..x. X..x ..x.', pitch: 57, from: 0.22, level: 0.54 },
      { voice: 'drum', hits: 'X... .... X.x. ....', pitch: 45, from: 0.36, level: 0.68 },
      { voice: 'snare', hits: '.... x..o .... x.oo', from: 0.48, level: 0.44 },
      { voice: 'stacc', hits: '0.1. 0.2. 0.1. 0.2.', from: 0.56, level: 0.46 },
      { voice: 'horn', hits: '*--- .... ..*- ....', from: 0.72, level: 0.42 },
    ],
  },
  // Bosque Dorado · Fa mayor → Re menor. La hojarasca se levanta: clarinete, cuerdas a tirones y caja con escobillas.
  autumn: {
    bpm: 114, beats: 4, swing: 0.08, lead: ['clarinet', 'flute', 'horn'],
    c: {
      chords: 'F C Dm Bb F Gm Bb C7sus4',
      melody: 'C5/.5 F5/.5 A5/1 G5/.5 F5/.5 C5/1 | E5/.5 G5/.5 C6/1 G5/1 E5/1 | F5/.5 A5/.5 D6/1 C6/.5 A5/.5 F5/1 | D5/1 F5/1 Bb5/2 | A5/.5 C6/.5 F5/1 A5/.5 G5/.5 F5/1 | G5/.5 Bb5/.5 D6/1 Bb5/1 G5/1 | F5/.5 D5/.5 Bb4/1 D5/1 F5/1 | G5/1 F5/.5 C5/.5 G5/2',
    },
    d: {
      chords: 'Dm Dm Eb Dm Bb C A7 A7',
      melody: 'D5/.5 D5/.5 F5/.5 D5/.5 A5/1 G5/.5 F5/.5 | D5/.5 F5/.5 A5/.5 D6/1.5 C6/1 | Bb5/1 G5/.5 Eb5/.5 G5/1 Bb5/1 | A5/1.5 F5/.5 D5/2 | D5/.5 F5/.5 Bb5/1 A5/.5 F5/.5 D5/1 | E5/.5 G5/.5 C6/1 E6/2 | C#6/1 A5/.5 G5/.5 E5/1 C#5/1 | E5/1 G5/1 A5/1 C#6/1',
    },
    e: {
      chords: 'Dm Bb Gm A7 Dm Bb Eb A7',
      melody: 'D5/1 A4/.5 D5/.5 F5/1 A5/1 | F5/1 D5/.5 F5/.5 Bb5/2 | G5/1 D5/.5 G5/.5 Bb5/1 A5/.5 G5/.5 | E5/1 C#5/.5 E5/.5 A5/2 | D6/1 A5/.5 F5/.5 D5/1 F5/1 | F5/1 D5/.5 F5/.5 Bb5/2 | G5/1 Bb5/1 Eb5/1 G5/1 | A5/1 G5/.5 E5/.5 C#5/1 E5/1',
    },
    bass: '0--. q-0- ..q- 0---',
    hot: '0-0. q-0- 0-q- u-0-',
    lines: [
      { voice: 'harp', hits: '0.1. 2.3. 2.1. 0.2.', pitch: 12, level: 0.3 },
      { voice: 'snare', hits: 'o.oo o.oo o.oo o.xo', from: 0.12, level: 0.34 },
      { voice: 'pizz', hits: '.... *..* .... *...', from: 0.2, level: 0.42 },
      { voice: 'conga', hits: 'X..x ..o. X..x .oo.', pitch: 55, from: 0.26, level: 0.52 },
      { voice: 'marimba', hits: '..3. .2.. ..4. .3..', pitch: 12, from: 0.36, level: 0.3 },
      { voice: 'drum', hits: 'X... .... X..x ....', pitch: 43, from: 0.44, level: 0.72 },
      { voice: 'stacc', hits: '0.01 0.0. 2.01 0.0.', from: 0.58, level: 0.48 },
      { voice: 'horn', hits: '*--- .... *--- ..*.', from: 0.78, level: 0.4 },
    ],
  },
  // Jardín Abisal · Mi bemol → Do menor. Un latido hondo, campanas que responden y algo muy grande que se acerca.
  abyss: {
    bpm: 120, beats: 4, swing: 0, lead: ['kalimba', 'vibes', 'horn'],
    c: {
      chords: 'Eb Bb Cm Ab Eb Gm Ab Bb7sus4',
      melody: 'G5/.5 Bb5/.5 Eb6/1 D6/.5 Bb5/.5 G5/1 | F5/1 D5/.5 F5/.5 Bb5/2 | Eb5/.5 G5/.5 C6/1 Bb5/.5 G5/.5 Eb5/1 | C5/1 Eb5/1 Ab5/2 | Bb5/1 G5/.5 Eb5/.5 G5/1 Bb5/1 | D6/1 Bb5/.5 G5/.5 D5/2 | Eb5/.5 Ab5/.5 C6/1 Ab5/1 Eb5/1 | F5/1 Ab5/1 Bb5/2',
    },
    d: {
      chords: 'Cm Db Cm Db Ab Fm G7 G7',
      melody: 'C5/.5 Eb5/.5 G5/.5 C6/1.5 G5/1 | Ab5/1 F5/.5 Db5/.5 F5/1 Ab5/1 | G5/.5 Eb5/.5 C5/1 Eb5/.5 F5/.5 G5/1 | F5/1 Ab5/1 Db6/2 | C6/1 Ab5/.5 Eb5/.5 Ab5/1 C6/1 | C6/1 Ab5/1 F5/2 | B5/1 G5/.5 F5/.5 D5/1 B4/1 | D5/1 F5/1 G5/1 B5/1',
    },
    e: {
      chords: 'Cm Ab Fm G7 Cm Ab Db G7',
      melody: 'C5/1.5 G5/.5 Eb5/1 C5/1 | Eb5/1 C5/.5 Eb5/.5 Ab5/2 | F5/1 C5/.5 F5/.5 Ab5/1 C6/1 | B5/1 G5/.5 D5/.5 F5/2 | C6/1 G5/.5 Eb5/.5 C5/1 Eb5/1 | Ab5/1 Eb5/.5 Ab5/.5 C6/2 | Db6/1 Ab5/1 F5/1 Ab5/1 | G5/1 F5/.5 D5/.5 B4/1 D5/1',
    },
    bass: '0-0- .... 0-0- ..q-',
    hot: '0-0- ..0- 0-0- c-q-',
    lines: [
      { voice: 'drum', hits: 'X.x. .... X.x. ....', pitch: 38, level: 0.6 },
      { voice: 'bells', hits: '.... x... .... ..x.', from: 0.08, level: 0.36 },
      { voice: 'harp', hits: '0... 1... 2... 3...|3... 2... 1... 0...', pitch: 12, level: 0.3 },
      { voice: 'kalimba', hits: '..2. ..3. ..4. ..3.', pitch: 12, from: 0.22, level: 0.32 },
      { voice: 'pizz', hits: '...* .... ...* ..*.', from: 0.32, level: 0.42 },
      { voice: 'conga', hits: '..o. X.o. ..o. X.oo', pitch: 50, from: 0.4, level: 0.54 },
      { voice: 'stacc', hits: '0... 0.0. 1... 0.0.', from: 0.56, level: 0.5 },
      { voice: 'snare', hits: '.... x..o .... x.oo', from: 0.7, level: 0.42 },
      { voice: 'horn', hits: '*--- ---- *--- ----', from: 0.8, level: 0.42 },
    ],
  },
}
