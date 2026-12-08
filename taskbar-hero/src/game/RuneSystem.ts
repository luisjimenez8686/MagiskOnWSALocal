import { t } from '../i18n'
import type { Item } from './items/ItemCatalog'
import type { PartialMods } from './ExpansionMods'
import type { Rng } from './types'

/**
 * Runas y engarces (mejora 1). Los Épicos/Legendarios NUEVOS pueden traer 1 ranura (40 % / 70 %);
 * Míticos y Celestiales siempre 2. Las runas caen de Élites (8 %) y Jefes (35 %) en 3 grados.
 * Engarzar y extraer cuesta un poco de oro y nunca destruye ni el objeto ni la runa.
 * El saco de runas (`RuneBag`) persiste al Ascender; las engarzadas en objetos que se pierden
 * (venta, fusión, Ascensión) vuelven al saco.
 */
export type RuneKind = 'blood' | 'frost' | 'wisdom' | 'fortune' | 'spark'
export type RuneGrade = 0 | 1 | 2
export type RuneId = `${RuneKind}:${RuneGrade}`

export const RUNE_KINDS: readonly RuneKind[] = ['blood', 'frost', 'wisdom', 'fortune', 'spark']
export const RUNE_GRADES: readonly RuneGrade[] = [0, 1, 2]

export const RUNES = {
  /** Probabilidad de runa por Élite / Jefe derrotado. */
  eliteChance: 0.08,
  bossChance: 0.35,
  /** Pesos de grado (Menor / Mayor / Ancestral) por fuente. */
  gradeWeights: { elite: [82, 16, 2], boss: [55, 37, 8] } as const,
  /** Ranuras de los objetos nuevos. */
  socketChance: { epic: 0.4, legendary: 0.7 } as const,
  /** Tarifa de la Herrería (engarzar o extraer): base + por nivel de poder. */
  feeBase: 40,
  feePerWave: 6,
  /** Topes del saco por runa (evita números absurdos en el guardado). */
  maxStack: 999,
  /** Valor por grado. */
  values: {
    blood: [0.03, 0.06, 0.1],
    frost: [0.03, 0.06, 0.1],
    wisdom: [0.05, 0.1, 0.16],
    fortune: [0.05, 0.1, 0.16],
    spark: [0.05, 0.1, 0.15],
  } as const satisfies Record<RuneKind, readonly [number, number, number]>,
  color: { blood: '#ef4444', frost: '#7dd3fc', wisdom: '#c4b5fd', fortune: '#fbbf24', spark: '#fde047' } as const satisfies Record<RuneKind, string>,
} as const

/** Saco de runas sueltas: id → cantidad. */
export type RuneBag = Partial<Record<RuneId, number>>

export function isRuneId(v: unknown): v is RuneId {
  if (typeof v !== 'string') return false
  const [k, g] = v.split(':')
  return RUNE_KINDS.includes(k as RuneKind) && (g === '0' || g === '1' || g === '2')
}

export function runeId(kind: RuneKind, grade: RuneGrade): RuneId {
  return `${kind}:${grade}`
}

export function runeParts(id: RuneId): { kind: RuneKind; grade: RuneGrade } {
  const [k, g] = id.split(':')
  return { kind: k as RuneKind, grade: Number(g) as RuneGrade }
}

export function runeValue(id: RuneId): number {
  const { kind, grade } = runeParts(id)
  return RUNES.values[kind][grade]
}

export function runeName(id: RuneId): string {
  const { kind, grade } = runeParts(id)
  return t('rune.name', { grade: t(`rune.grade.${grade}`), kind: t(`rune.kind.${kind}`) })
}

export function runeEffect(id: RuneId): string {
  const { kind } = runeParts(id)
  return t(`rune.effect.${kind}`, { v: Math.round(runeValue(id) * 100) })
}

/** Ranuras de un objeto (Mítico/Celestial: siempre 2). */
export function socketCount(item: Item): number {
  if (item.rarity === 'mythic' || item.rarity === 'celestial') return 2
  return item.sockets?.length ?? 0
}

/** Tira las ranuras de un objeto recién obtenido (solo una vez, al crearlo). */
export function rollSockets(item: Item, rng: Rng): void {
  if (item.sockets !== undefined) return
  if (item.rarity === 'mythic' || item.rarity === 'celestial') item.sockets = [null, null]
  else if (item.rarity === 'epic' && rng() < RUNES.socketChance.epic) item.sockets = [null]
  else if (item.rarity === 'legendary' && rng() < RUNES.socketChance.legendary) item.sockets = [null]
}

