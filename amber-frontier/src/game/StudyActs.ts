import { STUDY_ACT } from './config'
import type { DinoPose } from './ExpeditionSystem'
import { during, halfOf, ramp } from './HerdScene'
import { SPECIES, TEMPERAMENT_OF, type SpeciesId } from './speciesCatalog'

/**
 * Lo que se llega a presenciar al acechar a cada especie. Todas son animales salvajes y todas tienen tres cosas que
 * enseñar a quien sepa acercarse: algo muy suyo, su llamada y a sus crías. Aquí está qué es ese «algo» según el animal y
 * cómo se mueve en cada instante: sale entero de `u` (0–1), así que no guarda nada ni puede dar saltos. Quién lo pone en
 * marcha y cuándo es cosa de `ExpeditionSystem`.
 */

/** Los tres sellos de cada especie: lo suyo (`hunt`; en quien no caza, otra cosa), su llamada (`roar`) y sus crías. */
export type StudyKind = 'hunt' | 'roar' | 'young'
export const STUDY_KINDS: readonly StudyKind[] = ['hunt', 'roar', 'young']
export const ALL_STUDIES = (1 << STUDY_KINDS.length) - 1

/**
 * Lo que se ve: una cacería; dos que miden sus fuerzas; un juego de carreras; saltar tras las libélulas; lanzarse en
 * picado a pescar; atravesar un banco de peces; un rugido; una llamada; y las crías.
 */
export type StudyAct = 'hunt' | 'duel' | 'romp' | 'pounce' | 'dive' | 'shoal' | 'roar' | 'call' | 'young'
export const STUDY_ACTS: readonly StudyAct[] = ['hunt', 'duel', 'romp', 'pounce', 'dive', 'shoal', 'roar', 'call', 'young']

/** ¿Es un gran cazador? Carnívoros y nadadores que cazan, salvo los más pequeños. */
export function isHunter(id: SpeciesId): boolean {
  const d = SPECIES[id]
  if (d.diet === 'carnivore') return d.size !== 'small'
  return d.diet === 'swimmer' && d.size !== 'small' && (TEMPERAMENT_OF[id] === 'territorial' || TEMPERAMENT_OF[id] === 'apex')
}

export function studyAct(id: SpeciesId, kind: StudyKind): StudyAct {
  if (kind === 'young') return 'young'
  const hunts = isHunter(id)
  if (kind === 'roar') return hunts ? 'roar' : 'call'
  if (hunts) return 'hunt'
  const { diet, size } = SPECIES[id]
  if (diet === 'swimmer') return 'shoal'
  if (diet === 'flyer') return size === 'small' ? 'pounce' : 'dive'
  if (diet === 'carnivore') return 'pounce'
  return size === 'small' ? 'romp' : 'duel'
}

/** ¿Hace falta otro de su especie? */
export const takesTwo = (act: StudyAct): boolean => act === 'duel' || act === 'romp'

/**
 * Qué hace si los descubre: un cazador carga y hay que salir en el vehículo; quien tiene con qué defenderse amaga (corre
 * hacia el puesto, frena en seco, resopla y se marcha); los demás se espantan y escapan.
 */
export type Nerve = 'charge' | 'bluff' | 'bolt'

/** No cazan nada tan grande, pero no se arredran: el velociraptor y los dos gigantes con alas, que se lanzan en picado. */
const FIERCE: ReadonlySet<SpeciesId> = new Set<SpeciesId>(['velociraptor', 'quetzalcoatlus', 'hatzegopteryx'])

export function nerveOf(id: SpeciesId): Nerve {
  if (isHunter(id) || FIERCE.has(id)) return 'charge'
  const { diet, size } = SPECIES[id]
  if (diet !== 'herbivore' || size === 'small') return 'bolt'
  return size === 'huge' || TEMPERAMENT_OF[id] === 'territorial' ? 'bluff' : 'bolt'
}

/** Un animal en un instante: px que se aparta de su sitio, postura, hacia dónde mira (1 = al puesto) y si va a la carrera. */
export interface ActMove {
  dx: number
  dy: number
  pose: DinoPose
  face: 1 | -1
  fast: boolean
}
export const actMove = (): ActMove => ({ dx: 0, dy: 0, pose: 'idle', face: 1, fast: false })

/** Del centro del animal a la punta del morro, a paso normal (px en escena), en quienes se baten en duelo: ahí se tocan. */
const REACH: Partial<Readonly<Record<SpeciesId, number>>> = {
  triceratops: 58, brachiosaurus: 41, stegosaurus: 70, parasaurolophus: 51, gallimimus: 31, iguanodon: 56, corythosaurus: 52, diplodocus: 99,
  styracosaurus: 54, ankylosaurus: 86, pachycephalosaurus: 43, kentrosaurus: 64, edmontosaurus: 62, nodosaurus: 81, pachyrhinosaurus: 58,
  chasmosaurus: 49, apatosaurus: 76, therizinosaurus: 22, ouranosaurus: 61, maiasaura: 59, lambeosaurus: 53, deinocheirus: 47, ugrunaaluk: 60,
  ornithomimus: 36, alaskacephale: 35, edmontonia: 85, muttaburrasaurus: 55, amargasaurus: 74, dreadnoughtus: 63, argentinosaurus: 68, citipati: 30,
  saichania: 68, nemegtosaurus: 79, pinacosaurus: 68, gigantoraptor: 37, beipiaosaurus: 22, scutosaurus: 70, moschops: 63, edaphosaurus: 60,
}
export const reachOf = (id: SpeciesId): number => REACH[id] ?? halfOf(id) * 0.8

