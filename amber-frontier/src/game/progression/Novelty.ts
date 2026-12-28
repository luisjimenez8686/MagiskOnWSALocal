/**
 * (L4·89) Novedades: qué pestañas de la Tableta tienen algo que mirar. Lo que se cuenta (huevos nacidos, esqueletos,
 * notas) deja de ser nuevo al abrir su sitio; lo que espera una acción (un cobro, un huevo por preparar) avisa mientras
 * siga ahí. Lógica pura; lo ya visto se guarda en la sección opcional `novelty`.
 */
export interface NoveltySeen {
  hatched: number
  skeletons: number
  notes: number
  research: number
  /** (L5·61, 67) Cartas de la doctora y páginas de los diarios. */
  letters: number
  pages: number
}

/** Lo que hay ahora en el mundo. */
export interface NoveltyNow extends NoveltySeen {
  /** La incubadora está vacía y hay ADN de sobra para un huevo. */
  eggReady: boolean
  /** Contratos y tareas por cobrar. */
  claims: number
  /** Una investigación de la Dra. Mar Arce lista para entregar. */
  researchReady: boolean
  /** (L5·54) La pregunta del día está sin contestar. */
  question: boolean
}

/** Sitios con punto: la pestaña y, dentro, la subvista. */
export const NOVELTY_SPOTS = ['team', 'map', 'map.chronicle', 'lab', 'lab.lab', 'contracts', 'desk.today', 'desk.science', 'album', 'album.lore'] as const
export type NoveltySpot = (typeof NOVELTY_SPOTS)[number]
export type NoveltyFlags = Record<NoveltySpot, boolean>

export const newNoveltyFlags = (): NoveltyFlags => ({ team: false, map: false, 'map.chronicle': false, lab: false, 'lab.lab': false, contracts: false, 'desk.today': false, 'desk.science': false, album: false, 'album.lore': false })

export function noveltyOf(seen: NoveltySeen, now: NoveltyNow, out: NoveltyFlags): NoveltyFlags {
  const notes = now.notes > seen.notes || now.letters > seen.letters
  const eggs = now.eggReady || now.hatched > seen.hatched || now.skeletons > seen.skeletons
  const claims = now.claims > 0
  const research = now.researchReady || now.research > seen.research
  out.team = now.pages > seen.pages
  out.map = out['map.chronicle'] = notes
  out.lab = out['lab.lab'] = eggs
  out['desk.today'] = claims
  out['desk.science'] = research
  out.contracts = claims || research
  out.album = out['album.lore'] = now.question
  return out
}

/** Se ha abierto un sitio: lo que contaba ya no es nuevo. Devuelve si cambió algo. */
export function markSeen(seen: NoveltySeen, now: NoveltySeen, spot: NoveltySpot): boolean {
  const sum = (): number => seen.hatched + seen.skeletons + seen.notes + seen.research + seen.letters + seen.pages
  const before = sum()
  if (spot === 'map.chronicle') {
    seen.notes = now.notes
    seen.letters = now.letters
  } else if (spot === 'team') seen.pages = now.pages
  else if (spot === 'lab.lab') {
    seen.hatched = now.hatched
    seen.skeletons = now.skeletons
  } else if (spot === 'desk.science') seen.research = now.research
  return sum() !== before
}

/** null = partida anterior a los avisos: lo que ya tenía no cuenta como nuevo. */
export function parseNovelty(v: unknown): NoveltySeen | null {
  if (typeof v !== 'object' || v === null) return null
  const o = v as Record<string, unknown>
  const n = (k: string): number => {
    const x = o[k]
    return typeof x === 'number' && Number.isFinite(x) ? Math.min(1e9, Math.max(0, Math.floor(x))) : 0
  }
  return { hatched: n('hatched'), skeletons: n('skeletons'), notes: n('notes'), research: n('research'), letters: n('letters'), pages: n('pages') }
}
