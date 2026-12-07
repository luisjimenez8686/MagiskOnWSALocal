import { GAME_FEEL } from '../config'
import type { Rarity } from '../items/ItemCatalog'

/** Objeto Épico+ que cae al suelo con parábola y rebote. Es solo presentación: el objeto YA está en la bóveda. */
export interface LootDrop {
  active: boolean
  x: number
  y: number
  vx: number
  vy: number
  /** Línea del suelo donde rebota. */
  groundY: number
  /** Segundos desde que cayó. */
  time: number
  bounces: number
  rarity: Rarity
  color: string
  /** Recogido: se eleva y se desvanece (s desde la recogida, −1 = no). */
  collected: number
  /** La mascota va a por él. */
  fetching: boolean
}

const GRAVITY = 520
const BOUNCE = 0.42
/** Hitbox del objeto en el suelo (generosa para clicar fácil). */
export const DROP_HIT = { w: 14, h: 16 } as const
const COLLECT_FADE = 0.45

/** Pool fijo de 8 objetos en el suelo. Lógica pura; el renderer (`src/render/LootDropPool.ts`) solo los lee. */
export class LootDropFx {
  readonly slots: LootDrop[] = []

  constructor() {
    for (let i = 0; i < GAME_FEEL.maxDrops; i++) {
      this.slots.push({
        active: false, x: 0, y: 0, vx: 0, vy: 0, groundY: 0, time: 0, bounces: 0,
        rarity: 'epic', color: '#fff', collected: -1, fetching: false,
      })
    }
  }

  spawn(x: number, y: number, groundY: number, rarity: Rarity, color: string, dir: number): void {
    let s = this.slots.find((d) => !d.active)
    if (!s) {
      // Pool lleno: el más viejo se recoge solo.
      let oldest = this.slots[0]
      for (const d of this.slots) if (oldest && d.time > oldest.time) oldest = d
      s = oldest
    }
    if (!s) return
    s.active = true
    s.x = x
    s.y = y
    s.vx = 34 * dir
    s.vy = -150
    s.groundY = groundY
    s.time = 0
    s.bounces = 0
    s.rarity = rarity
    s.color = color
    s.collected = -1
    s.fetching = false
  }

  /** Avanza la física. Devuelve cuántos se recogieron solos este frame (para el sonido). */
  update(dt: number): number {
    let auto = 0
    for (const d of this.slots) {
      if (!d.active) continue
      d.time += dt
      if (d.collected >= 0) {
        d.collected += dt
        d.y -= 30 * dt
        if (d.collected >= COLLECT_FADE) d.active = false
        continue
      }
      if (d.bounces < 3) {
        d.vy += GRAVITY * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
        if (d.y >= d.groundY) {
          d.y = d.groundY
          d.bounces++
          d.vy = -d.vy * BOUNCE
          d.vx *= 0.5
          if (d.bounces >= 3 || Math.abs(d.vy) < 20) {
            d.bounces = 3
            d.vy = 0
            d.vx = 0
          }
        }
      }
      if (d.time >= GAME_FEEL.dropAutoCollect) {
        d.collected = 0
        auto++
      }
    }
    return auto
  }

  /** ¿Está en el suelo? (ya no rebota y no se ha recogido) */
  landed(d: LootDrop): boolean {
    return d.active && d.collected < 0 && d.bounces >= 3
  }

  /** Índice del objeto bajo el punto (o −1). */
  hitTest(px: number, py: number): number {
    for (let i = 0; i < this.slots.length; i++) {
      const d = this.slots[i]
      if (!d || !d.active || d.collected >= 0) continue
      if (px >= d.x - DROP_HIT.w / 2 && px <= d.x + DROP_HIT.w / 2 && py >= d.y - DROP_HIT.h && py <= d.y + 3) return i
    }
    return -1
  }

  collect(i: number): boolean {
    const d = this.slots[i]
    if (!d || !d.active || d.collected >= 0) return false
    d.collected = 0
    return true
  }

  scroll(dx: number): void {
    for (const d of this.slots) if (d.active) d.x -= dx
  }

  get any(): boolean {
    for (const d of this.slots) if (d.active) return true
    return false
  }

  clear(): void {
    for (const d of this.slots) d.active = false
  }
}