/**
 * El sitio que hay: medio cuerpo de cada uno, hasta dónde les llega el morro y px libres a la izquierda (hasta el puesto) y
 * a la derecha (hasta el borde).
 */
export interface ActRoom {
  own: number
  mate: number
  reach: number
  left: number
  right: number
}

type Track = readonly (readonly [number, number])[]
/** Valor de una pista en `u`: de clave a clave, arrancando y frenando con suavidad. */
function glide(track: Track, u: number): number {
  let from = track[0]
  if (!from) return 0
  for (const to of track) {
    if (u < to[0]) return from[1] + (to[1] - from[1]) * ramp(u, from[0], to[0])
    from = to
  }
  return from[1]
}
/** Hacia dónde va en ese instante: 1 a la derecha, −1 a la izquierda, 0 si está parado. */
function heading(track: Track, u: number): -1 | 0 | 1 {
  let from = track[0]
  if (!from) return 0
  for (const to of track) {
    if (u < to[0]) return to[1] > from[1] ? 1 : to[1] < from[1] ? -1 : 0
    from = to
  }
  return 0
}
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

// Carreras: 1 = lo más a la derecha, −1 = lo más a la izquierda. El segundo va siempre un cuerpo por delante.
const CHASER: Track = [[0, 0], [0.1, 0], [0.28, 1], [0.35, 1], [0.57, -1], [0.68, -1], [0.88, 0.4], [1, 0.4]]
const CHASED: Track = [[0, 0], [0.06, 0], [0.23, 1], [0.27, 1], [0.54, -1], [0.6, -1], [0.83, 0.4], [1, 0.4]]
// Se le cuela por un lado y sale por detrás: el quiebro dura lo mismo que la carrera, así nunca pega un tirón.
const DODGE: Track = [[0, 1], [0.27, 1], [0.54, -1], [0.6, -1], [0.83, 1], [1, 1]]
// Tres saltos: dónde cae, y cuándo despega y aterriza cada uno (el tercero la atrapa, justo para la foto).
const LANDS: Track = [[0, 0], [0.14, 0], [0.27, -20], [0.33, -20], [0.46, 16], [0.51, 16], [0.66, -6], [1, -6]]
const LEAPS: readonly (readonly [number, number, number])[] = [[0.14, 0.27, 18], [0.33, 0.46, 23], [0.51, 0.66, 30]]
// Picado: coge altura, se deja caer hasta tocar el agua y sale con el pez.
const PLUNGE: Track = [[0, 0], [0.18, -1], [0.32, -1], [0.45, 1], [0.49, 1], [0.64, -0.7], [0.86, 0], [1, 0]]

/** Del centro de uno al del otro cuando hacen algo juntos. En el duelo, morro con morro; jugando se apiñan si no hay sitio para verlos. */
export function pairGap(act: StudyAct, r: ActRoom): number {
  if (act === 'duel') return r.reach * 2 - STUDY_ACT.duel.lock
  const both = r.own + r.mate
  return Math.max(both * STUDY_ACT.romp.tight, Math.min(both * STUDY_ACT.romp.ahead, r.right + r.left - r.mate * STUDY_ACT.shown))
}

/** Px que se corren los dos hacia el puesto para que, en una ventana estrecha, se vea también al segundo. */
export const pairShift = (act: StudyAct, r: ActRoom): number => clamp(pairGap(act, r) + r.mate * STUDY_ACT.shown - r.right, 0, r.left)

/** Dónde espera el segundo a que empiece, respecto al sitio del primero. */
export const pairWait = (act: StudyAct, r: ActRoom): number => pairGap(act, r) - pairShift(act, r) + (act === 'duel' ? STUDY_ACT.duel.stand : 0)

/**
 * Un instante de la escena: lo que hace el animal (`m`) y, si son dos, el otro (`n`, medido también desde el sitio del
 * primero). `bellow`: cómo se hace notar esta especie. La cacería no pasa por aquí: su presa corre por su cuenta.
 */
