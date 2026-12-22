import { ENDGAME } from '../config'

/**
 * (L3·26) Encargos de Investigación de la Dra. Mar Arce: 15 hitos narrativos, en orden, que se abren al
 * completar la Crónica (o al fundar una Nueva Reserva) y amplían el universo más allá de los 6
 * capítulos base. Cada hito mide un valor del juego (contexto que rellena GameWorld) contra una meta;
 * al alcanzarla se reclama un premio y se abre el siguiente. Lógica pura.
 */

export interface ResearchCtx {
  alphaRain: number
  abyssKills: number
  skeletons: number
  deepest: number
  riftRuns: number
  ancestralKills: number
  fullWeeks: number
  migrantKills: number
  morphs: number
  parkLevel: number
  patentsInvested: number
  bestSectorLevel: number
  weeklyClears: number
}

export const RESEARCH_IDS = [
  'alpha_rain', 'abyss', 'skeletons3', 'depth10', 'rift_first', 'ancestral50', 'migrants10', 'weekly_full',
  'morphs5', 'park6', 'patents6', 'sector8', 'rift_veteran', 'weeks3', 'skeletons6',
] as const
export type ResearchId = (typeof RESEARCH_IDS)[number]

interface ResearchDef {
  readonly metric: (c: ResearchCtx) => number
  readonly target: number
}

const DEFS: Readonly<Record<ResearchId, ResearchDef>> = {
  alpha_rain: { metric: (c) => c.alphaRain, target: 1 },
  abyss: { metric: (c) => c.abyssKills, target: 25 },
  skeletons3: { metric: (c) => c.skeletons, target: 3 },
  depth10: { metric: (c) => c.deepest, target: 10 },
  rift_first: { metric: (c) => c.riftRuns, target: 1 },
  ancestral50: { metric: (c) => c.ancestralKills, target: 50 },
  migrants10: { metric: (c) => c.migrantKills, target: 10 },
  weekly_full: { metric: (c) => Math.max(c.fullWeeks, c.weeklyClears >= ENDGAME.weeklyTiers ? 1 : 0), target: 1 },
  morphs5: { metric: (c) => c.morphs, target: 5 },
  park6: { metric: (c) => c.parkLevel, target: 6 },
  patents6: { metric: (c) => c.patentsInvested, target: 6 },
  sector8: { metric: (c) => c.bestSectorLevel, target: 8 },
  rift_veteran: { metric: (c) => c.riftRuns, target: 5 },
  weeks3: { metric: (c) => c.fullWeeks, target: 3 },
  skeletons6: { metric: (c) => c.skeletons, target: 6 },
}

export const RESEARCH_COUNT = RESEARCH_IDS.length

export interface ResearchView {
  id: ResearchId
  value: number
  target: number
  ready: boolean
}

/** Hito en curso (null si la cadena está completa). Reutiliza `out`. */
export function researchView(step: number, ctx: ResearchCtx, out: ResearchView): ResearchView | null {
  const id = RESEARCH_IDS[step]
  if (id === undefined) return null
  const d = DEFS[id]
  out.id = id
  out.target = d.target
  out.value = Math.min(d.target, Math.max(0, Math.floor(d.metric(ctx))))
  out.ready = out.value >= d.target
  return out
}

export interface ResearchReward {
  funds: number
  medals: number
  amber: number
}

/** Premio del hito `step` (0..14): crece con la cadena; el último dobla Medallas y Ámbar. */
export function researchReward(step: number): ResearchReward {
  const last = step === RESEARCH_COUNT - 1
  return {
    funds: ENDGAME.researchFunds * (step + 1),
    medals: ENDGAME.researchMedals * (last ? 2 : 1) + Math.floor(step / 5),
    amber: ENDGAME.researchAmber * (last ? 2 : 1),
  }
}
