import type { SpecialistId } from '../../game/SpecialistSystem'
import type { AnimRow } from '../sprites/sheet'
import type { Pose, Pt } from './Figure'

/** Animaciones de los especialistas: qué hace el cuerpo en cada fotograma. */
export type Move = 'idle' | 'walk' | 'work' | 'aim' | 'cheer' | 'ride'
export const MOVES: readonly AnimRow[] = [
  { name: 'idle', count: 8 },
  { name: 'walk', count: 8 },
  { name: 'work', count: 8 },
  { name: 'aim', count: 4 },
  { name: 'cheer', count: 4 },
  { name: 'ride', count: 4 },
]
/** Px que recorre una vuelta completa del paso (dos zancadas): el pie no patina si el fotograma sale de la distancia. */
export const STRIDE = 34

/** Boca del instrumento en guardia, respecto del centro del cuerpo y del suelo: de ahí sale cada disparo. */
export const MUZZLE: Readonly<Record<SpecialistId, Pt>> = { tracker: [28, -43], vet: [25, -43], photographer: [18, -57], paleontologist: [21, -41], ranger: [22, -45], engineer: [19, -41] }

type Foot = readonly [number, number, number]

const STAND: Pose = { hip: [0, 0], lean: 0, sink: 0, head: [0, 0], footN: [-3.4, 0, 0], footF: [2.6, 0, 0], handN: [-1.5, 19], handF: [2.6, 18.6], face: 'calm', beat: 0 }

/** Pie en la fase `f` (0–1) del paso: apoyado el 60 % del tiempo, en el aire el resto. */
function step(f: number, off: number): Foot {
  const t = ((f % 1) + 1) % 1
  const reach = STRIDE * 0.3
  if (t < 0.6) {
    const k = t / 0.6
    return [off + reach * (1 - 2 * k), 0, k < 0.12 ? -0.3 : k > 0.78 ? (k - 0.78) * 2.6 : 0]
  }
  const k = (t - 0.6) / 0.4
  const e = k * k * (3 - 2 * k)
  return [off + reach * (2 * e - 1), Math.sin(Math.PI * k) * 3.4, 0.72 * (1 - k) - 0.3 * k]
}

function walk(i: number, load: boolean): Pose {
  const f = i / 8
  const a = Math.cos(f * Math.PI * 2)
  const swing = load ? 3 : 7
  return {
    ...STAND,
    hip: [0, 0.6 + Math.cos(f * Math.PI * 4) * 0.7],
    lean: 1.4,
    footN: step(f, -1.6),
    footF: step(f + 0.5, 1),
    handN: [0.6 - a * swing, 18.4 - Math.abs(a) * 0.8],
    handF: [1.6 + a * swing, 18 - Math.abs(a) * 0.8],
    beat: i,
  }
}

const BREATH = [0, 0, 0.5, 1, 1, 1, 0.5, 0] as const

function idle(i: number): Pose {
  const s = BREATH[i] ?? 0
  return { ...STAND, sink: s, face: i === 5 ? 'blink' : 'calm', head: [i > 5 ? 0.6 : 0, 0], beat: i }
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

function cheer(id: SpecialistId, i: number): Pose {
  const up = i === 1 || i === 2
  const w = i % 2 === 0 ? 0 : 1.6
  const both = id === 'photographer' || id === 'ranger' || id === 'engineer'
  return {
    ...STAND,
    hip: [0, up ? -3.6 : 0.6],
    footN: [-4.4, up ? 1.6 : 0, up ? 0.35 : 0],
    footF: [3.6, up ? 1.6 : 0, up ? 0.35 : 0],
    handN: both ? [-7 - w, -16] : [-4.5, 11],
    handF: [8 + w, -16.4],
    face: 'happy',
    beat: i,
  }
}

export function poseOf(id: SpecialistId, move: string, i: number, load: boolean): Pose {
  switch (move) {
    case 'walk':
      return walk(i, load)
    case 'work':
      return work(id, i)
    case 'aim':
      return aim(id, i)
    case 'cheer':
      return cheer(id, i)
    case 'ride':
      // Sentado en un vehículo: mira el paisaje con las manos en el regazo.
      return { ...STAND, handN: [7, 14], handF: [8, 13.6], sink: BREATH[i * 2] ?? 0, head: [[0, 0, 1, 1][i] ?? 0, 0], face: i === 3 ? 'happy' : i === 1 ? 'blink' : 'calm', beat: i }
    default:
      return idle(i)
  }
}

/** Fotograma del paso para `px` recorridos (con signo: hacia atrás también encaja). */
export function strideFrame(px: number): number {
  return ((Math.floor((px / STRIDE) * 8) % 8) + 8) % 8
}
