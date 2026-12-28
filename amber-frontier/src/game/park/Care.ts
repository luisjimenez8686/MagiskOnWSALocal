import { CARE, DISTRICTS, GESTURE, GROUND_Y, PERSONA } from '../config'
import { eats, type Eats } from '../paleoFacts'
import type { EnclosureState, ParkWalker } from '../ParkSystem'
import { PLAN_OF, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { randRange, type Rng } from '../types'
import type { PersonaId } from './Life'

/** Lo que pide un animal; `gift` es al revés: tiene algo para el equipo. */
export type WishKind = 'food' | 'play' | 'caress' | 'bath' | 'gift'
export const WISH_KINDS: readonly WishKind[] = ['food', 'play', 'caress', 'bath', 'gift']
/** Lo que come, tal como se le da. */
export type FoodKind = 'fruit' | 'meat' | 'fish' | 'bug' | 'shell'

const FOOD: Readonly<Record<Eats, FoodKind>> = { plants: 'fruit', mixed: 'fruit', meat: 'meat', fish: 'fish', insects: 'bug', shells: 'shell' }
export const foodOf = (id: SpeciesId): FoodKind => FOOD[eats(id)]

/**
 * (L5·33) El gesto de cariño de cada familia: cepillar las placas de los acorazados, abrillantar los cuernos, izar follaje
 * a los de cuello largo, rascar el lomo a los herbívoros de dos patas, jugar a tocar la diana con los carnívoros, barro
 * tibio para los de sangre fría, una percha a su medida para los que vuelan y quitar percebes a los del agua. A las crías
 * de tierra, un cepillo suave.
 */
export type GestureId = 'plates' | 'horns' | 'browse' | 'scratch' | 'target' | 'mud' | 'perch' | 'barnacles' | 'cub'
export const GESTURE_IDS: readonly GestureId[] = ['plates', 'horns', 'browse', 'scratch', 'target', 'mud', 'perch', 'barnacles', 'cub']

export function gestureOf(id: SpeciesId, baby = false): GestureId {
  const { diet } = SPECIES[id]
  if (diet === 'swimmer') return 'barnacles'
  if (diet === 'flyer') return 'perch'
  if (baby) return 'cub'
  switch (PLAN_OF[id]) {
    case 'thyreophoran': return 'plates'
    case 'ceratopsian': return 'horns'
    case 'sauropod': return 'browse'
    case 'crocodilian':
    case 'synapsid': return 'mud'
    default: return diet === 'carnivore' ? 'target' : 'scratch'
  }
}

export const MAX_BOND: number = CARE.levels.length

/** Nivel de vínculo (0–5) con esa confianza. */
export function bondLevel(trust: number): number {
  let n = 0
  for (const need of CARE.levels) if (trust >= need) n++
  return n
}

/** Nivel como tipo cerrado (1–5), para los textos de cada ventaja. */
export type BondStep = 1 | 2 | 3 | 4 | 5
export const bondStep = (n: number): BondStep => (n >= 5 ? 5 : n >= 4 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : 1)

/** Avance (0–1) hacia el siguiente nivel; 1 en el máximo. */
export function bondRatio(trust: number): number {
  const n = bondLevel(trust)
  const next = CARE.levels[n]
  if (next === undefined) return 1
  const from = n === 0 ? 0 : (CARE.levels[n - 1] ?? 0)
  return Math.min(1, Math.max(0, (trust - from) / (next - from)))
}

/** Lo que puede pedir: en el agua y en el aire no hay baño que valga. */
function askable(id: SpeciesId): readonly WishKind[] {
  const { diet } = SPECIES[id]
  return diet === 'swimmer' || diet === 'flyer' ? WILD : LAND
}
const WILD: readonly WishKind[] = ['food', 'play', 'caress']
const LAND: readonly WishKind[] = ['food', 'play', 'caress', 'bath']

/** Lo que más le gusta a cada especie (siempre lo mismo). */
export function lovedWish(id: SpeciesId): WishKind {
  const list = askable(id)
  return list[(SPECIES_IDS.indexOf(id) * 7 + 3) % list.length] ?? 'food'
}

/** (L5·31) Lo que pide cada carácter: el dormilón, mimos; el glotón, comida; el juguetón, pelota; el fotogénico, un baño. */
const PERSONA_WISH: Readonly<Partial<Record<PersonaId, WishKind>>> = { sleepy: 'caress', glutton: 'food', playful: 'play', photogenic: 'bath' }

/** Pelota (o cometa, en el Aviario) con la que juega un animal. */
export interface Toy {
  walker: ParkWalker | null
  x: number
  /** Altura sobre el suelo o sobre el agua. */
  up: number
  vx: number
  vy: number
  spin: number
}

/** Lo que necesita del Parque para dar vida a los cuidados. */
export interface CareHost {
  readonly walkers: readonly ParkWalker[]
  readonly state: { readonly enclosures: Partial<Record<SpeciesId, EnclosureState>>; readonly favorite: SpeciesId | null }
  inView(left: number, right: number, pad?: number): boolean
  leap(w: ParkWalker): void
  /** Deja el tope a medias, él y su pareja. */
  partWays(w: ParkWalker): void
}

export type CareOutcome = { type: 'care'; species: SpeciesId; kind: WishKind; manual: boolean; loved: boolean; level: number; x: number; walker: ParkWalker }

/** Distancia del centro del animal a su morro, en el suelo. */
export const reachOf = (w: ParkWalker): number => DISTRICTS.landHalf[SPECIES[w.species].size] * (w.baby ? 0.45 : 0.72)

/**
 * (Extra·5) Vínculo. Con el Parque a la vista, de vez en cuando un animal pide algo; se le atiende con un clic y
 * se ve la escena. Si nadie acude, lo hace un cuidador. La confianza es de la especie y no baja nunca.
 */
export class CareSystem {
  readonly toys: readonly Toy[] = Array.from({ length: CARE.maxWishes + 1 }, () => ({ walker: null, x: 0, up: 0, vx: 0, vy: 0, spin: 0 }))
  private timer: number = CARE.first
  private giftTimer: number = CARE.giftEvery / 3
  private readonly pick: ParkWalker[] = []

  /** `whim`: el azar del carácter, aparte del de los cuidados. */
  constructor(private readonly rng: Rng, private readonly whim: Rng = () => 1) {}

  /** Peticiones abiertas ahora mismo. */
  static count(host: CareHost): number {
    let n = 0
    for (const w of host.walkers) if (w.wish !== 'none') n++
    return n
  }

  /** Avanza `dt` s. `open`: el Parque está a la vista y en calma para pedir. */
  update(dt: number, host: CareHost, open: boolean, out: CareOutcome[]): void {
    this.passive(dt, host)
    if (this.giftTimer > 0) this.giftTimer -= dt
    for (const w of host.walkers) {
      if (w.care !== 'none') this.scene(w, dt)
      if (w.wish === 'none') continue
      w.wishT -= dt
      // Fuera del Parque la petición espera; al acabarse el tiempo acude un cuidador.
      if (!open) w.wish = 'none'
      // El cuidador no se mete en medio de un tope: espera a que acaben.
      else if (w.wishT <= 0 && w.act !== 'butt') this.attend(w, host, false, out)
    }
    for (const t of this.toys) if (t.walker) this.roll(t, dt, host)
    if (!open) return
    this.timer -= dt
    if (this.timer > 0) return
    this.timer = randRange(this.rng, CARE.every[0], CARE.every[1])
    if (CareSystem.count(host) < CARE.maxWishes) this.ask(host)
  }

  /** Uno de los que se ven pide algo (o trae un regalo, si hay confianza). */
  private ask(host: CareHost): void {
    const list = this.pick
    list.length = 0
    for (const w of host.walkers) {
      if (w.out || w.care !== 'none' || w.wish !== 'none' || w.act === 'sleep' || w.act === 'leap' || w.act === 'butt' || !host.inView(w.x, w.x, -40)) continue
      if (host.walkers.some((o) => o.species === w.species && (o.wish !== 'none' || o.care !== 'none'))) continue
      list.push(w)
    }
    const w = list[Math.floor(this.rng() * list.length)]
    list.length = 0
    if (!w) return
    this.want(w, this.wishFor(w, host))
  }

  private wishFor(w: ParkWalker, host: CareHost): WishKind {
    if (!w.baby && this.giftTimer <= 0 && bondLevel(host.state.enclosures[w.species]?.trust ?? 0) >= CARE.giftLevel) {
      this.giftTimer = CARE.giftEvery
      return 'gift'
    }
    const own = PERSONA_WISH[w.persona]
    // (L5·31) Cada uno pide a menudo lo que va con su carácter.
    if (own && !w.baby && this.whim() < PERSONA.wish && askable(w.species).includes(own)) return own
    // Lo que más le gusta sale más a menudo.
    if (this.rng() < 0.3) return lovedWish(w.species)
    const kinds = askable(w.species)
    return kinds[Math.floor(this.rng() * kinds.length)] ?? 'food'
  }

  want(w: ParkWalker, kind: WishKind): void {
    w.wish = kind
    w.wishT = CARE.wishSeconds
  }

  /** Atiende la petición de `w` (a mano o el cuidador): sube la confianza y empieza la escena. */
  attend(w: ParkWalker, host: CareHost, manual: boolean, out: CareOutcome[]): void {
    const kind = w.wish
    const e = host.state.enclosures[w.species]
    if (kind === 'none' || !e) return
    w.wish = 'none'
    w.wishT = 0
    const loved = kind === lovedWish(w.species)
    const before = bondLevel(e.trust)
    e.trust = grow(e.trust, (manual ? CARE.manual : CARE.keeper) * (loved ? CARE.loved : 1) * (host.state.favorite === w.species ? CARE.favorite : 1))
    if (manual) e.welfare = Math.min(100, e.welfare + CARE.welfare)
    const level = bondLevel(e.trust)
    this.begin(w, kind, host)
    out.push({ type: 'care', species: w.species, kind, manual, loved, level: level > before ? level : 0, x: w.x, walker: w })
  }

  /** Confianza por el trabajo del equipo en el Safari. Devuelve el nivel nuevo si subió (0 si no). */
  static tend(e: EnclosureState): number {
    const before = bondLevel(e.trust)
    e.trust = grow(e.trust, CARE.safari)
    const now = bondLevel(e.trust)
    return now > before ? now : 0
  }

  private passive(dt: number, host: CareHost): void {
    const cap = CARE.levels[CARE.passiveLevel - 1] ?? 0
    for (const id of SPECIES_IDS) {
      const e = host.state.enclosures[id]
      if (e && e.trust < cap && e.welfare >= CARE.passiveWelfare) e.trust = Math.min(cap, e.trust + (CARE.passivePerHour / 3600) * dt)
    }
  }

  // ---------------------------------------------------------------- escenas

  private begin(w: ParkWalker, kind: WishKind, host: CareHost): void {
    w.care = kind
    w.careT = 0
    host.partWays(w)
    w.goal = NaN
    // En pleno salto, primero termina de caer al agua.
    const up = w.act === 'leap'
    if (w.act !== 'perch' && !up) w.act = 'none'
    if (!up) w.timer = CARE.seconds[kind]
    const { diet } = SPECIES[w.species]
    // Mira hacia donde hay sitio: allí cae la comida o va la pelota.
    if (w.x + w.dir * reachOf(w) * 1.6 > w.maxX + reachOf(w) || w.x + w.dir * reachOf(w) * 1.6 < w.minX - reachOf(w)) w.dir = w.dir === 1 ? -1 : 1
    if (!up) w.pose = 'idle'
    if (kind === 'play') {
      if (diet === 'swimmer' && !w.baby && !up) host.leap(w)
      const t = this.toys.find((q) => q.walker === null)
      if (!t) return
      t.walker = w
      t.x = w.x + w.dir * reachOf(w)
      t.up = 40
      t.vx = w.dir * CARE.kick * 0.4
      t.vy = 0
      t.spin = 0
    } else if (kind === 'caress' && diet === 'flyer') {
      // Le ofrecen una percha a su medida un poco más adelante. Quien ya descansaba la estrena donde está.
      if (w.perchY >= 0) w.perchX = w.x
      else {
        const run = SPECIES[w.species].walkSpeed * GESTURE.offer + GESTURE.glide
        if (w.x + w.dir * run > w.maxX || w.x + w.dir * run < w.minX) w.dir = w.x < (w.minX + w.maxX) / 2 ? 1 : -1
        w.perchX = Math.max(w.minX, Math.min(w.maxX, w.x + w.dir * run))
        w.act = 'none'
        w.pose = 'walk'
      }
    } else if (diet === 'flyer' && w.act !== 'perch') w.pose = 'walk'
  }

  private scene(w: ParkWalker, dt: number): void {
    if (w.act === 'leap' && w.care !== 'play') return
    w.careT += dt
    const { diet } = SPECIES[w.species]
    if (w.careT >= CARE.seconds[w.care === 'none' ? 'food' : w.care]) {
      // Se sacude el agua del baño; en lo demás, vuelve a lo suyo.
      const wet = w.care === 'bath'
      // Se llevan la percha: vuelve al aire.
      if (w.care === 'caress' && diet === 'flyer') {
        w.act = 'none'
        w.pose = 'walk'
      }
      w.care = 'none'
      w.careT = 0
      // Deja de correr tras la pelota: si no, al llegar se pondría a comer donde no hay nada.
      w.goal = NaN
      if (wet) {
        w.act = 'shake'
        w.pose = 'idle'
        w.timer = 1.1
      } else w.timer = Math.min(w.timer, 0.4)
      return
    }
    // Mientras dura la escena no decide otra cosa.
    if (w.care !== 'play' && w.act !== 'leap') w.timer = Math.max(w.timer, 0.3)
    // Con la percha en alto, baja a posarse.
    if (w.care === 'caress' && diet === 'flyer' && w.perchY < 0 && w.careT >= GESTURE.offer) {
      w.act = 'perch'
      w.pose = 'idle'
      w.settle = 0
      w.perchY = GESTURE.rest[SPECIES[w.species].size]
    }
    if (w.care === 'food' && w.careT > CARE.toss && w.act === 'none') w.pose = diet === 'flyer' ? 'walk' : 'eat'
    if (w.care === 'gift' && diet !== 'flyer' && w.act === 'none') w.pose = w.careT < 1.2 ? 'roar' : 'idle'
  }

  /** La pelota bota y rueda; el animal corre tras ella y la golpea hacia donde hay más sitio. */
  private roll(t: Toy, dt: number, host: CareHost): void {
    const w = t.walker
    if (!w) return
    if (w.care !== 'play' || !host.walkers.includes(w)) {
      t.walker = null
      return
    }
    const { diet } = SPECIES[w.species]
    if (diet === 'flyer') {
      // Una cometa que planea en ochos alrededor del animal.
      t.spin += dt
      t.x = w.x + w.dir * 30 + Math.sin(t.spin * 2.1) * 34
      t.up = 0
      return
    }
    t.vy -= CARE.gravity * dt
    t.up += t.vy * dt
    if (t.up <= 0) {
      t.up = 0
      t.vy = Math.abs(t.vy) > 26 ? -t.vy * CARE.bounce : 0
    }
    t.x += t.vx * dt
    t.vx *= Math.max(0, 1 - CARE.drag * dt)
    t.spin += (t.vx * dt) / 8
    const reach = reachOf(w)
    const lo = w.minX - reach * 0.6
    const hi = w.maxX + reach * 0.6
    if (t.x < lo || t.x > hi) {
      t.x = Math.min(hi, Math.max(lo, t.x))
      t.vx = -t.vx * 0.7
    }
    const gap = t.x - w.x
    if (diet === 'swimmer') {
      // En el agua la lanza al aire con cada salto, y salta otra vez si le queda tiempo.
      if (w.act === 'leap') {
        if (t.up <= 1 && Math.abs(gap) < reach + 12) {
          t.vy = CARE.hop * 1.25
          t.vx = w.dir * CARE.kick
        }
      } else if (!w.baby && w.careT > 2.6 && w.careT < CARE.seconds.play - 2.4 && Math.abs(gap) < 150) {
        w.dir = gap >= 0 ? 1 : -1
        host.leap(w)
      }
      return
    }
    if (Math.abs(gap) <= reach + 3 && t.up < 26) {
      // Toque con el morro: hacia el lado con más recorrido.
      const to = Math.abs(t.vx) < 14 ? (t.x < (lo + hi) / 2 ? 1 : -1) : gap >= 0 ? 1 : -1
      if (Math.abs(t.vx) < 26 && t.vy <= 0) {
        t.vx = to * CARE.kick * (0.8 + this.rng() * 0.4)
        t.vy = CARE.hop * (0.7 + this.rng() * 0.5)
      }
      w.dir = to
    }
    const goal = t.x - Math.sign(gap || 1) * reach
    if (w.careT < CARE.seconds.play - 0.6 && Math.abs(goal - w.x) > 4) {
      w.goal = Math.min(w.maxX, Math.max(w.minX, goal))
      if (Math.abs(w.goal - w.x) < 3) w.goal = NaN
    }
    w.timer = Math.max(w.timer, 0.3)
    if (Number.isNaN(w.goal)) w.pose = 'idle'
  }

  /** Suelo o superficie sobre la que bota la pelota de `w`. */
  static floor(w: ParkWalker): number {
    return SPECIES[w.species].diet === 'swimmer' ? DISTRICTS.surface : GROUND_Y + 4
  }
}

/** La confianza se para en el último nivel. */
function grow(trust: number, by: number): number {
  return Math.min(CARE.levels[CARE.levels.length - 1] ?? 0, trust + by)
}
