import { COMMAND, CREW_STAGE as CS, FIELD_STATIONS, HERD_SCENE, HURT, JOURNEY, SIDE_FORK } from '../config'
import type { Command } from '../Command'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'
import { mulberry } from './AtlasSystem'
import { drop, Helm, spring, type HelmRoom } from './Helm'

/**
 * El equipo repartido por la escena. Nadie forma en fila ni corre detrás de cada estación: cada persona elige un sitio
 * (el yacimiento de ahora, uno de los que esperan, un buen ángulo para la foto, un trozo de terreno por explorar…), va
 * paseando, trabaja allí un buen rato, descansa y charla, y solo entonces se busca otro. El suelo avanza despacio, así
 * que quien se queda atrás se adelanta con calma. Es solo puesta en escena: lee dónde están los objetivos y no toca el
 * ritmo de la expedición. Usa su propio azar y no asigna nada por tick.
 */
export type CrewMove =
  | 'idle' | 'walk' | 'run' | 'carry' | 'work' | 'dig' | 'shovel' | 'brush' | 'note' | 'point' | 'snap' | 'inspect' | 'drink'
  | 'brace' | 'lift' | 'stow' | 'aim' | 'cheer'
  | 'sift' | 'detect' | 'map' | 'plaster' | 'measure' | 'chat' | 'wipe' | 'stake' | 'sneak' | 'feed' | 'sit' | 'pour' | 'thumbs'
  | 'hike' | 'wave' | 'stretch'
  // En la mina: picar por encima de la cabeza, empujar la vagoneta y colgar una antorcha.
  | 'hew' | 'push' | 'light'
  // En el cielo: colgado del ala delta, y del cable de un canopy.
  | 'glide' | 'hang'
  // Tras un depredador: observar agachado desde el puesto, y hecho un ovillo, sin respirar.
  | 'lurk' | 'duck'
  // Un animal los alcanza: rueda por el suelo y se levanta; y andar con una pierna tocada.
  | 'fall' | 'limp'
  // Con el jugador al mando: un salto.
  | 'jump'
/**
 * Qué pasa en la escena: estaciones de campo, de marcha hacia la siguiente, registrando la guarida, a la carrera (Fiebre),
 * reponiéndose, en guardia (la Arena y las emergencias), bajo el domo, agachados tras un depredador, de viaje en el
 * vehículo o de descanso en el Parque.
 */
export type CrewScenery = 'drive' | 'field' | 'march' | 'explore' | 'trail' | 'rest' | 'guard' | 'shelter' | 'stalk' | 'break'
/** ¿Van todos juntos, cada uno en su puesto? */
const formed = (k: CrewScenery): boolean => k === 'guard' || k === 'shelter' || k === 'stalk'

/** Lo que atrae al equipo: un yacimiento, un animal que observar o uno al que atender. */
export type SpotKind = 'dig' | 'animal' | 'patient'
/** Dónde se hace: en uno de esos sitios, tras una mata, en la tarima del mirador, en campo abierto, junto al vehículo, con alguien, en su puesto del grupo, de marcha o donde esté. */
type Place = SpotKind | 'cover' | 'deck' | 'field' | 'truck' | 'mate' | 'group' | 'march' | 'here'
type Side = 'any' | 'left' | 'right' | 'over'

interface Job {
  readonly move: CrewMove
  readonly place: Place
  readonly side: Side
  /** Px entre el borde del objetivo y la persona, de menos a más. */
  readonly near: readonly [number, number]
  /** Fondo: negativo, por detrás del objetivo. */
  readonly z: number
  /** s que dura, de menos a más. */
  readonly secs: readonly [number, number]
  /** Va cargado con una caja hasta el sitio. */
  readonly load: boolean
  /** Px/s que avanza mientras la hace. */
  readonly roam: number
  readonly look: 'target' | 'right' | 'left'
}

const job = (move: CrewMove, place: Place, a: number, b: number, o: Partial<Omit<Job, 'move' | 'place' | 'secs'>> = {}): Job =>
  ({ move, place, secs: [a, b], side: 'any', near: [14, 30], z: 2, load: false, roam: 0, look: place === 'field' || place === 'group' || place === 'cover' ? 'right' : 'target', ...o })

// ---------------------------------------------------------------- qué sabe hacer cada uno

const HERE = { z: 0 }
const wipe = job('wipe', 'here', 3.8, 4.4, HERE)
const drink = job('drink', 'here', 4.6, 5.2, HERE)
const chat = job('chat', 'mate', 9, 15)
const seat = (z: number): Job => job('sit', 'field', 13, 20, { z })
const survey = (z: number): Job => job('map', 'field', 10, 16, { z })
/** Del yacimiento al vehículo con una caja de muestras. */
const HAUL: readonly Job[] = [job('lift', 'dig', 1.5, 1.5, { side: 'left', near: [22, 44], z: 3 }), job('stow', 'truck', 2, 2, { load: true, look: 'left' })]
/** Con la cámara: se acerca agachado y luego dispara. */
const SNEAK_UP: readonly Job[] = [job('sneak', 'animal', 4, 6, { near: [70, 150], z: 4, roam: 9 }), job('snap', 'animal', 10, 15, { near: [34, 150], z: 4 })]

const DECK: Readonly<Record<SpecialistId, readonly Job[]>> = {
  paleontologist: [
    job('brush', 'dig', 13, 19, { side: 'over', z: 4 }), job('note', 'dig', 8, 12, { near: [16, 34] }), job('work', 'dig', 12, 17, { near: [10, 20], z: 1 }), wipe,
    job('plaster', 'dig', 15, 21, { side: 'left', near: [40, 70], z: 4 }), chat, job('measure', 'dig', 11, 15, { near: [22, 40], z: 3 }), job('inspect', 'field', 10, 15, { z: 2 }),
    job('dig', 'dig', 12, 17, { near: [16, 24], z: 1 }), drink, job('note', 'animal', 10, 14, { near: [50, 170], z: 4 }), seat(-4), job('feed', 'patient', 9, 13, { near: [22, 40], z: 3 }),
  ],
  ranger: [
    job('dig', 'dig', 13, 19, { near: [16, 26], z: 1 }), job('stake', 'field', 11, 15, { z: 3 }), job('shovel', 'dig', 12, 17, { near: [28, 48], z: 3 }), job('work', 'field', 8, 12, { z: -5 }),
    ...HAUL, survey(-5), job('pour', 'patient', 10, 14, { near: [30, 44], z: 3 }), job('shovel', 'patient', 11, 16, { near: [16, 30], z: 1 }), job('point', 'animal', 6, 9, { near: [60, 190], z: 3 }), drink, chat, job('inspect', 'field', 9, 13, { z: 1 }),
  ],
  engineer: [
    job('detect', 'field', 15, 22, { z: 4, roam: 8 }), job('sift', 'dig', 13, 18, { near: [34, 62], z: 4 }), job('work', 'field', 11, 15, { z: -5 }), job('shovel', 'dig', 11, 16, { near: [26, 44], z: -5 }),
    job('stake', 'field', 10, 14, { z: 3 }), job('work', 'patient', 11, 16, { near: [14, 28], z: 2 }), chat, job('measure', 'dig', 10, 14, { near: [20, 36], z: 3 }), job('note', 'field', 9, 13, { z: -4 }), job('pour', 'patient', 9, 13, { near: [30, 44], z: 3 }), seat(-4),
  ],
  vet: [
    job('note', 'animal', 11, 16, { near: [40, 160], z: 4 }), job('work', 'patient', 14, 20, { near: [10, 20], z: 2 }), job('brush', 'dig', 13, 18, { side: 'over', z: 4 }), chat, job('feed', 'animal', 12, 17, { near: [22, 60], z: 3 }),
    job('inspect', 'field', 10, 15, { z: 3 }), job('feed', 'patient', 10, 14, { near: [20, 36], z: 3 }), job('sift', 'dig', 12, 16, { near: [36, 60], z: -4 }), seat(3), job('note', 'dig', 9, 13, { near: [24, 60], z: -4 }), drink, job('pour', 'patient', 9, 13, { near: [28, 42], z: 3 }),
  ],
  photographer: [
    ...SNEAK_UP, job('snap', 'dig', 11, 16, { near: [40, 96], z: 4 }), job('work', 'field', 8, 12, { z: -5 }), chat, job('snap', 'patient', 9, 13, { near: [50, 100], z: 4 }), seat(3), job('work', 'animal', 9, 13, { near: [60, 180], z: 4 }),
    job('note', 'field', 8, 12, { z: 2 }), job('snap', 'dig', 10, 14, { near: [30, 80], z: -5 }), drink, survey(3),
  ],
  tracker: [
    job('work', 'field', 10, 15, { z: -5 }), job('inspect', 'field', 11, 16, { z: 2 }), job('sneak', 'animal', 4, 7, { near: [80, 170], z: 4, roam: 9 }), job('inspect', 'animal', 9, 13, { near: [50, 150], z: 4 }), job('dig', 'dig', 12, 17, { near: [16, 26], z: -4 }),
    survey(2), job('point', 'field', 6, 9, { z: -4 }), job('detect', 'field', 14, 20, { z: 3, roam: 8 }), chat, job('shovel', 'patient', 11, 15, { near: [16, 30], z: -4 }), job('stake', 'field', 10, 14, { z: 4 }), drink,
  ],
}

/**
 * Ante una manada: son animales salvajes, así que se va de mata en mata, agachados, y cada cual observa a su manera sin
 * levantar la voz. Nadie se planta al lado de un animal.
 */
const watch = (a: number, b: number): Job => job('lurk', 'cover', a, b)
const WILD: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [watch(11, 17), job('inspect', 'cover', 7, 10), watch(12, 18), job('sit', 'field', 11, 16, { z: 3 })],
  vet: [watch(13, 20), watch(11, 16), job('inspect', 'field', 8, 12, { z: 3 })],
  photographer: [job('snap', 'cover', 10, 15), watch(9, 13), job('snap', 'cover', 9, 14)],
  paleontologist: [watch(11, 17), job('inspect', 'field', 9, 13, { z: -4 }), watch(12, 18), job('sit', 'field', 11, 16, { z: -4 })],
  ranger: [watch(12, 19), job('inspect', 'cover', 7, 10), watch(11, 16)],
  engineer: [watch(11, 16), job('sit', 'field', 12, 17, { z: 3 }), watch(12, 18)],
}

/**
 * Ante una especie sociable: a la vista, sin prisa y a su lado. Le ofrecen comida, la miden, la dibujan, la fotografían de
 * cerca o se sientan a verla.
 */
