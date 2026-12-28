/**
 * (L5·31, 32, 35) Vida social del Parque: lo que hace cada animal por su carácter, los saludos de baranda a baranda entre
 * recintos vecinos y la marcha de la manada detrás de su líder. Lógica pura y sin asignar por fotograma; tira de su propio
 * azar, así que no mueve las tiradas del resto del Parque.
 */
import { DISTRICTS, MEADOW, PERSONA, SOCIAL_LIFE } from '../config'
import type { BubbleId, EnclosureState, ParkWalker } from '../ParkSystem'
import { isRivalCarnivore, isSocial, NOCTURNAL, SPECIES, TEMPERAMENT_OF, type SpeciesId } from '../speciesCatalog'
import { randRange, type Rng } from '../types'
import type { Plot } from './ParkMap'

/** Cómo se llevan dos vecinos al encontrarse en la baranda. */
export type Affinity = 'friend' | 'rival' | 'wary' | 'curious'

const fierce = (id: SpeciesId): boolean => TEMPERAMENT_OF[id] === 'territorial' || TEMPERAMENT_OF[id] === 'apex'

/**
 * (L5·32) Compatibilidad social: un cazador de carácter no se lleva con otro ni con un herbívoro que planta cara, y pone en guardia a
 * los demás; los herbívoros y los que viven en grupo se hacen amigos.
 */
export function affinity(a: SpeciesId, b: SpeciesId): Affinity {
  const ra = isRivalCarnivore(a)
  const rb = isRivalCarnivore(b)
  if (ra || rb) return (ra || fierce(a)) && (rb || fierce(b)) ? 'rival' : 'wary'
  const plants = SPECIES[a].diet === 'herbivore' && SPECIES[b].diet === 'herbivore'
  if (plants && fierce(a) && fierce(b) && !isSocial(a) && !isSocial(b)) return 'rival'
  return plants || (isSocial(a) && isSocial(b)) ? 'friend' : 'curious'
}

/** Lo que piensa `a` al ver a `b`: el cazador siente curiosidad; quien recela es el otro. */
export function greetBubble(a: SpeciesId, b: SpeciesId): BubbleId {
  const k = affinity(a, b)
  return k === 'wary' && isRivalCarnivore(a) ? 'curious' : k
}

/** Lo que necesita del Parque. */
export interface SocialHost {
  readonly walkers: readonly ParkWalker[]
  readonly isNight: boolean
  readonly isWet: boolean
  plots(): readonly Plot[]
  enclosure(id: SpeciesId): EnclosureState | undefined
  inView(left: number, right: number, pad?: number): boolean
  /** ¿Está ese recinto para escenas? (ni atienden a uno ni falta otro) */
  settledIn(id: SpeciesId): boolean
  say(w: ParkWalker, b: BubbleId, seconds?: number): void
  wow(x: number, far?: boolean): void
  graze(w: ParkWalker): void
  toFeeder(w: ParkWalker): void
  feederX(w: ParkWalker): number
  perch(w: ParkWalker, act: 'perch' | 'sleep', seconds: number): void
  circle(w: ParkWalker): void
  leap(w: ParkWalker): void
  /** x del visitante más cercano a `x` (NaN si no hay nadie). */
  guestNear(x: number): number
}

const free = (w: ParkWalker): boolean =>
  !w.baby && !w.out && w.tucked === 0 && w.care === 'none' && (w.act === 'none' || w.act === 'watch' || w.act === 'pose') && Number.isNaN(w.goal)

/** Para quien vive en el mismo recinto también se deja de pastar un momento. */
const easy = (w: ParkWalker): boolean => free(w) || (w.act === 'graze' && !w.baby && !w.out && w.tucked === 0 && w.care === 'none' && Number.isNaN(w.goal))

/** Actos que acaban en `arrive` al llegar a su sitio. */
const ERRAND: Readonly<Partial<Record<ParkWalker['act'], true>>> = { lead: true, follow: true, greet: true, peek: true }
export const onErrand = (w: ParkWalker): boolean => ERRAND[w.act] === true

export class SocialLife {
  private timer: number = SOCIAL_LIFE.greetFirst
  /** Saludo en curso: quién está a cada lado, segundos que dura y los que hace que se encontraron (−1 = aún no). */
  private left: ParkWalker | null = null
  private right: ParkWalker | null = null
  private t = 0
  private met = -1
  /** (L5·37) En una Pradera Mixta se encuentran donde les pilla; si no, cada uno en su baranda (NaN). */
  private spotL = NaN
  private spotR = NaN

