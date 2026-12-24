import type { CrewMove } from '../../game/world/CrewStage'
import type { SpecialistId } from '../../game/SpecialistSystem'
import type { Pose, Pt } from './Figure'

/** Animaciones de los especialistas: qué hace el cuerpo en cada fotograma. */
export type Move = CrewMove | 'ride'

/** Fotogramas y ritmo (por segundo) de cada una. `once`: se hace una vez, repartida en lo que dure la tarea. */
interface MoveSpec {
  readonly n: number
  readonly fps: number
  readonly once?: true
}
export const MOVES: Readonly<Record<Move, MoveSpec>> = {
  idle: { n: 8, fps: 3 },
  walk: { n: 12, fps: 0 },
  run: { n: 10, fps: 0 },
  carry: { n: 12, fps: 0 },
  work: { n: 8, fps: 6 },
  dig: { n: 14, fps: 13 },
  shovel: { n: 14, fps: 11 },
  brush: { n: 8, fps: 9 },
  note: { n: 10, fps: 6 },
  point: { n: 8, fps: 4 },
  snap: { n: 8, fps: 5 },
  inspect: { n: 8, fps: 4 },
  drink: { n: 10, fps: 5 },
  brace: { n: 4, fps: 12 },
  lift: { n: 8, fps: 0, once: true },
  stow: { n: 8, fps: 0, once: true },
  aim: { n: 4, fps: 1.4 },
  cheer: { n: 8, fps: 10 },
  ride: { n: 4, fps: 1.2 },
}
/** Px que recorre una vuelta completa del paso (dos zancadas): el pie no patina si el fotograma sale de la distancia. */
export const STRIDE = 36
/** Lo mismo al trote: hay un instante en el que ningún pie toca el suelo. */
export const RUN_STRIDE = 66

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
function step(f: number, off: number, lift: number): Foot {
  const t = ((f % 1) + 1) % 1
  const reach = STRIDE * 0.3
  if (t < 0.6) {
    const k = t / 0.6
    return [off + reach * (1 - 2 * k), 0, k < 0.14 ? -0.34 * (1 - k / 0.14) : k > 0.7 ? Math.pow((k - 0.7) / 0.3, 1.4) * 0.78 : 0]
  }
  const k = (t - 0.6) / 0.4
  return [off + reach * (2 * smooth(k) - 1), Math.sin(Math.PI * Math.pow(k, 0.85)) * lift, 0.78 * (1 - k) - 0.34 * k]
}

function walk(id: SpecialistId, i: number, n: number): Pose {
  const g = GAIT[id]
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
    footN: step(f, -1.4, g.lift),
    footF: step(f + 0.5, 0.8, g.lift),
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
  const s = Math.sin((i / 8) * Math.PI * 4)
  return { ...KNEEL, hip: [-0.4, 11.4], lean: 7, sink: 1.4, handN: [12 + s * 3.4, 13.4 - Math.abs(s) * 0.8], handF: [8.6, 16], head: [0.8, 1], face: i === 7 ? 'blink' : 'focus', beat: i }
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

export function poseOf(id: SpecialistId, move: Move, i: number): Pose {
  const n = MOVES[move].n
  switch (move) {
    case 'walk': return walk(id, i, n)
    case 'run': return run(id, i, n)
    case 'carry': return carry(i, n)
    case 'work': return work(id, i)
    case 'dig': return dig(i, n)
    case 'shovel': return shovel(i, n)
    case 'brush': return brush(i)
    case 'note': return note(i)
    case 'point': return point(i)
    case 'snap': return snap(i)
    case 'inspect': return inspect(i)
    case 'drink': return drink(i)
    case 'brace': return brace(i)
    case 'lift': return lift(i, n)
    case 'stow': return stow(i, n)
    case 'aim': return aim(id, i)
    case 'cheer': return cheer(id, i)
    case 'ride':
      // Sentado en un vehículo: mira el paisaje con las manos en el regazo.
      return { ...STAND, handN: [7, 14], handF: [8, 13.6], sink: BREATH[i * 2] ?? 0, head: [[0, 0, 1, 1][i] ?? 0, 0], face: i === 3 ? 'happy' : i === 1 ? 'blink' : 'calm', beat: i }
    default: return idle(i)
  }
}

/** Fotograma del paso, el trote o la carga para `px` recorridos. */
export function strideFrame(px: number, move: Move = 'walk'): number {
  const n = MOVES[move].n
  return ((Math.floor((px / (move === 'run' ? RUN_STRIDE : STRIDE)) * n) % n) + n) % n
}

/** Fotograma de una animación: por lo andado, por el reloj o repartido en lo que dura la tarea (`span`). */
export function moveFrame(move: Move, clock: number, span: number, walked: number): number {
  const m = MOVES[move]
  if (move === 'walk' || move === 'run' || move === 'carry') return strideFrame(walked, move)
  if (m.once) return Math.min(m.n - 1, Math.floor((clock / Math.max(0.1, span)) * m.n))
  return Math.floor(clock * m.fps) % m.n
}