const near = (move: CrewMove, a: number, b: number, gap: readonly [number, number], z: number): Job => job(move, 'animal', a, b, { near: gap, z })
const MEET: Readonly<Record<SpecialistId, readonly Job[]>> = {
  vet: [near('feed', 13, 19, [12, 24], 3), near('note', 9, 13, [26, 60], 4), near('feed', 12, 16, [14, 30], 2)],
  photographer: [near('snap', 10, 15, [48, 120], 4), job('sit', 'field', 9, 13, { z: 3 }), near('snap', 9, 14, [30, 90], -4)],
  paleontologist: [near('measure', 11, 15, [14, 34], -4), near('note', 10, 14, [34, 90], 4), job('sit', 'field', 11, 16, { z: 4 })],
  tracker: [job('sit', 'field', 12, 17, { z: 4 }), near('inspect', 9, 13, [40, 120], 3), near('point', 6, 9, [60, 150], -4)],
  ranger: [near('feed', 11, 15, [28, 56], -3), chat, near('point', 6, 9, [70, 170], 3), drink],
  engineer: [job('map', 'field', 10, 15, { z: -5 }), near('note', 9, 13, [60, 160], 4), chat],
}

/** Lo mismo, sin sitio libre a su lado: desde donde esté. */
const stay = (move: CrewMove, a: number, b: number): Job => job(move, 'here', a, b, { look: 'right' })
const GAZE: Readonly<Record<SpecialistId, readonly [Job, Job]>> = {
  vet: [stay('note', 7, 10), stay('wave', 2.4, 2.8)],
  photographer: [stay('snap', 8, 12), stay('snap', 6, 9)],
  paleontologist: [stay('note', 8, 12), stay('inspect', 6, 9)],
  tracker: [stay('point', 5, 7), stay('inspect', 7, 10)],
  ranger: [stay('wave', 2.4, 2.8), stay('point', 5, 8)],
  engineer: [stay('map', 7, 11), stay('note', 7, 10)],
}

/** Reponiéndose junto al vehículo. */
const REST: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [job('sit', 'group', 12, 16, { z: 3 }), job('drink', 'group', 4.6, 5, { z: 3 })],
  vet: [job('work', 'group', 9, 13, { near: [16, 16], z: 1, look: 'left' })],
  photographer: [job('sit', 'group', 12, 16, { z: -4 }), job('drink', 'group', 4.6, 5, { z: -4 })],
  paleontologist: [job('sit', 'group', 12, 16, { z: 3 }), job('wipe', 'group', 3.8, 4.2, { z: 3 })],
  ranger: [job('work', 'group', 8, 12, { z: -3, look: 'left' }), job('drink', 'group', 4.6, 5, { z: -3 })],
  engineer: [job('map', 'group', 9, 13, { z: 2 }), job('wipe', 'group', 3.8, 4.2, { z: 2 })],
}
/** De camino, sin nada a la vista. */
const TRAIL: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [job('work', 'group', 7, 11, { near: [26, 26], z: -3 }), job('point', 'group', 5, 7, { near: [22, 22], z: 1 })],
  vet: [job('note', 'group', 8, 12, { z: 3 })],
  photographer: [job('work', 'group', 6, 9, { z: -5 }), job('snap', 'group', 7, 10, { z: 3 })],
  paleontologist: [job('inspect', 'group', 7, 11, { z: 1 })],
  ranger: [job('map', 'group', 8, 12, { z: -4 })],
  engineer: [job('work', 'group', 8, 12, { z: 3 })],
}

/** De descanso en la plaza del Parque: sentarse, charlar, beber, estirarse y mirar el sitio con calma. */
const loose = job('stretch', 'here', 7, 7.4, HERE)
const BREAK: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [seat(3), chat, job('point', 'field', 6, 9, { z: -4 }), loose, drink, job('map', 'field', 10, 15, { z: 2, look: 'left' })],
  vet: [chat, seat(-4), drink, job('note', 'field', 9, 13, { z: 3 }), loose],
  photographer: [job('snap', 'field', 9, 13, { z: 3 }), seat(-3), chat, job('snap', 'field', 8, 12, { z: 2, look: 'left' }), loose, drink],
  paleontologist: [job('note', 'field', 10, 14, { z: -3, look: 'left' }), chat, drink, seat(4), loose],
  ranger: [job('map', 'field', 10, 14, { z: -5 }), drink, chat, seat(2), loose],
  engineer: [seat(-5), loose, chat, drink, job('note', 'field', 9, 13, { z: 4 })],
}

/** De marcha: anda con el grupo, cada cual a su aire. */
const HIKE: Job = job('hike', 'march', CS.wanderEvery[0], CS.wanderEvery[1], { z: 0 })
/** Lo que se para a hacer cada uno en ruta: el grupo sigue y luego lo alcanza. */
const halt = (move: CrewMove, a = 2.6, b = 3.8): Job => job(move, 'here', a, b, { look: 'right' })
const HALTS: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [halt('inspect'), halt('wave', 2.4, 2.8), halt('work', 3, 4), halt('point')],
  vet: [halt('note', 3, 4.2), halt('inspect'), halt('wipe', 3.6, 3.8)],
  photographer: [halt('snap', 3.4, 4.6), halt('work', 3, 4), halt('snap', 3, 4)],
  paleontologist: [halt('inspect', 3, 4), halt('note', 3, 4), halt('brush', 3, 3.8)],
  ranger: [halt('point'), halt('work', 3, 3.8), halt('wave', 2.4, 2.8), halt('map', 3, 4)],
  engineer: [halt('map', 3, 4), halt('wipe', 3.6, 3.8), halt('note', 3, 4)],
}
/** Ante un paraje: se arriman a verlo, lo fotografían, lo miden y toman muestras. */
const sight = (move: CrewMove, a = 2.6, b = 3.6): Job => job(move, 'field', a, b, { z: -6, look: 'target' })
const SIGHTS: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [sight('point', 2.4, 3), sight('inspect')],
  vet: [sight('note'), sight('inspect')],
  photographer: [sight('snap', 3, 4)],
  paleontologist: [sight('inspect'), sight('brush', 3, 3.8), sight('note')],
  ranger: [sight('point', 2.4, 3), sight('work', 3, 3.6)],
  engineer: [sight('note'), sight('detect', 3, 3.8)],
}
/** En la guarida: se reparten y la registran de punta a punta. */
const EXPLORE: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [job('inspect', 'field', 2.6, 3.6, { z: 2 }), job('point', 'field', 2.4, 3.2, { z: -4 }), job('work', 'field', 2.6, 3.4, { z: -5 })],
  vet: [job('note', 'field', 3, 4, { z: 3 }), job('inspect', 'field', 2.6, 3.6, { z: -4 })],
  photographer: [job('snap', 'field', 3, 4, { z: 4 }), job('work', 'field', 2.6, 3.4, { z: -5 }), job('snap', 'field', 2.8, 3.6, { z: -4 })],
  paleontologist: [job('inspect', 'field', 2.6, 3.6, { z: 1 }), job('brush', 'field', 3, 3.8, { z: 3 }), job('note', 'field', 2.6, 3.6, { z: -3 })],
  ranger: [job('work', 'field', 2.6, 3.6, { z: -5 }), job('stake', 'field', 2.8, 3.4, { z: 3 })],
  engineer: [job('detect', 'field', 3.4, 4.4, { z: 4, roam: 8 }), job('note', 'field', 2.6, 3.6, { z: -4 })],
}

/** (L5·28) En una veta que asoma del suelo: dos a pico y pala, y los demás criban, cepillan y fotografían lo que sale. */
const hew = (move: CrewMove, a: number, b: number, gap: readonly [number, number], z: number, side: Side = 'any'): Job => job(move, 'dig', a, b, { near: gap, z, side })
const SEAM: Readonly<Record<SpecialistId, readonly Job[]>> = {
  tracker: [hew('dig', 14, 18, [-6, 6], 2), hew('inspect', 6, 9, [0, 24], 3)],
  engineer: [hew('dig', 14, 18, [-6, 8], 1), hew('sift', 8, 12, [18, 90], 3), hew('note', 6, 9, [10, 40], 3)],
  paleontologist: [hew('brush', 13, 17, [0, 0], 4, 'over'), hew('note', 6, 9, [6, 30], 3)],
  ranger: [hew('shovel', 12, 16, [0, 0], 3, 'over'), hew('shovel', 9, 13, [6, 30], 3), hew('inspect', 6, 9, [10, 40], 2)],
  vet: [hew('sift', 13, 17, [12, 40], 4), hew('note', 7, 10, [10, 50], 3)],
  photographer: [hew('snap', 8, 11, [26, 78], 4), hew('snap', 7, 10, [40, 96], 3)],
}

/** (L5·28) Arriba, en el mirador: quien fotografía, quien anota y quien otea. Los demás esperan abajo. */
const view = (move: CrewMove, a: number, b: number): Job => job(move, 'deck', a, b, { z: SIDE_FORK.deck.z })
const VIEWS: Readonly<Partial<Record<SpecialistId, readonly Job[]>>> = {
  photographer: [view('snap', 6, 8), view('snap', 5, 7)],
  paleontologist: [view('note', 6, 8), view('inspect', 3, 4), view('note', 5, 7)],
  tracker: [view('point', 3, 4), view('inspect', 4, 6), view('wave', 2.4, 2.8)],
}
const STANDS: Readonly<Partial<Record<SpecialistId, number>>> = SIDE_FORK.deck.stands