  constructor(private readonly host: SocialHost, private readonly rng: Rng) {}

  /** `open`: el Parque está a la vista y en calma. */
  update(dt: number, open: boolean): void {
    if (this.left && this.right) this.greeting(this.left, this.right, dt)
    else if (open) {
      this.timer -= dt
      if (this.timer > 0) return
      // Si nadie está a mano, lo intenta de nuevo enseguida.
      this.timer = this.invite() ? randRange(this.rng, SOCIAL_LIFE.greetEvery[0], SOCIAL_LIFE.greetEvery[1]) : SOCIAL_LIFE.greetRetry
    }
  }

  /** Está citado en la baranda: no se le manda a otra cosa mientras tanto. */
  private booked(w: ParkWalker): boolean {
    return w === this.left || w === this.right
  }

  // ---------------------------------------------------------------- (L5·32) saludos

  /** Elige dos recintos seguidos con la linde a la vista y manda a uno de cada a la baranda. */
  private invite(): boolean {
    const plots = this.host.plots()
    let before: Plot | null = null
    let best: readonly [ParkWalker, ParkWalker] | null = null
    let top = -1
    for (const p of plots) if (p.mate !== null && this.rng() < MEADOW.mingleShare && this.host.inView(p.left, p.right, -120) && this.mingle(p)) return true
    for (const p of plots) {
      if (p.id === null) continue
      const a = before
      before = p
      if (!a || a.id === null || a.kind !== p.kind || !this.host.inView(a.right, p.left, -50)) continue
      const l = this.edge(a, 1)
      const r = this.edge(p, -1)
      if (!l || !r) continue
      // Al azar entre los que se ven; un curioso se anima antes.
      const score = this.rng() + (l.persona === 'curious' || r.persona === 'curious' ? 0.6 : 0)
      if (score <= top) continue
      top = score
      best = [l, r]
    }
    if (best) this.greet(best[0], best[1])
    return best !== null
  }

  /** Quien está más cerca de esa linde, sea de la especie que sea. */
  private edge(p: Plot, side: 1 | -1): ParkWalker | null {
    const a = p.id !== null && this.awake(p.id) ? this.nearest(p.id, side) : null
    const b = p.mate !== null && this.awake(p.mate) ? this.nearest(p.mate, side) : null
    if (!a || !b) return a ?? b
    return this.trip(b, side) < this.trip(a, side) ? b : a
  }

  /** (L5·37) Dos vecinos de la Pradera Mixta, uno de cada especie, se acercan a olerse. Falso si no hay pareja a mano. */
  mingle(p: Plot): boolean {
    if (p.id === null || p.mate === null || !this.awake(p.id) || !this.awake(p.mate)) return false
    let l: ParkWalker | null = null
    let r: ParkWalker | null = null
    let gap = (p.right - p.left) * MEADOW.reach
    for (const a of this.host.walkers) {
      if (a.species !== p.id || !easy(a)) continue
      for (const b of this.host.walkers) {
        if (b.species !== p.mate || !easy(b)) continue
        const d = Math.abs(b.x - a.x)
        // Ni pegados (tendrían que recular) ni con otro animal en medio.
        if (d >= gap || d < (this.nose(a) + this.nose(b)) * 0.96 || this.host.walkers.some((o) => o !== a && o !== b && o.left === a.left && !o.crib && !o.baby && (o.x - a.x) * (o.x - b.x) < 0)) continue
        gap = d
        l = a.x < b.x ? a : b
        r = a.x < b.x ? b : a
      }
    }
    if (!l || !r) return false
    // Cada uno anda según su paso: llegan a la vez.
    const vl = SPECIES[l.species].walkSpeed
    const vr = SPECIES[r.species].walkSpeed
    const near = Math.min(gap, this.nose(l) + this.nose(r))
    const at = l.x + (gap - near) * (vl / (vl + vr))
    this.greet(l, r, at, at + near)
    return true
  }

  private nose(w: ParkWalker): number {
    return DISTRICTS.landHalf[SPECIES[w.species].size] * MEADOW.nose
  }

