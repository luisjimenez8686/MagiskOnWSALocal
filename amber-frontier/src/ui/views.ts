import { button, el } from './dom'
import type { TabContext, TabRender } from './types'

/** Subvistas de las pestañas con más contenido: en pantalla solo hay una, y se recuerda mientras la app está abierta. */
export const VIEWS = {
  map: ['expedition', 'mine', 'sky', 'atlas', 'challenges', 'chronicle'],
  lab: ['lab', 'rd'],
  desk: ['today', 'trade', 'science', 'reserve'],
} as const
export type ViewGroup = keyof typeof VIEWS
export type ViewOf<G extends ViewGroup> = (typeof VIEWS)[G][number]

type AnyView = ViewOf<ViewGroup>
const current = new Map<ViewGroup, AnyView>()

/** Sección (`data-anchor`) → subvista donde está, para los saltos desde otra pestaña. */
const ANCHORS: Readonly<Record<string, readonly [ViewGroup, AnyView]>> = {
  mine: ['map', 'mine'],
  sky: ['map', 'sky'],
  daily: ['desk', 'today'],
  contracts: ['desk', 'today'],
  barter: ['desk', 'trade'],
  grants: ['desk', 'science'],
  dna: ['lab', 'lab'],
  bones: ['lab', 'lab'],
  rd: ['lab', 'rd'],
}

/** Deja a la vista la subvista que contiene esa sección. */
export function revealAnchor(anchor: string): void {
  const at = ANCHORS[anchor]
  if (at) current.set(at[0], at[1])
}

/** Pinta la barra de subvistas y la elegida; las demás se montan la primera vez que se abren. */
export function subviews<G extends ViewGroup>(outer: HTMLElement, ctx: TabContext, group: G, label: (v: ViewOf<G>) => string, panes: Readonly<Record<ViewOf<G>, TabRender>>): () => void {
  const list = VIEWS[group] as readonly ViewOf<G>[]
  const now = (): ViewOf<G> => list.find((v) => v === current.get(group)) ?? (list[0] as ViewOf<G>)
  const nav = el('div', 'tb-choice tb-views')
  outer.append(nav)
  const built = new Map<ViewOf<G>, { root: HTMLDivElement; update: () => void }>()
  const btns = new Map<ViewOf<G>, HTMLButtonElement>()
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
    for (const [k, b] of btns) b.classList.toggle('active', k === v)
    pane.update()
  }
  for (const v of list) {
    const b = button(label(v), () => {
      if (now() === v) return
      outer.scrollTop = 0
      show(v)
    })
    btns.set(v, b)
    nav.append(b)
  }
  show(now())
  return () => built.get(now())?.update()
}
