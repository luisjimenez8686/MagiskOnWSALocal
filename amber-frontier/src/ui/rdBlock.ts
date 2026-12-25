import { TECH } from '../game/config'
import { formatNumber } from '../game/format'
import { branchOf, nextTech, TECH_BRANCHES, TECH_IDS, TECH_TREE, techCost, type TechId } from '../game/sanctuary/TechTree'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { bar, button, el, section, setDisabled, setText, tip } from './dom'
import type { TabRender } from './types'

/** Cifra que enseña el efecto de cada tecnología. */
const AMOUNT: Readonly<Record<TechId, number>> = {
  solar: TECH.solar * 100, feeders: TECH.feeders * 100, water: TECH.water * 100, fence: TECH.fence * 100, grid: TECH.grid * 100,
  cryo: TECH.cryo, thermal: TECH.thermal * 100, biobank: TECH.biobank * 100, telemetry: TECH.telemetry, nests: TECH.nests * 100,
  mapping: TECH.mapping * 100, depot: TECH.depot, ballistics: TECH.ballistics * 100, medic: TECH.medic * 100, airlift: TECH.airlift * 100,
}
export const techEffect = (id: TechId): string => t(`tech.${id}.fx`, { n: Math.round(AMOUNT[id]) })

/** Tecnología elegida en el árbol; se recuerda entre reconstrucciones. */
let picked: TechId | null = null

/** Precio con lo que falta en rojo: fondos, fósiles, madera y piedra. */
function priceRow(): { root: HTMLElement; set(items: readonly { icon: IconId; n: number; have: number }[]): void } {
  const root = el('div', 'tb-row tb-wrap tb-small tb-price')
  return {
    root,
    set: (items) => {
      root.replaceChildren(...items.map((i) => {
        const s = el('span', i.have < i.n ? 'tb-warn' : '')
        s.append(iconImg(i.icon), document.createTextNode(formatNumber(i.n)))
        return s
      }))
    },
  }
}

/** (L4·71) Centro de I+D: árbol de 3 ramas × 5 tecnologías, con la ficha de la elegida debajo. */
export const renderRdPane: TabRender = (root, { world }) => {
  const sec = section(t('ui.rd.title'), 'rd')
  sec.dataset['anchor'] = 'rd'
  const count = el('div', 'tb-small tb-strong')
  const total = bar('#7dd3fc')
  sec.append(el('div', 'tb-small tb-muted', t('ui.rd.hint')), count, total.root)
  root.append(sec)

  const first = (): TechId => {
    for (const b of TECH_BRANCHES) {
      const n = nextTech(world.works.tech, b)
      if (n && world.techState(n) === 'ok') return n
    }
    for (const b of TECH_BRANCHES) {
      const n = nextTech(world.works.tech, b)
      if (n) return n
    }
    return 'solar'
  }
  if (picked === null) picked = first()

  const tiles = new Map<TechId, HTMLButtonElement>()
  for (const b of TECH_BRANCHES) {
    sec.append(el('div', 'tb-small tb-strong tb-branch-name', t(`tech.branch.${b}`)))
    const row = el('div', 'tb-tree')
    for (const id of TECH_TREE[b]) {
      const tile = button('', () => {
        picked = id
        last = ''
        update()
      }, `tech_${id}`, 'tb-node')
      tip(tile, t(`tech.${id}.name`))
      tile.setAttribute('aria-label', t(`tech.${id}.name`))
      tiles.set(id, tile)
      row.append(tile)
    }
    sec.append(row)
  }

  const card = el('div', 'tb-card tb-col')
  const head = el('div', 'tb-row')
  const face = el('span', 'tb-node-face')
  const texts = el('div', 'tb-grow tb-col')
  const name = el('div', 'tb-strong')
  const fx = el('div', 'tb-small tb-good')
  texts.append(name, fx)
  const buy = button(t('ui.rd.buy'), () => {
    if (picked && world.buyTech(picked) === 'ok') {
      // La elegida pasa a ser la siguiente de su rama.
      picked = nextTech(world.works.tech, branchOf(picked)) ?? picked
      last = ''
      update()
    }
  }, 'rd')
  head.append(face, texts, buy)
  const price = priceRow()
  const note = el('div', 'tb-small tb-muted')
  card.append(head, price.root, note)
  sec.append(card)

  let last = ''
  function update(): void {
    const id = picked ?? 'solar'
    const own = world.works.tech.length
    const c = techCost(id)
    const r = world.resources
    const have = [world.funds, world.contracts.state.fossils, r.wood, r.stone] as const
    const state = world.techState(id)
    const key = `${id}|${own}|${state}|${have.map((h, i) => (h >= ([c.funds, c.fossils, c.wood, c.stone][i] ?? 0) ? 1 : 0)).join('')}`
    if (key === last) return
    last = key
    setText(count, t('ui.rd.count', { n: own, max: TECH_IDS.length }))
    total.set(own / TECH_IDS.length)
    for (const [k, tile] of tiles) {
      const has = world.hasTech(k)
      tile.classList.toggle('on', has)
      tile.classList.toggle('next', !has && nextTech(world.works.tech, branchOf(k)) === k)
      tile.classList.toggle('active', k === id)
      tile.setAttribute('aria-pressed', String(k === id))
    }
    face.replaceChildren(iconImg(`tech_${id}`))
    setText(name, t(`tech.${id}.name`))
    setText(fx, techEffect(id))
    const done = state === 'max'
    price.root.hidden = done
    buy.hidden = done
    price.set([
      { icon: 'funds', n: c.funds, have: have[0] },
      { icon: 'fossil', n: c.fossils, have: have[1] },
      { icon: 'wood', n: c.wood, have: have[2] },
      { icon: 'stone', n: c.stone, have: have[3] },
    ])
    setDisabled(buy, state !== 'ok')
    const before = nextTech(world.works.tech, branchOf(id))
    setText(note, done
      ? nextTech(world.works.tech, branchOf(id)) === null ? t('ui.rd.done') : t('ui.rd.owned')
      : state === 'locked' && before ? t('ui.rd.needs', { name: t(`tech.${before}.name`) })
        : state === 'funds' || state === 'fossils' || state === 'materials' ? t(`ui.rd.missing.${state}`) : t('ui.rd.ready'))
  }
  update()
  return update
}
