import { asObj, int, str } from './ExpansionState'
import { RARITY_ORDER, type Rarity } from './items/ItemCatalog'

/** Diario del día para el Pergamino: tiempo de foco, oro ganado y mejor botín (se reinicia cada día). */
export interface DayLog {
  day: string
  focusSeconds: number
  gold: number
  bestLoot: string
  bestRarity: Rarity | null
}

export function newDayLog(): DayLog {
  return { day: '', focusSeconds: 0, gold: 0, bestLoot: '', bestRarity: null }
}

export function ensureLogDay(l: DayLog, today: string): void {
  if (l.day !== '' && today <= l.day) return
  l.day = today
  l.focusSeconds = 0
  l.gold = 0
  l.bestLoot = ''
  l.bestRarity = null
}

export function noteLoot(l: DayLog, name: string, rarity: Rarity): void {
  if (l.bestRarity === null || RARITY_ORDER.indexOf(rarity) > RARITY_ORDER.indexOf(l.bestRarity)) {
    l.bestRarity = rarity
    l.bestLoot = name.slice(0, 48)
  }
}

export function parseDayLog(v: unknown): DayLog {
  const o = asObj(v)
  const r = o['bestRarity']
  return {
    day: str(o['day'], '', 10),
    focusSeconds: int(o['focusSeconds'], 0),
    gold: int(o['gold'], 0),
    bestLoot: str(o['bestLoot'], '', 48),
    bestRarity: typeof r === 'string' && (RARITY_ORDER as readonly string[]).includes(r) ? (r as Rarity) : null,
  }
}
