import { CREW_STAGE } from '../../game/config'
import type { CrewMove } from '../../game/world/CrewStage'
import type { SpecialistId } from '../../game/SpecialistSystem'
import { EMOTE_FRAMES, EMOTE_SECS, emotePose, emoteRank } from './emotes'
import type { Face, Pose, Pt } from './Figure'

/** Animaciones de los especialistas: qué hace el cuerpo en cada fotograma. */
export type Move = CrewMove | 'ride' | 'turn' | 'haul' | 'exam' | 'drive' | 'pilot' | 'emote1' | 'emote2' | 'emote3'

/**
 * Fotogramas de cada una y s que dura una vuelta. `w`: lo que se detiene en cada fotograma respecto de los demás; así
 * un golpe es rápido pero se prepara y se descansa con calma. `once`: se hace una vez, repartida en lo que dure la
 * tarea. `stride`: px que recorre una vuelta; el fotograma sale de lo andado y el pie no patina.
 */
interface MoveSpec {
  readonly n: number
  readonly secs: number
  readonly w?: readonly number[]
  readonly once?: true
  readonly stride?: number
}
export const MOVES: Readonly<Record<Move, MoveSpec>> = {
  idle: { n: 8, secs: 4.8 },
  walk: { n: 12, secs: 1, stride: CREW_STAGE.gait.walk },
  hike: { n: 12, secs: 1, stride: CREW_STAGE.gait.hike },
  run: { n: 10, secs: 1, stride: 66 },
  carry: { n: 12, secs: 1, stride: 34 },
  detect: { n: 16, secs: 1, stride: 22 },
  sneak: { n: 12, secs: 1, stride: 24 },
  // Tras un depredador: observar agachado, y hecho un ovillo mientras mira.
  lurk: { n: 10, secs: 7.6, w: [1.4, 1, 1, 0.8, 1.3, 1.6, 0.8, 1, 1.2, 1.1] },
  duck: { n: 6, secs: 3.4, w: [1.4, 1, 0.5, 1.4, 1, 0.7] },
  // Un animal lo alcanza: sale despedido, cae sentado, se sacude y se levanta. Y andar con una pierna tocada.
  fall: { n: 16, secs: 1, once: true },
  limp: { n: 12, secs: 1, stride: 40 },
  // Con el jugador al mando: el fotograma lo elige la altura (`world/Helm.ts`).
  jump: { n: 6, secs: 1, once: true },
  work: { n: 8, secs: 3.6, w: [1.5, 1.8, 0.5, 0.6, 1.8, 1.7, 1.2, 1.2] },
  dig: { n: 14, secs: 3, w: [1.5, 1.2, 1.1, 1.1, 1.1, 1.3, 1.9, 0.4, 0.5, 1.3, 1.5, 1.2, 1.1, 1.4] },
  shovel: { n: 14, secs: 3.6, w: [1.4, 1, 0.9, 1.4, 1.2, 1.1, 1.1, 1.1, 0.8, 0.6, 0.8, 1.4, 1.5, 1.2] },
  brush: { n: 12, secs: 3.2 },
  note: { n: 10, secs: 6, w: [1, 0.8, 0.8, 1, 0.8, 0.8, 1, 2.6, 2, 1.6] },
  point: { n: 8, secs: 5.2 },
  snap: { n: 8, secs: 4.8, w: [1.3, 1.2, 1.5, 1.8, 0.35, 0.9, 1.4, 1.5] },
  inspect: { n: 8, secs: 5.4 },
  // Auscultar a una cría, con una rodilla en el suelo.
  exam: { n: 8, secs: 4.4, w: [0.8, 1, 1.4, 1.4, 1, 0.8, 1.2, 0.8] },
  drink: { n: 10, secs: 4.6, w: [1, 0.6, 0.7, 1.6, 1.6, 1.6, 1.2, 0.7, 0.8, 1.6] },
  brace: { n: 4, secs: 0.7 },
  lift: { n: 8, secs: 1, once: true },
  stow: { n: 8, secs: 1, once: true },
  aim: { n: 4, secs: 2.8 },
  cheer: { n: 8, secs: 1.35 },
  ride: { n: 4, secs: 4.6 },
  drive: { n: 4, secs: 5.2 },
  pilot: { n: 4, secs: 5.2 },
  sift: { n: 10, secs: 3.8, w: [0.7, 0.7, 0.7, 0.7, 0.7, 0.8, 1.6, 2, 2, 1.2] },
  map: { n: 10, secs: 7, w: [1.4, 1.2, 1.2, 1.2, 1, 1, 0.8, 1.6, 1.8, 1] },
  plaster: { n: 12, secs: 5.4, w: [1.1, 1.4, 1.2, 0.9, 1, 1, 1, 1, 1, 1, 1, 1.6] },
  measure: { n: 10, secs: 5.6, w: [0.9, 0.7, 0.7, 0.7, 0.8, 1, 2, 2.2, 0.8, 0.8] },
  chat: { n: 12, secs: 6 },
  wipe: { n: 10, secs: 3.8, w: [0.8, 0.7, 0.8, 1, 1, 1, 0.9, 0.8, 1.6, 1.6] },
  stake: { n: 10, secs: 2.8, w: [1.3, 1.1, 1.2, 1.8, 0.4, 1.5, 1.2, 1, 1, 1.3] },
  feed: { n: 8, secs: 4.8 },
  sit: { n: 10, secs: 8, w: [1, 0.8, 0.8, 1, 0.8, 0.8, 1.8, 2.2, 1.6, 1.2] },
  pour: { n: 10, secs: 4.6, w: [1.4, 0.8, 0.7, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 1.4] },
  wave: { n: 8, secs: 2.4, w: [1, 0.9, 0.8, 0.8, 0.8, 0.8, 0.9, 1.4] },
  thumbs: { n: 6, secs: 2.4, w: [0.5, 0.5, 1.8, 1.2, 1.6, 0.8] },
  // Descanso: brazos arriba de puntillas, a un lado, al otro, y un par de vueltas al cuello.
  stretch: { n: 14, secs: 7, w: [1, 0.7, 0.7, 1.3, 1, 0.8, 1.4, 0.8, 0.8, 1.4, 0.8, 0.9, 1.1, 1.1] },
  // En la mina: picar por encima de la cabeza, empujar la vagoneta y colgar una antorcha en la pared.
  hew: { n: 14, secs: 3, w: [1.5, 1.2, 1.1, 1.1, 1.1, 1.3, 1.9, 0.4, 0.5, 1.3, 1.5, 1.2, 1.1, 1.4] },
  push: { n: 12, secs: 1, stride: 32 },
  light: { n: 10, secs: 1, once: true },
  glide: { n: 6, secs: 1.8 },
  hang: { n: 8, secs: 2.8 },
  // Media vuelta (con una caja en brazos, `haul`): se abre, de cara y se cierra hacia el otro lado.
  turn: { n: 3, secs: 1, once: true },
  haul: { n: 3, secs: 1, once: true },
  // (L5·65) El gesto propio de cada especialista, uno por rango de maestría.
  emote1: { n: EMOTE_FRAMES, secs: EMOTE_SECS, once: true },
  emote2: { n: EMOTE_FRAMES, secs: EMOTE_SECS, once: true },
  emote3: { n: EMOTE_FRAMES, secs: EMOTE_SECS, once: true },
}
/** Px que recorre una vuelta completa del paso (dos zancadas). */
export const STRIDE: number = CREW_STAGE.gait.walk
/** Lo mismo al trote: hay un instante en el que ningún pie toca el suelo. */
export const RUN_STRIDE = 66