/** Bajo el agua ni se bebe, ni se suda, ni se vierten cubos. */
const DRY: ReadonlySet<CrewMove> = new Set<CrewMove>(['drink', 'wipe', 'pour', 'sit', 'map', 'run'])
/** Lo que cansa: cada cierto tiempo se para a secarse la frente. */
const HARD: ReadonlySet<CrewMove> = new Set<CrewMove>(['dig', 'shovel', 'stake', 'sift'])
/** Lo que se puede dejar a medias para charlar un momento. */
const TALKS: ReadonlySet<CrewMove> = new Set<CrewMove>(['idle', 'note', 'work', 'map', 'point', 'sift', 'shovel', 'dig', 'wipe', 'drink', 'thumbs', 'stretch'])
/** En guardia: de dos en dos y al tresbolillo, no en hilera. px por detrás del primero (en separaciones) y fondo. */
const GUARD: readonly (readonly [number, number])[] = [[0, 3], [0.55, -6], [1.5, 4], [2.05, -5], [3, 2], [3.5, -6]]
/** En el puesto camuflado: a dos fondos y algo más juntos, para que se vea a todos. */
const HIDE: readonly (readonly [number, number])[] = [[0, 3], [0.8, -4], [1.62, 2], [2.42, -5], [3.22, 3], [4, -4]]
/** Siguiendo un rastro solo se hace lo que no hace ruido. */
const HUSHED: ReadonlySet<CrewMove> = new Set<CrewMove>(['inspect', 'note', 'point', 'work'])
/** Una seña empieza por lo interesante: el disparo de la cámara, el brazo ya en alto (s). */
const SIGN_AT: Readonly<Partial<Record<CrewMove, number>>> = { snap: 2.3, point: 1, feed: 0.4 }
/** Con una manada delante, nada de esto. */
export const LOUD: ReadonlySet<CrewMove> = new Set<CrewMove>(['dig', 'shovel', 'stake', 'sift', 'work', 'detect', 'measure', 'plaster', 'brush', 'note', 'map', 'point', 'chat', 'wave', 'stretch', 'feed', 'pour', 'thumbs', 'cheer', 'idle'])
/** Desde este puesto se rodea al animal (`flank`). */
const FLANK = 4
/** Como mucho, tantos sitios a la vista a la vez: el de ahora, los que esperan y los ya excavados. */
export const MAX_SPOTS = 9

/** Un sitio a la vista. `serial` lo identifica aunque la cola avance. */
export interface CrewSpot {
  kind: SpotKind
  serial: number
  x: number
  /** Dónde va a quedarse (un animal puede estar aún de camino). */
  rest: number
  half: number
  /** Yacimiento ya excavado: queda medir, enyesar, anotar y recoger. */
  done: boolean
}

/** Lo que el equipo necesita saber de la escena. `GameWorld` lo rellena en cada tick: no se crea ninguno. */
export interface CrewScene {
  kind: CrewScenery
  /** Px que ha pasado el suelo en este tick, y lo que le falta (o le sobra) por ir de píxel en píxel: quien está quieto va con él. */
  scroll: number
  slack: number
  /** Px que le quedan por pasar en esta marcha: los sitios se eligen donde van a quedar. */
  ahead: number
  /** Puesto del primero de la formación y separación. */
  front: number
  spacing: number
  /** Sitios a la vista: el 0 es el de ahora. */
  readonly spots: readonly CrewSpot[]
  count: number
  /** (L5·23) Cuál de ellos es la cría de un rescate doble (0 si no la hay). */
  cub: number
  /** Dónde se queda (o se quedará) el objetivo de ahora y su medio ancho: ahí no se planta nadie. */
  cx: number
  half: number
  /** Dónde está plantada la torreta (−1 si no hay): nadie se pone delante. */
  post: number
  /** Hasta dónde se adelanta quien explora. */
  far: number
  /** De marcha: centro de un paraje a mano (−1 si no hay), hasta dónde se reparten ante él y cuál es. */
  look: number
  lookHalf: number
  lookId: number
  /** x donde se cargan las cajas. */
  truck: number
  /** De viaje: x de la puerta del vehículo (que viene a buscarlos) y si ya ha arrancado. */
  door: number
  away: boolean
  width: number
  /** Es un hallazgo enorme o un animal imponente: acude más gente y lo celebran todos. */
  big: boolean
  /** La manada pasea: quien la estudia la acompaña. */
  stroll: boolean
  /** En guardia, los dos últimos rodean al animal por detrás y lo encaran desde el otro lado. */
  flank: boolean
  /** Se acabó: todos al vehículo (`truck`). */
  recall: boolean
  /** Ráfaga a punto de llegar. */
  warn: boolean
  /** Se les echa encima: a un lado. */
  dodge: boolean
  /** Objetivo cumplido. */
  won: boolean
  wet: boolean
  /** Ante una manada en libertad: a escondidas, de mata en mata (`covers`: sus x; −1e4 si no la hay). */
  wild: boolean
  readonly covers: number[]
  /** Ante una especie sociable: a la vista y a su lado. */
  meet: boolean
  /** Tras un rastro: en silencio. El animal mira hacia el puesto: nadie se mueve. Descubiertos: al vehículo, corriendo. */
  hush: boolean
  still: boolean
  rush: boolean
  /** (L5·22) x que nadie debe pasar: más allá la manada está a lo suyo. Y x de lo que pasa volando a ras de cabeza (−1e4 si nada). */
  clear: number
  swoop: number
  /** (L5·28) El mirador: x de su centro (−1e4 si no hay ninguno delante) y si se puede subir (si no, quien siga arriba baja). */
  deck: number
  deckOpen: boolean
  /** Lo que se trabaja es una veta (`SEAM`): acuden todos. */
  seam: boolean
  /** s que le faltan a cada uno para curarse: quien está herido cojea. */
  hurt: Readonly<Record<SpecialistId, number>> | null
  /** El jugador lleva a uno de ellos (null si no). */
  command: Command | null
}

export const crewScene = (): CrewScene => ({
  kind: 'trail', scroll: 0, slack: 0, ahead: 0, front: 200, spacing: 42, count: 0, cub: 0, cx: 300, half: 40, post: -1, far: 700, look: -1, lookHalf: 0, lookId: -1, truck: 40, door: 40, away: false, width: 1280, big: false, stroll: false, flank: false, recall: false, warn: false, dodge: false, won: false, wet: false, wild: false, meet: false, covers: Array.from({ length: FIELD_STATIONS.wild.max }, () => -1e4), hush: false, still: false, rush: false, clear: 1e9, swoop: -1e4, deck: -1e4, deckOpen: false, seam: false, hurt: null, command: null,
  spots: Array.from({ length: MAX_SPOTS }, () => ({ kind: 'dig' as SpotKind, serial: -1, x: 0, rest: 0, half: 40, done: false })),
})

export class CrewMember {
  x = 0
  /** Px que baja (o sube) respecto de la línea del suelo: los de delante tapan a los de detrás. */
  z = 0
  /** Px que lleva los pies por encima del suelo (o por debajo, si es negativo) quien cuelga de un cable, y si está colgado. */
  rise = 0
  hung = false
  /** Px que está en el aire en pleno salto: su sombra se queda en el suelo. */
  hop = 0
  /** Está en la escalera o en la tarima de un mirador: para irse, primero hay que bajar. */
  up = false
  face: 1 | -1 = 1
  /** s que le quedan para terminar de darse la vuelta hacia `face`. */
  spin = 0
  move: CrewMove = 'idle'
  /** s en la animación actual y duración de la tarea (las que se hacen una sola vez se reparten en ella). */
  clock = 0
  span = 1
  /** Px andados sobre el suelo: de aquí sale el fotograma del paso. */
  walked = 0
  /** Velocidad sobre el suelo (px/s, con signo). */
  speed = 0
  /** Tarea en curso (y por dónde va en su lista), s que le quedan y s que tarda en ponerse en marcha. */
  job: Job | null = null
  step = 0
  left = 0
  lag = 0
  /** s que lleva con ella. */
  age = 0
  /** Sitio (`serial`) en el que trabaja y a cuántos px de su centro; −1 si es campo abierto. */
  spot = -1
  off = 0
  toX = 0
  toZ = 0
  sway = 0
  arrived = false
  running = false
  hiking = false
  /** Con quién charla y cuánto queda. */
  mate: CrewMember | null = null
  talk = 0
  /** s que quedan de alegría, y de pausa para secarse la frente (en negativo, lo que falta para la siguiente). */
  glad = 0
  breather = 0
  /** Cuánto se ha dado cuenta de que un animal los mira (0–1), y si por eso está quieto, sin respirar. */
  aware = 0
  frozen = false
  /** Último paraje que se ha parado a mirar. */
  looked = -1
  /** Va dentro del vehículo: no se le ve. */
  aboard = false
  /** s que le quedan en el suelo tras un golpe, y hacia dónde ha salido despedido. */
  down = 0
  thrown: 1 | -1 = -1

  constructor(readonly id: SpecialistId, readonly slot: number) {}
}

export class CrewStage {
  readonly members: readonly CrewMember[] = SPECIALIST_IDS.map((id, i) => new CrewMember(id, i))
  /** De atrás hacia delante: orden de dibujo. */
  readonly depth: CrewMember[] = [...this.members]
  private readonly byId: Record<SpecialistId, CrewMember>
  private readonly rng = mulberry(0x51ed)
  private kind: CrewScenery | null = null
  /** El último sitio al que se ha llamado gente, y si ya se ha celebrado. */
  private called = -1
  /** (L5·23) El segundo paciente al que ya se ha mandado a alguien. */
  private helped = -1
  /** s hasta volver a mirar si alguno se ha quedado solo. */
  private recall = 0
  private won = false
  /** Alguien sigue dentro del vehículo tras un viaje. */
  private riding = false
  /** Resultado de la última búsqueda de sitio. */
  private foundX = 0
  private foundSpot = -1
  private foundZ = 0
  private post = -1
  /** A quién lleva el jugador, cómo se mueve, por dónde puede ir y la seña que está haciendo. */
  private led: SpecialistId | null = null
  private readonly helm = new Helm()
  private readonly room: HelmRoom = { lo: 0, hi: 0, top: COMMAND.walk, jump: COMMAND.jump, gravity: COMMAND.gravity }
  private mime: CrewMove = 'idle'
  private mimeLeft = 0
  /** Quien lleva el jugador se está moviendo (o cae de un salto): un animal que mire lo ve. */
  noise = false
  /** Acaba de caer de un salto. */
  thud = false

  constructor() {
    const map = {} as Record<SpecialistId, CrewMember>
    for (const m of this.members) map[m.id] = m
    this.byId = map
  }

  of(id: SpecialistId): CrewMember {
    return this.byId[id]
  }

