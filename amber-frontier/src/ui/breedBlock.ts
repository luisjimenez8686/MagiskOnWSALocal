import { LINEAGE } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { IncubatorSystem } from '../game/IncubatorSystem'
import { inheritOdds, kinOf, unpackKin, type Kin, type Look, type Parent, type Profile } from '../game/park/Lineage'
import { morphName, regionName } from '../game/sanctuary/Genome'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { button, el, setDisabled, setText, tip } from './dom'
import { dinoLookUrl, dinoPortraitUrl, portraitImg } from './portraits'

/** Especie y pareja elegidas; sobreviven a las reconstrucciones de la pestaña. */
let chosen: SpeciesId | null = null
let pick: [number, number] = [0, 0]
/** Recintos con el árbol desplegado y qué nacido enseñan (0 = el último). */
const trees = new Map<SpeciesId, number>()

/** «Albino · Costra Basáltica», o «Color de la especie». */
export function lookName(l: Look): string {
  const parts = [l.morph === 'normal' ? '' : morphName(l.morph), l.region ? regionName(l.region) : ''].filter((x) => x !== '')
  return parts.length > 0 ? parts.join(' · ') : t('ui.breed.plain')
}

/** De dos en dos: la mejor pareja de partida son los dos adultos con más que heredar. */
function best(list: readonly Profile[]): [number, number] {
  const worth = (p: Profile): number => (p.morph === 'normal' ? 0 : p.morph === 'amber_crystal' ? 3 : 2) + (p.region ? 1 : 0)
  const order = list.map((_, i) => i).sort((a, b) => worth(list[b]!) - worth(list[a]!))
  const a = order[0] ?? 0
  return [a, (list[a]?.n ?? 0) > 1 ? a : order[1] ?? a]
}

/** (L5·4) Cría dirigida: elegir especie y dos adultos, ver qué heredaría la cría y preparar su huevo. */
export function breedBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-col')
  root.append(el('div', 'tb-small tb-muted', t('ui.breed.hint')))
  const body = el('div', 'tb-col')
  root.append(body)
  let paintRow = (): void => undefined
  let key = ''

  const paint = (): void => {
    body.replaceChildren()
    const list = world.breedable()
    if (list.length === 0) {
      body.append(el('div', 'tb-small tb-muted', t('ui.breed.none')))
      paintRow = () => undefined
      return
    }
    if (chosen === null || !list.includes(chosen)) {
      chosen = list[0]!
      pick = [-1, -1]
    }
    const id = chosen
    const strip = el('div', 'tb-strip')
    for (const o of list) {
      const b = el('button', o === id ? 'tb-strip-item active' : 'tb-strip-item')
      b.type = 'button'
      b.setAttribute('data-interactive', '')
      b.setAttribute('aria-pressed', String(o === id))
      tip(b, SPECIES[o].name)
      b.append(portraitImg(dinoPortraitUrl(o, false), 'tb-strip-img'))
      b.addEventListener('click', (ev) => {
        ev.stopPropagation()
        chosen = o
        pick = [-1, -1]
        const at = strip.scrollLeft
        paint()
        const again = body.querySelector('.tb-strip')
        if (again) again.scrollLeft = at
      })
      strip.append(b)
    }
    strip.addEventListener('wheel', (ev) => {
      if (ev.deltaY === 0 || strip.scrollWidth <= strip.clientWidth) return
      ev.preventDefault()
      strip.scrollLeft += ev.deltaY
    }, { passive: false })
    body.append(strip, el('div', 'tb-strong', SPECIES[id].name))

    const looks = world.park.adultProfiles(id)
    if (pick.some((i) => i < 0 || i >= looks.length)) pick = best(looks)
    for (const side of [0, 1] as const) {
      const row = el('div', 'tb-breed')
      row.append(el('span', 'tb-small tb-muted', t(side === 0 ? 'ui.breed.a' : 'ui.breed.b')))
      looks.forEach((p, i) => {
        const on = pick[side] === i
        const b = el('button', on ? 'tb-look active' : 'tb-look')
        b.type = 'button'
        b.setAttribute('data-interactive', '')
        b.setAttribute('aria-pressed', String(on))
        tip(b, lookName(p))
        // El mismo animal no puede ser los dos progenitores.
        setDisabled(b, pick[side === 0 ? 1 : 0] === i && p.n < 2 && !on)
        b.append(portraitImg(dinoLookUrl(id, p), 'tb-look-img'), el('span', 'tb-look-n', `×${p.n}`))
        b.addEventListener('click', (ev) => {
          ev.stopPropagation()
          pick[side] = i
          paint()
        })
        row.append(b)
      })
      const l = looks[pick[side]]
      if (l) row.append(el('span', 'tb-small tb-grow tb-look-name', lookName(l)))
      body.append(row)
    }
    const a = looks[pick[0]]
    const b = looks[pick[1]]
    if (!a || !b) return
    const o = inheritOdds(a, b)
    const parts = [
      ...o.morphs.map((x) => t('ui.breed.odds', { name: morphName(x.id), p: Math.round(x.p * 100) })),
      ...o.regions.map((x) => t('ui.breed.odds', { name: regionName(x.id), p: Math.round(x.p * 100) })),
    ]
    body.append(el('div', parts.length > 0 ? 'tb-small tb-good' : 'tb-small tb-muted', parts.length > 0 ? t('ui.breed.inherits', { list: parts.join(' · ') }) : t('ui.breed.nothing')))
    const need = IncubatorSystem.breedDna(id)
    const go = button(t('ui.breed.go', { n: need }), () => {
      if (world.breedPair(id, a, b)) paint()
    }, 'egg')
    const why = el('span', 'tb-small tb-warn tb-grow')
    const foot = el('div', 'tb-row')
    foot.append(go, why)
    body.append(foot)
    paintRow = () => {
      const no = world.breedBlock(id, a, b)
      setDisabled(go, no !== null)
      setText(why, no === null ? '' : t(`ui.breed.no.${no}`, { have: Math.floor(world.incubator.state.dna[id]), need, w: LINEAGE.minWelfare }))
    }
    paintRow()
  }

  const stamp = (): string => {
    const id = chosen
    const e = id === null ? undefined : world.park.enclosure(id)
    return `${world.breedable().length}|${e ? `${e.count}/${e.babies}/${e.morphs.join('')}/${e.regions.join('')}` : ''}`
  }
  return {
    root,
    update: () => {
      const k = stamp()
      if (k !== key) {
        paint()
        key = stamp()
      } else paintRow()
    },
  }
}