  private awake(id: SpeciesId): boolean {
    const { diet } = SPECIES[id]
    if (diet !== 'swimmer' && (this.host.isWet || (this.host.isNight && !NOCTURNAL.has(id)))) return false
    return this.host.settledIn(id)
  }

  /** El adulto libre con la baranda más a mano (`side`: la suya queda a la derecha o a la izquierda). */
  private nearest(id: SpeciesId, side: 1 | -1): ParkWalker | null {
    let best: ParkWalker | null = null
    let gap = Infinity
    for (const w of this.host.walkers) {
      if (w.species !== id || !free(w) || w.perchY >= 0) continue
      const d = (side === 1 ? w.maxX - w.x : w.x - w.minX) - (w.persona === 'curious' ? 60 : 0)
      if (d < gap) {
        gap = d
        best = w
      }
    }
    return best && this.trip(best, side) < SOCIAL_LIFE.greetWait ? best : null
  }

  /** Segundos que tarda en llegar a esa baranda. */
  private trip(w: ParkWalker, side: 1 | -1): number {
    const at = side === 1 ? this.spotL : this.spotR
    if (!Number.isNaN(at)) return Math.abs(at - w.x) / (SPECIES[w.species].walkSpeed * SOCIAL_LIFE.greetPace)
    return (side === 1 ? w.maxX - w.x : w.x - w.minX) / (SPECIES[w.species].walkSpeed * SOCIAL_LIFE.greetPace)
  }

  /** Se citan en la linde que comparten (o en `xl` y `xr`, dentro del mismo recinto): sale primero el que está más lejos y el otro, a tiempo de llegar a la vez. */
  greet(l: ParkWalker, r: ParkWalker, xl = NaN, xr = NaN): void {
    this.left = l
    this.right = r
    this.spotL = xl
    this.spotR = xr
    this.t = 0
    this.met = -1
    if (this.trip(l, 1) >= this.trip(r, -1)) this.walkUp(l, 1)
    else this.walkUp(r, -1)
  }

  private walkUp(w: ParkWalker, side: 1 | -1): void {
    const at = side === 1 ? this.spotL : this.spotR
    this.send(w, 'greet', !Number.isNaN(at) ? at : side === 1 ? w.maxX : w.minX, side)
    w.laneGoal = 0.45
  }

  private send(w: ParkWalker, act: 'greet' | 'peek' | 'lead' | 'follow', goal: number, face: 1 | -1, hold = 0): void {
    w.act = act
    w.goal = Math.min(w.maxX, Math.max(w.minX, goal))
    w.face = face
    w.hold = hold
    w.pose = 'walk'
    w.timer = 2
  }

  private greeting(l: ParkWalker, r: ParkWalker, dt: number): void {
    this.t += dt
    const goes = l.act === 'greet'
    const comes = r.act === 'greet'
    // A uno lo han llamado para otra cosa (o ya no está): el otro no se queda esperando.
    if (!this.host.walkers.includes(l) || !this.host.walkers.includes(r) || (!goes && !comes) || (this.met >= 0 && !(goes && comes))) return this.part(l, r)
    if (goes !== comes) {
      if (this.t > SOCIAL_LIFE.greetWait * 1.5) return this.part(l, r)
      const late = goes ? r : l
      const side = goes ? -1 : 1
      if ((Number.isNaN(this.spotL) ? free(late) : easy(late)) && late.perchY < 0 && this.trip(goes ? l : r, goes ? 1 : -1) <= this.trip(late, side) + 0.4) this.walkUp(late, side)
      return
    }
    if (this.met < 0) {
      if (Number.isNaN(l.goal) && Number.isNaN(r.goal)) this.meet(l, r)
      else if (this.t > SOCIAL_LIFE.greetWait * 1.5) this.part(l, r)
      return
    }
    this.met += dt
    this.act(l, r.species)
    this.act(r, l.species)
    if (this.met >= SOCIAL_LIFE.greetSeconds) this.part(l, r)
  }

  private meet(l: ParkWalker, r: ParkWalker): void {
    this.met = 0
    l.timer = r.timer = SOCIAL_LIFE.greetSeconds + 0.5
    this.host.say(l, greetBubble(l.species, r.species), SOCIAL_LIFE.greetSeconds - 0.6)
    this.host.say(r, greetBubble(r.species, l.species), SOCIAL_LIFE.greetSeconds - 0.6)
    this.host.wow((l.x + r.x) / 2)
  }

