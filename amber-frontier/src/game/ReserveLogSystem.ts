/**
 * (L5·7) Bitácora de la Reserva: los grandes momentos de la partida, con su fecha local (AAAA-MM-DD). No hay que apuntar nada:
 * una vez por segundo se comparan los hechos con lo ya escrito y lo nuevo se añade. En un guardado anterior a la Bitácora, lo que
 * ya se había logrado entra sin fecha. Caben `RESERVE_LOG.keep` hitos: si no hay sitio, se borran las reservas intermedias.
 */
import { RESERVE_LOG } from './config'
import { isSpeciesId, type SpeciesId } from './speciesCatalog'
import { BIOME_IDS, type BiomeId } from './world/biomes'

/** Con especie, con isla o a secas. */
export const LOG_SPECIES = ['rescue', 'hatch', 'contained', 'crystal'] as const
export const LOG_BIOME = ['wonder', 'apex'] as const
export const LOG_PLAIN = ['inspectS', 'clades', 'mineDeep', 'skyTop', 'allWonders', 'epilogue'] as const
export const LOG_KINDS = [...LOG_SPECIES, ...LOG_BIOME, ...LOG_PLAIN, 'reserve'] as const
export type LogKind = (typeof LOG_KINDS)[number]

export interface LogEntry {
  readonly kind: LogKind
  /** Especie, isla o número de la reserva; vacío si no hace falta o si no se sabe cuál fue. */
  readonly ref: string
  /** Fecha local ISO; vacía si pasó antes de existir la Bitácora. */
  readonly day: string
}

/** Lo que se sabe de la partida ahora (objeto reutilizado). */
export interface LogFacts {
  rescue: SpeciesId | null
  hatch: SpeciesId | null
  contained: SpeciesId | null
  crystal: SpeciesId | null
  wonder: BiomeId | null
  /** Islas cuyo primer Apex ya ha caído. */
  readonly apex: BiomeId[]
  inspectS: boolean
  clades: boolean
  mineDeep: boolean
  skyTop: boolean
  allWonders: boolean
  epilogue: boolean
  /** Reservas fundadas después de la primera. */
  reserves: number
}

export const newLogFacts = (): LogFacts => ({
  rescue: null, hatch: null, contained: null, crystal: null, wonder: null, apex: [], inspectS: false, clades: false, mineDeep: false, skyTop: false, allWonders: false, epilogue: false, reserves: 0,
})

export class ReserveLogSystem {
  list: LogEntry[] = []

  has(kind: LogKind, ref?: string): boolean {
    return this.list.some((e) => e.kind === kind && (ref === undefined || e.ref === ref))
  }

  private add(kind: LogKind, ref: string, day: string): void {
    this.list.push({ kind, ref, day })
    while (this.list.length > RESERVE_LOG.keep) {
      // Lo primero que sobra: la reserva más antigua que no sea la primera. Si no hay, lo más viejo.
      const first = this.list.findIndex((x) => x.kind === 'reserve')
      const next = this.list.findIndex((x, i) => i > first && x.kind === 'reserve')
      this.list.splice(first >= 0 && next >= 0 && next < this.list.length - 1 ? next : 0, 1)
    }
  }

  /** Apunta lo que aún no estaba. Devuelve si ha cambiado algo. */
  check(f: LogFacts, day: string): boolean {
    const n = this.list.length
    const last = this.list[n - 1]
    for (const k of LOG_SPECIES) {
      const id = f[k]
      // De un guardado antiguo se sabe que pasó, no con quién.
      if (id !== null && !this.has(k)) this.add(k, day ? id : '', day)
    }
    if (f.wonder !== null && !this.has('wonder')) this.add('wonder', day ? f.wonder : '', day)
    for (const b of f.apex) if (!this.has('apex', b)) this.add('apex', b, day)
    for (const k of LOG_PLAIN) if (f[k] && !this.has(k)) this.add(k, '', day)
    for (let r = this.lastReserve() + 1; r <= f.reserves; r++) this.add('reserve', String(r), day)
    return this.list.length !== n || this.list[n - 1] !== last
  }

  private lastReserve(): number {
    let n = 0
    for (const e of this.list) if (e.kind === 'reserve') n = Math.max(n, Number(e.ref))
    return n
  }

  /** Del más reciente al más antiguo. */
  newest(): readonly LogEntry[] {
    return [...this.list].reverse()
  }
}

export const isBiome = (v: string): v is BiomeId => (BIOME_IDS as readonly string[]).includes(v)
const isKind = (v: unknown): v is LogKind => (LOG_KINDS as readonly unknown[]).includes(v)

function validRef(kind: LogKind, ref: string): boolean {
  if ((LOG_SPECIES as readonly string[]).includes(kind)) return ref === '' || isSpeciesId(ref)
  if (kind === 'wonder' && ref === '') return true
  if ((LOG_BIOME as readonly string[]).includes(kind)) return isBiome(ref)
  if (kind === 'reserve') return /^[1-9]\d{0,5}$/.test(ref)
  return ref === ''
}

/** ¿Es una fecha de verdad? */
function validDay(day: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!m) return false
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3])
}

/** Sección opcional del guardado: null si no estaba (partida anterior a la Bitácora). */
export function parseReserveLog(v: unknown): LogEntry[] | null {
  if (!Array.isArray(v)) return null
  const out: LogEntry[] = []
  for (const raw of v as unknown[]) {
    if (typeof raw !== 'object' || raw === null) continue
    const o = raw as Record<string, unknown>
    const kind = o['kind']
    const ref = o['ref']
    const day = o['day']
    if (!isKind(kind) || typeof ref !== 'string' || typeof day !== 'string' || !validRef(kind, ref)) continue
    // De casi todo solo hay una primera vez.
    if (out.some((e) => e.kind === kind && (kind === 'apex' || kind === 'reserve' ? e.ref === ref : true))) continue
    out.push({ kind, ref, day: validDay(day) ? day : '' })
    if (out.length >= RESERVE_LOG.keep) break
  }
  return out
}