/** Un nodo del árbol: retrato, aspecto en el globo y de dónde viene. */
function node(id: SpeciesId, l: Look | null, label: string, size: 'big' | 'mid' | 'small'): HTMLElement {
  const n = el('div', `tb-kin-node ${size}`)
  if (l) {
    n.append(portraitImg(dinoLookUrl(id, l), 'tb-kin-img'))
    tip(n, `${lookName(l)} · ${label}`)
    if (l.morph !== 'normal' || l.region) n.classList.add('special')
  } else {
    n.classList.add('empty')
    tip(n, label)
  }
  if (size !== 'small') n.append(el('span', 'tb-kin-gen', label))
  return n
}

/** (L5·4) Árbol de tres generaciones del último nacido (o de los anteriores): cría, progenitores y abuelos. */
export function familyTree(world: GameWorld, id: SpeciesId): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-col')
  const open = button('', () => {
    if (trees.has(id)) trees.delete(id)
    else trees.set(id, 0)
    paint()
  }, 'clade')
  const label = document.createTextNode('')
  open.append(label)
  const panel = el('div', 'tb-col')
  root.append(open, panel)
  let last = -1

  const paint = (): void => {
    const rows = world.park.enclosure(id)?.kin ?? []
    root.hidden = rows.length === 0
    const back = trees.get(id)
    label.textContent = back === undefined ? t('ui.kin.open') : t('ui.kin.close')
    open.classList.toggle('active', back !== undefined)
    open.setAttribute('aria-expanded', String(back !== undefined))
    panel.replaceChildren()
    panel.hidden = back === undefined
    if (back === undefined || rows.length === 0) return
    const at = Math.max(0, rows.length - 1 - back)
    const me = unpackKin(rows[at] ?? [])
    // Cuál se mira: del más antiguo al último nacido.
    const nav = el('div', 'tb-row tb-small')
    const older = button('', () => {
      trees.set(id, back + 1)
      paint()
    }, 'nav_prev')
    const newer = button('', () => {
      trees.set(id, Math.max(0, back - 1))
      paint()
    }, 'nav_next')
    tip(older, t('ui.kin.older'))
    tip(newer, t('ui.kin.newer'))
    setDisabled(older, at === 0)
    setDisabled(newer, back === 0)
    nav.append(older, el('span', 'tb-grow tb-kin-title', t('ui.kin.child', { n: me.n, g: me.gen, look: lookName(me) })), newer)
    panel.append(nav, tree(id, me, (p) => (p.kin > 0 ? kinOf(rows, p.kin) : null)))
  }
  paint()
  return {
    root,
    update: () => {
      const n = world.park.enclosure(id)?.kin.at(-1)?.[0] ?? 0
      if (n === last) return
      last = n
      paint()
    },
  }
}

/** Uniones de cada pareja (centros en % del ancho) con su cría. */
function join(at: readonly number[]): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'tb-kin-join')
  svg.setAttribute('viewBox', '0 0 100 8')
  svg.setAttribute('preserveAspectRatio', 'none')
  for (let i = 0; i + 1 < at.length; i += 2) {
    const a = at[i] ?? 0
    const b = at[i + 1] ?? 0
    const p = document.createElementNS(ns, 'path')
    p.setAttribute('d', `M${a} 0V4H${b}V0M${(a + b) / 2} 4V8`)
    p.setAttribute('vector-effect', 'non-scaling-stroke')
    svg.append(p)
  }
  return svg
}

function tree(id: SpeciesId, me: Kin, find: (p: Parent) => Kin | null): HTMLElement {
  const box = el('div', 'tb-kin-tree')
  const tops = el('div', 'tb-kin-row four')
  const mids = el('div', 'tb-kin-row two')
  const known = (p: Parent): string => {
    const k = find(p)
    return k ? t('ui.kin.gen', { g: k.gen }) : t('ui.kin.founder')
  }
  for (const p of me.parents) {
    const k = find(p)
    mids.append(node(id, p, known(p), 'mid'))
    for (const g of k?.parents ?? [null, null]) tops.append(node(id, g, g ? known(g) : t('ui.kin.unknown'), 'small'))
  }
  const base = el('div', 'tb-kin-row')
  base.append(node(id, me, t('ui.kin.gen', { g: me.gen }), 'big'))
  // De arriba abajo: abuelos, progenitores y cría, con sus uniones.
  box.append(tops, join([12.5, 37.5, 62.5, 87.5]), mids, join([25, 75]), base)
  return box
}