  /** Los rivales se plantan y rugen; los amigos se saludan con una inclinación; los demás solo se miran. */
  private act(w: ParkWalker, other: SpeciesId): void {
    const { diet } = SPECIES[w.species]
    const k = affinity(w.species, other)
    const t = this.met
    if (k === 'rival') w.pose = t < 1.4 || (t > 2.6 && t < 3.8) ? 'roar' : 'idle'
    else if (k === 'friend' && diet !== 'flyer') w.pose = (t > 0.7 && t < 1.6) || (t > 2.5 && t < 3.4) ? 'eat' : 'idle'
    else w.pose = 'idle'
  }

  private part(l: ParkWalker, r: ParkWalker): void {
    this.left = this.right = null
    this.spotL = this.spotR = NaN
    for (const w of [l, r]) {
      if (w.act !== 'greet') continue
      w.act = 'none'
      w.goal = NaN
      w.pose = 'idle'
      w.timer = Math.min(w.timer, 0.6)
    }
  }

  // ---------------------------------------------------------------- (L5·35) tras el líder

  /** El líder llama y se pone en marcha hacia el comedero o el agua; los demás lo siguen en fila. Falso si no hay marcha. */
  march(id: SpeciesId): boolean {
    let boss: ParkWalker | null = null
    let mates = 0
    for (const w of this.host.walkers) {
      if (w.species !== id || w.baby || w.crib) continue
      if (w.lead) boss = w
      else if (free(w) && w.perchY < 0 && !this.booked(w)) mates++
    }
    if (!boss || !free(boss) || this.booked(boss) || boss.perchY >= 0 || mates === 0) return false
    const { diet, size, walkSpeed } = SPECIES[id]
    if (diet === 'flyer') return this.flock(boss)
    const e = this.host.enclosure(id)
    const right = e?.enrich === true ? this.host.feederX(boss) : boss.shoreX >= 0 ? boss.shoreX + 26 : boss.maxX - 6
    const left = boss.minX + 6
    // Hacia el lado que tiene delante; si ya está allí, cruza hasta el otro.
    const far = Math.abs(right - boss.x) > 90
    const side: 1 | -1 = far ? 1 : -1
    const dest = far ? right : left
    if (Math.abs(dest - boss.x) < 60) return false
    const room = diet === 'swimmer' ? Math.max(40, DISTRICTS.halfW[size] * DISTRICTS.room.water) : DISTRICTS.landHalf[size] * DISTRICTS.room.land
    const speed = walkSpeed * SOCIAL_LIFE.pace
    this.send(boss, 'lead', dest, side, SOCIAL_LIFE.call)
    this.host.say(boss, 'note')
    if (diet === 'swimmer') boss.laneGoal = 0.55
    // El que va más adelantado, el primero de la fila.
    for (let k = 1; k <= mates; k++) {
      let next: ParkWalker | null = null
      for (const w of this.host.walkers) {
        if (w.species !== id || w === boss || !free(w) || w.perchY >= 0 || this.booked(w)) continue
        if (!next || (w.x - next.x) * side > 0) next = w
      }
      if (!next) break
      const slot = dest - side * room * k
      if (slot < next.minX || slot > next.maxX) break
      // Espera a que el líder pase por delante y arranca detrás; si ya está más allá de su sitio, no recula.
      const pass = Math.max(0, (next.x - boss.x) * side + room * 0.7) / speed
      const ahead = (slot - next.x) * side <= 0
      this.send(next, 'follow', ahead ? next.x : slot, side, SOCIAL_LIFE.call + Math.max(pass, SOCIAL_LIFE.lag * k) + (ahead ? Math.abs(dest - boss.x) / speed * 0.6 : 0))
      if (diet === 'swimmer') next.laneGoal = 0.55
    }
    return true
  }

  /** Los voladores planean en círculo, uno detrás de otro. */
  private flock(boss: ParkWalker): boolean {
    this.host.circle(boss)
    if (boss.act !== 'circle') return false
    this.host.say(boss, 'note')
    let k = 0
    for (const w of this.host.walkers) {
      if (w.species !== boss.species || w === boss || !free(w) || w.perchY >= 0) continue
      this.host.circle(w)
      w.turn = boss.turn - SOCIAL_LIFE.flock * ++k
      w.timer = boss.timer
    }
    return true
  }

  // ---------------------------------------------------------------- llegadas

