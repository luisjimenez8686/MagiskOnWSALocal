import type { ArchiveState } from '../endgame/Endgame'
import { COSMETICS } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { packKey } from '../packs/packKey'
import type { PackCrest } from '../packs/PackSchema'
import { CREST_ICONS, SHIELD_IDS, type CrestIcon, type ShieldId } from './crestIds'
import { frameUnlocked, PHOTO_FRAME_IDS } from '../PhotoFrames'

/**
 * (L4·46 y 48) Identidad de la Reserva: pintura de los vehículos y emblema propio. Solo estética; se guarda
 * aparte y sobrevive a la Nueva Reserva.
 */
export const PAINT_IDS = ['classic', 'jungle', 'gobi', 'arctic', 'obsidian', 'gold'] as const
export type PaintId = (typeof PAINT_IDS)[number]

export { CREST_ICONS, SHIELD_IDS, type CrestIcon, type ShieldId } from './crestIds'

/** Tintes del emblema: el campo del escudo y la figura eligen cada uno el suyo. */
export const CREST_COLORS = ['#efe4cc', '#f2a72c', '#2f9f96', '#5a9a3e', '#c8643c', '#c8383c', '#2f5a9a', '#8a5ac0', '#3a4454', '#e8f2f6'] as const

export interface Crest {
  shield: ShieldId
  icon: CrestIcon
  /** Índices en `CREST_COLORS`: campo del escudo y figura. Nunca coinciden. */
  field: number
  mark: number
  /** (L5·10) Emblema de un paquete: colores propios y, si lo trae, su dibujo. No se guarda: se busca por su referencia. */
  readonly art?: CrestArt
}

export interface CrestArt {
  readonly field: string
  readonly mark: string
  readonly figure: readonly string[] | null
}

/** Emblema de un paquete, con la forma que entiende el dibujo. */
export const packCrest = (p: PackCrest): Crest => ({ shield: p.shield, icon: p.icon, field: 0, mark: 1, art: { field: p.field, mark: p.mark, figure: p.figure } })

/** Colores del emblema: campo y figura. */
export const crestField = (c: Readonly<Crest>): string => c.art?.field ?? CREST_COLORS[c.field] ?? CREST_COLORS[0]
export const crestMark = (c: Readonly<Crest>): string => c.art?.mark ?? CREST_COLORS[c.mark] ?? CREST_COLORS[1]

/** (L5·49) Estilo de las barandas, las farolas y el empedrado del Parque. */
export const STYLE_IDS = ['timber', 'canyon', 'steel', 'amber'] as const
export type StyleId = (typeof STYLE_IDS)[number]

export interface LiveryState {
  paint: PaintId
  style: StyleId
  crest: Crest
  /** (L5·10) Emblema de un paquete puesto encima del propio (`paquete/pieza`), o ''. */
  pack: string
}

export function newLivery(): LiveryState {
  return { paint: 'classic', style: 'timber', crest: { shield: 'round', icon: 'amber', field: 0, mark: 1 }, pack: '' }
}

export interface PaintGoal {
  /** Progreso y meta, en la unidad del texto `paint.need.<id>`. */
  have: number
  need: number
}

/** Meta de cada pintura, con el archivo histórico (toda la cuenta); la clásica viene de serie. */
export function paintGoal(id: PaintId, a: ArchiveState): PaintGoal {
  switch (id) {
    case 'classic': return { have: 1, need: 1 }
    case 'jungle': return { have: a.kills, need: COSMETICS.paint.jungle }
    case 'gobi': return { have: a.photos, need: COSMETICS.paint.gobi }
    case 'arctic': return { have: a.bestStreak, need: COSMETICS.paint.arctic }
    case 'obsidian': return { have: a.deepest, need: COSMETICS.paint.obsidian }
    case 'gold': return { have: a.skeletons, need: COSMETICS.paint.gold }
  }
}

export function paintUnlocked(id: PaintId, a: ArchiveState): boolean {
  const g = paintGoal(id, a)
  return g.have >= g.need
}

/** (L5·49) Meta de cada estilo del Parque, con el mismo archivo; la madera viene de serie. */
export function styleGoal(id: StyleId, a: ArchiveState): PaintGoal {
  switch (id) {
    case 'timber': return { have: 1, need: 1 }
    case 'canyon': return { have: a.kills, need: COSMETICS.style.canyon }
    case 'steel': return { have: Math.floor(a.focusSeconds / 3600), need: COSMETICS.style.steel }
    case 'amber': return { have: a.skeletons, need: COSMETICS.style.amber }
  }
}

export function styleUnlocked(id: StyleId, a: ArchiveState): boolean {
  const g = styleGoal(id, a)
  return g.have >= g.need
}

/** Pinturas, marcos y estilos ya ganados, un bit por cada uno (para avisar justo al conseguir otro). */
export function cosmeticMask(a: ArchiveState): number {
  let m = 0
  PAINT_IDS.forEach((id, i) => { if (paintUnlocked(id, a)) m |= 1 << i })
  PHOTO_FRAME_IDS.forEach((id, i) => { if (frameUnlocked(id, a)) m |= 1 << (i + PAINT_IDS.length) })
  STYLE_IDS.forEach((id, i) => { if (styleUnlocked(id, a)) m |= 1 << (i + PAINT_IDS.length + PHOTO_FRAME_IDS.length) })
  return m
}

/** Cambia una parte del emblema; si campo y figura quedaran del mismo color, se intercambian. */
export function editCrest(c: Crest, patch: Partial<Crest>): void {
  const { field, mark } = c
  Object.assign(c, patch)
  if (c.field !== c.mark) return
  if (patch.field !== undefined) c.mark = field
  else c.field = mark
}

const pick = <T extends string>(list: readonly T[], v: unknown, d: T): T => list.find((x) => x === v) ?? d

export function parseLivery(raw: unknown): LiveryState {
  const d = newLivery()
  const o = asRec(raw)
  const c = asRec(o['crest'])
  const crest: Crest = {
    shield: pick(SHIELD_IDS, c['shield'], d.crest.shield),
    icon: pick(CREST_ICONS, c['icon'], d.crest.icon),
    field: posInt(c['field'], d.crest.field, 0, CREST_COLORS.length - 1),
    mark: posInt(c['mark'], d.crest.mark, 0, CREST_COLORS.length - 1),
  }
  if (crest.field === crest.mark) crest.mark = crest.field === d.crest.mark ? d.crest.field : d.crest.mark
  // L5·49: estilo del Parque (las partidas anteriores siguen con la madera).
  return { paint: pick(PAINT_IDS, o['paint'], d.paint), style: pick(STYLE_IDS, o['style'], d.style), crest, pack: packKey(o['pack']) }
}
