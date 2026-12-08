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

/**
 * Encuentros de Camino: aparecen cada 15–25 min de juego ACTIVO (ni en el Bastión ni descansando),
 * nunca a la vez que el goblin o el mercader y como mucho uno.
 */
export const ROAD_EVENTS = {
  minInterval: 16 * 60,
  maxInterval: 24 * 60,
  altarDuration: 45,
  bardDuration: 90,
  /** La caravana se marcha si la oleada no termina en este tiempo. */
  caravanTimeout: 240,
  blessingSeconds: 8 * 60,
  blessingPct: 0.25,
  /** Bardo: % de vida máxima por segundo y carga de energía extra. */
  bardRegenPct: 0.02,
  bardEnergyPct: 0.25,
  /** Caravana: cada materia = (base + región·perRegion) · (1 + (nivel-1)·perTier). */
  caravanBase: 6,
  caravanPerRegion: 3,
  caravanPerTier: 0.2,
  /** Fundido de entrada/salida (s). */
  fade: 0.6,
} as const

export type RoadKind = 'altar' | 'bard' | 'caravan'
export const ROAD_KINDS: readonly RoadKind[] = ['altar', 'bard', 'caravan']
/** Encuentros posibles en una oleada de Jefe: la caravana nunca acompaña al Jefe. */
export const ROAD_KINDS_BOSS: readonly RoadKind[] = ['altar', 'bard']
export type BlessingKind = 'xp' | 'gold'

/** Tamaño lógico (en pantalla) de cada encuentro; el arte nativo se dibuja a x2. */
export const ROAD_SIZE: Readonly<Record<RoadKind, { w: number; h: number }>> = {
  altar: { w: 36, h: 44 },
  bard: { w: 32, h: 48 },
  caravan: { w: 80, h: 44 },
}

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

export class RoadEncounter implements EventEntity {
  readonly width: number
  readonly height: number
  readonly anim = new AnimState()
  x = 0
  feetY = 0
  timeLeft: number
  /** Resuelto (bendición elegida, caravana a salvo o fallida): se desvanece y desaparece. */
  resolved = false
  constructor(
    readonly kind: RoadKind,
    readonly duration: number,
  ) {
    this.width = ROAD_SIZE[kind].w
    this.height = ROAD_SIZE[kind].h
    this.timeLeft = duration
  }
  get centerX(): number {
    return this.x + this.width / 2
  }
  /** Opacidad del fundido de entrada y salida. */
  get alpha(): number {
    const f = ROAD_EVENTS.fade
    return Math.max(0, Math.min(1, (this.duration - this.timeLeft) / f, this.timeLeft / f))
  }
}

/** Estado guardado de los Encuentros de Camino. */
export interface RoadEventState {
  /** Segundos de juego activo hasta el próximo encuentro. */
  timer: number
  blessing: BlessingKind | null
  blessingLeft: number
}

export function newRoadEventState(rng: Rng = Math.random): RoadEventState {
  return { timer: randRange(rng, ROAD_EVENTS.minInterval, ROAD_EVENTS.maxInterval), blessing: null, blessingLeft: 0 }
}

/** Lee el estado guardado (v14); valores corruptos → por defecto. */
export function parseRoadEvents(raw: unknown, rng: Rng = Math.random): RoadEventState {
  const def = newRoadEventState(rng)
  if (typeof raw !== 'object' || raw === null) return def
  const o = raw as Record<string, unknown>
  const num = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, max) : null)
  const blessing = o['blessing'] === 'xp' || o['blessing'] === 'gold' ? o['blessing'] : null
  const left = num(o['blessingLeft'], ROAD_EVENTS.blessingSeconds) ?? 0
  return {
    timer: num(o['timer'], ROAD_EVENTS.maxInterval) ?? def.timer,
    blessing: blessing && left > 0 ? blessing : null,
    blessingLeft: blessing ? left : 0,
  }
}

/** Orbes de elección del Altar (oro a la izquierda, XP a la derecha), relativos al altar. */
export const ALTAR_ORB = { size: 14, gap: 6 } as const
const ORB = ALTAR_ORB.size

export class WorldEventSystem {
  goblin: TreasureGoblin | null = null
  merchant: Merchant | null = null
  road: RoadEncounter | null = null
  roadState: RoadEventState
  /** Segundos hasta el próximo evento. */
  timer: number

  constructor(private readonly rng: Rng) {
    this.timer = this.nextInterval()
    this.roadState = newRoadEventState(rng)
  }

  /** Bendición del Altar activa (o null). */
  get blessing(): BlessingKind | null {
    const r = this.roadState
    return r.blessing && r.blessingLeft > 0 ? r.blessing : null
  }

