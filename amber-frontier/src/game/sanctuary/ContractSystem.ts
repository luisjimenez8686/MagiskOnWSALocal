import { CONTRACTS } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'

/**
 * (9) Contratos de campo: 3 a la vez, rotan cada 4 h en bloques fijos de reloj. Los contratos de un
 * bloque salen de una semilla del número de bloque (no se pueden «re-tirar»). Si el reloj retrocede
 * más de la tolerancia, no se rota hasta volver a pasar el último instante visto (anti-retroceso).
 * Recompensas: Fondos, Fósiles y Medallas de Campo.
 */
export type ContractKind = 'rescue' | 'photo' | 'dna' | 'clue' | 'incident' | 'hatch'
export const CONTRACT_KINDS: readonly ContractKind[] = ['rescue', 'photo', 'dna', 'clue', 'incident', 'hatch']

export interface Contract {
  kind: ContractKind
  target: number
  progress: number
  funds: number
  fossils: number
  medals: number
  claimed: boolean
}

export interface ContractState {
  block: number
  /** Último instante de reloj visto (ms). */
  lastSeen: number
  list: Contract[]
  fossils: number
  medals: number
  completed: number
}

/** Objetivo base y recompensa base por tipo. */
const SPEC: Readonly<Record<ContractKind, { target: number; funds: number; fossils: number; medals: number }>> = {
  rescue: { target: 2, funds: 200, fossils: 2, medals: 1 },
  photo: { target: 15, funds: 150, fossils: 1, medals: 1 },
  dna: { target: 25, funds: 120, fossils: 3, medals: 0 },
  clue: { target: 6, funds: 100, fossils: 2, medals: 1 },
  incident: { target: 2, funds: 160, fossils: 1, medals: 2 },
  hatch: { target: 1, funds: 180, fossils: 2, medals: 1 },
}

export function newContractState(): ContractState {
  return { block: -1, lastSeen: 0, list: [], fossils: 0, medals: 0, completed: 0 }
}

/** PRNG determinista (mulberry32) para que un bloque siempre dé los mismos contratos. */
function seeded(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export class ContractSystem {
  constructor(public state: ContractState) {}

  /** Comprueba el reloj (1 Hz). Devuelve true si rotaron los contratos. */
  tick(now: number, scale: number): boolean {
    const s = this.state
    if (now < s.lastSeen - CONTRACTS.rollbackToleranceMs) return false
    s.lastSeen = Math.max(s.lastSeen, now)
    const block = Math.floor(s.lastSeen / CONTRACTS.rotateMs)
    if (block <= s.block) return false
    s.block = block
    this.generate(block, scale)
    return true
  }

  /** Milisegundos hasta la próxima rotación. */
  msToRotate(now: number): number {
    return Math.max(0, (this.state.block + 1) * CONTRACTS.rotateMs - Math.max(now, this.state.lastSeen))
  }

  private generate(block: number, scale: number): void {
    const rnd = seeded(block * 2654435761)
    const pool = CONTRACT_KINDS.slice()
    this.state.list.length = 0
    for (let i = 0; i < CONTRACTS.count && pool.length > 0; i++) {
      const k = pool.splice(Math.floor(rnd() * pool.length), 1)[0] ?? 'photo'
      const sp = SPEC[k]
      const m = 1 + Math.floor(rnd() * 2)
      this.state.list.push({
        kind: k,
        target: sp.target * m,
        progress: 0,
        funds: Math.round(sp.funds * m * scale),
        fossils: sp.fossils * m,
        medals: sp.medals * m,
        claimed: false,
      })
    }
  }

  /** Suma progreso a los contratos de ese tipo. */
  add(kind: ContractKind, amount = 1): void {
    for (const c of this.state.list) if (c.kind === kind && !c.claimed) c.progress = Math.min(c.target, c.progress + amount)
  }

  canClaim(i: number): boolean {
    const c = this.state.list[i]
    return !!c && !c.claimed && c.progress >= c.target
  }

  /** Cobra el contrato `i`; devuelve sus fondos (fósiles y medallas se suman aquí) o null. */
  claim(i: number): Contract | null {
    const c = this.state.list[i]
    if (!c || c.claimed || c.progress < c.target) return null
    c.claimed = true
    this.state.fossils += c.fossils
    this.state.medals += c.medals
    this.state.completed++
    return c
  }

  spendFossils(n: number): boolean {
    if (this.state.fossils < n) return false
    this.state.fossils -= n
    return true
  }
}

function isKind(v: unknown): v is ContractKind {
  return typeof v === 'string' && (CONTRACT_KINDS as readonly string[]).includes(v)
}

export function parseContracts(v: unknown): ContractState {
  const base = newContractState()
  const o = asRec(v)
  base.block = typeof o['block'] === 'number' && Number.isFinite(o['block']) ? Math.floor(o['block']) : -1
  base.lastSeen = typeof o['lastSeen'] === 'number' && Number.isFinite(o['lastSeen']) && o['lastSeen'] > 0 ? o['lastSeen'] : 0
  base.fossils = posInt(o['fossils'], 0, 0, 1e9)
  base.medals = posInt(o['medals'], 0, 0, 1e9)
  base.completed = posInt(o['completed'], 0, 0, 1e9)
  const list = Array.isArray(o['list']) ? o['list'] : []
  for (const raw of list.slice(0, CONTRACTS.count)) {
    const c = asRec(raw)
    if (!isKind(c['kind'])) continue
    const target = posInt(c['target'], 1, 1, 1e6)
    base.list.push({
      kind: c['kind'],
      target,
      progress: posInt(c['progress'], 0, 0, target),
      funds: posInt(c['funds'], 0, 0, 1e12),
      fossils: posInt(c['fossils'], 0, 0, 1e6),
      medals: posInt(c['medals'], 0, 0, 1e6),
      claimed: c['claimed'] === true,
    })
  }
  return base
}
