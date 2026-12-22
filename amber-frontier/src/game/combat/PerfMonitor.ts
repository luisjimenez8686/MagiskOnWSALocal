import { TACTICS } from '../config'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/**
 * (L3·8) Monitor de Desempeño del Escuadrón: daño, curación, bloqueos y ADN de cada especialista en
 * los últimos 60 s. Un ring buffer de Float64Array preasignado (1 casilla por segundo): registrar
 * y consultar no asigna memoria.
 */
export type PerfStat = 'dmg' | 'heal' | 'block' | 'dna'
export const PERF_STATS: readonly PerfStat[] = ['dmg', 'heal', 'block', 'dna']

const SLOTS = TACTICS.monitorSeconds
const N = SPECIALIST_IDS.length
const STAT_INDEX: Readonly<Record<PerfStat, number>> = { dmg: 0, heal: 1, block: 2, dna: 3 }
const SPEC_INDEX: Readonly<Record<SpecialistId, number>> = { tracker: 0, vet: 1, photographer: 2, paleontologist: 3, ranger: 4, engineer: 5 }

export class PerfMonitor {
  /** [slot][stat][especialista] aplanado. */
  private readonly buf = new Float64Array(SLOTS * 4 * N)
  /** Totales de la ventana (se restan al reciclar una casilla). */
  private readonly sum = new Float64Array(4 * N)
  private slot = 0
  /** Segundos que ya cubre la ventana (para el DPS al principio). */
  private filled = 1

  add(stat: PerfStat, id: SpecialistId, amount: number): void {
    if (!(amount > 0) || !Number.isFinite(amount)) return
    const k = STAT_INDEX[stat] * N + SPEC_INDEX[id]
    this.buf[this.slot * 4 * N + k] = (this.buf[this.slot * 4 * N + k] ?? 0) + amount
    this.sum[k] = (this.sum[k] ?? 0) + amount
  }

  /** Avanza 1 s (llamar a 1 Hz): la casilla más vieja sale de la ventana. */
  second(): void {
    this.slot = (this.slot + 1) % SLOTS
    const base = this.slot * 4 * N
    for (let k = 0; k < 4 * N; k++) {
      this.sum[k] = Math.max(0, (this.sum[k] ?? 0) - (this.buf[base + k] ?? 0))
      this.buf[base + k] = 0
    }
    if (this.filled < SLOTS) this.filled++
  }

  /** Total de la ventana. */
  total(stat: PerfStat, id: SpecialistId): number {
    return this.sum[STAT_INDEX[stat] * N + SPEC_INDEX[id]] ?? 0
  }

  /** Por segundo (DPS, curación/s). */
  rate(stat: PerfStat, id: SpecialistId): number {
    return this.total(stat, id) / this.filled
  }

  reset(): void {
    this.buf.fill(0)
    this.sum.fill(0)
    this.filled = 1
  }
}
