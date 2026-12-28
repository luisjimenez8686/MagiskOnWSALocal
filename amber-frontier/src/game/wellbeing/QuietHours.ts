import { QUIET_HOURS } from '../config'

/** (L5·74) Qué enciende una franja horaria: el Modo Reunión o el Diorama Pacífico. */
export type QuietMode = 'meeting' | 'peaceful'
export const QUIET_MODES: readonly QuietMode[] = ['meeting', 'peaceful']

/** Una franja horaria local. `from` y `to` son minutos del día; si `to` es menor, acaba al día siguiente. */
export interface QuietSlot {
  readonly on: boolean
  readonly from: number
  readonly to: number
  readonly mode: QuietMode
  /** Solo de lunes a viernes (cuenta el día en que empieza). */
  readonly work: boolean
}
export type QuietSlots = readonly [QuietSlot, QuietSlot]
/** Modo que puso el horario y aún no ha quitado nadie. */
export type QuietAuto = QuietMode | 'none'

/** Minutos de un día. */
export const DAY_MINUTES = 1440

/** ¿Cae el minuto `m` entre `from` y `to`? Vale también para las que pasan de medianoche. Iguales = nunca. */
export function inSpan(m: number, from: number, to: number): boolean {
  return from < to ? m >= from && m < to : from > to && (m >= from || m < to)
}

export function minuteOf(d: Date): number {
  return d.getHours() * 60 + d.getMinutes()
}

function covers(s: QuietSlot, minute: number, weekday: number): boolean {
  if (!s.on || !inSpan(minute, s.from, s.to)) return false
  if (!s.work) return true
  // De madrugada, una franja nocturna es todavía la del día anterior.
  const began = s.from > s.to && minute < s.to ? (weekday + 6) % 7 : weekday
  return began >= 1 && began <= 5
}

/** Franja que manda ahora (la reunión, por encima del diorama), o null. */
export function quietSlotAt(slots: QuietSlots, minute: number, weekday: number): QuietSlot | null {
  let best: QuietSlot | null = null
  for (const s of slots) if (covers(s, minute, weekday) && (best === null || s.mode === 'meeting')) best = s
  return best
}

/** Lo que mira y cambia el horario dentro de los ajustes. */
export interface QuietFields {
  readonly meeting: boolean
  readonly peaceful: boolean
  readonly quietAuto: QuietAuto
}
export type QuietPatch = { meeting?: boolean; peaceful?: boolean; quietAuto?: QuietAuto }

/**
 * Al pasar de una franja a otra (o a ninguna). Lo que encendió el horario lo apaga el horario; lo que ya estaba encendido,
 * o lo que alguien ha tocado a mitad de la franja (`quietAuto` vuelve a 'none'), se queda como está. null = nada que cambiar.
 */
export function quietChange(s: QuietFields, was: QuietMode | null, at: QuietMode | null): QuietPatch | null {
  if (was === at) return null
  const out: QuietPatch = {}
  if (s.quietAuto !== 'none') {
    if (s[s.quietAuto]) out[s.quietAuto] = false
    out.quietAuto = 'none'
  }
  if (at !== null && !(out[at] ?? s[at])) {
    out[at] = true
    out.quietAuto = at
  }
  return Object.keys(out).length > 0 ? out : null
}

const minute = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(DAY_MINUTES - 1, Math.max(0, Math.round(v / QUIET_HOURS.step) * QUIET_HOURS.step)) : d)

function parseSlot(v: unknown, d: QuietSlot): QuietSlot {
  if (typeof v !== 'object' || v === null) return d
  const o = v as Record<string, unknown>
  return {
    on: o['on'] === true,
    from: minute(o['from'], d.from),
    to: minute(o['to'], d.to),
    mode: QUIET_MODES.find((m) => m === o['mode']) ?? d.mode,
    work: typeof o['work'] === 'boolean' ? o['work'] : d.work,
  }
}

export const DEFAULT_QUIET: QuietSlots = [
  { on: false, from: 9 * 60, to: 10 * 60, mode: 'meeting', work: true },
  { on: false, from: 14 * 60, to: 16 * 60, mode: 'peaceful', work: true },
]

export function parseQuietSlots(v: unknown): QuietSlots {
  const l: unknown[] = Array.isArray(v) ? v : []
  return [parseSlot(l[0], DEFAULT_QUIET[0]), parseSlot(l[1], DEFAULT_QUIET[1])]
}

export function parseQuietAuto(v: unknown): QuietAuto {
  return QUIET_MODES.find((m) => m === v) ?? 'none'
}
