import { PARK_CAM, PARK_MAP, STILL_CAMERA, SUMMIT } from '../config'
import { AMPHIBIOUS, isRivalCarnivore, PALEO, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'
import { HABITAT_IDS, preferredHabitat } from './Habitat'
import { mateIn, sharedWidth, type MeadowPair } from './Meadow'

/**
 * Plano del Santuario: tres parques seguidos —la Reserva terrestre, el Gran Aviario y el Oceanario— en un
 * mundo más ancho que la pantalla, con un recinto por especie. Entre parque y parque hay siempre un edificio
 * de paso (la plaza, el invernadero, el túnel) y entre recinto y recinto, un sendero, un jardín o un istmo de
 * roca. Crece a lo largo con cada especie nueva.
 */
export type DistrictKind = 'land' | 'aviary' | 'lagoon'
export type PlotKind = DistrictKind | 'entrance' | 'trail' | 'plaza' | 'glasshouse' | 'garden' | 'tunnel' | 'isthmus' | 'nursery' | 'genomics' | 'heritage' | 'rnd' | 'end' | 'wharf'

export interface Plot {
  readonly kind: PlotKind
  /** Quién vive ahí (null en los tramos de paso). */
  readonly id: SpeciesId | null
  /** (L5·37) Con quién lo comparte: Pradera Mixta. */
  readonly mate: SpeciesId | null
  readonly left: number
  readonly right: number
  /** Puntos (px del parque) ante los que se detiene el paseo: el recinto, o cada edificio del tramo. */
  readonly stops: readonly number[]
}

/** Lugares a los que se puede saltar. */
export type Landmark = 'entrance' | 'land' | 'plaza' | 'aviary' | 'lagoon' | 'end'
export const LANDMARKS: readonly Landmark[] = ['entrance', 'land', 'plaza', 'aviary', 'lagoon', 'end']

export const kindOf = (id: SpeciesId): DistrictKind => (SPECIES[id].diet === 'flyer' ? 'aviary' : SPECIES[id].diet === 'swimmer' ? 'lagoon' : 'land')

export interface MapSpec {
  readonly species: readonly SpeciesId[]
  readonly pinned: readonly SpeciesId[]
  /** (L5·37) Parejas que comparten recinto. */
  readonly meadows: readonly MeadowPair[]
  readonly level: number
  readonly cafe: boolean
  readonly shop: boolean
  readonly museum: boolean
  /** (L5·2) Ala de Mineralogía: hay algún mineral que exponer. */
  readonly minerals: boolean
  /** (L5·10) Hay alguna pieza en los pedestales de la plaza. */
  readonly honour: boolean
  /** (L5·43) Mirador Fotográfico en la plaza. */
  readonly viewpoint: boolean
  /** (L4·62) Guardería construida. */
  readonly nursery: boolean
  /** (L4·71) Hay alguna tecnología investigada: el Centro de I+D está levantado. */
  readonly rnd: boolean
  /** Ancho de la pantalla: el parque nunca es más corto. */
  readonly view: number
}

/** Fijados primero, en el orden en que los puso el jugador; los demás, en el del catálogo. */
export function pinOrder(list: readonly SpeciesId[], pinned: readonly SpeciesId[]): SpeciesId[] {
  return [...pinned.filter((id) => list.includes(id)), ...SPECIES_IDS.filter((id) => list.includes(id) && !pinned.includes(id))]
}

/**
 * Orden de los recintos terrestres: los fijados primero y, después, por hábitats, para que cada uno forme su
 * distrito (L4·61). Dentro de cada hábitat los carnívoros rivales se alternan con los tranquilos; los que sobran
 * van al final, separados por los tranquilos de donde haya de más.
 */
export function landOrder(land: readonly SpeciesId[], pinned: readonly SpeciesId[]): SpeciesId[] {
  const all = pinOrder(land, pinned)
  const out = all.filter((id) => pinned.includes(id))
  const rest = all.filter((id) => !pinned.includes(id))
  const groups = HABITAT_IDS.map((h) => {
    const own = rest.filter((id) => preferredHabitat(id) === h)
    return { calm: own.filter((id) => !isRivalCarnivore(id)), rivals: own.filter(isRivalCarnivore) }
  })
  const over: SpeciesId[] = []
  for (const g of groups) over.push(...g.rivals.splice(g.calm.length))
  // Tranquilos que separan a los rivales de sobra: de los hábitats donde más hay.
  const between: SpeciesId[] = []
  while (between.length < over.length) {
    const g = groups.reduce((a, b) => (b.calm.length - b.rivals.length > a.calm.length - a.rivals.length ? b : a))
    if (g.calm.length <= g.rivals.length) break
    between.push(g.calm.pop() as SpeciesId)
  }
  for (const g of groups) {
    // Entre rival y rival, los tranquilos que tocan a partes iguales; siempre abre uno tranquilo.
    let taken = 0
    g.rivals.forEach((id, i) => {
      const upTo = Math.max(i + 1, Math.round((g.calm.length * (i + 1)) / (g.rivals.length + 1)))
      while (taken < upTo) out.push(g.calm[taken++] as SpeciesId)
      out.push(id)
    })
    while (taken < g.calm.length) out.push(g.calm[taken++] as SpeciesId)
  }
  over.forEach((id, i) => {
    const calm = between[i]
    if (calm) out.push(calm)
    out.push(id)
  })
  return out
}

/** Ancho del recinto de una especie, a la medida de su largo real (envergadura en los voladores). */
export function plotWidth(id: SpeciesId): number {
  const m = PARK_MAP[kindOf(id)]
  return Math.round(m.base + m.perRoot * Math.sqrt(PALEO[id][1])) + (AMPHIBIOUS.has(id) ? PARK_MAP.amphibious : 0)
}

/** Lo que se reparte la plaza a cada lado de la fuente (px): puestos, pedestales, quiosco de música y tiovivo. */
const PLAZA = { fountain: 70, stall: 128, piece: 146, clear: 118, half: 26, band: 94, ride: 100 } as const

/** (L5·10) Lo lejos de la fuente que queda el pedestal de fuera de un lado, con o sin puesto. */
export const pedestalFar = (w: number, stall: number): number => Math.min(PLAZA.fountain + stall + PLAZA.piece, Math.round(w / 2) - PLAZA.clear)

/** (L5·43) Centro del Mirador Fotográfico en la plaza: el hueco más ancho, entre los puestos (o los pedestales) y el quiosco o el tiovivo. */
export function viewSpot(w: number, cafe: boolean, shop: boolean, honour: boolean): number {
  const cx = Math.round(w / 2)
  const near = (stall: boolean): number => (honour ? pedestalFar(w, stall ? PLAZA.stall : 0) + PLAZA.half : PLAZA.fountain + (stall ? PLAZA.stall : 0))
  const l = cx - near(cafe)
  const r = cx + near(shop)
  return Math.round(l - PLAZA.band >= w - PLAZA.ride - r ? (PLAZA.band + l) / 2 : (r + w - PLAZA.ride) / 2)
}

/** Reparte el parque de izquierda a derecha. */
export function buildMap(s: MapSpec): Plot[] {
  const M = PARK_MAP
  const plots: Plot[] = []
  let x = 0
  const add = (kind: PlotKind, w: number, id: SpeciesId | null = null, at: readonly number[] = [w / 2], mate: SpeciesId | null = null): void => {
    plots.push({ kind, id, mate, left: x, right: x + w, stops: at.map((d) => x + d) })
    x += w
  }
  const of = (k: DistrictKind): SpeciesId[] => {
    // Quien vive en la Pradera Mixta de otra no tiene recinto propio.
    const l = s.species.filter((id) => kindOf(id) === k && !s.meadows.some((p) => p[1] === id))
    return k === 'land' ? landOrder(l, s.pinned) : pinOrder(l, s.pinned)
  }
  const row = (list: readonly SpeciesId[], kind: DistrictKind, gap: PlotKind, gapW: number): void => {
    list.forEach((id, i) => {
      if (i > 0) add(gap, gapW, null, [])
      const mate = mateIn(s.meadows, id)
      if (mate === null) return add(kind, plotWidth(id), id)
      // Tan largo que el paseo se detiene en sus dos mitades.
      const w = sharedWidth(plotWidth(id), plotWidth(mate))
      add(kind, w, id, [w * 0.3, w * 0.7], mate)
    })
  }
  const land = of('land')
  const air = of('aviary')
  const sea = of('lagoon')
  // Entrada: el Laboratorio, el Centro de Visitantes con el pórtico y el Museo, uno detrás de otro.
  const gate = M.lab + M.entrance.base
  const centre = s.level >= 3 ? M.entrance.centre : 0
  const museum = s.museum ? M.entrance.museum : 0
  const minerals = s.minerals ? M.entrance.minerals : 0
  add('entrance', gate + centre + museum + minerals, null, [
    M.lab / 2, gate + centre / 2, ...(museum ? [gate + centre + museum / 2] : []), ...(minerals ? [gate + centre + museum + minerals / 2] : []),
  ])
  row(land, 'land', 'trail', M.trail)
  // (L4·62) La guardería queda junto a la plaza, donde pasean las familias.
  if (s.nursery) add('nursery', M.nursery)
  add('plaza', M.plaza.base + (s.cafe ? M.plaza.stall : 0) + (s.shop ? M.plaza.stall : 0) + (s.honour ? M.plaza.honour : 0) + (s.viewpoint ? M.plaza.viewpoint : 0))
  if (air.length > 0) {
    add('glasshouse', M.glasshouse)
    row(air, 'aviary', 'garden', M.garden)
  }
  // (L4·71) El Centro de I+D, a medio camino entre los dos parques.
  if (s.rnd) add('rnd', M.rnd)
  if (sea.length > 0) {
    add('tunnel', M.tunnel)
    row(sea, 'lagoon', 'isthmus', M.isthmus)
  }
  // (L4·64) Los edificios de los dos últimos niveles cierran el recorrido antes del puerto.
  if (s.level >= SUMMIT.genomicsLevel) add('genomics', M.genomics)
  if (s.level >= SUMMIT.heritageLevel) add('heritage', M.heritage)
  // El puerto se estira lo que haga falta para que el parque llegue, como poco, al borde de la pantalla.
  const extra = (s.level >= 4 ? M.end.tower : 0) + (s.level >= 5 ? M.end.heliport : 0)
  const end = Math.max(M.end.base + extra, s.view - x - M.wharf)
  add('end', end, null, extra > 0 ? [end - M.end.base - extra / 2 + M.end.huts] : [])
  // (L4·72) Pasado el faro, el muelle donde atraca el Barco de Suministros.
  add('wharf', M.wharf)
  return plots
}

/**
 * Cámara del Parque: pasea muy despacio hacia la derecha, se detiene un rato delante de cada recinto y, al
 * llegar al final, vuelve a la entrada con un fundido. Obedece en cualquier momento: se para, se lleva a mano,
 * salta a un parque o va a una especie. Con la cámara quieta (`still`) no se desliza sola: se queda en cada sitio y pasa al
 * siguiente con un fundido (`jumps`).
 */
export class ParkCamera {
  still = false
  jumps = 0
  /** Borde izquierdo de la vista, en px del parque. */
  x = 0
  /** Fundido tras un salto largo (1 → 0). */
  fade = 0
  private from = 0
  private to = 0
  private t = 1
  private dur = 1
  private wait: number = PARK_CAM.first

  /** Sentido en el que se la lleva a mano (flecha mantenida) y su velocidad. */
  drive: -1 | 0 | 1 = 0
  private speed = 0
  /** Último sitio en el que se detuvo. */
  private last = 0
  private stop = NaN

  /** Flecha mantenida: la cámara corre hacia ese lado hasta que se suelta (0). */
  push(dir: -1 | 0 | 1): void {
    this.drive = dir
    this.t = 1
    this.wait = PARK_CAM.manualHold
  }

  /** Posición en px enteros: la que usan el dibujo y los clics. */
  get px(): number {
    return Math.round(this.x)
  }

  /** Adónde va (o dónde está, si no viaja). */
  get goal(): number {
    return this.t < 1 ? this.to : this.x
  }

  /** Viaja hasta `x` y espera `hold` s antes de seguir paseando. Si está lejos, funde y aparece ya cerca. */
  go(x: number, world: number, view: number, hold: number): void {
    const end = Math.max(0, world - view)
    const goal = Math.round(Math.min(end, Math.max(0, x)))
    this.wait = hold
    if (Math.abs(goal - this.x) < 1) {
      this.t = 1
      return
    }
    if (this.still) {
      this.cut(goal)
      return
    }
    if (Math.abs(goal - this.x) > view * PARK_CAM.jump) {
      this.x = Math.min(end, Math.max(0, goal + (goal > this.x ? -1 : 1) * PARK_CAM.approach))
      this.fade = 1
    }
    this.from = this.x
    this.to = goal
    this.t = 0
    this.dur = Math.min(PARK_CAM.maxGlide, Math.max(PARK_CAM.minGlide, Math.abs(this.to - this.from) / PARK_CAM.speed))
  }

  private cut(x: number): void {
    this.x = x
    this.t = 1
    this.jumps++
  }

  /** Lleva la cámara a un punto al instante (la barra que se arrastra). */
  set(x: number, world: number, view: number): void {
    this.x = Math.min(Math.max(0, world - view), Math.max(0, x))
    this.t = 1
    this.wait = PARK_CAM.manualHold
  }

  /** El parque ha crecido (o menguado) `d` px a la izquierda de lo que se mira: la vista lo acompaña. */
  shift(d: number): void {
    this.x += d
    this.from += d
    this.to += d
    this.last += d
    this.stop = NaN
  }

  /** Una zancada a la izquierda o a la derecha. */
  step(dir: 1 | -1, world: number, view: number): void {
    this.go(this.goal + dir * view * PARK_CAM.stride, world, view, PARK_CAM.manualHold)
  }

  /** `next(x)` = siguiente parada del paseo a la derecha de `x` (el final si no hay más). */
  update(dt: number, world: number, view: number, playing: boolean, next: (x: number) => number = () => Infinity): void {
    if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / PARK_CAM.fade)
    const end = Math.max(0, world - view)
    if (this.drive !== 0 || Math.abs(this.speed) > 1) {
      // A mano: arranca y frena con suavidad.
      this.speed += (this.drive * PARK_CAM.run - this.speed) * Math.min(1, dt / PARK_CAM.ease)
      this.x = Math.min(end, Math.max(0, this.x + this.speed * dt))
      this.wait = PARK_CAM.manualHold
      return
    }
    this.speed = 0
    if (this.still) {
      if (this.t < 1) this.cut(this.to)
      if (this.x > end) this.x = end
      if (this.wait > 0) this.wait -= dt
      if (!playing || end === 0 || this.wait > 0) return
      // La parada siguiente o, si cae lejos, lo que haya por medio.
      const on = Math.min(end, next(this.x), this.x + view * STILL_CAMERA.park.stride)
      this.wait = STILL_CAMERA.park.stay
      this.cut(this.x >= end ? 0 : Math.round(on))
      return
    }
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / this.dur)
      const k = this.t * this.t * (3 - 2 * this.t)
      this.x = Math.min(end, this.from + (this.to - this.from) * k)
      return
    }
    if (this.x > end) this.x = end
    if (this.wait > 0) this.wait -= dt
    if (!playing || end === 0 || this.wait > 0) return
    if (this.x < end) {
      // Arranca y frena con suavidad en cada parada.
      if (Number.isNaN(this.stop) || this.stop > end || this.x >= this.stop || this.x < this.last) {
        this.last = this.x
        this.stop = Math.min(end, next(this.x))
      }
      const near = Math.min(this.x - this.last, this.stop - this.x)
      this.x = Math.min(this.stop, this.x + PARK_CAM.drift * Math.min(1, 0.25 + Math.max(0, near) / PARK_CAM.soften) * dt)
      if (this.x >= this.stop) this.wait = this.stop >= end ? PARK_CAM.rest : PARK_CAM.linger
    } else {
      this.x = 0
      this.fade = 1
      this.wait = PARK_CAM.first
    }
  }
}