/** Míticos/Celestiales de guardados antiguos: les garantiza sus 2 ranuras. */
export function normalizeSockets(item: Item): void {
  if ((item.rarity === 'mythic' || item.rarity === 'celestial') && (item.sockets?.length ?? 0) < 2) {
    const s = item.sockets ?? []
    while (s.length < 2) s.push(null)
    item.sockets = s
  }
}

export function runeFee(wave: number): number {
  return Math.round(RUNES.feeBase + RUNES.feePerWave * Math.max(1, wave))
}

export function bagCount(bag: RuneBag, id: RuneId): number {
  return bag[id] ?? 0
}

export function addRune(bag: RuneBag, id: RuneId, n = 1): void {
  bag[id] = Math.min(RUNES.maxStack, bagCount(bag, id) + n)
}

function takeRune(bag: RuneBag, id: RuneId): boolean {
  const n = bagCount(bag, id)
  if (n <= 0) return false
  if (n === 1) delete bag[id]
  else bag[id] = n - 1
  return true
}

export type SocketResult = 'ok' | 'gold' | 'none' | 'slot'

/** Engarza `id` en la ranura `index` (si estaba ocupada, la runa anterior vuelve al saco). */
export function socketRune(bag: RuneBag, item: Item, index: number, id: RuneId): SocketResult {
  normalizeSockets(item)
  const s = item.sockets
  if (!s || index < 0 || index >= s.length) return 'slot'
  if (!takeRune(bag, id)) return 'none'
  const prev = s[index]
  if (prev) addRune(bag, prev)
  s[index] = id
  return 'ok'
}

/** Extrae la runa de la ranura `index` al saco. */
export function unsocketRune(bag: RuneBag, item: Item, index: number): SocketResult {
  const s = item.sockets
  const r = s?.[index]
  if (!s || !r) return 'slot'
  addRune(bag, r)
  s[index] = null
  return 'ok'
}

/** Devuelve al saco todas las runas de un objeto que se va a perder (venta, fusión, Ascensión). */
export function reclaimRunes(bag: RuneBag, item: Item): number {
  const s = item.sockets
  if (!s) return 0
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const r = s[i]
    if (!r) continue
    addRune(bag, r)
    s[i] = null
    n++
  }
  return n
}

/** Tira una runa por Élite/Jefe derrotado (`luck` escala un poco los grados altos). */
export function rollRuneDrop(rng: Rng, source: 'elite' | 'boss', luck = 1, chanceMult = 1): RuneId | null {
  if (rng() >= (source === 'boss' ? RUNES.bossChance : RUNES.eliteChance) * chanceMult) return null
  return rollRune(rng, source, luck)
}

export function rollRune(rng: Rng, source: 'elite' | 'boss', luck = 1, minGrade: RuneGrade = 0): RuneId {
  const w = RUNES.gradeWeights[source]
  const lk = Math.max(1, Math.min(2, luck))
  const weights = [w[0], w[1] * lk, w[2] * lk]
  for (let g = 0; g < minGrade; g++) weights[g] = 0
  const total = (weights[0] ?? 0) + (weights[1] ?? 0) + (weights[2] ?? 0)
  let r = rng() * total
  let grade: RuneGrade = 2
  for (const g of RUNE_GRADES) {
    r -= weights[g] ?? 0
    if (r < 0) {
      grade = g
      break
    }
  }
  const kind = RUNE_KINDS[Math.min(RUNE_KINDS.length - 1, Math.floor(rng() * RUNE_KINDS.length))] ?? 'blood'
  return runeId(kind, grade)
}

/** Bonos de las runas engarzadas en el equipo dado (el del líder). */
export function runeMods(items: readonly (Item | null)[]): PartialMods {
  let blood = 0
  let frost = 0
  let wisdom = 0
  let fortune = 0
  let spark = 0
  for (const it of items) {
    const s = it?.sockets
    if (!s) continue
    for (const r of s) {
      if (!r) continue
      const v = runeValue(r)
      switch (runeParts(r).kind) {
        case 'blood': blood += v; break
        case 'frost': frost += v; break
        case 'wisdom': wisdom += v; break
        case 'fortune': fortune += v; break
        case 'spark': spark += v; break
      }
    }
  }
  return { eliteBossDmgPct: blood, defensePct: frost, xpPct: wisdom, goldPct: fortune, energyPct: spark }
}

export function parseRuneBag(v: unknown): RuneBag {
  const out: RuneBag = {}
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
    if (isRuneId(k) && typeof n === 'number' && Number.isFinite(n) && n >= 1) out[k] = Math.min(RUNES.maxStack, Math.floor(n))
  }
  return out
}

export function parseSockets(v: unknown): (RuneId | null)[] | undefined {
  if (!Array.isArray(v) || v.length === 0) return undefined
  return v.slice(0, 2).map((x) => (isRuneId(x) ? x : null))
}