/** Final de cada fotograma dentro de la vuelta (0–1), calculado una vez. */
const ENDS = (() => {
  const out = {} as Record<Move, readonly number[]>
  for (const k of Object.keys(MOVES) as Move[]) {
    const { n, w } = MOVES[k]
    const total = w ? w.reduce((a, b) => a + b, 0) : n
    let at = 0
    out[k] = Array.from({ length: n }, (_, i) => (at += (w?.[i] ?? 1) / total))
  }
  return out
})()

/** ¿Se desplaza mientras la hace? */
export const travels = (move: Move): boolean => MOVES[move].stride !== undefined

/** Boca del instrumento en guardia, respecto del centro del cuerpo y del suelo: de ahí sale cada disparo. */
export const MUZZLE: Readonly<Record<SpecialistId, Pt>> = { tracker: [28, -43], vet: [25, -43], photographer: [18, -57], paleontologist: [21, -41], ranger: [22, -45], engineer: [19, -41] }

type Foot = readonly [number, number, number]

const STAND: Pose = { hip: [0, 0], lean: 0, sink: 0, head: [0, 0], footN: [-3.4, 0, 0], footF: [2.6, 0, 0], handN: [-1.5, 19], handF: [2.6, 18.6], face: 'calm', beat: 0 }

const smooth = (k: number): number => k * k * (3 - 2 * k)

/**
 * Valores intermedios de un ciclo de poses clave: cada fila es [momento 0–1, valores…]. Entra y sale con suavidad y la
 * última pose enlaza con la primera, así que doce fotogramas bastan para que un gesto sea fluido.
 */
function cycle(keys: readonly (readonly number[])[], f: number): number[] {
  const n = keys.length
  let i = n - 1
  for (let k = 0; k < n; k++) if ((keys[k]?.[0] ?? 0) <= f + 1e-6) i = k
  const a = keys[i] ?? []
  const b = keys[(i + 1) % n] ?? a
  const t0 = a[0] ?? 0
  const t1 = i + 1 < n ? (b[0] ?? 1) : 1 + (b[0] ?? 0)
  const k = smooth(Math.max(0, Math.min(1, (f - t0) / Math.max(0.001, t1 - t0))))
  return a.slice(1).map((v, j) => v + ((b[j + 1] ?? v) - v) * k)
}

/** Dos manos en un mango: la cercana agarra el extremo en (x, y) desde el pecho y la lejana, `gap` px más arriba. */
function grip(x: number, y: number, ang: number, gap: number): { handN: Pt; handF: Pt; tool: number } {
  return { handN: [x + 5, y - 2], handF: [x + Math.cos(ang) * gap - 5, y + Math.sin(ang) * gap - 2], tool: ang }
}

// ---------------------------------------------------------------- andar y correr

/** Cada cual anda a su manera: vaivén de la cadera, braceo e inclinación. */
const GAIT: Readonly<Record<SpecialistId, { bob: number; swing: number; lean: number; lift: number }>> = {
  tracker: { bob: 0.9, swing: 8, lean: 2.4, lift: 3.4 },
  vet: { bob: 0.8, swing: 6.4, lean: 1.2, lift: 3 },
  photographer: { bob: 1.3, swing: 8.6, lean: 1.4, lift: 4 },
  paleontologist: { bob: 1.1, swing: 6.6, lean: 2, lift: 3 },
  ranger: { bob: 0.9, swing: 7.6, lean: 0.6, lift: 3.4 },
  engineer: { bob: 1.2, swing: 7.2, lean: 1.6, lift: 3.6 },
}

/** Pie en la fase `f` (0–1) del paso: apoya el talón, rueda hasta la punta y vuelve por el aire. */
function step(f: number, off: number, lift: number, stride = STRIDE): Foot {
  const t = ((f % 1) + 1) % 1
  const reach = stride * 0.3
  if (t < 0.6) {
    const k = t / 0.6
    return [off + reach * (1 - 2 * k), 0, k < 0.14 ? -0.34 * (1 - k / 0.14) : k > 0.7 ? Math.pow((k - 0.7) / 0.3, 1.4) * 0.78 : 0]
  }
  const k = (t - 0.6) / 0.4
  return [off + reach * (2 * smooth(k) - 1), Math.sin(Math.PI * Math.pow(k, 0.85)) * lift, 0.78 * (1 - k) - 0.34 * k]
}

function walk(id: SpecialistId, i: number, n: number, brisk = false): Pose {
  const base = GAIT[id]
  // De marcha: zancada más larga, el cuerpo echado hacia delante y más braceo.
  const g = brisk ? { bob: base.bob * 1.2, swing: base.swing * 1.22, lean: base.lean + 1.9, lift: base.lift + 0.7 } : base
  const stride = brisk ? CREW_STAGE.gait.hike : STRIDE
  const f = i / n
  const a = Math.cos(f * Math.PI * 2)
  // Con maletín, piqueta o llave en la mano, ese brazo se balancea menos.
  const load = id === 'vet' || id === 'paleontologist' || id === 'engineer' ? 0.5 : 1
  const near = -a * g.swing * load
  const far = a * g.swing
  return {
    ...STAND,
    hip: [Math.sin(f * Math.PI * 4) * 0.3, 0.7 + Math.cos((f - 0.04) * Math.PI * 4) * g.bob],
    lean: g.lean + Math.cos((f + 0.1) * Math.PI * 4) * 0.3,
    head: [0, Math.cos((f - 0.12) * Math.PI * 4) * -0.45],
    twist: -a * 1.5,
    footN: step(f, -1.4, g.lift, stride),
    footF: step(f + 0.5, 0.8, g.lift, stride),
    // El codo se dobla al llegar delante y se estira detrás.
    handN: [1 + near, 18.6 - Math.max(0, near) * 0.42 - Math.max(0, -near) * 0.16],
    handF: [1.4 + far, 18.2 - Math.max(0, far) * 0.42 - Math.max(0, -far) * 0.16],
    face: i === 7 ? 'blink' : 'calm',
    beat: i,
  }
}

/** Con una caja abrazada: pasos más cortos y el cuerpo echado hacia atrás para compensar. */
function carry(i: number, n: number): Pose {
  const f = i / n
  const bob = Math.cos((f - 0.04) * Math.PI * 4)
  return {
    ...STAND,
    hip: [0, 1.6 + bob * 0.9],
    lean: -1.2 + bob * 0.3,
    head: [1, bob * -0.4],
    footN: step(f, -1, 2.4),
    footF: step(f + 0.5, 1.4, 2.4),
    handN: [11.5, 12.6 + bob * 0.4],
    handF: [10.5, 10.6 + bob * 0.4],
    face: 'focus',
    beat: i,
  }
}

function runFoot(f: number, off: number): Foot {
  const t = ((f % 1) + 1) % 1
  const reach = RUN_STRIDE * 0.17
  if (t < 0.34) {
    const k = t / 0.34
    return [off + reach * (1 - 2 * k), 0, k > 0.45 ? (k - 0.45) * 1.7 : -0.12]
  }
  const k = (t - 0.34) / 0.66
  // El talón sube hacia el glúteo y la rodilla sale hacia delante.
  return [off + reach * (2 * smooth(k) - 1) + Math.sin(Math.PI * k) * 2, Math.sin(Math.PI * Math.pow(k, 0.72)) * 11, 1.15 * (1 - k) - 0.12 * k]
}

function run(id: SpecialistId, i: number, n: number): Pose {
  const f = i / n
  const a = Math.cos(f * Math.PI * 2)
  const air = Math.cos((f - 0.17) * Math.PI * 4)
  const near = -a * 9
  const far = a * 9
  return {
    ...STAND,
    hip: [0.6, 1.4 + air * 1.7],
    lean: 5.4 + GAIT[id].lean * 0.4,
    head: [-0.8, air * -0.5],
    twist: -a * 2,
    footN: runFoot(f, -1),
    footF: runFoot(f + 0.5, 0.6),
    handN: [3 + near, 12.4 - near * 0.55],
    handF: [3.4 + far, 12 - far * 0.55],
    face: 'focus',
    beat: i,
  }
}