  /** Coloca a todos trabajando ya en su sitio, sin que se les vea llegar (al empezar, al cambiar de isla o al volver a la vista). */
  place(s: CrewScene, order: readonly SpecialistId[]): void {
    this.kind = s.kind
    this.won = s.won
    this.called = s.count > 0 ? (s.spots[0]?.serial ?? -1) : -1
    for (const m of this.members) {
      m.job = null
      m.mate = null
      m.toX = -1e4
      m.aboard = s.kind === 'drive'
      m.up = false
      m.rise = m.hop = 0
    }
    this.led = null
    this.riding = s.kind === 'drive'
    if (this.riding) {
      for (const m of this.members) m.x = m.toX = s.door
      return
    }
    for (let i = 0; i < order.length; i++) {
      const id = order[i]
      if (id === undefined) continue
      const m = this.byId[id]
      m.lag = m.speed = m.sway = m.glad = m.talk = m.spin = 0
      m.breather = -this.range(CS.breatherEvery)
      // Repartidos a lo ancho desde el primer momento.
      m.x = formed(s.kind) || s.kind === 'trail' || s.kind === 'rest' ? s.front - i * s.spacing : s.truck + CS.aisle + ((i + 0.5) / order.length) * Math.max(60, s.far - s.truck - CS.aisle)
      m.step = Math.floor(this.rng() * DECK[m.id].length)
      this.next(m, i, s, true)
      m.x = this.goalX(m, i, s)
      m.z = m.toZ
      m.up = m.job?.place === 'deck'
      this.climb(m, s)
      m.left *= 0.3 + this.rng() * 0.7
      m.move = 'idle'
      m.face = 1
    }
    this.sort()
  }

  update(dt: number, s: CrewScene, order: readonly SpecialistId[]): void {
    const was = this.kind
    const changed = was !== s.kind
    this.kind = s.kind
    this.post = s.kind === 'field' ? s.post : -1
    // El suelo se lleva consigo los sitios de campo abierto.
    if (s.scroll !== 0) for (const m of this.members) if (this.grounded(m, s)) m.toX -= s.scroll
    if (changed) for (let i = 0; i < order.length; i++) {
      const id = order[i]
      if (id === undefined) continue
      const m = this.byId[id]
      if (s.kind === 'drive') {
        // Al vehículo, cada cual a su paso.
        this.leave(m)
        m.spot = -1
        m.arrived = false
        m.lag = m.aboard ? 0 : s.rush ? this.rng() * CS.rushLag : m.glad * 0.5 + this.rng() * CS.boardLag
        m.glad = 0
        this.riding = true
        continue
      }
      if (m.aboard && this.riding) {
        // Se bajan de uno en uno.
        m.lag = CS.alight * (i + 0.4 + this.rng() * 0.5)
        continue
      }
      // Quien lleva una caja la sube antes al vehículo; lo de repartirse al llegar ya se hace andando.
      if (s.kind === 'march' && m.job?.load) continue
      m.lag = Math.max(s.kind === 'march' ? m.glad * 0.6 : 0, this.rng() * CS.lag * (formed(s.kind) || (was === 'march' && s.kind === 'field') ? 0.2 : s.kind === 'march' || s.kind === 'explore' ? 0.6 : 1))
      this.next(m, i, s)
    }
    if (s.kind === 'field') {
      const first = s.spots[0]
      // (L5·23) Son dos a los que atender: los que están más cerca de la cría van a por ella y los demás, con la madre.
      const cub = s.cub > 0 ? s.spots[s.cub] : undefined
      this.recall -= dt
      if (cub && (cub.serial !== this.helped || this.forsaken(cub))) {
        this.helped = cub.serial
        this.summon(s, order, s.cub)
      }
      if (s.count > 0 && first && (first.serial !== this.called || this.forsaken(first))) {
        this.called = first.serial
        this.summon(s, order)
      }
      if (this.recall <= 0) this.recall = CS.recall
      if (s.won && !this.won) this.rejoice(s)
    }
    this.won = s.won
    for (const m of this.members) if (m.spin > 0) m.spin = Math.max(0, m.spin - dt)
    this.noise = this.thud = false
    for (let i = 0; i < order.length; i++) {
      const id = order[i]
      if (id === undefined) continue
      const m = this.byId[id]
      if (s.command?.who === id && m.down <= 0 && !m.aboard && s.kind !== 'drive' && s.kind !== 'rest') {
        this.steer(m, dt, s, s.command)
        continue
      }
      drop(m, dt)
      if (this.led === id) {
        // Ya no lo lleva nadie (o lo han tirado al suelo): sigue con lo suyo desde donde está.
        this.led = null
        if (m.down <= 0 && !m.aboard && s.kind !== 'drive') this.next(m, i, s)
      }
      if (m.down > 0) this.fallen(m, dt, s)
      else if (s.kind === 'drive' || (this.riding && m.aboard)) this.ride(m, i, dt, s)
      else this.tick(m, i, dt, s)
    }
    if (this.riding && s.kind !== 'drive') {
      this.riding = false
      for (const m of this.members) if (m.aboard) this.riding = true
    }
    this.sort()
  }

  // ---------------------------------------------------------------- con el jugador al mando

  /** Una seña con las manos, sin moverse del sitio: una foto, una orden, un bocado que se ofrece. */
  sign(move: CrewMove): void {
    this.mime = move
    this.mimeLeft = COMMAND.sign
  }

