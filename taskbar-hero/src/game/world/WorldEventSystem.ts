import { AnimState } from '../graphics/SpriteAnimator'
import { generateItem, ITEM_SLOTS, RARITIES, type Item } from '../items/ItemCatalog'
import { rollRarity } from '../items/LootEngine'
import { pick, pointInRect, randRange, type Rect, type Rng } from '../types'

/** Eventos sorpresa en la barra de tareas: Goblin del Tesoro y Mercader Ambulante. */
export const WORLD_EVENTS = {
  minInterval: 10 * 60,
  maxInterval: 15 * 60,
  goblinSpeed: 210,
  goblinGoldMult: 8,
  merchantDuration: 60,
  merchantDiscount: 0.4,
} as const

export type WorldEventKind = 'goblin' | 'merchant'

interface EventEntity {
  x: number
  feetY: number
  readonly width: number
  readonly height: number
  readonly anim: AnimState
}

function boundsOf(e: EventEntity): Rect {
  return { x: e.x, y: e.feetY - e.height, width: e.width, height: e.height }
}

export class TreasureGoblin implements EventEntity {
  readonly width = 28
  readonly height = 34
  readonly anim = new AnimState()
  x = -40
  feetY = 0
  caught = false
  constructor() {
    this.anim.loop('walk')
  }
  get centerX(): number {
    return this.x + this.width / 2
  }
}

export class Merchant implements EventEntity {
  readonly width = 30
  readonly height = 44
  readonly anim = new AnimState()
  x = 0
  feetY = 0
  timeLeft: number = WORLD_EVENTS.merchantDuration
  sold = false
  constructor(
    readonly offer: Item,
    readonly basePrice: number,
    readonly price: number,
  ) {}
  get centerX(): number {
    return this.x + this.width / 2
  }
}

export class WorldEventSystem {
  goblin: TreasureGoblin | null = null
  merchant: Merchant | null = null
  /** Segundos hasta el próximo evento. */
  timer: number

  constructor(private readonly rng: Rng) {
    this.timer = this.nextInterval()
  }

  private nextInterval(): number {
    return randRange(this.rng, WORLD_EVENTS.minInterval, WORLD_EVENTS.maxInterval)
  }

  /** Lanza un evento ya (botón de prueba) o al azar cuando llega el temporizador. */
  trigger(kind: WorldEventKind, width: number, feetY: number, wave: number, luck: number, now = 0): void {
    if (kind === 'goblin') {
      const g = new TreasureGoblin()
      g.feetY = feetY
      this.goblin = g
    } else {
      const rarity = rollRarity(this.rng, 'merchant', luck)
      const offer = generateItem(this.rng, pick(this.rng, ITEM_SLOTS), wave, rarity, now)
      const mult = RARITIES[rarity].mult
      const basePrice = Math.round((60 + wave * 20) * mult * mult)
      const m = new Merchant(offer, basePrice, Math.round(basePrice * (1 - WORLD_EVENTS.merchantDiscount)))
      m.x = width - 90
      m.feetY = feetY
      this.merchant = m
    }
  }

  /** Devuelve el tipo de evento que debe empezar en este frame (o null). */
  update(dt: number, width: number): WorldEventKind | null {
    const g = this.goblin
    if (g) {
      g.anim.update(dt)
      if (!g.caught) g.x += WORLD_EVENTS.goblinSpeed * dt
      if (g.caught || g.x > width + 40) this.goblin = null
    }
    const m = this.merchant
    if (m) {
      m.anim.update(dt)
      m.timeLeft -= dt
      if (m.timeLeft <= 0) this.merchant = null
    }
    if (this.goblin || this.merchant) return null
    this.timer -= dt
    if (this.timer > 0) return null
    this.timer = this.nextInterval()
    return this.rng() < 0.5 ? 'goblin' : 'merchant'
  }

  hitGoblin(x: number, y: number): boolean {
    const g = this.goblin
    return g !== null && !g.caught && pointInRect(x, y, boundsOf(g), 4)
  }

  hitMerchant(x: number, y: number): boolean {
    const m = this.merchant
    // Incluye el "!" flotante sobre su cabeza.
    return m !== null && !m.sold && pointInRect(x, y, { ...boundsOf(m), y: m.feetY - m.height - 18, height: m.height + 18 }, 3)
  }

  resize(width: number, feetY: number): void {
    if (this.goblin) this.goblin.feetY = feetY
    if (this.merchant) {
      this.merchant.feetY = feetY
      this.merchant.x = width - 90
    }
  }
}