// ---------------------------------------------------------------- en el sitio

const BREATH = [0, 0, 0.5, 1, 1, 1, 0.5, 0] as const

/** De pie: respira, carga el peso en una pierna y mira alrededor. */
function idle(i: number): Pose {
  const s = BREATH[i] ?? 0
  const w = Math.sin((i / 8) * Math.PI * 2)
  return { ...STAND, hip: [w * 0.7, 0.3], sink: s, face: i === 5 ? 'blink' : 'calm', head: [i > 5 ? 0.9 : i > 3 ? 0.4 : 0, 0], handN: [-1.5 - w * 0.4, 19], beat: i }
}

/** De rodillas: la pierna cercana en el suelo, la otra plantada delante. */
const KNEEL: Pose = { ...STAND, hip: [-1, 10.5], lean: 3, footN: [-12, 0, 0.9], footF: [7, 0, 0], face: 'focus' }

/** Manos a los ojos: prismáticos y cámara. */
const toEyes = (dx: number, dy = 0): { handN: Pt; handF: Pt } => ({ handN: [12.5 + dx, -7 + dy], handF: [6.5 + dx, -7.6 + dy] })

function work(id: SpecialistId, i: number): Pose {
  switch (id) {
    case 'tracker': {
      // Otea con los prismáticos: barre despacio de un lado a otro.
      const look = [0, 0, 1, 1, 1, 0, 0, 0][i] ?? 0
      return { ...STAND, ...toEyes(look), lean: 1, footN: [-5, 0, 0], footF: [4.4, 0, 0], head: [look, 0], sink: BREATH[i] ?? 0, face: 'focus', beat: i }
    }
    case 'photographer':
      return { ...STAND, ...toEyes(0.4, i === 3 ? -0.6 : 0), hip: [-1, 2.4], lean: 1.6, footN: [-7, 0, 0], footF: [6, 0, 0], face: 'focus', beat: i }
    case 'vet': {
      // Reconoce al animal: fonendoscopio delante y la tableta en la otra mano.
      const r = [0, 1, 2, 2, 2, 1, 0, 0][i] ?? 0
      return { ...KNEEL, handN: [11 + r, 7 + r * 0.4], handF: [7, 8.4], head: [0.6, i > 3 && i < 6 ? 0.8 : 0], beat: i, face: i === 6 ? 'happy' : 'focus' }
    }
    case 'paleontologist': {
      // Martillea la roca: alza, golpea, y aparta el polvo.
      const h: Pt = ([[8, -5], [9, -8], [13, 3], [14.5, 10], [14.5, 10], [13.5, 9], [11, 3], [9, -2]] as const)[i] ?? [9, 0]
      return { ...KNEEL, handN: h, handF: [9, 13], beat: i, face: i === 3 ? 'blink' : 'focus' }
    }
    case 'ranger': {
      // Da parte por radio y señala el camino.
      const n = i % 4 === 1 ? 0.8 : 0
      return { ...STAND, handN: [7.4, -3.6 + n], handF: [17.5, -1.5 + (i > 3 ? 1 : 0)], lean: 0.6, footN: [-4.6, 0, 0], footF: [4, 0, 0], sink: BREATH[i] ?? 0, face: i % 2 === 0 ? 'talk' : 'calm', beat: i }
    }
    case 'engineer': {
      const v = i % 2 === 0 ? 0 : 0.8
      return { ...KNEEL, handN: [12.5 + v, 10 - v], handF: [10, 12], beat: i }
    }
  }
}

/** Picar de pie: toma impulso, alza el pico, cae con todo el cuerpo y lo desclava. */
const DIG: readonly (readonly number[])[] = [
  // momento, cadera x, y, hombros, x e y de la mano, ángulo del mango
  [0, -0.5, 1.6, 2.4, 9, 6, -0.35],
  [0.16, -1.6, 0.8, -0.4, 10.4, -1, -1.2],
  [0.34, -2.2, 0, -2.4, 10.6, -7, -1.78],
  [0.46, -2.4, 0, -3, 10.2, -7.6, -1.95],
  [0.57, 0.8, 4, 7, 10.4, 9.6, 0.58],
  [0.72, 1, 4.6, 7.4, 10.4, 10.2, 0.62],
  [0.84, 0.2, 2.8, 4.4, 9.6, 8, 0.16],
]
/** Fotogramas (de 14) en los que el pico acaba de clavarse. */
export const DIG_HIT = 8

function dig(i: number, n: number): Pose {
  const [hx = 0, hy = 0, lean = 0, x = 9, y = 6, ang = 0] = cycle(DIG, i / n)
  return { ...STAND, ...grip(x, y, ang, 6.5), hip: [hx, hy], lean, footN: [-8.4, 0, i >= 7 && i <= 11 ? 0.3 : 0], footF: [6.4, 0, 0], head: [i >= 8 && i <= 10 ? 0.6 : 0, 0], face: i === DIG_HIT ? 'blink' : 'focus', beat: i }
}

/** Picar en alto: carga abajo, sube el pico de un tirón contra la bóveda, lo desclava y lo baja. */
const HEW: readonly (readonly number[])[] = [
  // momento, cadera x, y, hombros, x e y de la mano, ángulo del mango
  [0, -0.8, 2.2, 0.6, 7.4, 5, -0.5],
  [0.18, -2, 3.4, -0.6, 4.6, 7.6, -0.72],
  [0.38, -2.6, 4, -1.6, 2.6, 6.4, -1.0],
  [0.5, -2.4, 3.4, -1.4, 3, 4.6, -1.08],
  [0.57, 1, -0.6, 1.6, 9.4, -7.6, -0.96],
  [0.7, 1, -0.5, 1.6, 9.2, -7.2, -0.94],
  [0.84, 0, 1, 1, 8.6, -1, -0.7],
]
function hew(i: number, n: number): Pose {
  const [hx = 0, hy = 0, lean = 0, x = 7, y = 4, ang = -0.6] = cycle(HEW, i / n)
  return { ...STAND, ...grip(x, y, ang, 6.5), hip: [hx, hy], lean, footN: [-7.4, 0, i >= 8 && i <= 11 ? 0.5 : 0], footF: [6, 0, 0], head: [-0.4, i >= 7 && i <= 11 ? -1 : -0.4], face: i === DIG_HIT ? 'blink' : 'focus', beat: i }
}

/** Empujar la vagoneta: brazos rectos contra la barra, el cuerpo volcado y pasos cortos con toda la planta. */
function push(i: number, n: number): Pose {
  const f = i / n
  const bob = Math.cos((f - 0.04) * Math.PI * 4)
  return {
    ...STAND,
    hip: [-4.6, 3.4 + bob * 0.7],
    lean: 9.4 + bob * 0.4,
    head: [0.4, 0.4 - bob * 0.3],
    footN: step(f, -7.4, 2.6),
    footF: step(f + 0.5, -4.6, 2.6),
    handN: [13.6, 7.4 + bob * 0.3],
    handF: [12.8, 6.4 + bob * 0.3],
    face: i === 5 ? 'blink' : 'focus',
    beat: i,
  }
}

/** Cuelga una antorcha: la prende abajo, la sube al soporte y la suelta. */
function light(i: number): Pose {
  const u = [0, 0, 0.12, 0.5, 0.9, 1, 1, 0.8, 0.35, 0][i] ?? 0
  return { ...STAND, hip: [-0.6 + u * 0.8, 1 - u * 1], lean: 1 + u * 1.6, handF: [9 + u * 5.4, 10 - u * 17], handN: [i < 3 ? 9.4 : 4 - u * 3, i < 3 ? 12.4 : 15], footN: [-5, 0, u * 0.2], footF: [5, 0, 0], head: [0.6, 0.6 - u * 1.5], face: i === 9 ? 'happy' : i === 7 ? 'blink' : 'focus', beat: i }
}

