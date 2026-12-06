import type { Item, ItemStats, Rarity } from './ItemCatalog'

/**
 * Ventaja limitada: los objetos se pueden comprar y vender (Mercado de Steam), pero lo comprado
 * NUNCA permite saltarse niveles. Un objeto que no se ganó jugando (`origin: 'market'`) rinde como
 * un objeto de su rareza a tu nivel de poder (el nivel con el que te cae el botín) + `levelGrace`:
 * - Ayuda: es equipo de buena rareza para tu nivel sin esperar a que caiga.
 * - No salta niveles: sus stats crecen contigo, no por encima de ti.
 * - Las pasivas de Míticos y Celestiales comprados quedan dormidas hasta su nivel requerido.
 * Lo ganado jugando siempre rinde al 100%. Lógica pura (sin DOM).
 */
export const MARKET_RULES = {
  /** Niveles de margen sobre el héroe antes de escalar las stats. */
  levelGrace: 3,
  /** Nivel del héroe necesario para despertar las pasivas de lo comprado. */
  passiveLevel: { mythic: 28, celestial: 34 } as Readonly<Partial<Record<Rarity, number>>>,
} as const

export interface Attunement {
  /** Fracción de las stats que aprovecha (0..1). */
  factor: number
  /** Pasivas activas (Míticos/Celestiales). */
  passives: boolean
  /** Nivel de poder (nivel del botín) con el que sus stats rinden al 100%. */
  fullAtLevel: number
  /** Nivel del héroe que despierta sus pasivas. */
  passiveLevel: number
}

const FULL: Readonly<Attunement> = { factor: 1, passives: true, fullAtLevel: 1, passiveLevel: 1 }

export function isPurchased(item: Item): boolean {
  return item.origin === 'market'
}

/** Stats con base fija + crecimiento por nivel (aprox. de statValue: ataque 2 + 1.5·L). */
function levelRatio(heroCap: number, itemLevel: number): number {
  if (heroCap >= itemLevel) return 1
  return (2 + heroCap * 1.5) / (2 + itemLevel * 1.5)
}

/**
 * `powerLevel` es el nivel de botín que te has ganado jugando (el mismo con el que caen los
 * objetos); `heroLevel` despierta las pasivas.
 */
export function attunement(item: Item, heroLevel: number, powerLevel = heroLevel): Attunement {
  if (!isPurchased(item)) return FULL
  const lv = Math.max(1, heroLevel)
  const power = Math.max(lv, Math.round(powerLevel))
  const cap = power + MARKET_RULES.levelGrace
  const passiveNeed = MARKET_RULES.passiveLevel[item.rarity] ?? 1
  return {
    factor: Math.round(levelRatio(cap, item.itemLevel) * 1000) / 1000,
    passives: lv >= passiveNeed,
    fullAtLevel: Math.max(item.itemLevel - MARKET_RULES.levelGrace, 1),
    passiveLevel: passiveNeed,
  }
}

function scaleStats(stats: ItemStats, f: number): ItemStats {
  const out: ItemStats = {}
  for (const [k, v] of Object.entries(stats) as [keyof ItemStats, number | undefined][]) {
    if (v === undefined) continue
    // Los % planos (crítico, velocidad) no dependen del nivel; vida/ataque/defensa sí.
    const scaled = k === 'critChance' || k === 'attackSpeed' || k === 'luckPercent' ? v : v * f
    out[k] = k === 'attack' || k === 'maxHp' ? Math.max(1, Math.round(scaled)) : Math.round(scaled * 10000) / 10000
  }
  return out
}

/**
 * Equipo tal y como rinde en combate: copias escaladas de lo comprado (lo ganado jugando se
 * devuelve tal cual). Se llama al recalcular stats, nunca por frame.
 */
export function attunedEquipment(equipped: readonly (Item | null)[], heroLevel: number, powerLevel = heroLevel): (Item | null)[] {
  return equipped.map((item) => {
    if (!item || !isPurchased(item)) return item
    const a = attunement(item, heroLevel, powerLevel)
    if (a.factor >= 1 && a.passives) return item
    const copy: Item = { ...item, stats: scaleStats(item.stats, a.factor) }
    if (!a.passives) copy.dormant = true
    return copy
  })
}