export function perform(act: StudyAct, u: number, bellow: DinoPose, r: ActRoom, m: ActMove, n: ActMove): void {
  m.dx = m.dy = 0
  m.face = 1
  m.fast = false
  m.pose = 'idle'
  switch (act) {
    case 'duel':
      return duel(u, bellow, r, m, n)
    case 'romp':
      return romp(u, r, m, n)
    case 'pounce': {
      m.dx = glide(LANDS, u)
      const way = heading(LANDS, u)
      m.face = way > 0 ? -1 : 1
      m.pose = u > 0.72 ? 'eat' : 'idle'
      for (const [a, b, h] of LEAPS) {
        if (!during(u, a, b)) continue
        const v = (u - a) / (b - a)
        m.dy = -4 * h * v * (1 - v)
        // Se estira al despegar y abre la boca en lo más alto.
        m.pose = v < 0.34 ? 'walk' : v < 0.72 ? 'roar' : 'idle'
        m.fast = true
      }
      return
    }
    case 'dive': {
      const v = glide(PLUNGE, u)
      m.dy = v > 0 ? v * STUDY_ACT.dive.down : v * STUDY_ACT.dive.up
      // Cae con el pico por delante y bate las alas para subir.
      m.pose = during(u, 0.3, 0.5) || u > 0.86 ? 'eat' : 'walk'
      m.fast = during(u, 0.04, 0.2) || during(u, 0.5, 0.68)
      return
    }
    case 'shoal': {
      // Dos pasadas en ocho por en medio del banco.
      const s = STUDY_ACT.shoal
      const v = ramp(u, s.from, s.to) * Math.PI * 4
      // En la ventana estrecha se abre lo que le deja el puesto.
      const wave = Math.sin(v)
      m.dx = wave * (wave < 0 ? Math.min(s.wide, r.left) : s.wide)
      m.dy = -Math.sin(v * 2) * s.high
      const on = during(u, s.from, s.to)
      m.face = on && Math.cos(v) > 0 ? -1 : 1
      m.fast = on
      m.pose = on ? 'walk' : u > s.to ? 'eat' : 'idle'
      return
    }
    case 'roar':
    case 'call':
      m.pose = during(u, 0.36, 0.78) ? bellow : 'idle'
      return
    default:
      m.pose = u < 0.3 ? 'idle' : 'eat'
  }
}

/** Dos que miden sus fuerzas: se plantan, se llaman, chocan y empujan; el rival cede y se marcha. Nadie sale herido. */
function duel(u: number, bellow: DinoPose, r: ActRoom, m: ActMove, n: ActMove): void {
  const c = STUDY_ACT.duel
  const gap = pairGap('duel', r)
  const shift = pairShift('duel', r)
  const push = during(u, 0.4, 0.72) ? c.push * ramp(u, 0.42, 0.72) + Math.sin((u - 0.4) * 70) * c.shove * ramp(u, 0.4, 0.46) : u >= 0.72 ? c.push : 0
  m.dx = -shift * ramp(u, 0, 0.16) + push - c.push * 0.7 * ramp(u, 0.86, 1)
  m.face = u < 0.95 ? -1 : 1
  m.pose = during(u, 0.08, 0.28) || during(u, 0.77, 0.92) ? bellow : during(u, 0.36, 0.72) || during(u, 0, 0.06) ? 'walk' : 'idle'
  m.fast = during(u, 0.4, 0.72)
  // El otro responde, se le echa encima y al final se da la vuelta.
  const gone = Math.max(0, u - 0.76) * c.seconds
  n.dy = 0
  n.dx = gap - shift + c.stand * (1 - ramp(u, 0.33, 0.4)) + push + gone * c.leave * Math.min(1, gone)
  n.face = u < 0.74 ? 1 : -1
  n.pose = during(u, 0.16, 0.34) ? bellow : during(u, 0.34, 0.72) || u > 0.76 ? 'walk' : 'idle'
  n.fast = during(u, 0.4, 0.72) || u > 0.8
}

/** Se persiguen de un lado a otro, se esquivan y vuelven a empezar. */
function romp(u: number, r: ActRoom, m: ActMove, n: ActMove): void {
  const c = STUDY_ACT.romp
  const gap = pairGap('romp', r)
  const shift = pairShift('romp', r)
  const right = clamp(r.right + shift - gap - r.mate * STUDY_ACT.shown, 0, c.run)
  // Sin sitio a la izquierda no hay quiebro: solo van y vienen.
  const back = r.left - shift > gap + 6
  const left = back ? clamp(r.left - shift - gap, 0, c.run) : 0
  const x = (v: number): number => (v > 0 ? v * right : v * left)
  const base = -shift * ramp(u, 0, 0.1)
  const a = heading(CHASER, u)
  const b = heading(CHASED, u)
  const skip = (w: number): number => -Math.abs(Math.sin(w)) * c.hop
  m.dx = base + x(glide(CHASER, u))
  m.face = a !== 0 ? (a > 0 ? -1 : 1) : back && during(u, 0.4, 0.71) ? 1 : -1
  m.pose = a !== 0 ? 'walk' : 'idle'
  m.fast = a !== 0
  m.dy = a !== 0 ? skip(u * 75) : during(u, 0.28, 0.35) || during(u, 0.57, 0.64) ? skip((u - 0.28) * 45) * 1.8 : 0
  n.dx = -shift + x(glide(CHASED, u)) + gap * (back ? glide(DODGE, u) : 1)
  n.face = b !== 0 ? (b > 0 ? -1 : 1) : during(u, 0.4, 0.71) && back ? -1 : 1
  n.pose = b !== 0 ? 'walk' : 'idle'
  n.fast = b !== 0
  n.dy = b !== 0 ? skip(u * 75 + 1.3) : 0
}