/** Palear: clava, hace palanca, levanta la carga y la lanza a un lado. */
const SHOVEL: readonly (readonly number[])[] = [
  [0, 0, 3, 5, 7, 5, 1.08],
  [0.2, 1, 5.6, 7, 8.6, 9.4, 1.06],
  [0.36, -0.6, 5.4, 4.6, 4.4, 8.4, 0.62],
  [0.54, -1.4, 2.2, 1, 5, 7, 0.12],
  [0.68, 0.4, 1.4, 2.4, 8.6, 2.4, -0.5],
  [0.8, 0.2, 1.6, 2.4, 8, 3.2, -0.2],
]
export const SHOVEL_THROW = 9

function shovel(i: number, n: number): Pose {
  const [hx = 0, hy = 0, lean = 0, x = 6, y = 4, ang = 1] = cycle(SHOVEL, i / n)
  return { ...STAND, ...grip(x, y, ang, 9), hip: [hx, hy], lean, footN: [-7.4, 0, 0], footF: [6.4, 0, 0], face: i === 4 ? 'blink' : 'focus', beat: i }
}

/** De rodillas y volcado sobre el hallazgo: pincelada va, pincelada viene, y sopla el polvo. */
function brush(i: number): Pose {
  const s = Math.sin((i / 12) * Math.PI * 4)
  return { ...KNEEL, hip: [-0.4, 11.4], lean: 7, sink: 1.4, handN: [12 + s * 3.4, 13.4 - Math.abs(s) * 0.8], handF: [8.6, 16], head: [0.8, 1], face: i === 11 ? 'blink' : 'focus', beat: i }
}

/** Apunta en la carpeta y levanta la vista para comparar. */
function note(i: number): Pose {
  const up = i >= 7
  const w = up ? 0 : ([0, 1.4, 2.6, 0.4, 1.8, 3, 1][i] ?? 0)
  return { ...STAND, hip: [-0.6, 0.6], lean: 0.6, handF: [4.6, 8.4], handN: [12 + w, 6.4 + (up ? 2.4 : (i % 2) * 0.7)], footN: [-4.2, 0, 0], footF: [3.6, 0, 0], head: up ? [0.8, -0.5] : [0.6, 0.9], face: up ? (i === 8 ? 'talk' : 'calm') : 'focus', beat: i }
}

/** Señala con el brazo estirado y la otra mano en la cadera. */
function point(i: number): Pose {
  const n = i % 4 === 1 ? 1.2 : i % 4 === 2 ? 0.5 : 0
  return { ...STAND, hip: [-0.8, 0.6], lean: 1, handF: [18.6, -3 + n], handN: [-3.4, 12.6], footN: [-5, 0, 0], footF: [4.6, 0, 0], sink: BREATH[i] ?? 0, head: [i < 5 ? 0.8 : 0.2, 0], face: i % 2 === 0 ? 'talk' : i > 5 ? 'happy' : 'calm', beat: i }
}

/** Rodilla en tierra buscando el encuadre: ajusta, contiene la respiración y dispara. */
function snap(i: number): Pose {
  const dy = i < 3 ? [0.8, 0.4, 0][i] ?? 0 : i === 4 ? -0.7 : 0
  return { ...KNEEL, hip: [-1.4, 10], lean: 3.4, ...toEyes(0.4, dy), handF: [7.4, -6 + dy], sink: i > 5 ? 0.6 : 0, beat: i }
}

/** En cuclillas con la lupa sobre el terreno. */
function inspect(i: number): Pose {
  const s = [0, 1, 2, 2.6, 2.6, 1.6, 0.6, 0][i] ?? 0
  return { ...STAND, hip: [-3, 13], lean: 7.4, sink: 1, footN: [-5.6, 0, 0.42], footF: [5, 0, 0], handN: [11.4 + s, 11.6], handF: [9, 14], head: [0.8 + s * 0.2, 0.8], face: i === 6 ? 'blink' : i === 4 ? 'happy' : 'focus', beat: i }
}

/** Rodilla en tierra: apoya el fonendo, escucha, lo cambia de sitio y le hace una caricia. */
function exam(i: number): Pose {
  const near = [0, 1.6, 2.4, 2.4, 3, 1.4, 2.6, 1][i] ?? 0
  const down = [0, 0.6, 1.6, 1.6, -1.4, -0.4, -2.6, -1.4][i] ?? 0
  return { ...STAND, hip: [-2.4, 11.4], lean: 5, sink: 0.7, footN: [-11.4, 0, 0.8], footF: [6.4, 0, 0], handN: [11.4 + near, 9.4 + down], handF: [9.4, 13.4], head: [0.9, i > 1 && i < 5 ? 1.2 : 0.5], face: i === 3 ? 'blink' : i > 4 ? 'happy' : 'focus', beat: i }
}

/** Un trago de la cantimplora. */
function drink(i: number): Pose {
  const u = [0, 0.35, 0.8, 1, 1, 1, 1, 0.7, 0.25, 0][i] ?? 0
  return { ...STAND, hip: [-0.4, 0.4], lean: 0.4 - u * 1.2, handN: [3 + u * 9.2, 13 - u * 20.6], handF: [2.6, 18.6], head: [-u * 1.1, -u * 0.3], face: u > 0.9 ? 'blink' : i > 7 ? 'happy' : 'calm', beat: i }
}

/** Ráfaga encima: encogido, con los brazos por delante de la cara. */
function brace(i: number): Pose {
  const s = i % 2 ? 0.8 : 0
  return { ...STAND, hip: [-2 - s, 7], lean: 1.4, sink: 2, footN: [-9, 0, 0], footF: [7, 0, 0], handN: [13, -6 + s], handF: [6.4, -9 + s], head: [-0.6, 1.4], face: 'blink', beat: i }
}

/** Levanta una caja del suelo con las piernas, no con la espalda. */
const LIFT: readonly (readonly number[])[] = [
  [0, 0, 1, 2, 4, 18],
  [0.3, -2, 12.6, 8, 11, 15.6],
  [0.5, -1.6, 11, 6, 11.6, 14.6],
  [0.86, 0, 1.4, -1.2, 11.5, 12.6],
]
function lift(i: number, n: number): Pose {
  const [hx = 0, hy = 0, lean = 0, x = 0, y = 0] = cycle(LIFT, Math.min(0.86, (i / (n - 1)) * 0.86))
  return { ...STAND, hip: [hx, hy], lean, footN: [-5.6, 0, hy > 8 ? 0.3 : 0], footF: [4.4, 0, 0], handN: [x, y], handF: [x - 1, y - 2], face: i > 5 ? 'calm' : 'focus', beat: i }
}

/** Sube la caja al vehículo, la empuja y se sacude las manos. */
const STOW: readonly (readonly number[])[] = [
  [0, 0, 1.6, -1.2, 11.5, 12.6],
  [0.36, 0.4, 0, 1.6, 14.6, -1],
  [0.56, 1.4, 0, 4, 18, -2],
  [0.72, 0, 0.6, 1, 11, 9],
  [0.9, 0, 0.3, 0.4, 9.4, 8],
]
function stow(i: number, n: number): Pose {
  const [hx = 0, hy = 0, lean = 0, x = 0, y = 0] = cycle(STOW, Math.min(0.9, (i / (n - 1)) * 0.9))
  const clap = i === n - 1 ? 2 : 0
  return { ...STAND, hip: [hx, hy], lean, footN: [-5, 0, i > 2 && i < 5 ? 0.35 : 0], footF: [4.4, 0, 0], handN: [x + clap, y], handF: [x - 6 - clap, y - 1], face: i > 5 ? 'happy' : 'focus', beat: i }
}