  /** ¿El Bardo está tocando (sus bonos están activos)? */
  get bardPlaying(): boolean {
    const r = this.road
    return r !== null && r.kind === 'bard' && !r.resolved
  }

  /** Caravana escoltada pendiente de la oleada. */
  get caravanActive(): boolean {
    const r = this.road
    return r !== null && r.kind === 'caravan' && !r.resolved
  }

  /** Lanza un encuentro de camino (temporizador o botón de prueba). */
  triggerRoad(kind: RoadKind, width: number, feetY: number): void {
    const dur = kind === 'altar' ? ROAD_EVENTS.altarDuration : kind === 'bard' ? ROAD_EVENTS.bardDuration : ROAD_EVENTS.caravanTimeout
    const r = new RoadEncounter(kind, dur)
    r.feetY = feetY
    this.placeRoad(r, width)
    this.road = r
    this.roadState.timer = randRange(this.rng, ROAD_EVENTS.minInterval, ROAD_EVENTS.maxInterval)
  }

  private placeRoad(r: RoadEncounter, width: number): void {
    // El altar espera en el camino; el bardo toca detrás del grupo y la caravana rueda en el borde izquierdo.
    // (Lejos del borde derecho: ahí van los avisos y el mercader.)
    r.x = r.kind === 'caravan' ? 4 : r.kind === 'bard' ? 56 : Math.round(width * 0.6 - r.width / 2)
  }

  /**
   * Avanza el encuentro y la bendición. `active`: juego activo (ni Bastión ni descanso).
   * `frozen`: ventana oculta con la tecla del jefe; los temporizadores de encuentros no avanzan.
   * `bossWave`: oleada de Jefe, donde nunca aparece la caravana.
   * Devuelve el tipo que debe empezar en este frame (o null).
   */
  updateRoad(dt: number, active: boolean, frozen: boolean, bossWave: boolean): RoadKind | null {
    const st = this.roadState
    if (st.blessingLeft > 0) {
      st.blessingLeft = Math.max(0, st.blessingLeft - dt)
      if (st.blessingLeft === 0) st.blessing = null
    }
    if (frozen) return null
    const r = this.road
    if (r) {
      r.anim.update(dt)
      r.timeLeft -= dt
      if (r.timeLeft <= 0) this.road = null
      return null
    }
    if (!active || this.goblin || this.merchant) return null
    st.timer -= dt
    if (st.timer > 0) return null
    return pick(this.rng, bossWave ? ROAD_KINDS_BOSS : ROAD_KINDS)
  }

  /** Marca el encuentro como resuelto y lo desvanece. */
  resolveRoad(): void {
    const r = this.road
    if (!r || r.resolved) return
    r.resolved = true
    r.timeLeft = Math.min(r.timeLeft, ROAD_EVENTS.fade)
  }

  /** Rectángulo de un orbe del Altar (para dibujo y clic). */
  orbRect(choice: BlessingKind): Rect {
    const r = this.road
    if (!r) return { x: -99, y: -99, width: 0, height: 0 }
    const g = ALTAR_ORB.gap
    const y = r.feetY - r.height - ORB - g
    return { x: choice === 'gold' ? r.x - g : r.x + r.width + g - ORB, y, width: ORB, height: ORB }
  }

  /** Orbe del Altar bajo el puntero (o null). Solo el Altar sin resolver es clicable. */
  hitAltar(x: number, y: number): BlessingKind | null {
    const r = this.road
    if (!r || r.kind !== 'altar' || r.resolved) return null
    if (pointInRect(x, y, this.orbRect('gold'), 2)) return 'gold'
    if (pointInRect(x, y, this.orbRect('xp'), 2)) return 'xp'
    return null
  }

  /** Clic sobre el propio Altar (abre el selector de bendición). */
  hitAltarBody(x: number, y: number): boolean {
    const r = this.road
    if (!r || r.kind !== 'altar' || r.resolved) return false
    return pointInRect(x, y, { x: r.x, y: r.feetY - r.height, width: r.width, height: r.height }, 2)
  }

  /** Activa la bendición elegida en el Altar. */
  bless(choice: BlessingKind): void {
    this.roadState.blessing = choice
    this.roadState.blessingLeft = ROAD_EVENTS.blessingSeconds
    this.resolveRoad()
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
    if (this.goblin || this.merchant || this.road) return null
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
    if (this.road) {
      this.road.feetY = feetY
      this.placeRoad(this.road, width)
    }
    if (this.goblin) this.goblin.feetY = feetY
    if (this.merchant) {
      this.merchant.feetY = feetY
      this.merchant.x = width - 90
    }
  }
}

