import { MINE, RAIL } from '../config'
import type { MineCart } from './MineCrew'

const LAND = MINE.lift.halfW + MINE.cart.w / 2 + 8

/** x (sin signo) del centro del apartadero de una vía cuyo tajo está a `edge` px del pozo: a mitad de camino, en pasos fijos. */
export function sidingOf(edge: number): number {
  return LAND + Math.max(1, Math.round((edge - MINE.posts.cart - LAND) / 2 / RAIL.step)) * RAIL.step
}

/** Dónde se vacían las vagonetas, junto al montacargas (px, sin signo). */
export const LANDING = LAND

/** 0–1: cuánto se separan las dos vías en un punto, a `d` px del centro del apartadero. */
export function parting(d: number): number {
  const k = Math.max(0, Math.min(1, (RAIL.siding / 2 - Math.abs(d)) / 26))
  return k * k * (3 - 2 * k)
}

/**
 * (L5·11) La vía de un lado de la galería. Mientras el tajo está cerca hay una sola vagoneta, que alguien empuja; en
 * cuanto la vía es larga, dos atadas al mismo cable: una baja llena al montacargas mientras la otra sube vacía, y se
 * cruzan en el apartadero. Lógica pura, sin crear nada por el camino.
 */
export class RailLine {
  /** La del tajo y la que está al otro extremo del cable. */
  cart: MineCart = { x: 0, load: 0, rolled: 0, lane: 1 }
  twin: MineCart = { x: 0, load: 0, rolled: 0, lane: -1 }
  /** Cable en marcha. */
  on = false
  /** Apartadero (px del pozo), el anterior y 0–1 cuánto se ve ya el nuevo. */
  siding = 0
  last = 0
  mix = 1
  /** 0–1: cuánto se ven la vagoneta de este lado y el cable con su pareja. */
  shown = 0
  tied = 0
  private from = 0
  private to = 0
  private k = 0
  private v = 0
  private idle = 0
  private used = false

  constructor(readonly side: 1 | -1) {}

  /** Llegan a la galería: cada cosa en su sitio. */
  settle(edge: number, linked: boolean, working: boolean, any: boolean): void {
    this.cart.x = this.side * Math.max(MINE.lift.halfW + 34, edge - MINE.posts.cart)
    this.twin.x = this.side * LAND
    if (!working && !linked) this.cart.x = this.twin.x
    this.cart.load = this.twin.load = 0
    this.on = false
    this.idle = 0
    this.used = working
    this.siding = this.last = this.side * sidingOf(edge)
    this.mix = 1
    this.shown = working || any ? 1 : 0
    this.tied = linked ? 1 : 0
  }

  /** Se queda con la vagoneta del otro lado (la llevan a mano hasta aquí). */
  take(q: RailLine): void {
    const c = this.cart
    this.cart = q.cart
    q.cart = c
    this.shown = 1
    q.shown = 0
    this.used = true
    q.used = false
  }

  /** Avanza. Devuelve true cuando una llena acaba de llegar al montacargas. */
  update(dt: number, edge: number, linked: boolean, working: boolean, any: boolean): boolean {
    if (working) this.used = true
    this.shown = fade(this.shown, this.used || any, dt)
    this.tied = fade(this.tied, linked, dt)
    if (this.mix < 1) this.mix = Math.min(1, this.mix + dt / 1.6)
    if (!linked) return false
    const { cart, twin, side } = this
    const base = side * (edge - MINE.posts.cart)
    if (!this.on) {
      // La que se está cargando acompaña al tajo, despacio.
      const d = base - cart.x
      if (Math.abs(d) > 0.5) roll(cart, cart.x + Math.sign(d) * Math.min(Math.abs(d), 14 * dt))
      const at = side * sidingOf(edge)
      if (at !== this.siding && this.mix >= 1) {
        this.last = this.siding
        this.siding = at
        this.mix = 0
      }
      this.idle += dt
      const full = cart.load >= MINE.cart.room
      if (full ? this.idle < RAIL.pause : cart.load === 0 || this.idle < RAIL.wait) return false
      this.on = true
      this.from = cart.x
      this.to = base
      this.k = this.v = 0
      return false
    }
    // La llena va de 0 a 1; la vacía ajusta el paso para cruzarse con ella justo en el apartadero.
    const end = side * LAND
    const way = Math.max(1, Math.abs(this.from - end))
    this.v = Math.min(RAIL.speed, this.v + RAIL.accel * dt, Math.sqrt(2 * RAIL.accel * (1 - this.k) * way) + 2)
    this.k = Math.min(1, this.k + (this.v * dt) / way)
    roll(cart, this.from + (end - this.from) * this.k)
    const span = Math.max(1, Math.abs(this.to - end))
    const meet = between((Math.abs(this.from) - Math.abs(this.siding)) / way)
    const cross = between((Math.abs(this.siding) - LAND) / span)
    const q = this.k < meet ? (cross * this.k) / meet : cross + ((1 - cross) * (this.k - meet)) / (1 - meet)
    roll(twin, end + (this.to - end) * q)
    if (this.k < 1) return false
    // La vacía es ahora la del tajo.
    this.on = false
    this.idle = 0
    this.cart = twin
    this.twin = cart
    cart.load = 0
    return true
  }
}

const between = (v: number): number => Math.max(0.05, Math.min(0.95, v))
const fade = (v: number, on: boolean, dt: number): number => (on ? Math.min(1, v + dt / 1.4) : Math.max(0, v - dt / 1.4))

function roll(c: MineCart, x: number): void {
  c.rolled += x - c.x
  c.x = x
}