/** En guardia con su instrumento: 0 y 1 apuntan, 2 dispara y 3 se recupera. */
function aim(id: SpecialistId, i: number): Pose {
  const kick = i === 2 ? 2 : i === 3 ? 1 : 0
  const s = i === 1 ? 0.6 : 0
  const base: Pose = { ...STAND, hip: [-1 - kick * 0.4, 2.2], lean: 1.8 - kick * 0.8, sink: s, footN: [-8, 0, 0], footF: [7, 0, 0], face: 'focus', beat: i }
  switch (id) {
    case 'tracker':
    case 'paleontologist':
      return { ...base, handN: [9 - kick, 2.4], handF: [10 - kick, 2.6] }
    case 'photographer':
      return { ...base, ...toEyes(0.4 - kick * 0.5) }
    case 'vet':
    case 'ranger':
      return { ...base, handN: [16.5 - kick * 1.4, -1 - kick * 1.3], handF: id === 'vet' ? [9.4 - kick, 0.6 - kick] : [3, 12] }
    case 'engineer':
      return { ...base, handN: [17.5 - kick * 1.6, 0], handF: [5, 6 - kick] }
  }
}

/** Salto de alegría: se encoge, despega con los brazos arriba y amortigua. */
function cheer(id: SpecialistId, i: number): Pose {
  const up = [0, 0, 0.55, 0.95, 1, 0.7, 0.1, 0][i] ?? 0
  const squat = [1.4, 3.6, 0, 0, 0, 0, 2.8, 1.6][i] ?? 0
  const arms = [0.35, 0.1, 0.8, 1, 1, 1, 0.8, 0.5][i] ?? 1
  const w = i % 2 === 0 ? 0 : 1.4
  const both = id === 'photographer' || id === 'ranger' || id === 'engineer'
  return {
    ...STAND,
    hip: [0, squat - up * 6],
    footN: [-4.4, up * 4.4, up * 0.7],
    footF: [3.6, up * 3.4, up * 0.45],
    handN: both ? [-3 - arms * 4 - w, 12 - arms * 28] : [-4.5, 11],
    handF: [6 + arms * 2 + w, 11 - arms * 27.4],
    face: 'happy',
    beat: i,
  }
}

// ---------------------------------------------------------------- más tareas de campo

/** Criba: sacude, sacude… y se para a mirar qué ha quedado. */
function sift(i: number): Pose {
  const s = i < 6 ? (i % 2 ? 1.9 : -1.9) : 0
  const look = i >= 6
  return { ...STAND, hip: [-0.8 + s * 0.2, 2.8], lean: look ? 5.4 : 3.8, handN: [12 + s, look ? 7.4 : 9.6], handF: [8.6 + s, look ? 6 : 8], footN: [-6, 0, 0], footF: [5.4, 0, 0], head: [0.8, look ? 1 : 0.6], face: i === 8 ? 'happy' : i === 9 ? 'blink' : 'focus', beat: i }
}

/** Avanza a pasitos barriendo el suelo con el detector. */
function detect(i: number, n: number): Pose {
  const f = i / n
  const s = Math.sin(f * Math.PI * 2)
  return { ...STAND, hip: [0, 1.5 + Math.cos(f * Math.PI * 4) * 0.5], lean: 2.8, footN: step(f, -1.4, 2, 22), footF: step(f + 0.5, 1.4, 2, 22), handF: [9.4 + s * 1.6, 11.4], handN: [2.6 - s * 0.8, 17.4], head: [0.9, 0.7], face: Math.abs(s) > 0.9 ? 'happy' : 'focus', beat: i }
}

/** Se acerca agachado para no espantar a nadie. */
function sneak(i: number, n: number): Pose {
  const f = i / n
  const a = Math.cos(f * Math.PI * 2)
  return { ...STAND, hip: [-1.6, 9.4 + Math.cos((f - 0.04) * Math.PI * 4) * 0.8], lean: 8.4, sink: 0.6, footN: step(f, -2, 3.4, 24), footF: step(f + 0.5, 3, 3.4, 24), handN: [8.6 - a * 2, 10.4], handF: [11.4 + a * 2, 7.4], head: [1, -0.8], face: i === 9 ? 'blink' : 'focus', beat: i }
}

/** En cuclillas tras los helechos: cada cual con lo suyo, sin levantar la cabeza más de lo justo. */
function lurk(id: SpecialistId, i: number): Pose {
  const breath = BREATH[i % 8] ?? 0
  const low: Pose = { ...STAND, hip: [-2.6, 12.4], lean: 5.4, sink: 0.6 + breath * 0.6, footN: [-6.4, 0, 0.5], footF: [5.2, 0, 0], face: i === 7 ? 'blink' : 'focus', beat: i }
  const look = [0, 0, 0.6, 1, 1, 1, 0.6, 0, 0, 0][i] ?? 0
  switch (id) {
    // Prismáticos y cámara, pegados a los ojos.
    case 'tracker': return { ...low, ...toEyes(look), head: [look, 0] }
    case 'photographer': return { ...low, ...toEyes(0.4, i === 5 ? -0.7 : 0), handF: [7.4, -6 + (i === 5 ? -0.7 : 0)], lean: 4 }
    // Toma notas, da el parte por señas o sujeta la rama que tapa a los demás.
    case 'vet': return { ...low, handN: [9.6 + (i % 2) * 1.4, 9 - (i % 3) * 0.5], handF: [8, 11.4], head: [0.8, i > 1 && i < 6 ? 0.9 : -0.2] }
    case 'paleontologist': return { ...low, handN: [6 + look * 1.6, 12.6], handF: [11.4, 8.6 - look * 1.4], head: [0.8 + look * 0.4, -0.3] }
    case 'ranger': return { ...low, handN: [8.8, 12], handF: [12.6 + look * 3, 3.6 - look * 4], head: [0.6, -0.4], face: i === 4 ? 'talk' : low.face }
    case 'engineer': return { ...low, handN: [7, 12.6 + look], handF: [10.4, 11.4], head: [0.9, look * 0.6] }
  }
}