  /** `w` ha llegado adonde iba. */
  arrive(w: ParkWalker): void {
    w.dir = w.face
    w.pose = 'idle'
    if (w.act === 'greet') {
      w.timer = SOCIAL_LIFE.greetWait
      return
    }
    if (w.act === 'peek') {
      w.timer = PERSONA.seconds.peek
      this.host.say(w, 'curious')
      this.host.wow(w.x)
      return
    }
    const { diet } = SPECIES[w.species]
    const fed = w.face === 1 && this.host.enclosure(w.species)?.enrich === true
    const boss = w.act === 'lead'
    w.act = 'none'
    if (boss) this.host.wow(w.x)
    if (boss && fed && diet === 'herbivore') return this.host.graze(w)
    // Sin comedero de ese lado, la charca: todos beben a la vez.
    if (!fed && diet !== 'swimmer') w.act = 'drink'
    w.pose = 'eat'
    w.timer = SOCIAL_LIFE.feed
    if (boss) this.host.say(w, 'heart')
  }

  // ---------------------------------------------------------------- (L5·31) carácter

  /** Al decidir qué hacer, a veces manda el carácter. */
  whim(w: ParkWalker): void {
    if (w.baby || this.booked(w) || w.act !== 'none' || !Number.isNaN(w.goal) || w.pose === 'roar' || this.rng() >= PERSONA.chance[w.persona]) return
    const { diet } = SPECIES[w.species]
    const air = diet === 'flyer'
    const sea = diet === 'swimmer'
    const s = PERSONA.seconds
    switch (w.persona) {
      case 'curious': {
        if (this.host.isWet) return
        if (air) {
          // Baja a ver de cerca a quien lo mira.
          w.laneGoal = 0.95
          this.host.say(w, 'curious')
          return
        }
        const x = this.host.guestNear(w.x)
        if (Number.isNaN(x)) return
        if (sea) w.laneGoal = 0.05
        this.send(w, 'peek', x, x >= w.x ? 1 : -1)
        return
      }
      case 'sleepy': {
        const nap = randRange(this.rng, s.nap[0], s.nap[1])
        if (air) this.host.perch(w, 'sleep', nap)
        else {
          if (sea) w.laneGoal = 1
          else w.act = 'sleep'
          w.pose = 'idle'
          w.timer = nap
        }
        if (!air || w.perchY >= 0) this.host.say(w, 'zzz')
        return
      }
      case 'glutton':
        if (air) this.host.perch(w, 'perch', DISTRICTS.restMin)
        else if (diet === 'herbivore') return this.host.toFeeder(w)
        else if (!sea && this.host.enclosure(w.species)?.enrich === true) {
          w.goal = this.host.feederX(w)
          w.pose = 'walk'
          return
        } else {
          w.pose = 'eat'
          w.timer = 4
        }
        this.host.say(w, 'heart')
        return
      case 'playful':
        if (air) this.host.circle(w)
        else if (sea) this.host.leap(w)
        else {
          w.act = 'frolic'
          w.pose = 'walk'
          w.timer = s.frolic
        }
        this.host.say(w, 'note')
        this.host.wow(w.x, sea)
        return
      case 'lookout':
        this.host.say(w, 'wary')
        if (air) return this.host.perch(w, 'perch', DISTRICTS.restMin)
        if (sea) w.laneGoal = 0
        w.act = 'watch'
        w.pose = 'idle'
        w.face = w.dir === 1 ? -1 : 1
        w.timer = s.watch
        return
      case 'photogenic':
        this.host.say(w, 'flash')
        this.host.wow(w.x, true)
        if (air) return this.host.circle(w)
        if (sea) return this.host.leap(w)
        w.act = 'pose'
        w.pose = 'idle'
        w.timer = s.pose
    }
  }

  /** Cuánto cambia el sueño nocturno con el carácter. */
  static night(w: ParkWalker): number {
    return w.persona === 'sleepy' ? PERSONA.night : w.persona === 'lookout' ? -PERSONA.night : 0
  }

  /** Salto alegre (px sobre el suelo) de un animal que retoza. */
  static hop(w: ParkWalker): number {
    if (w.act !== 'frolic') return 0
    return Math.abs(Math.sin((w.timer / PERSONA.hopSeconds) * Math.PI)) * PERSONA.hop[SPECIES[w.species].size]
  }
}
