import { NOVELTY_SPOTS, type NoveltySpot } from '../game/progression/Novelty'
import type { PanelId } from '../game/ProgressionGates'
import { button, el, newDot } from './dom'
import { arrowNav, markTab } from './keyboard'
import type { TabContext, TabRender } from './types'

/** Subvistas de las pestañas con más contenido: en pantalla solo hay una, y se recuerda mientras la app está abierta. */
export const VIEWS = {
  map: ['expedition', 'levels', 'atlas', 'challenges', 'chronicle'],
  lab: ['lab', 'rd'],
  desk: ['today', 'trade', 'science', 'reserve'],
  album: ['species', 'lore', 'showcase'],
} as const
export type ViewGroup = keyof typeof VIEWS
export type ViewOf<G extends ViewGroup> = (typeof VIEWS)[G][number]

type AnyView = ViewOf<ViewGroup>
const current = new Map<ViewGroup, AnyView>()
/** Cómo abrir una subvista de la pestaña que está en pantalla (Escape vuelve a la primera). */
let home: (() => boolean) | null = null

const spotOf = (group: ViewGroup, v: AnyView): NoveltySpot | null => NOVELTY_SPOTS.find((s) => s === `${group}.${v}`) ?? null

/** Vuelve a la primera subvista. false = ya estaba en ella o la pestaña no tiene. */
export function goHome(): boolean {
  return home?.() ?? false
}
export function forgetHome(): void {
  home = null
}

/** Sección (`data-anchor`) → subvista donde está, para los saltos desde otra pestaña. */
const ANCHORS: Readonly<Record<string, readonly [ViewGroup, AnyView]>> = {
  levels: ['map', 'levels'],
  mine: ['map', 'levels'],
  sky: ['map', 'levels'],
  challenges: ['map', 'challenges'],
  daily: ['desk', 'today'],
  contracts: ['desk', 'today'],
  barter: ['desk', 'trade'],
  grants: ['desk', 'science'],
  research: ['desk', 'science'],
  patents: ['desk', 'reserve'],
  dna: ['lab', 'lab'],
  bones: ['lab', 'lab'],
  reson: ['lab', 'lab'],
  bank: ['lab', 'lab'],
  rd: ['lab', 'rd'],
  helix: ['lab', 'lab'],
  spares: ['lab', 'lab'],
  entry: ['album', 'species'],
  quiz: ['album', 'lore'],
  real: ['album', 'lore'],
  time: ['album', 'lore'],
  continents: ['album', 'lore'],
  plants: ['album', 'lore'],
  sketch: ['album', 'lore'],
  clade: ['album', 'lore'],
  career: ['album', 'showcase'],
  strip: ['album', 'showcase'],
  showcase: ['album', 'showcase'],
  logbook: ['album', 'showcase'],
}

/** Deja a la vista la subvista que contiene esa sección. */
export function revealAnchor(anchor: string): void {
  const at = ANCHORS[anchor]
  if (at) current.set(at[0], at[1])
  if (anchor === 'mine' || anchor === 'sky') realm = anchor
}

/** (L5·20) Qué mundo enseña el panel de Niveles bajo la columna: se recuerda mientras la app está abierta. */
export type Realm = 'mine' | 'sky'
let realm: Realm | null = null
export const liftRealm = (): Realm | null => realm
export function setLiftRealm(r: Realm): void {
  realm = r
}

/** (L5·1) Subvistas que aparecen al cumplir su hito. */
const GATED: Readonly<Partial<Record<AnyView, readonly PanelId[]>>> = { levels: ['mine', 'sky'], challenges: ['challenges'], rd: ['rd'], trade: ['trade'] }

/** Pinta la barra de subvistas y la elegida; las demás se montan la primera vez que se abren. */
export function subviews<G extends ViewGroup>(outer: HTMLElement, ctx: TabContext, group: G, label: (v: ViewOf<G>) => string, panes: Readonly<Record<ViewOf<G>, TabRender>>): () => void {
  const list = (VIEWS[group] as readonly ViewOf<G>[]).filter((v) => {
    const gate = GATED[v]
    return gate === undefined || gate.some((p) => ctx.world.panelShown(p))
  })
  const now = (): ViewOf<G> => list.find((v) => v === current.get(group)) ?? (list[0] as ViewOf<G>)
  const nav = el('div', 'tb-choice tb-views')
  // Con una sola no hay nada que elegir.
  nav.hidden = list.length < 2
  outer.append(nav)
  const built = new Map<ViewOf<G>, { root: HTMLDivElement; update: () => void }>()
  const btns = new Map<ViewOf<G>, HTMLButtonElement>()
  const dots: { v: ViewOf<G>; spot: NoveltySpot; set: (on: boolean) => void }[] = []
  // (L4·89) Lo que se está viendo deja de ser nuevo; lo que espera una acción sigue avisando.
  const news = (): void => {
    for (const d of dots) {
      if (d.v === now() && ctx.world.novelty[d.spot]) ctx.world.seeNovelty(d.spot)
      d.set(ctx.world.novelty[d.spot])
    }
  }
  const show = (v: ViewOf<G>): void => {
    current.set(group, v)
    let pane = built.get(v)
    if (!pane) {
      const root = el('div')
      outer.append(root)
      pane = { root, update: panes[v](root, ctx) }
      built.set(v, pane)
    }
    for (const [k, p] of built) p.root.hidden = k !== v
    for (const [k, b] of btns) markTab(b, k === v)
    pane.update()
    news()
  }
  for (const v of list) {
    const b = button(label(v), () => {
      if (now() === v) return
      outer.scrollTop = 0
      ctx.actions.uiSound('tab')
      show(v)
    })
    btns.set(v, b)
    const spot = spotOf(group, v)
    if (spot) dots.push({ v, spot, set: newDot(b) })
    nav.append(b)
  }
  arrowNav(nav, (b) => b.click())
  show(now())
  home = () => {
    const first = list[0] as ViewOf<G>
    if (now() === first) return false
    outer.scrollTop = 0
    show(first)
    btns.get(first)?.focus({ preventScroll: true })
    return true
  }
  return () => {
    built.get(now())?.update()
    news()
  }
}