/** Hecho un ovillo, sin respirar: la cabeza entre los hombros y las manos pegadas al suelo. */
/** Sale despedido, cae sentado con las manos atrás, sacude la cabeza y se levanta apoyándose. */
function fall(i: number): Pose {
  const [hx, hy, lean, sink, n, f, hn, hf, tilt, face] = FALL[Math.min(FALL.length - 1, i)] ?? FALL[0]
  return { ...STAND, hip: [hx, hy], lean, sink, footN: n, footF: f, handN: hn, handF: hf, head: [tilt, 0.4], face, beat: i }
}
type Fallen = readonly [number, number, number, number, readonly [number, number, number], readonly [number, number, number], Pt, Pt, number, Pose['face']]
const FALL: readonly [Fallen, ...Fallen[]] = [
  // Recibe el golpe y pierde pie.
  [-1, 1.4, -4, 0, [2, 0, -0.2], [7, 1.6, -0.3], [9, 11], [12, 8], -0.8, 'talk'],
  [-4, 3.6, -8, 0.6, [6, 3.4, -0.5], [11.6, 6.6, -0.6], [12, 5], [14, 1], -1.4, 'talk'],
  [-7, 12, -10, 2, [9.6, 5, -0.7], [14.6, 9.4, -0.8], [6, 14], [13, 3], -1.4, 'blink'],
  // En el suelo, con el rebote.
  [-9, 21.8, -9, 4, [13, 1.4, -0.7], [16, 4.4, -0.8], [-7, 13.6], [-9, 13], -0.6, 'blink'],
  [-9.6, 20.6, -7, 3, [13, 0.4, -0.6], [16.4, 1.8, -0.7], [-7.4, 14], [-8.6, 13], 0.4, 'blink'],
  [-9.6, 22, -6, 3.4, [13, 0, -0.5], [16.4, 0, -0.6], [-7, 13.4], [-8, 12.6], 0.6, 'blink'],
  // Se sacude, mareado.
  [-9.6, 22, -5, 3, [13, 0, -0.5], [16, 0, -0.6], [-6.6, 13.6], [6.6, -1], -1.2, 'blink'],
  [-9.6, 22, -4, 2.6, [13, 0, -0.5], [15.6, 0, -0.5], [-6.6, 13.8], [7, -2], 1.2, 'blink'],
  [-9.4, 22, -3, 2.4, [12, 0, -0.4], [15, 0, -0.4], [-6.4, 14], [6.8, -1.4], -0.8, 'calm'],
  [-9, 21.8, -1.4, 2, [9.6, 0, -0.2], [13, 0, -0.3], [-6, 14.4], [8, 9], 0.4, 'calm'],
  // Recoge una pierna, apoya la mano y empuja.
  [-7, 20, 3, 1.6, [2.4, 0, 0], [9, 0, 0], [-3, 16.8], [9, 13], 0.8, 'focus'],
  [-4.4, 16.4, 8, 1.4, [-5, 0, 0.5], [6.6, 0, 0], [6, 17.4], [8.4, 13], 0.8, 'focus'],
  [-2.6, 11.4, 8.4, 1, [-6, 0, 0.5], [5.4, 0, 0], [9, 15.4], [7, 15], 0.6, 'focus'],
  [-1.6, 6.4, 6, 0.8, [-5, 0, 0.3], [4.4, 0, 0], [7.6, 16.4], [5.6, 16.4], 0.4, 'focus'],
  // Ya de pie, se sacude el polvo.
  [-0.8, 2.4, 3, 0.6, [-4, 0, 0], [3.4, 0, 0], [3.6, 17], [5, 14.6], 0.6, 'focus'],
  [-0.2, 0.8, 1, 0.2, [-3.4, 0, 0], [2.6, 0, 0], [1, 18.4], [3.4, 17.4], 0.2, 'calm'],
]

/** Cojea: sobre la pierna mala pasa deprisa y el cuerpo se vence; la mano, en el muslo. */
function limp(i: number, n: number): Pose {
  const f = i / n
  const a = Math.cos(f * Math.PI * 2)
  // Con el peso en la pierna cercana, se hunde.
  const sag = Math.max(0, Math.cos((f - 0.3) * Math.PI * 2)) ** 1.6
  const near = step(f, -2, 1.6, 40)
  const far = step(f + 0.5, 1, 3.2, 40)
  return {
    ...STAND,
    hip: [-0.6 + sag * 1.2, 1.6 + sag * 2.6],
    lean: 3.4 + sag * 1.8,
    sink: 0.4 + sag * 0.5,
    head: [0.4, sag * 0.8],
    twist: -a * 0.7,
    footN: near,
    footF: far,
    handN: [4.6 + near[0] * 0.16, 17.4],
    handF: [2 + a * 5, 17.6 - Math.abs(a)],
    face: sag > 0.7 ? 'blink' : 'focus',
    beat: i,
  }
}

/** Un salto: se estira de puntillas, sube, encoge las piernas, busca el suelo, dobla las rodillas y se endereza. */
function jump(i: number): Pose {
  const [hx, hy, lean, sink, n, f, hn, hf, face] = JUMP[Math.min(JUMP.length - 1, i)] ?? JUMP[0]
  return { ...STAND, hip: [hx, hy], lean, sink, footN: n, footF: f, handN: hn, handF: hf, head: [0.6, i < 3 ? -0.6 : 0.4], face, beat: i }
}
type Leap = readonly [number, number, number, number, readonly [number, number, number], readonly [number, number, number], Pt, Pt, Pose['face']]
const JUMP: readonly [Leap, ...Leap[]] = [
  [0.4, -0.6, 1.8, 0, [-5, 0.6, 0.6], [1.4, 0.4, 0.5], [5, 6], [8.6, -1], 'focus'],
  [0.6, -0.4, 2.2, 0, [-7.4, 3, 0.8], [3, 3.4, 0.2], [6.6, 2.4], [10.4, -5], 'happy'],
  [0, 1, 3.2, 0.2, [-5.8, 7.2, 0.5], [5.8, 8.2, -0.1], [7.6, 6.6], [11.6, 0.6], 'happy'],
  [-0.4, 0.2, 1.8, 0, [-3, 2, 0.1], [5.4, 2.6, -0.25], [-5.4, 11.6], [10.6, 7.6], 'focus'],
  [-2.2, 10.2, 7.2, 1.2, [-5.6, 0, 0.3], [5.2, 0, 0], [-3, 17], [11, 14.2], 'blink'],
  [-1, 4.6, 3.8, 0.4, [-4.4, 0, 0.1], [4, 0, 0], [0.6, 18], [6.4, 16.6], 'calm'],
]

function duck(i: number): Pose {
  const eye = i === 2
  return { ...STAND, hip: [-4, 16.4], lean: 11.4, sink: 2.4 + (i > 2 ? 0.4 : 0), footN: [-7.4, 0, 0.7], footF: [4.4, 0, 0.1], handN: [9.4, 15.6], handF: [12, 14.8], head: [1.4, -0.6], face: eye ? 'blink' : 'focus', beat: i }
}

/** Estudia el plano, levanta la vista y busca la referencia. */
function map(i: number): Pose {
  const up = i >= 7 && i < 9
  return { ...STAND, hip: [-0.6, 0.5], lean: up ? 0.2 : 1.2, sink: BREATH[i % 8] ?? 0, handN: [9.6, up ? 7.4 : 5.8], handF: [17, up ? 6.6 : 5], footN: [-4.8, 0, 0], footF: [4.2, 0, 0], head: up ? [1.1, -0.9] : [0.7, 0.9], face: i === 7 ? 'talk' : i === 4 ? 'blink' : up ? 'calm' : 'focus', beat: i }
}

/** Moja la venda en el cubo y la alisa sobre el fósil. */
const PLASTER: readonly (readonly number[])[] = [
  [0, 9, 5, 13.4],
  [0.1, 10, 6.4, 16.4],
  [0.2, 9, 7, 11],
  [0.3, 9.4, 13, 10.4],
  [0.55, 10.4, 16, 11.4],
  [0.75, 10, 13.4, 10.6],
  [0.92, 9.4, 9, 11],
]
function plaster(i: number, n: number): Pose {
  const [lean = 9, x = 8, y = 12] = cycle(PLASTER, i / n)
  return { ...KNEEL, hip: [-0.8, 10.8], lean, sink: 1, handN: [x, y], handF: [Math.min(14, x + 3), y - 1.4], head: [0.8, 0.9], face: i === 11 ? 'happy' : i === 5 ? 'blink' : 'focus', beat: i }
}

/** En cuclillas: estira la cinta, la lee y la recoge. */
function measure(i: number): Pose {
  const s = [0, 0.8, 1.8, 2.8, 3.6, 4, 4, 4, 2, 0.8][i] ?? 0
  return { ...STAND, hip: [-3.4 + s * 0.3, 12.8], lean: 6.6 + s * 0.4, sink: 1, footN: [-6.4, 0, 0.42], footF: [5, 0, 0], handN: [9 + s, 13.6], handF: [6.6, 13.4], head: [0.8, i > 5 && i < 8 ? 1.1 : 0.5], face: i === 7 ? 'talk' : i === 8 ? 'blink' : 'focus', beat: i }
}

