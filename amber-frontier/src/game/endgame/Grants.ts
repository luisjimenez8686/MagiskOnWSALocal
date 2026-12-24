import { GRANTS } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { FEATHERED, PALEO, SPECIES, type SpeciesId } from '../speciesCatalog'

/**
 * (L4·73) Subvenciones Científicas: 10 proyectos largos de 3 etapas. Cada etapa da fondos, fósiles, medallas y Ámbar
 * Puro; la tercera, además, un marco de foto o una paleta que no se consiguen de otra forma. El avance es el máximo
 * alcanzado, así que fundar una Nueva Reserva no lo hace retroceder. Lógica pura.
 */
export const GRANT_IDS = ['marine', 'feathered', 'permian', 'sky', 'rift', 'genebank', 'observatory', 'births', 'route', 'variation'] as const
export type GrantId = (typeof GRANT_IDS)[number]

/** Marcos exclusivos, en el orden en que se suman a los del Modo Fotografía. */
export type GrantFrame = (typeof GRANTS.frames)[number]

export type GrantPrize = { readonly frame: GrantFrame } | { readonly palette: number }
/** Premio de la última etapa de cada proyecto (las paletas van detrás de las de la Tienda). */
export const GRANT_PRIZE: Readonly<Record<GrantId, GrantPrize>> = {
  marine: { frame: 'reef' },
  feathered: { palette: 0 },
  permian: { frame: 'whorl' },
  sky: { frame: 'altitude' },
  rift: { palette: 1 },
  genebank: { palette: 2 },
  observatory: { frame: 'observatory' },
  births: { palette: 3 },
  route: { frame: 'voyage' },
  variation: { palette: 4 },
}

export interface GrantState {
  /** Etapas cobradas (0–3) y mayor avance alcanzado de cada proyecto. */
  claimed: Record<GrantId, number>
  best: Record<GrantId, number>
}

export function newGrants(): GrantState {
  const zero = (): Record<GrantId, number> => ({ marine: 0, feathered: 0, permian: 0, sky: 0, rift: 0, genebank: 0, observatory: 0, births: 0, route: 0, variation: 0 })
  return { claimed: zero(), best: zero() }
}

export function grantGoals(id: GrantId): readonly [number, number, number] {
  return GRANTS.goals[id] ?? [1, 2, 3]
}

/** Lo que cuentan los proyectos (lo rellena GameWorld una vez por segundo; objeto reutilizado). */
export type GrantProgress = Record<GrantId, number>

/** Especies del Parque que cuentan para los cuatro censos. */
export function census(species: readonly SpeciesId[], out: GrantProgress): void {
  out.marine = 0
  out.feathered = 0
  out.permian = 0
  out.sky = 0
  for (const id of species) {
    const d = SPECIES[id].diet
    if (d === 'swimmer') out.marine++
    if (d === 'flyer') out.sky++
    if (FEATHERED.includes(id)) out.feathered++
    if (PALEO[id][0] === 'permian') out.permian++
  }
}

/** Sube la mejor marca de cada proyecto. Devuelve los que acaban de alcanzar una etapa sin cobrar. */
export function noteGrants(s: GrantState, p: GrantProgress, out: GrantId[]): readonly GrantId[] {
  out.length = 0
  for (const id of GRANT_IDS) {
    const v = p[id]
    if (v <= s.best[id]) continue
    const goal = grantGoals(id)[s.claimed[id]]
    if (goal !== undefined && s.best[id] < goal && v >= goal) out.push(id)
    s.best[id] = v
  }
  return out
}

/** ¿Está la etapa en curso lista para cobrar? */
export function grantReady(s: GrantState, id: GrantId): boolean {
  const goal = grantGoals(id)[s.claimed[id]]
  return goal !== undefined && s.best[id] >= goal
}

export interface GrantReward {
  funds: number
  fossils: number
  medals: number
  amber: number
  prize: GrantPrize | null
}

/** Premio de la etapa `stage` (0–2) con la producción actual. */
export function grantReward(id: GrantId, stage: number, fundsPerMinute: number): GrantReward {
  const i = Math.max(0, Math.min(GRANTS.stages - 1, stage))
  return {
    funds: Math.round(Math.max(GRANTS.funds[i] ?? 0, fundsPerMinute * (GRANTS.minutes[i] ?? 0))),
    fossils: GRANTS.fossils[i] ?? 0,
    medals: GRANTS.medals[i] ?? 0,
    amber: GRANTS.amber[i] ?? 0,
    prize: i === GRANTS.stages - 1 ? GRANT_PRIZE[id] : null,
  }
}

/** Proyectos terminados, un bit por cada uno. */
export function grantMask(s: GrantState): number {
  let m = 0
  GRANT_IDS.forEach((id, i) => { if (s.claimed[id] >= GRANTS.stages) m |= 1 << i })
  return m
}

/** ¿Se ha ganado ya ese marco o esa paleta? (`mask` = `grantMask`). */
export function framePrize(mask: number, frame: GrantFrame): boolean {
  return GRANT_IDS.some((id, i) => { const p = GRANT_PRIZE[id]; return 'frame' in p && p.frame === frame && (mask & (1 << i)) !== 0 })
}
export function palettePrize(mask: number, palette: number): boolean {
  return GRANT_IDS.some((id, i) => { const p = GRANT_PRIZE[id]; return 'palette' in p && p.palette === palette && (mask & (1 << i)) !== 0 })
}

export function parseGrants(v: unknown): GrantState {
  const s = newGrants()
  const o = asRec(v)
  const claimed = asRec(o['claimed'])
  const best = asRec(o['best'])
  for (const id of GRANT_IDS) {
    s.best[id] = posInt(best[id], 0, 0, 1e9)
    // Solo valen las etapas cuya meta se alcanzó de verdad.
    let n = posInt(claimed[id], 0, 0, GRANTS.stages)
    while (n > 0 && s.best[id] < (grantGoals(id)[n - 1] ?? 0)) n--
    s.claimed[id] = n
  }
  return s
}