  /** Quien lleva el jugador anda, se agacha y salta por la zona en la que está el equipo, sin pasar de donde pasaría nadie. */
  private steer(m: CrewMember, dt: number, s: CrewScene, k: Command): void {
    if (this.led !== m.id) {
      this.led = m.id
      this.leave(m)
      this.helm.begin(m)
      this.mimeLeft = 0
      m.job = null
      m.spot = -1
      m.up = false
      m.rise = 0
      m.arrived = m.running = m.hiking = m.frozen = false
    }
    const r = this.room
    const row = s.spacing * (this.members.length - 2)
    const door = s.truck + CS.aisle
    if (s.kind === 'stalk') {
      r.lo = s.front - row
      r.hi = s.front
    } else if (s.kind === 'field') {
      r.lo = door
      r.hi = Math.min(s.far, s.clear, s.meet && s.clear < s.width ? s.clear : s.cx - s.half - CS.apart / 2)
    } else {
      r.lo = Math.max(door, s.front - row - COMMAND.behind)
      r.hi = s.front + (s.kind === 'guard' || s.kind === 'shelter' ? CS.settleStep / 2 : COMMAND.ahead)
    }
    r.hi = Math.max(r.lo + CS.settleStep, Math.min(s.width - 26, r.hi))
    const hidden = s.kind === 'stalk' || s.wild
    const low = hidden || k.has('down')
    r.top = low ? COMMAND.sneak : s.hurt !== null && s.hurt[m.id] > 0 ? CS.carry : COMMAND.walk
    spring(r, s.wet ? 'water' : hidden ? 'roof' : 'land')
    m.x -= s.scroll
    m.glad = m.talk = m.lag = 0
    // Fuera de sitio (el puesto está más atrás, o la marcha se lo deja): vuelve solo y no se le oye.
    const past = m.x > r.hi + 2
    // Si se ha adelantado y la marcha sigue, no da la vuelta: afloja el paso y los demás lo alcanzan.
    const ease = past && s.scroll > 0 && k.dir === 1
    const back = ease ? 0 : past ? -1 : m.x < r.lo - 2 || (s.scroll > 0 && m.x < r.lo + CS.rung) ? 1 : 0
    if (back !== 0) r.top = Math.max(r.top, CS.stride)
    else if (ease) {
      r.top = Math.min(r.top, (s.scroll / dt) * COMMAND.ease)
      r.hi = m.x + r.top * dt
    }
    const dir = back !== 0 ? back : k.dir
    this.helm.move(m, dt, dir, k.tap('jump'), r)
    m.toX = m.x
    const z = hidden ? (HIDE[m.slot]?.[1] ?? 0) : s.meet && Math.abs(m.x - s.cx) < s.half ? -CS.shy : 1
    m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, z - m.z))
    this.thud = this.helm.landed
    this.noise = this.thud || this.helm.airborne || (back === 0 && Math.abs(m.speed) > COMMAND.loud)
    if (this.mimeLeft > 0) this.mimeLeft -= dt
    if (dir !== 0 || this.helm.airborne) this.mimeLeft = 0
    const still: CrewMove = k.has('down') || (hidden && s.still) ? (hidden ? 'duck' : 'lurk') : this.mimeLeft > 0 ? this.mime : s.kind === 'guard' ? (s.warn ? 'brace' : 'aim') : s.kind === 'shelter' ? 'brace' : hidden ? 'lurk' : 'idle'
    const was = m.move
    this.helm.pose(m, still, low && back === 0)
    m.move = this.gait(m, m.move, s)
    if (m.move === was) m.clock += dt
    else if (m.move === this.mime) m.clock = SIGN_AT[m.move] ?? 0
  }

  /** Todos a la vez, cada uno donde esté: un trago o un estirón. Lo que tenían entre manos lo retoman después. */
  together(move: 'drink' | 'stretch', s: CrewScene): void {
    const j = move === 'drink' ? SIP : LIMBER
    for (const m of this.members) {
      if (m.aboard || m.up) continue
      // Quien va de camino lo hace al llegar.
      this.foundX = m.arrived ? m.x : m.toX
      this.foundSpot = -1
      this.start(m, j, s)
      // No son un reloj: cada cual tarda lo suyo en empezar.
      m.lag = this.rng() * CS.lag * 0.7
    }
  }

  /** ¿Hay alguien subido al mirador? (su barandilla de delante se dibuja entonces por encima de la gente). */
  get raised(): boolean {
    for (const m of this.members) if (m.up && !m.aboard) return true
    return false
  }

  /** Los pies, sobre el peldaño o la tarima que toque. */
  private climb(m: CrewMember, s: CrewScene): void {
    const D = SIDE_FORK.deck
    // (Si el mirador se ha quedado atrás, o cambia la escena, está en el suelo.)
    const u = m.x - s.deck
    if (m.up && (u < D.foot - CS.apart || u > D.end + CS.apart)) m.up = false
    m.rise = m.up ? D.h * Math.max(0, Math.min(1, (u - D.foot) / (D.top - D.foot))) : 0
  }

  /** Por dónde se va: a la tarima se sube (y de ella se baja) por la escalera. */
  private via(m: CrewMember, toX: number, deck: boolean, s: CrewScene): number {
    if (deck === m.up) return toX
    const foot = s.deck + SIDE_FORK.deck.foot
    if (Math.abs(m.x - foot) > CS.rung) return foot
    m.up = deck
    return toX
  }

  /** Un golpe lo tira al suelo; `dir`, hacia dónde sale despedido. */
  knock(id: SpecialistId, dir: 1 | -1): void {
    const m = this.byId[id]
    if (m.aboard || m.up) return
    this.leave(m)
    m.down = m.span = HURT.down
    m.thrown = dir
    m.lag = m.glad = m.spin = m.speed = 0
    m.face = dir === -1 ? 1 : -1
    m.move = 'fall'
    m.clock = 0
    m.arrived = false
  }

  /** Rueda por el suelo, se queda sentado un momento y se levanta. */
  private fallen(m: CrewMember, dt: number, s: CrewScene): void {
    const u = m.clock / HURT.down
    // Sale despedido y va frenando.
    const fly = u < 0.2 ? (1 - u / 0.2) * HURT.shove : 0
    m.x = Math.max(-40, Math.min(s.width + 40, m.x + m.thrown * fly * dt - s.scroll + s.slack))
    m.span = HURT.down
    this.show(m, 'fall', dt)
    if ((m.down -= dt) > 0) return
    m.down = 0
    m.arrived = false
    m.lag = 0
  }

  /** Quien cojea no marcha: va como puede. Si hay que correr, corre. */
  private gait(m: CrewMember, move: CrewMove, s: CrewScene): CrewMove {
    return (move === 'walk' || move === 'hike') && s.hurt !== null && s.hurt[m.id] > 0 ? 'limp' : move
  }

  /** ¿Van todos dentro? */
  get allAboard(): boolean {
    for (const m of this.members) if (!m.aboard) return false
    return true
  }

  /** De viaje: va hasta la puerta, sube y, al llegar, baja cuando le toca. */
  private ride(m: CrewMember, slot: number, dt: number, s: CrewScene): void {
    if (m.lag > 0) m.lag -= dt
    if (m.aboard) {
      m.x = m.toX = s.door - (slot % 3) * CS.doorStep
      m.z = m.toZ = -2 - (slot % 2) * 3
      m.speed = 0
      if (s.kind === 'drive' || m.lag > 0) return
      m.aboard = false
      m.job = null
      m.face = 1
      m.spin = 0
      this.show(m, 'idle', dt)
      this.next(m, slot, s)
      return
    }
    const load = m.job?.load === true
    // Quien aún está en el mirador baja antes por la escalera.
    const aim = this.via(m, s.door, false, s)
    const rel = aim - m.x
    m.toX = s.door
    if (s.away || (!m.up && Math.abs(rel) < CS.board)) {
      m.aboard = true
      m.up = false
      m.rise = 0
      m.job = null
      return
    }
    const top = s.rush ? (s.wet ? CS.hike : CS.run) : load ? CS.carry : Math.abs(rel) > CS.brisk ? CS.hike : CS.stride
    let goal = m.lag > 0 ? 0 : Math.sign(rel) * Math.min(top, (s.rush ? CS.hike : CS.carry) + Math.abs(rel))
    if (this.pivot(m, goal)) goal = 0
    const push = (s.rush ? CS.accelGuard : CS.accel) * dt
    m.speed += Math.max(-push, Math.min(push, goal - m.speed))
    m.x += m.speed * dt - s.scroll + (m.speed === 0 ? s.slack : 0)
    m.walked += Math.abs(m.speed) * dt
    this.climb(m, s)
    if (!m.up) m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, CS.front - m.z))
    const pace = Math.abs(m.speed)
    if (pace < CS.still) return this.show(m, load ? 'carry' : 'idle', dt)
    m.hiking = !load && (m.hiking ? pace > CS.hikeOff : pace > CS.hikeOn)
    m.running = s.rush && !s.wet && (m.running ? pace > CS.runOff : pace > CS.runOn)
    if (m.spin <= 0) this.look(m, m.speed < 0 ? -1 : 1)
    this.show(m, this.gait(m, m.running ? 'run' : load ? 'carry' : m.hiking ? 'hike' : 'walk', s), dt)
  }

  /** Se da la vuelta hacia ese lado (si no miraba ya a él). */
  private look(m: CrewMember, face: 1 | -1): void {
    if (m.face === face) return
    m.face = face
    // Si estaba a medio girar, vuelve por donde iba.
    m.spin = CS.turn - m.spin
  }

  /** Para ir hacia allí hay que girarse antes: mientras tanto no anda. */
  private pivot(m: CrewMember, goal: number): boolean {
    if (m.spin > 0) return true
    if (goal === 0 || goal > 0 === m.face > 0 || Math.abs(m.speed) > CS.still) return false
    this.look(m, goal > 0 ? 1 : -1)
    return true
  }

  // ---------------------------------------------------------------- a dónde va cada uno

  private deck(m: CrewMember, s: CrewScene): readonly Job[] {
    return s.kind === 'rest' ? REST[m.id] : s.kind === 'break' ? BREAK[m.id] : s.kind === 'explore' ? ((s.deckOpen ? VIEWS[m.id] : undefined) ?? EXPLORE[m.id]) : s.kind === 'trail' ? TRAIL[m.id] : s.seam ? SEAM[m.id] : s.wild ? WILD[m.id] : s.meet ? MEET[m.id] : DECK[m.id]
  }

  private find(s: CrewScene, serial: number): CrewSpot | null {
    if (serial < 0) return null
    for (let i = 0; i < s.count; i++) {
      const p = s.spots[i]
      if (p && p.serial === serial) return p
    }
    return null
  }

  /** ¿Su sitio va pegado al suelo? (y no al vehículo, al grupo o a un yacimiento, que ya se mueve solo) */
  private grounded(m: CrewMember, s: CrewScene): boolean {
    const p = m.job?.place
    return p === 'field' || p === 'here' || p === 'cover' || p === 'deck' || (p === 'animal' && !s.stroll) || ((p === 'dig' || p === 'patient') && this.find(s, m.spot) === null)
  }

  /** x a la que va ahora mismo. */
  private goalX(m: CrewMember, slot: number, s: CrewScene): number {
    if (formed(s.kind)) {
      if (s.recall) return s.truck + (slot % 3) * 14
      if (s.kind === 'stalk') return s.front - (HIDE[slot]?.[0] ?? slot) * s.spacing
      if (s.flank && slot >= FLANK) return s.cx + s.half + CS.flankGap + (slot - FLANK) * CS.flankStep + m.sway
      return s.front - (GUARD[slot]?.[0] ?? slot) * s.spacing + m.sway
    }
    const j = m.job
    if (!j) return m.x
    switch (j.place) {
      case 'dig': case 'patient': {
        const p = this.find(s, m.spot)
        return p ? p.rest + m.off : m.toX
      }
      case 'truck': return s.truck + (this.truckBusy(m) ? 27 : 0)
      case 'group': return s.front - slot * s.spacing + (j.near[0] > 15 ? j.near[0] : 0)
      case 'mate': return m.mate ? m.mate.x + m.off : m.x
      default: return m.toX
    }
  }

  /** ¿Hay ya alguien cargando en el vehículo? */
  private truckBusy(m: CrewMember): boolean {
    for (const o of this.members) if (o.slot < m.slot && o.job?.place === 'truck' && Math.abs(o.x - m.x) < 80) return true
    return false
  }

  /** ¿Cabe aquí sin pisar a nadie? */
  private free(m: CrewMember, x: number, z: number): boolean {
    if (this.post >= 0 && Math.abs(x - this.post) < CS.apartPost) return false
    for (const o of this.members) {
      if (o === m) continue
      const d = Math.abs((o.arrived ? o.x : o.toX) - x)
      if (d < CS.apart || (d < CS.apartNear && Math.abs(o.toZ - z) < 6)) return false
    }
    return true
  }

  /** Lo que cuesta ir hasta `x`: con el grupo en marcha, nadie desanda el camino si puede evitarlo. */
  private trek(m: CrewMember, x: number, s: CrewScene): number {
    const d = x - m.x
    return d < 0 && (s.ahead > 4 || s.kind === 'explore') ? -d * CS.backtrack : Math.abs(d)
  }

  private crowd(m: CrewMember, serial: number): number {
    let n = 0
    for (const o of this.members) if (o !== m && o.spot === serial) n++
    return n
  }

  /** Busca un sitio para la tarea; deja el resultado en `foundX` y `foundSpot`. `only`: en ese sitio y en ningún otro. */
  private seek(m: CrewMember, j: Job, s: CrewScene, only = -1, anywhere = false): boolean {
    this.foundSpot = -1
    this.foundX = m.x
    switch (j.place) {
      case 'here': return !m.up && this.outside(m.x, s) && m.x - s.ahead > s.truck + CS.aisle && m.x - s.ahead < s.clear
      case 'truck': return Math.abs(m.x - s.truck) < CS.haul
      case 'group': case 'march': return true
      case 'mate': return this.seekMate(m, s)
      case 'field': return this.seekField(m, j, s, anywhere)
      case 'cover': return this.seekCover(m, s)
      case 'deck':
        this.foundX = s.deck + (STANDS[m.id] ?? 0) + s.ahead
        return s.deckOpen
    }
    const lo = s.truck + CS.aisle + s.ahead
    const hi = s.width - 26 + s.ahead
    let best = Infinity
    for (let i = 0; i < s.count; i++) {
      const p = s.spots[i]
      if (!p || p.kind !== j.place || (only >= 0 && p.serial !== only) || (p.done && j.move === 'dig')) continue
      const crowd = this.crowd(m, p.serial)
      if (j.place === 'dig' && only < 0 && !s.seam && crowd >= (s.big ? CS.crewBig : CS.crew)) continue
      // Mejor donde no hay nadie, y mejor uno de los que esperan: le dará tiempo a terminar.
      const bias = crowd * 130 + (j.place === 'dig' && crowd > 0 ? 40 : 0) + (p.done ? 30 : -i * 26)
      for (let side = -1; side <= 1; side += 2) {
        if (j.side === 'left' && side > 0) continue
        if (j.side === 'right' && side < 0) continue
        for (let k = 0; k < 4; k++) {
          const d = j.near[0] + ((j.near[1] - j.near[0]) * k) / 3
          const off = j.side === 'over' ? side * p.half * (0.12 + k * 0.17) : side * (p.half + d)
          const x = p.rest + off
          if (x < lo || x > hi || x - s.ahead > s.clear || !this.free(m, x, j.z)) continue
          const walk = this.trek(m, x, s)
          if (walk > CS.reach && !anywhere && !s.seam && only < 0) continue
          const score = bias + walk * (j.place === 'animal' ? 1.6 : 0.7)
          if (score < best) {
            best = score
            this.foundX = x
            this.foundSpot = p.serial
          }
        }
      }
    }
    return best < Infinity
  }

  /** Una mata con sitio (caben dos, uno a cada lado), lo más cerca de la manada que se pueda sin que sea demasiado. */
  private seekCover(m: CrewMember, s: CrewScene): boolean {
    const lo = s.truck + CS.aisle
    let best = Infinity
    for (let i = 0; i < s.covers.length; i++) for (let side = -1; side <= 1; side += 2) {
      const x = (s.covers[i] ?? -1e4) + side * CS.wild.aside
      if (x - s.ahead < lo || x - s.ahead > s.clear + CS.wild.aside) continue
      const z = side < 0 ? -4 : 3
      if (!this.free(m, x, z)) continue
      const score = this.trek(m, x, s) + (s.clear - x + s.ahead) * 0.6
      if (score >= best) continue
      best = score
      this.foundX = x
      this.foundZ = z
    }
    return best < Infinity
  }

  /** Terreno libre: prueba unos cuantos puntos por delante y se queda con el más despejado. */
  private seekField(m: CrewMember, j: Job, s: CrewScene, anywhere: boolean): boolean {
    const lo = s.truck + CS.aisle + s.ahead
    const hi = Math.max(lo + 60, Math.min(s.clear, s.far) + s.ahead)
    // Quien sale a la plaza elige entre toda ella: buscando desde la puerta, todos querrían el primer hueco.
    const fresh = s.kind === 'break' && m.x < lo
    let best = -Infinity
    for (let k = 0; k < 7; k++) {
      const x = fresh ? lo + this.rng() * (hi - lo) : Math.max(lo, Math.min(hi, m.x + (anywhere ? (this.rng() - 0.5) * 260 : CS.stroll[0] + this.rng() * (CS.stroll[1] - CS.stroll[0]))))
      if (!this.outside(x, s) || this.shades(x, s) || !this.free(m, x, j.z)) continue
      let room = 170
      for (const o of this.members) if (o !== m) room = Math.min(room, Math.abs(o.toX - x))
      const score = room - this.trek(m, x, s) * 0.22
      if (score > best) {
        best = score
        this.foundX = x
      }
    }
    return best > -Infinity
  }

  /** ¿Taparía el mirador mientras hay gente arriba? */
  private shades(x: number, s: CrewScene): boolean {
    const D = SIDE_FORK.deck
    const u = x - s.ahead - s.deck
    return u > D.foot - CS.apart && u < D.end + CS.apart / 2
  }

  /** ¿Fuera del hueco que ocupa el objetivo de ahora y de los yacimientos? */
  private outside(x: number, s: CrewScene): boolean {
    if (s.count === 0) return true
    if (Math.abs(x - s.ahead - s.cx) < s.half + CS.keepOff) return false
    return this.overlap(x, s) === null
  }

  /** El sitio (de los que esperan o ya están excavados) que ocuparía. Una roca se puede tapar un poco; un animal, no. */
  private overlap(x: number, s: CrewScene): CrewSpot | null {
    for (let i = 1; i < s.count; i++) {
      const p = s.spots[i]
      if (p && Math.abs(x - p.rest) < (p.kind === 'dig' ? p.half * 0.8 : p.half + 6)) return p
    }
    return null
  }

  /** Alguien cerca, quieto en su sitio y con quien se pueda hablar. */
  private seekMate(m: CrewMember, s: CrewScene): boolean {
    let best: number = CS.haul
    let who: CrewMember | null = null
    for (const o of this.members) {
      if (o === m || !o.arrived || o.mate || o.age < 3 || !o.job || !TALKS.has(o.move) || o.job.load) continue
      const side = m.x < o.x ? -1 : 1
      const x = o.x + side * CS.talkGap
      const d = Math.abs(x - m.x)
      if (d >= best || x < s.truck + CS.aisle || x > s.width - 26) continue
      let clear = true
      for (const q of this.members) if (q !== m && q !== o && Math.abs((q.arrived ? q.x : q.toX) - x) < CS.apart) clear = false
      if (!clear) continue
      best = d
      who = o
      this.foundX = x
    }
    m.mate = who
    return who !== null
  }

  // ---------------------------------------------------------------- reparto

  /** La siguiente de su lista que se pueda hacer ahora. `anywhere`: aún no se le ve, puede estar en cualquier parte. */
  private next(m: CrewMember, slot: number, s: CrewScene, anywhere = false): void {
    if (formed(s.kind)) {
      this.leave(m)
      m.job = null
      m.spot = -1
      m.toZ = (s.kind === 'stalk' ? HIDE : GUARD)[slot]?.[1] ?? 0
      m.left = this.range(CS.guardEvery)
      m.arrived = false
      return
    }
    if (s.kind === 'march') {
      this.wander(m, s, anywhere)
      return
    }
    // Lo primero, lo que ha traído al equipo hasta aquí; el resto de tareas se cuelan de vez en cuando.
    const main = s.kind === 'field' && s.count > 0 && this.rng() < CS.onTask ? (s.spots[0]?.kind ?? null) : null
    if (main && this.pick(m, s, anywhere, main)) return
    if (this.pick(m, s, anywhere, null)) return
    this.foundX = m.up ? s.deck + SIDE_FORK.deck.foot - CS.apart : m.x
    this.foundSpot = -1
    if (m.x - s.ahead > s.clear || (s.wild && m.x - s.ahead < s.truck + CS.aisle) || (s.meet && this.pressed(m))) this.back(m, s)
    if (s.meet) m.step++
    this.start(m, s.wild ? LOW : s.meet ? GAZE[m.id][m.step % 2 === 0 ? 0 : 1] : IDLE, s)
  }

  /** ¿Pegado a alguien que ya estaba? (en la ventana pequeña no siempre cabe todo el mundo con holgura). */
  private pressed(m: CrewMember): boolean {
    for (const o of this.members) if (o.slot < m.slot && Math.abs((o.arrived ? o.x : o.toX) - m.x) < CS.apart / 2) return true
    return false
  }

  /** Está donde no debe y no hay nada que hacer más acá: se va al hueco más despejado de los que quedan. */
  private back(m: CrewMember, s: CrewScene): void {
    // Con un animal que se arrima a curiosear, nadie se aleja de más.
    const lo = Math.max(s.truck + CS.aisle, s.meet && s.clear < s.width ? s.clear - CS.meet : 0) + s.ahead
    // (`clear` no tiene límite cuando no hay nada de lo que apartarse: siempre, sin salirse de la vista.)
    const hi = Math.max(lo + 60, Math.min(s.clear, s.width - 26) + s.ahead)
    let best = -1
    for (let k = 0; k <= 8; k++) {
      const x = hi - ((hi - lo) * k) / 8
      let room = 170
      for (const o of this.members) if (o !== m) room = Math.min(room, Math.abs(o.toX - x))
      if (room <= best) continue
      best = room
      this.foundX = x
    }
  }

  /** De marcha: de vez en cuando alguien se para a mirar algo; si no, cambia de sitio en el grupo. */
  private wander(m: CrewMember, s: CrewScene, anywhere: boolean): void {
    const lo = s.truck + CS.aisle
    this.foundSpot = -1
    if (!anywhere && m.job?.place === 'march') {
      const list = HALTS[m.id]
      const j = list[m.step % list.length]
      m.step++
      let still = 0
      for (const o of this.members) if (o.job && o.job.place !== 'march') still++
      if (still < CS.sights && this.visit(m, s)) return
      if (j && still < CS.halts && s.ahead > (s.hush ? CS.haltRoom / 2 : CS.haltRoom) && !(s.wet && DRY.has(j.move)) && !(s.hush && !HUSHED.has(j.move)) && m.x - j.secs[1] * JOURNEY.pace > lo) {
        // Le cuesta un par de pasos pararse.
        this.foundX = m.x + CS.settleStep
        const z = m.toZ
        this.start(m, j, s)
        m.toZ = z
        return
      }
    }
    let best = -Infinity
    let z = 0
    this.foundX = Math.max(lo, Math.min(s.far, m.x))
    for (let k = 0; k < 8; k++) {
      const x = Math.max(lo, Math.min(s.far, anywhere ? lo + this.rng() * (s.far - lo) : m.x + this.range(CS.wander)))
      const y = Math.round(this.rng() * 11) - 6
      let room = 150
      for (const o of this.members) if (o !== m) room = Math.min(room, Math.abs(o.toX - x) + Math.abs(o.toZ - y) * 2)
      if (room <= best) continue
      best = room
      z = y
      this.foundX = x
    }
    this.start(m, HIKE, s)
    m.toZ = z
  }

  /** Un paraje delante: se arrima a verlo, si aún no lo ha hecho y queda camino para alcanzar al grupo. */
  private visit(m: CrewMember, s: CrewScene): boolean {
    if (s.look < 0 || m.looked === s.lookId || s.ahead < CS.haltRoom) return false
    const list = SIGHTS[m.id]
    const j = list[m.step % list.length]
    if (!j || (s.wet && DRY.has(j.move))) return false
    for (let k = 0; k < 5; k++) {
      const x = s.look + (this.rng() * 2 - 1) * s.lookHalf
      if (x < m.x + CS.settleStep || x > m.x + CS.sightReach || !this.free(m, x, j.z)) continue
      m.looked = s.lookId
      this.foundX = x
      this.foundSpot = -1
      this.start(m, j, s)
      return true
    }
    return false
  }

  private pick(m: CrewMember, s: CrewScene, anywhere: boolean, only: SpotKind | null): boolean {
    const list = this.deck(m, s)
    const from = m.step
    // De las primeras que le tocan se queda con la que tenga más a mano: menos paseo y más trabajo.
    let best = Infinity
    let pick: Job | null = null
    let at = 0
    let x = 0
    let spot = -1
    let seen = 0
    for (let n = 1; n <= list.length && seen < 4; n++) {
      const j = list[(from + n) % list.length]
      if (!j || (s.wet && DRY.has(j.move)) || (only && (j.place !== only || j.move === m.job?.move))) continue
      // Una caja solo se sube al vehículo si se acaba de recoger, y un descanso solo tras trabajar.
      if (j.load && (n > 1 || m.job?.move !== 'lift')) continue
      if (anywhere && (j.place === 'here' || j.place === 'mate' || j.move === 'lift')) continue
      if (j.move === 'lift' && Math.abs(m.x - s.truck) > CS.haul) continue
      if (!this.seek(m, j, s, -1, anywhere)) continue
      seen++
      const cost = this.trek(m, this.foundX, s) + n * CS.turnCost + (j.place === 'here' || j.place === 'mate' ? CS.restCost : 0)
      if (cost < best || j.load) {
        best = j.load ? -1 : cost
        pick = j
        at = (from + n) % list.length
        x = this.foundX
        spot = this.foundSpot
      }
      if (anywhere || j.load || j.move === 'snap') break
    }
    if (pick) {
      if (pick.place === 'mate' || pick.place === 'cover') this.seek(m, pick, s)
      if (pick.place !== 'cover') this.foundX = x
      this.foundSpot = spot
      m.step = at
      this.start(m, pick, s)
      return true
    }
    return false
  }

  private start(m: CrewMember, j: Job, s: CrewScene): void {
    const mate = m.mate
    if (j.place !== 'mate') this.leave(m)
    else m.mate = mate
    m.job = j
    m.spot = this.foundSpot
    m.toX = this.foundX
    m.toZ = j.place === 'cover' ? this.foundZ : j.z
    // Junto al mirador, siempre por delante: por detrás, la tarima los cortaría por la mitad.
    if (s.deck > -1e3 && j.place !== 'deck') m.toZ = Math.max(2, Math.abs(m.toZ))
    // A la altura de un animal que se ha arrimado, siempre por detrás de él: es a quien se ha venido a ver.
    if (s.meet && s.count > 0 && Math.abs(m.toX - s.ahead - s.cx) < s.half) m.toZ = -Math.max(CS.shy, Math.abs(j.z))
    m.span = this.range(j.secs)
    m.left = m.span
    m.age = 0
    m.arrived = false
    m.off = m.toX - (this.find(s, m.spot)?.rest ?? m.mate?.x ?? 0)
  }

  /** Deja la conversación (y suelta a la otra persona). */
  private leave(m: CrewMember): void {
    const o = m.mate
    if (o && o.mate === m) {
      o.mate = null
      o.talk = 0
    }
    m.mate = null
    m.talk = 0
  }

  /** A un animal atrapado no se le deja solo: si quien fue ya se ha ido (o aún estaban bajando del vehículo), acude alguien más. */
  private forsaken(p: CrewSpot): boolean {
    if (p.kind !== 'patient' || this.recall > 0) return false
    for (const m of this.members) if (m.spot === p.serial) return false
    return true
  }

  /** Un objetivo nuevo sin gente: se acerca quien lo tenga más a mano. El resto sigue con lo suyo. */
  private summon(s: CrewScene, order: readonly SpecialistId[], k = 0): void {
    const p = s.spots[k]
    // A una manada no se acude: cada cual se acerca cuando puede y sin que lo vean.
    if (!p || s.wild) return
    const need = k > 0 ? CS.callCub : p.kind === 'patient' ? CS.callPatient : s.big ? CS.callBig : CS.call
    let there = 0
    for (const m of this.members) if (m.spot === p.serial) there++
    for (; there < need; there++) {
      let best: CrewMember | null = null
      let pick: Job | null = null
      // A quien está atrapado se acude aunque esté lejos.
      let cost: number = p.kind === 'patient' ? CS.reachPatient : CS.reach
      for (let i = 0; i < order.length; i++) {
        const id = order[i]
        if (id === undefined) continue
        const m = this.byId[id]
        if (m.aboard || id === this.led || m.spot === p.serial || m.job?.load || m.move === 'lift' || (m.age < CS.settle && p.kind !== 'patient')) continue
        if (s.cub > 0 && this.find(s, m.spot)) continue
        const c = Math.abs(m.x - (k > 0 ? p.rest : s.cx)) + (m.job?.place === 'dig' ? 120 : 0) + (m.mate ? 90 : 0)
        if (c >= cost) continue
        const list = s.meet ? MEET[m.id] : DECK[m.id]
        for (let n = 1; n <= list.length; n++) {
          const j = list[(m.step + n) % list.length]
          if (!j || j.place !== p.kind || j.move === 'lift' || (s.wet && DRY.has(j.move)) || !this.seek(m, j, s, p.serial)) continue
          best = m
          pick = j
          cost = c
          break
        }
      }
      if (!best || !pick || !this.seek(best, pick, s, p.serial)) return
      best.lag = 0.3 + this.rng() * CS.lag
      this.start(best, pick, s)
    }
  }

  /** Objetivo cumplido: se alegran quienes estaban en él; si es algo grande, todo el mundo. */
  private rejoice(s: CrewScene): void {
    // Si aún queda manada delante, ni una celebración.
    if (s.wild && s.count > 1) return
    const serial = s.spots[0]?.serial ?? -1
    let first = true
    for (const m of this.members) {
      const mine = m.arrived && (s.wild ? m.job?.place === 'cover' : m.spot === serial)
      if (!mine && !s.big) continue
      if (m.job?.load || m.move === 'lift') continue
      // En lo de todos los días basta con un pulgar arriba.
      if (s.big || first) m.glad = s.big ? CS.gladBig : CS.glad
      first = false
    }
  }

  private range(r: readonly [number, number]): number {
    return r[0] + this.rng() * (r[1] - r[0])
  }

  // ---------------------------------------------------------------- moverse

  private tick(m: CrewMember, slot: number, dt: number, s: CrewScene): void {
    const inRow = formed(s.kind)
    const hidden = s.kind === 'stalk'
    m.age += dt
    if (!inRow) this.review(m, slot, s)
    const place = m.job?.place
    // Quien está en la escalera de un mirador (o va a ella) solo piensa en eso.
    const stairs = m.up || place === 'deck'
    // Quien va con el vehículo o en grupo avanza con la marcha; los demás pisan un suelo que se mueve.
    const hiking = place === 'march' && !stairs
    const onScreen = stairs ? false : inRow || hiking || place === 'truck' || place === 'group' || (place === 'animal' && s.stroll)
    let toX = this.goalX(m, slot, s)
    // Al frenar sobre un suelo que se mueve se puede pasar un par de pasos: se queda ahí, no los desanda.
    if (!m.arrived && m.speed > CS.still && toX < m.x && m.x - toX < CS.settleStep && (place === 'field' || place === 'here')) toX = m.x
    m.toX = toX
    const aim = stairs ? this.via(m, toX, place === 'deck', s) : toX
    const ground = dt > 0 ? s.scroll / dt : 0
    const flow = onScreen ? ground : 0
    const dx = aim - m.x
    // Lo que le falta de verdad: sin contar lo que el suelo se ha movido en este tick.
    const rel = onScreen ? dx : dx + s.scroll
    const load = !m.arrived && m.job?.load === true
    if (m.lag > 0) m.lag -= dt
    this.sense(m, slot, dt, s)
    const free = m.lag <= 0 && m.talk <= 0 && !m.frozen
    // Cerca de una manada, agachados y despacio.
    const low = s.wild && !inRow && m.x > s.cx + s.ahead - s.half - CS.wild.hush
    let goal = 0
    if (free) {
      // (L5·23) Con dos a las que atender, a la carrera.
      const haste = s.cub > 0 && m.spot >= 0 && Math.abs(rel) > CS.brisk && !load
      const top = hidden ? CS.stride : m.up ? (s.scroll !== 0 ? CS.hike : CS.walk) : low && !hiking ? CS.wild.pace : load ? CS.carry : inRow || haste || ground > CS.hurry ? (s.wet ? CS.hike : CS.run) : s.kind === 'explore' || Math.abs(rel) > CS.brisk ? CS.stride : CS.walk
      const near = Math.sqrt(2 * CS.brake * Math.abs(rel)) * 0.8
      goal = Math.abs(rel) < (m.arrived ? 3 : 1) ? 0 : Math.sign(rel) * Math.min(top, near)
      // De marcha se adelanta o se rezaga poco a poco; al arrancar echa a andar y el encuadre lo sigue.
      if (hiking) goal = Math.max(0, Math.min(CS.hike, flow + Math.sign(rel) * Math.min(Math.abs(goal), Math.max(CS.drift, JOURNEY.pace - flow))))
      else goal = Math.max(-top, Math.min(Math.max(top * 1.2, flow), goal + flow))
      if (this.pivot(m, goal)) goal = 0
    }
    const push = (inRow && !hidden ? CS.accelGuard : CS.accel) * dt
    m.speed += Math.max(-push, Math.min(push, goal - m.speed))
    let step = (m.speed - ground) * dt + (m.speed === 0 ? s.slack : 0)
    // Nunca se pasa de largo.
    const gain = onScreen ? step : step + s.scroll
    if (free && m.spin <= 0 && Math.abs(gain) > Math.abs(rel) && Math.sign(gain) === Math.sign(rel)) step = dx
    m.x = Math.max(-40, Math.min(s.width + 40, m.x + step))
    m.walked += Math.abs(m.speed) * dt
    const pace = Math.abs(m.speed)
    const moving = pace > CS.still
    if (!moving && aim === toX && Math.abs(m.toX - m.x) < 2.5) m.arrived = true
    this.climb(m, s)
    if (m.up) m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, SIDE_FORK.deck.z - m.z))
    else this.depthOf(m, s, dt, moving, inRow)
    if (hiking && m.lag <= 0 && (m.left -= dt) <= 0) this.next(m, slot, s)
    if (moving) {
      m.running = !load && (m.running ? pace > CS.runOff : pace > CS.runOn)
      const brisk = !load && !m.running && (m.hiking ? pace > CS.hikeOff : pace > CS.hikeOn)
      // Al cambiar de paso sigue por el mismo pie.
      if (brisk !== m.hiking) m.walked *= brisk ? CS.gait.hike / CS.gait.walk : CS.gait.walk / CS.gait.hike
      m.hiking = brisk
      if (m.spin <= 0) this.look(m, m.speed < 0 ? -1 : 1)
      // Agachados y sin prisa; solo quien llega de lejos lo hace aún de pie.
      this.show(m, (hidden || low) && !brisk ? 'sneak' : this.gait(m, load ? 'carry' : m.running ? 'run' : brisk ? 'hike' : 'walk', s), dt)
      return
    }
    this.act(m, slot, dt, s, load, goal === 0 && m.spin <= 0)
  }

  /** Para cruzar un objetivo se rodea por detrás o por delante, nunca a través. */
  private depthOf(m: CrewMember, s: CrewScene, dt: number, moving: boolean, inRow: boolean): void {
    let z = m.toZ
    if (moving && (!inRow || s.flank)) {
      let cross = Math.abs(m.x - s.cx) < s.half + 50 && (m.x - s.cx) * (m.toX - s.cx) < 0
      for (let i = 1; i < s.count && !cross; i++) {
        const p = s.spots[i]
        if (p) cross = Math.abs(m.x - p.x) < p.half + 40 && (m.x - p.x) * (m.toX - p.x) < 0
      }
      // A un animal suelto, siempre por detrás.
      if (cross) z = s.flank || m.toZ < 0 ? CS.back : CS.front
    }
    const dz = CS.depthSpeed * dt
    if (moving || m.arrived || s.meet) m.z += Math.max(-dz, Math.min(dz, z - m.z))
  }

  /** ¿Sigue teniendo sentido lo que hace? El sitio puede haberse terminado, el animal haberse ido o quedarse muy atrás. */
  private review(m: CrewMember, slot: number, s: CrewScene): void {
    const j = m.job
    if (!j) {
      this.next(m, slot, s)
      return
    }
    if (m.glad > 0 || m.talk > 0 || m.lag > 0) return
    if (s.kind === 'march') {
      // El grupo ya se le va: deja lo que mira y lo alcanza.
      if (j.place !== 'march' && j.place !== 'truck' && m.x < s.truck + CS.aisle) this.next(m, slot, s)
      return
    }
    let over = false
    if (j.place === 'dig' || j.place === 'patient') {
      const p = this.find(s, m.spot)
      // Con el fósil ya al aire se deja el pico.
      over = p === null || (p.done && j.move === 'dig')
    }
    else if (j.place === 'animal') {
      const p = this.find(s, m.spot)
      const d = p ? Math.abs(m.toX - p.rest) - p.half : 0
      over = !p || d < Math.min(6, j.near[0] - 40) || d > j.near[1] + 170
    } else if (j.place === 'deck') over = !s.deckOpen
    else if (j.place === 'mate') over = m.mate === null || (!m.arrived && (!TALKS.has(m.mate.move) || m.mate.age < 0.5))
    // Ante una manada solo vale lo que se hace a escondidas; y si se ha ido alejando, a la mata siguiente.
    if (s.wild) over = over || j.place === 'animal' || LOUD.has(j.move) || (j.place === 'cover' && m.arrived && m.age > CS.settle && s.clear + s.ahead - m.toX > CS.wild.hush)
    else if (j.place === 'cover') over = true
    if (j.place !== 'truck' && j.place !== 'group' && j.place !== 'deck' && m.toX - s.ahead < s.truck + CS.aisle - 26) over = true
    // Un animal que se planta donde estaba: se le deja sitio.
    if (!over && (j.place === 'field' || j.place === 'here') && s.count > 0) {
      const p = this.overlap(m.toX, s)
      over = (p !== null && p.kind !== 'dig') || Math.abs(m.toX - s.ahead - s.cx) < s.half + 2
    }
    // Se despliega la torreta donde estaba: se aparta.
    if (this.post >= 0 && j.place !== 'truck' && j.place !== 'group' && Math.abs(m.toX - this.post) < CS.apartPost - 4) over = true
    // La manada necesita sitio: quien estaba más allá se aparta.
    if (m.toX - s.ahead > s.clear + (j.place === 'cover' ? CS.wild.aside : 0) && j.place !== 'truck' && j.place !== 'group') over = true
    if (!over) return
    m.lag = Math.max(m.lag, 0.4 + this.rng() * CS.lag)
    this.next(m, slot, s)
  }

  // ---------------------------------------------------------------- en el sitio

  /** `settled`: no está a punto de echar a andar ni dándose la vuelta para hacerlo. */
  private act(m: CrewMember, slot: number, dt: number, s: CrewScene, load: boolean, settled: boolean): void {
    if (s.kind === 'stalk') return this.hide(m, slot, dt, s, settled)
    if (formed(s.kind)) {
      // A quien le toca volver sobre sus pasos hasta su puesto se le deja girarse.
      if (settled || m.arrived) this.look(m, s.flank && slot >= FLANK ? -1 : 1)
      this.show(m, s.dodge ? 'duck' : s.won ? 'cheer' : s.warn || s.kind === 'shelter' ? 'brace' : 'aim', dt)
      if ((m.left -= dt) > 0) return
      // Paso atrás o adelante: nadie se queda clavado.
      m.sway = (this.rng() * 2 - 1) * CS.guardStep
      m.left = this.range(CS.guardEvery)
      return
    }
    // Pasan volando a ras de cabeza: al suelo un momento, y a seguir.
    if (Math.abs(m.x - s.swoop) < HERD_SCENE.duck) {
      this.show(m, 'duck', dt)
      return
    }
    const j = m.job
    // Los miran: el que está sentado sigue sentado y los demás, al suelo.
    if (m.frozen) {
      this.show(m, m.move === 'sit' ? 'sit' : 'duck', dt)
      return
    }
    if (m.glad > 0) {
      m.glad -= dt
      this.show(m, s.big && !s.wild ? 'cheer' : 'thumbs', dt)
      return
    }
    if (m.talk > 0) {
      this.converse(m, slot, dt, s)
      return
    }
    if (!m.arrived || !j) {
      this.show(m, load ? 'carry' : s.wild ? 'lurk' : 'idle', dt)
      return
    }
    const busy = j.move === 'lift' || j.move === 'stow'
    if (s.warn && !busy) {
      this.show(m, 'brace', dt)
      return
    }
    if (j.place === 'mate') {
      this.greet(m)
      return
    }
    this.aimAt(m, j, s)
    if (HARD.has(j.move) && !s.wet && this.rested(m, dt)) return
    if (j.roam > 0) {
      // Trabaja avanzando a pasitos, sin meterse encima de nadie.
      const room = j.place === 'animal' ? this.gapTo(m, s) > j.near[0] * 0.6 : m.x < s.far + 40 && this.outside(m.x + m.face * 22, s)
      if (room) {
        m.toX += m.face * j.roam * dt
        m.x += m.face * j.roam * dt
        m.walked += j.roam * dt
      }
    }
    // Quien iba de marcha y se para, se queda de pie: nunca a media zancada.
    this.show(m, j.move === 'hike' ? 'idle' : j.move, dt)
    if ((m.left -= dt) > 0) return
    if (!busy) m.lag = this.rng() * CS.lag
    this.next(m, slot, s)
  }

  /** En el puesto: cada cual observa a su manera y, en cuanto el animal levanta la cabeza, todos al suelo. */
  private hide(m: CrewMember, slot: number, dt: number, s: CrewScene, settled: boolean): void {
    if (settled) this.look(m, 1)
    const want: CrewMove = s.won ? 'thumbs' : s.still ? 'duck' : 'lurk'
    // Nadie reacciona a la vez.
    const late = m.move !== want && (m.move === 'lurk' || m.move === 'duck')
    if (!late) m.left = 0.06 + ((slot * 3) % 5) * 0.08
    else if ((m.left -= dt) > 0) return this.show(m, m.move, dt)
    this.show(m, want, dt)
  }

  /** Un animal de la manada levanta la cabeza: cada cual se da cuenta a su tiempo, y no todos se fían a la vez al bajarla. */
  private sense(m: CrewMember, slot: number, dt: number, s: CrewScene): void {
    const late = 0.3 + 0.7 * (((slot * 3) % 5) / 4)
    if (s.wild && s.still) m.aware = Math.min(1, m.aware + dt / (CS.wild.eye[0] * late))
    else m.aware = Math.max(0, m.aware - dt / (CS.wild.eye[1] * late))
    m.frozen = m.aware >= 1 || (m.frozen && m.aware > 0)
  }

  private gapTo(m: CrewMember, s: CrewScene): number {
    const p = this.find(s, m.spot)
    return p ? Math.abs(p.x - m.x) - p.half : 1e4
  }

  private aimAt(m: CrewMember, j: Job, s: CrewScene): void {
    if (j.look !== 'target') {
      this.look(m, j.look === 'right' ? 1 : -1)
      return
    }
    const p = this.find(s, m.spot)
    if (p) {
      if (Math.abs(m.x - p.x) > 3) this.look(m, m.x < p.x ? 1 : -1)
    } else if (s.look >= 0 && Math.abs(m.x - s.look) > 8) this.look(m, m.x < s.look ? 1 : -1)
  }

  /** Tras un buen rato picando, se seca la frente. */
  private rested(m: CrewMember, dt: number): boolean {
    m.breather += dt
    if (m.breather < 0) return false
    if (m.breather >= CS.breather) {
      m.breather = -this.range(CS.breatherEvery)
      return false
    }
    this.show(m, 'wipe', dt)
    return true
  }

  /** Llega junto a alguien: se miran y charlan un rato. */
  private greet(m: CrewMember): void {
    const o = m.mate
    if (!o) return
    if (o.mate && o.mate !== m) {
      m.mate = null
      return
    }
    o.mate = m
    m.talk = o.talk = m.span
    this.look(m, m.x < o.x ? 1 : -1)
    this.look(o, m.face === 1 ? -1 : 1)
    m.move = o.move = 'chat'
    m.clock = 0
    // La otra persona empieza escuchando.
    o.clock = CS.talkTurn
  }

  private converse(m: CrewMember, slot: number, dt: number, s: CrewScene): void {
    const o = m.mate
    if (!o) {
      m.talk = 0
      return
    }
    this.look(m, m.x < o.x ? 1 : -1)
    this.show(m, s.warn ? 'brace' : 'chat', dt)
    m.talk -= dt
    if (m.talk > 0) return
    const mine = m.job?.place === 'mate'
    m.mate = null
    m.talk = 0
    if (o.mate === m) {
      o.mate = null
      o.talk = 0
      if (o.job?.place === 'mate') this.next(o, o.slot, s)
    }
    if (mine) this.next(m, slot, s)
  }

  private show(m: CrewMember, move: CrewMove, dt: number): void {
    if (m.move !== move) {
      m.move = move
      m.clock = 0
    } else m.clock += dt
  }

  /** Inserción: son seis y casi siempre ya están en orden. */
  private sort(): void {
    const d = this.depth
    for (let i = 1; i < d.length; i++) {
      const m = d[i]
      if (!m) continue
      let j = i - 1
      for (let o = d[j]; o && o.z > m.z; o = d[--j]) d[j + 1] = o
      d[j + 1] = m
    }
  }
}

/** Lo que hace todo el equipo mientras se ve el aviso del descanso: dos tragos, o estirarse dos veces. */
const SIP: Job = job('drink', 'here', 9.2, 9.2, HERE)
const LIMBER: Job = job('stretch', 'here', 14, 14.4, HERE)
/** Si no hay nada mejor que hacer: mira alrededor un momento. */
const IDLE: Job = job('idle', 'here', 3, 5, HERE)
/** Lo mismo, con una manada delante: en cuclillas donde esté. */
const LOW: Job = job('lurk', 'here', 5, 8, { look: 'right' })