/** Charla: la primera mitad de la vuelta habla con las manos; la otra, escucha y asiente. Dos personas van a contratiempo. */
function chat(i: number): Pose {
  if (i < 6) {
    const g = [0, 2.4, 3.4, 1.4, 3.8, 1.6][i] ?? 0
    return { ...STAND, hip: [0.5, 0.4], lean: 0.8, sink: BREATH[i] ?? 0, handF: [8 + g, 8.4 - g * 1.7], handN: [3 + g * 0.6, 12.6 - g * 0.5], footN: [-4, 0, 0], footF: [3.6, 0, 0], head: [0.5, i % 3 === 1 ? 0.4 : 0], face: i % 2 === 0 ? 'talk' : 'calm', beat: i }
  }
  const nod = i === 8 || i === 10 ? 0.9 : 0
  return { ...STAND, hip: [-1, 0.6], lean: -0.4, sink: BREATH[i - 5] ?? 0, handN: [6.8, 10.4], handF: [2.6, 11.4], footN: [-3.6, 0, 0], footF: [4.2, 0, 0], head: [0.2, nod], face: i === 9 ? 'happy' : i === 11 ? 'blink' : 'calm', beat: i }
}

/** Se seca la frente y resopla con la otra mano en la cadera. */
function wipe(i: number): Pose {
  const u = [0, 0.6, 1, 1, 1, 1, 0.9, 0.4, 0, 0][i] ?? 0
  const across = [0, 0, -1.4, 0, 1.4, 2.8, 3.4, 2, 0, 0][i] ?? 0
  return { ...STAND, hip: [-0.8, 0.6], lean: -0.6 - u * 0.4, sink: i >= 8 ? 1.4 : 0, handN: [4 + u * 6.4 + across, 14 - u * 22.4], handF: [-1.6, 13], footN: [-4.4, 0, 0], footF: [4, 0, 0], head: [-u * 0.6, u * 0.4], face: u > 0.8 ? 'blink' : i === 8 ? 'talk' : i === 9 ? 'happy' : 'calm', beat: i }
}

/** Clava una estaca con banderín para marcar el sitio. */
const STAKE: readonly (readonly number[])[] = [
  [0, 9.4, 2.4, -0.4],
  [0.2, 3.4, -5, -1.5],
  [0.34, -1.6, -8, -2.2],
  [0.42, 9.4, 4, 0.02],
  [0.5, 9.6, 4.6, 0.08],
  [0.7, 9.6, 4.2, -0.02],
]
function stake(i: number, n: number): Pose {
  const [x = 9, y = 3, ang = 0] = cycle(STAKE, i / n)
  return { ...KNEEL, hip: [-1.4, 9.8], lean: 4.4, handN: [x, y], handF: [10.6, 13], tool: ang, head: [0.5, 0.5], face: i === 5 ? 'blink' : 'focus', beat: i }
}

/** Ofrece una rama, quieto y con el brazo bien estirado. */
function feed(i: number): Pose {
  const s = Math.sin((i / 8) * Math.PI * 2)
  return { ...STAND, hip: [0.4, 2.6], lean: 4.4, sink: BREATH[i] ?? 0, handF: [16.6, 4 + s * 0.9], handN: [5, 13], footN: [-7, 0, 0.2], footF: [6.4, 0, 0], head: [0.8, -0.2], face: i === 2 || i === 3 ? 'happy' : i === 6 ? 'blink' : 'calm', beat: i }
}

/** Sentado en una caja: anota, repasa y mira a lo lejos. */
function sit(i: number): Pose {
  const up = i >= 7
  const w = up ? 0 : ([0, 1.4, 2.6, 0.4, 1.8, 3, 1][i] ?? 0)
  return { ...STAND, hip: [-5, 13.4], lean: up ? -0.6 : 2, sink: up ? (i - 6) * 0.3 : 0.6, footN: [8.4, 0, 0], footF: [12, 0, 0], handN: up ? [8, 12] : [9.4 + w, 8.4], handF: [6, 10.6], head: up ? [0.8, -0.6] : [0.6, 0.9], face: up ? (i === 8 ? 'happy' : 'calm') : i === 3 ? 'blink' : 'focus', beat: i }
}

/** Levanta el cubo, lo vuelca despacio y lo sacude. */
function pour(i: number): Pose {
  const u = [0, 0.35, 0.75, 1, 1, 1, 1, 0.9, 0.5, 0.1][i] ?? 0
  return { ...STAND, hip: [-0.8, 2.4 - u * 0.8], lean: 1.6 + u * 2.4, handN: [9.4 + u * 1.6, 11 - u * 9], handF: [11 + u * 1.6, 9.6 - u * 10], tool: u * 1.35, footN: [-6.4, 0, 0], footF: [5.6, 0, 0], head: [0.6, 0.4], face: i === 9 ? 'blink' : i === 5 ? 'happy' : 'focus', beat: i }
}

/** «¡Por aquí!»: brazo en alto, llamando a los que vienen detrás. */
function wave(i: number): Pose {
  const u = [0.5, 1, 1, 1, 1, 1, 0.9, 0.35][i] ?? 1
  const s = [0, -3.4, 2.6, 5.4, -2.6, 4.6, 2, 0][i] ?? 0
  return { ...STAND, hip: [-0.6, 0.3], lean: -0.6 * u, sink: 0, handN: [2 + u * 3 + s, 16 - u * 32 + Math.abs(s) * 0.5], handF: [0.4, 13.6], footN: [-4.2, 0, 0], footF: [3.8, 0, 0], head: [-0.4, -0.5 * u], face: i === 7 ? 'blink' : i % 3 === 1 ? 'talk' : 'happy', beat: i }
}

/** Se estira: brazos arriba de puntillas, se vence a un lado y al otro, y suelta el cuello con las manos en la cintura. */
function stretch(i: number): Pose {
  const up = [0, 0.45, 0.85, 1, 1, 1, 1, 1, 1, 1, 0.7, 0.25, 0, 0][i] ?? 0
  const side = [0, 0, 0, 0, 0, 0.6, 1, 0.5, -0.5, -1, -0.4, 0, 0, 0][i] ?? 0
  const toes = [0, 0, 0.6, 1, 0.9, 0.2, 0, 0, 0, 0, 0, 0, 0, 0][i] ?? 0
  const neck = i === 12 ? 1 : i === 13 ? -1 : 0
  const rest = i >= 11
  return {
    ...STAND,
    hip: [-side * 1.5, 0.2 - toes * 1.6],
    lean: side * 4.2 - up * 0.4,
    sink: Math.abs(side) * 0.8,
    footN: [-4, toes * 1.3, toes * 0.5],
    footF: [3.4, toes * 1.3, toes * 0.5],
    // Las dos manos juntas por encima de la cabeza; al final, a la cintura.
    handN: rest ? [-3.4 + neck * 0.4, 12.4] : [-1.5 + up * 6.4 + side * 3.4, 19 - up * 39 + Math.abs(side) * 2.4],
    handF: rest ? [4.6 + neck * 0.4, 12] : [2.6 + up * 0.2 + side * 3.4, 18.6 - up * 38.8 + Math.abs(side) * 2.6],
    head: [side * 1.6 + neck * 1.3, up > 0.8 ? -0.4 : neck === 0 ? 0 : 0.7],
    face: up > 0.9 ? 'blink' : i >= 12 ? 'happy' : 'calm',
    beat: i,
  }
}

/** «¡Bien!»: pulgar arriba y una sonrisa. */
function thumbs(i: number): Pose {
  const u = [0.3, 0.8, 1, 0.92, 1, 0.5][i] ?? 1
  return { ...STAND, hip: [-0.4, 0.3], lean: 0.4 - u * 0.6, handN: [3 + u * 12, 15 - u * 13], handF: [0.6, 14], footN: [-3.8, 0, 0], footF: [3.4, 0, 0], head: [0.4, i === 3 ? 0.8 : 0], face: i === 3 ? 'blink' : 'happy', beat: i }
}

