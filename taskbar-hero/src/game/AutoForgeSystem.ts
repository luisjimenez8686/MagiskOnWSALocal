import { asObj, int } from './ExpansionState'

/**
 * Auto-Herrería (Herrería del Bastión Nv.2): reglas automáticas sobre la bóveda. Respeta los
 * candados y nunca toca nada por encima de Poco Común (jamás Míticos ni Celestiales). Lógica pura:
 * GameWorld ejecuta las acciones y aquí solo viven las reglas y el resumen.
 */
export const AUTO_FORGE = {
  /** Nivel de la Herrería que la desbloquea. */
  smithyLevel: 2,
  /** Umbral de la bóveda para la venta por llenado. */
  fullRatio: 0.8,
  /** Cada cuánto se muestra el resumen discreto (s). */
  summaryEvery: 90,
} as const

export type AutoSellMode = 'off' | 'drop' | 'full'

export interface AutoForgeState {
  enabled: boolean
  sellCommon: AutoSellMode
  fuseCommon: boolean
  fuseUncommon: boolean
  /** Acumulado desde el último resumen. */
  pendingGold: number
  pendingFusions: number
  /** Totales históricos. */
  totalGold: number
  totalFusions: number
}

export function newAutoForgeState(): AutoForgeState {
  return { enabled: false, sellCommon: 'off', fuseCommon: false, fuseUncommon: false, pendingGold: 0, pendingFusions: 0, totalGold: 0, totalFusions: 0 }
}

/** ¿Toca vender Comunes ahora? */
export function shouldSellCommons(s: AutoForgeState, vaultSize: number, capacity: number): boolean {
  if (!s.enabled) return false
  if (s.sellCommon === 'drop') return true
  return s.sellCommon === 'full' && vaultSize >= Math.ceil(capacity * AUTO_FORGE.fullRatio)
}

export function noteAutoForge(s: AutoForgeState, gold: number, fusions: number): void {
  s.pendingGold += gold
  s.pendingFusions += fusions
  s.totalGold += gold
  s.totalFusions += fusions
}

/** Devuelve el resumen pendiente (y lo vacía) o null si no hubo nada. */
export function takeAutoForgeSummary(s: AutoForgeState): { gold: number; fusions: number } | null {
  if (s.pendingGold <= 0 && s.pendingFusions <= 0) return null
  const out = { gold: s.pendingGold, fusions: s.pendingFusions }
  s.pendingGold = 0
  s.pendingFusions = 0
  return out
}

export function parseAutoForge(v: unknown): AutoForgeState {
  const o = asObj(v)
  const mode = o['sellCommon']
  return {
    enabled: o['enabled'] === true,
    sellCommon: mode === 'drop' || mode === 'full' ? mode : 'off',
    fuseCommon: o['fuseCommon'] === true,
    fuseUncommon: o['fuseUncommon'] === true,
    pendingGold: int(o['pendingGold'], 0),
    pendingFusions: int(o['pendingFusions'], 0),
    totalGold: int(o['totalGold'], 0),
    totalFusions: int(o['totalFusions'], 0),
  }
}
