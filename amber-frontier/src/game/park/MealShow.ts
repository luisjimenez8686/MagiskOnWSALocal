import { DISTRICTS, MEAL } from '../config'
import type { ParkSystem, ParkWalker } from '../ParkSystem'
import { AMPHIBIOUS, SPECIES, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import type { Plot } from './ParkMap'

/** Cómo llega la comida: la grúa del pescado en el Oceanario, la entrega especial del dron de carga en tierra y la bandeja del Aviario. */
export type MealKind = 'crane' | 'drone' | 'tray'

export interface MealState {
  /** Segundos activos hasta la próxima (0 = lista: empieza en cuanto se mire el Parque). */
  wait: number
  served: number
}

export const newMeal = (): MealState => ({ wait: MEAL.first, served: 0 })

/**
 * (L5·41) Show de Recinto: cada veinte minutos activos un recinto entra en su Hora de Comida. El público se agolpa delante, los
 * animales acuden y las propinas de allí valen el doble. Si el Parque no está a la vista, la comida espera. Lógica pura.
 */
export class MealShow {
  /** Segundos que quedan (0 = no hay). */
  left = 0
  plot: Plot | null = null
  kind: MealKind = 'drone'
  /** Dónde se sirve (px del parque). */
  x = 0
  /** Propinas que ha dejado esta función. */
  tips = 0
  private ready = 0
  private beat = 0
  private last: SpeciesId | null = null

  constructor(private readonly rng: Rng) {}

  get on(): boolean {
    return this.left > 0
  }

  /** Segundos desde que empezó. */
  get t(): number {
    return MEAL.seconds - this.left
  }

  /** ¿Está ya la comida servida (ni llegando ni recogiéndose)? */
  get served(): boolean {
    return this.left > MEAL.leave && this.t >= MEAL.arrive
  }

  /** ¿Es ese el recinto que come? */
  at(id: SpeciesId): boolean {
    return this.left > 0 && this.plot !== null && (this.plot.id === id || this.plot.mate === id)
  }

  /** ¿Cae `x` delante del recinto que come? */
  covers(x: number): boolean {
    return this.left > 0 && this.plot !== null && x >= this.plot.left && x <= this.plot.right
  }

  /** Sitio del público número `i` de `n`, repartidos sin formar una fila perfecta. */
  spot(i: number, n: number): number {
    const p = this.plot
    if (!p) return 0
    const w = p.right - p.left - MEAL.margin * 2
    return p.left + MEAL.margin + (w * (i + 0.5 + Math.sin(i * 2.4 + p.left) * 0.32)) / Math.max(1, n)
  }

  update(dt: number, park: ParkSystem, open: boolean): 'start' | 'end' | null {
    const s = park.state.meal
    if (this.left > 0) {
      this.left = Math.max(0, this.left - dt)
      // El plano puede rehacerse a media comida (una obra nueva): sigue al recinto, o termina si ya no está.
      let p: Plot | null = null
      for (const q of park.plots()) if (q.id === this.last) p = q
      if (!p) this.left = 0
      else if (p !== this.plot) this.place(p)
      if (this.left > 0) {
        this.call(dt, park)
        return null
      }
      s.wait = MEAL.every
      s.served++
      this.plot = null
      for (const w of park.walkers) if (w.act === 'feast') {
        w.act = 'none'
        w.goal = NaN
        w.timer = 0
      }
      return 'end'
    }
    s.wait = Math.max(0, s.wait - dt)
    if (s.wait > 0 || !open) {
      this.ready = 0
      return null
    }
    // Deja que el Parque lleve un momento a la vista.
    this.ready += dt
    if (this.ready < MEAL.settle) return null
    this.ready = 0
    const p = this.choose(park)
    return p && this.start(p) ? 'start' : null
  }

  start(p: Plot): boolean {
    if (p.id === null) return false
    this.last = p.id
    this.left = MEAL.seconds
    this.tips = 0
    this.beat = 0
    this.place(p)
    return true
  }

  private place(p: Plot): void {
    const id = p.id
    this.plot = p
    if (id === null) return
    const w = p.right - p.left
    const diet = SPECIES[id].diet
    this.kind = diet === 'swimmer' ? 'crane' : diet === 'flyer' ? 'tray' : 'drone'
    this.x = Math.round(p.left + w * (this.kind === 'crane' ? MEAL.at.lagoon : this.kind === 'tray' ? MEAL.at.aviary : AMPHIBIOUS.has(id) ? MEAL.at.land * MEAL.at.shore : MEAL.at.land))
  }

  /** El recinto más centrado de los que se ven; el último que comió solo repite si no hay otro. */
  private choose(park: ParkSystem): Plot | null {
    let best: Plot | null = null
    let score = Infinity
    const mid = park.camera.x + park.width / 2
    for (const p of park.plots()) {
      if (p.id === null || park.isAway(p.id) || (p.mate !== null && park.isAway(p.mate))) continue
      const d = Math.abs((p.left + p.right) / 2 - mid) + (p.id === this.last ? 1e6 : 0)
      if (d >= score) continue
      score = d
      best = p
    }
    return best
  }

  /** Llama a comer a quien ande a lo suyo, y a cada bocado el público lo celebra. */
  private call(dt: number, park: ParkSystem): void {
    if (this.left <= MEAL.leave) return
    const land = this.kind === 'drone'
    if (!this.served && !land) return
    this.beat -= dt
    if (this.beat > 0) return
    // En tierra la oyen llegar y acuden antes de que esté servida.
    this.beat = this.served ? MEAL.beat : MEAL.beat / 3
    if (land) this.gather(park)
    else this.feed(park)
    if (this.served) park.wow(this.x, true)
  }

  /** En tierra se reparten a los lados de la comida, sin cruzarse: el que está más a la izquierda, por la izquierda. */
  private gather(park: ParkSystem): void {
    let n = 0
    let room = 0
    for (const w of park.walkers) {
      if (!this.eats(w)) continue
      n++
      if (!w.baby) room = Math.max(room, DISTRICTS.landHalf[SPECIES[w.species].size] * (AMPHIBIOUS.has(w.species) ? DISTRICTS.room.shore : DISTRICTS.room.land) * MEAL.apart)
    }
    if (n === 0) return
    const left = Math.ceil(n / 2)
    for (const w of park.walkers) {
      if (!this.eats(w)) continue
      if (w.act === 'feast') {
        // Los que ya esperaban empiezan a comer en cuanto se sirve.
        if (this.served && Number.isNaN(w.goal)) w.pose = 'eat'
        continue
      }
      if (!free(w)) continue
      let rank = 0
      for (const o of park.walkers) if (o !== w && this.eats(o) && (o.x < w.x || (o.x === w.x && o.phase < w.phase))) rank++
      const side = rank < left ? -1 : 1
      const line = side < 0 ? left - 1 - rank : rank - left
      const to = this.x + side * (room || DISTRICTS.landHalf[SPECIES[w.species].size] * 0.8) * (0.5 + line)
      w.act = 'feast'
      w.goal = Math.min(w.maxX, Math.max(w.minX, to))
      w.face = side < 0 ? 1 : -1
      w.pose = 'walk'
      w.timer = Math.max(1, this.left)
    }
  }

  /** En el agua saltan por turnos bajo la grúa; en el aire, vuelan en círculo alrededor de la bandeja. */
  private feed(park: ParkSystem): void {
    let n = 0
    for (const w of park.walkers) if (this.eats(w) && !w.baby) n++
    if (n === 0) return
    let turn = Math.floor(this.rng() * n)
    for (const w of park.walkers) {
      if (!this.eats(w)) continue
      const mine = !w.baby && turn-- === 0
      if (this.kind === 'tray') {
        if (w.act !== 'circle' && w.perchY < 0) park.circle(w)
        continue
      }
      if (w.act === 'leap') continue
      if (mine && Math.abs(w.x - this.x) < DISTRICTS.halfW[SPECIES[w.species].size] * 2.4) {
        w.goal = NaN
        park.leap(w)
        continue
      }
      if (w.act === 'feast' || !free(w)) continue
      w.act = 'feast'
      const half = DISTRICTS.halfW[SPECIES[w.species].size]
      const side = w.x <= this.x ? -1 : 1
      w.goal = Math.min(w.maxX, Math.max(w.minX, this.x + side * half * (0.5 + this.rng() * 0.9)))
      w.face = side < 0 ? 1 : -1
      w.laneGoal = this.rng() * 0.25
      w.pose = 'walk'
      w.timer = Math.max(1, this.left)
    }
  }

  private eats(w: ParkWalker): boolean {
    return this.at(w.species) && !w.crib && !w.out && w.care === 'none'
  }
}

/** No lo interrumpe si duerme al raso, se cobija con su cría o atiende a alguien. */
const free = (w: ParkWalker): boolean => w.act !== 'shelter' && w.act !== 'butt' && w.act !== 'leap' && w.act !== 'greet'