/** Media vuelta sobre un pie: se asienta, pasa de cara y termina de girar apoyando el otro. */
function turn(id: SpecialistId, i: number, load: boolean): Pose {
  const k = i === 1 ? 1 : 0.5
  // Lo que lleva en la mano cambia de lado por delante del cuerpo.
  const swap = id === 'vet' || id === 'paleontologist' || id === 'engineer'
  const hands: { handN: Pt; handF: Pt } = load
    ? i === 1 ? { handN: [1.4, 12.4], handF: [-1.4, 12] } : { handN: [7.6, 12.6], handF: [5.6, 11] }
    : i === 1 ? (swap ? { handN: [5.4, 14.6], handF: [-4.6, 13.6] } : { handN: [-0.6, 19], handF: [0.6, 19] }) : { handN: [1.2, 17.8], handF: [-1, 18] }
  return {
    ...STAND, ...hands,
    hip: [i === 0 ? 0.6 : 0, i === 1 ? 0.5 : 1.3],
    sink: i === 1 ? 0 : 0.5,
    lean: load ? -0.6 * (1 - k) : 0.5 * (1 - k),
    footN: i === 0 ? [-3, 0, 0.36] : [-3.6, 0, 0],
    footF: i === 1 ? [3.4, 0.8, 0.2] : i === 2 ? [3.2, 0, 0.3] : [3, 0, 0],
    face: load ? 'focus' : 'calm',
    beat: 0,
    turn: k,
  }
}

/**
 * Colgado del ala delta: el cuerpo recto, los pies juntos y las dos manos por delante, en la barra. Se dibuja de pie y
 * quien lo pinta lo tumba en el aire.
 */
function glide(i: number, n: number): Pose {
  const s = Math.sin((i / n) * Math.PI * 2)
  return { ...STAND, lean: -1.4, head: [-2.6, 0.4], footN: [-5 + s * 0.6, 1.4, 0.95], footF: [-3.4 - s * 0.6, 1, 0.95], handN: [14.6, -4 + s * 0.4], handF: [13.8, -5 + s * 0.4], face: i === n - 1 ? 'blink' : 'happy', beat: i }
}

/** Colgado del cable: las dos manos en la polea, recostado en el arnés y las piernas encogidas, que se balancean. */
function hang(i: number, n: number): Pose {
  const s = Math.sin((i / n) * Math.PI * 2)
  const c = Math.cos((i / n) * Math.PI * 2)
  return {
    ...STAND,
    lean: -4.6 - s * 0.5,
    footN: [6.6 + s * 2, 6.4 + s * 0.9, -0.3],
    footF: [11 + c * 1.4, 10.6 + c * 0.8, -0.42],
    handN: [13.4 + s * 0.5, -15.6],
    handF: [15.6 + s * 0.5, -15.2],
    head: [-0.6 + s * 0.3, -0.4],
    face: i === n - 1 ? 'blink' : i < 5 ? 'happy' : 'calm',
    beat: i,
  }
}

/** Lo que hace quien conduce mientras tanto: mirar al frente, pestañear, sonreír y comentar algo. */
const AT_WHEEL: readonly Face[] = ['calm', 'blink', 'happy', 'talk']
/** Alcance de las manos al volante del todoterreno y a los mandos del submarino o del helicóptero. */
export const GRIP = { drive: [14.6, -1], pilot: [11.6, 11] } as const

/** (L5·69) Al volante, corrigiendo el rumbo. */
function drive(i: number): Pose {
  const s = [0, 0.7, 0, -0.7][i] ?? 0
  return { ...STAND, hip: [0, -0.6], lean: 0.6, head: [i === 3 ? 0.6 : 0, 0], footN: [0, 0, 0], footF: [4, 0, 0], handN: [GRIP.drive[0], GRIP.drive[1] + s], handF: [GRIP.drive[0] - 1, GRIP.drive[1] - 1 - s], face: AT_WHEEL[i] ?? 'calm', beat: i }
}

/** (L5·69) A los mandos, con los pies en los pedales: bajo el vidrio se le ve entero. */
function pilot(i: number): Pose {
  const s = [0, 0.5, 1, 0.5][i] ?? 0
  return { ...STAND, hip: [0, -0.6], lean: 0.6, head: [i === 3 ? 0.6 : 0, 0], footN: [9.8, 15, 0], footF: [14, 17, 0], handN: [GRIP.pilot[0] + s, GRIP.pilot[1] - s * 0.6], handF: [GRIP.pilot[0] - 1, GRIP.pilot[1] - 1], face: AT_WHEEL[i] ?? 'calm', beat: i }
}

export function poseOf(id: SpecialistId, move: Move, i: number): Pose {
  const n = MOVES[move].n
  switch (move) {
    case 'walk': return walk(id, i, n)
    case 'hike': return walk(id, i, n, true)
    case 'wave': return wave(i)
    case 'run': return run(id, i, n)
    case 'carry': return carry(i, n)
    case 'work': return work(id, i)
    case 'dig': return dig(i, n)
    case 'hew': return hew(i, n)
    case 'push': return push(i, n)
    case 'light': return light(i)
    case 'shovel': return shovel(i, n)
    case 'brush': return brush(i)
    case 'note': return note(i)
    case 'point': return point(i)
    case 'snap': return snap(i)
    case 'inspect': return inspect(i)
    case 'exam': return exam(i)
    case 'drink': return drink(i)
    case 'brace': return brace(i)
    case 'lift': return lift(i, n)
    case 'stow': return stow(i, n)
    case 'aim': return aim(id, i)
    case 'sift': return sift(i)
    case 'detect': return detect(i, n)
    case 'sneak': return sneak(i, n)
    case 'lurk': return lurk(id, i)
    case 'duck': return duck(i)
    case 'fall': return fall(i)
    case 'limp': return limp(i, n)
    case 'jump': return jump(i)
    case 'map': return map(i)
    case 'plaster': return plaster(i, n)
    case 'measure': return measure(i)
    case 'chat': return chat(i)
    case 'wipe': return wipe(i)
    case 'stake': return stake(i, n)
    case 'feed': return feed(i)
    case 'sit': return sit(i)
    case 'pour': return pour(i)
    case 'thumbs': return thumbs(i)
    case 'stretch': return stretch(i)
    case 'turn': case 'haul': return turn(id, i, move === 'haul')
    case 'cheer': return cheer(id, i)
    case 'emote1': case 'emote2': case 'emote3': return emotePose(id, i, emoteRank(move))
    case 'glide': return glide(i, n)
    case 'hang': return hang(i, n)
    case 'drive': return drive(i)
    case 'pilot': return pilot(i)
    case 'ride':
      // Sentado en un vehículo: mira el paisaje con las manos en el regazo.
      return { ...STAND, handN: [7, 14], handF: [8, 13.6], sink: BREATH[i * 2] ?? 0, head: [[0, 0, 1, 1][i] ?? 0, 0], face: i === 3 ? 'happy' : i === 1 ? 'blink' : 'calm', beat: i }
    default: return idle(i)
  }
}

/** Fotograma del paso, el trote o la carga para `px` recorridos. */
export function strideFrame(px: number, move: Move = 'walk'): number {
  const { n, stride = STRIDE } = MOVES[move]
  return ((Math.floor((px / stride) * n) % n) + n) % n
}

/** Fotograma de una animación: por lo andado, por el reloj o repartido en lo que dura la tarea (`span`). */
export function moveFrame(move: Move, clock: number, span: number, walked: number): number {
  const m = MOVES[move]
  if (m.stride !== undefined) return strideFrame(walked, move)
  if (m.once) return Math.min(m.n - 1, Math.floor((clock / Math.max(0.1, span)) * m.n))
  const u = (clock / m.secs) % 1
  const ends = ENDS[move]
  for (let i = 0; i < m.n; i++) if (u < (ends[i] ?? 1)) return i
  return m.n - 1
}
