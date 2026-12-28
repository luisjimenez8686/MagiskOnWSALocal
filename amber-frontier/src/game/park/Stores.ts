import { COVER } from '../config'

/**
 * (L5·46) Cuánto cubren las reservas: con lo que se gasta y lo que se repone cada minuto, las horas activas que faltan para
 * quedarse a cero. `Infinity` si se repone tanto o más de lo que se gasta. Lógica pura.
 */
export function coverHours(stock: number, use: number, prod: number): number {
  const net = use - prod
  return net <= 1e-9 ? Infinity : Math.max(0, stock) / net / 60
}

export type CoverLight = 'ok' | 'low' | 'out'

export const coverLight = (hours: number): CoverLight => (hours >= COVER.ok ? 'ok' : hours >= COVER.low ? 'low' : 'out')
