import { formatNumber } from '../game/format'
import type { KingdomCost } from '../game/kingdom/KingdomSystem'

/** Texto corto de un coste del Reino: "500🪙 60🪵 6🪨 40🌾" (omite lo que vale 0). */
export function costLabel(c: KingdomCost): string {
  const parts: string[] = []
  if (c.gold > 0) parts.push(`${formatNumber(c.gold)}🪙`)
  if (c.wood > 0) parts.push(`${formatNumber(c.wood)}🪵`)
  if (c.stone > 0) parts.push(`${formatNumber(c.stone)}🪨`)
  if (c.wheat > 0) parts.push(`${formatNumber(c.wheat)}🌾`)
  return parts.join(' ')
}
