import { BARTER, FIELD_SUPPLIES, RECYCLE } from '../game/config'
import { SUPPLY_IDS, type SupplyId } from '../game/combat/FieldSupplies'
import { formatNumber } from '../game/format'
import type { BarterGood, BarterSide } from '../game/sanctuary/Barter'
import { INSURANCE_MODES, salvageOf } from '../game/sanctuary/Recycle'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, section, setDisabled, setLabel, setText } from './dom'
import type { TabRender } from './types'

export const SUPPLY_ICON: Readonly<Record<SupplyId, IconId>> = { darts: 'supply_darts', lure: 'supply_lure', extraction: 'supply_flare', battery: 'overcharge', repair: 'repairkit' }
const isSupply = (g: BarterGood): g is SupplyId => (SUPPLY_IDS as readonly BarterGood[]).includes(g)

function goodIcon(g: BarterGood): IconId {
  if (isSupply(g)) return SUPPLY_ICON[g]
  return g === 'fossils' || g === 'piece' ? 'fossil' : g === 'inclusion' ? 'amber' : g
}
function goodText(s: BarterSide): string {
  if (isSupply(s.good)) return t('good.crate', { n: s.n, name: t(`ui.supplies.${s.good}`) })
  return t(`good.${s.good}`, { n: formatNumber(s.n) })
}
function side(s: BarterSide, cls: 'give' | 'get'): HTMLElement {
  const e = el('span', `tb-row tb-good-side ${cls}`)
  const text = el('span', 'tb-good-text')
  text.append(el('span', 'tb-good-cap', t(`ui.barter.${cls}`)), el('span', '', goodText(s)))
  e.append(iconImg(goodIcon(s.good)), text)
  return e
}

const hm = (ms: number): string => {
  const m = Math.ceil(ms / 60000)
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

/** (L4·72 y 77) Vista Muelle: los trueques del Barco de Suministros y el Seguro con el reciclaje. */
export const renderTradePane: TabRender = (root, { world }) => {
  // --- Barco de Suministros.
  const ship = section(t('ui.barter.title'), 'ship')
  ship.dataset['anchor'] = 'barter'
  const when = el('div', 'tb-small tb-strong')
  const list = el('div', 'tb-col')
  const total = el('div', 'tb-small tb-muted')
  ship.append(el('div', 'tb-small tb-muted', t('ui.barter.hint')), when, list, total)
  root.append(ship)
  let rows: (() => void)[] = []
  let shown = ''
  const paintOffers = (): void => {
    rows = []
    list.replaceChildren(...world.barterOffers.map((o, i) => {
      const card = el('div', 'tb-card tb-offer')
      const btn = button(t('ui.barter.trade'), () => world.trade(i), 'swap')
      card.append(side(o.give, 'give'), iconImg('nav_next'), side(o.get, 'get'), btn)
      // (L5·47) El Lote de Excedentes va con su cartel.
      if (i >= BARTER.slots) {
        card.classList.add('tb-lot')
        card.prepend(el('span', 'tb-small tb-strong tb-lot-title', t('ui.barter.lot')))
      }
      rows.push(() => {
        const b = world.barterBlock(i)
        setLabel(btn, t(b === null ? 'ui.barter.trade' : `ui.barter.${b}`))
        setDisabled(btn, b !== null)
        card.classList.toggle('done', b === 'taken')
      })
      return card
    }))
  }

  // --- Seguro y reciclaje.
  const rec = section(t('ui.recycle.title'), 'recycle')
  rec.dataset['anchor'] = 'recycle'
  const modes = el('div', 'tb-choice')
  const modeBtns = INSURANCE_MODES.map((m) => {
    const b = button(t(`ui.recycle.${m}`), () => world.setInsurance(m))
    modes.append(b)
    return () => b.classList.toggle('active', world.works.recycle.mode === m)
  })
  const rations = el('div', 'tb-small tb-strong')
  const toMat = button('', () => world.recycleRations('materials'), 'recycle')
  const toFunds = button('', () => world.recycleRations('funds'), 'funds')
  const pair = el('div', 'tb-row tb-wrap')
  pair.append(toMat, toFunds)
  rec.append(el('div', 'tb-small tb-muted', t('ui.recycle.hint')), el('div', 'tb-small', t('ui.recycle.mode')), modes, rations, pair)
  const supplies = SUPPLY_IDS.map((id) => {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    const m = salvageOf(id)
    const btn = button(t('ui.recycle.supply', { w: m.wood, s: m.stone }), () => world.salvageSupply(id), 'recycle')
    row.append(iconImg(SUPPLY_ICON[id]), label, btn)
    rec.append(row)
    return () => {
      const n = world.supplies[id]
      row.hidden = n === 0
      setText(label, `${t(`ui.supplies.${id}`)} · ${n}/${FIELD_SUPPLIES.max}`)
    }
  })
  const saved = el('div', 'tb-small tb-muted')
  rec.append(saved)
  root.append(rec)

  return () => {
    const b = world.works.barter
    const key = `${b.block}|${b.park}|${b.income}|${b.lot ? 1 : 0}`
    if (key !== shown) {
      shown = key
      paintOffers()
    }
    for (const r of rows) r()
    const left = hm(world.barterLeft(Date.now()))
    const gone = world.barterOffers.every((_, i) => world.barterBlock(i) === 'taken')
    setText(when, t(gone ? 'ui.barter.gone' : 'ui.barter.left', { t: left }))
    setText(total, t('ui.barter.total', { n: b.trades }))
    for (const m of modeBtns) m()
    const spare = world.spareRations
    setText(rations, t('ui.recycle.rations', { n: Math.floor(spare) }))
    setLabel(toMat, t('ui.recycle.toMaterials', { r: RECYCLE.batch, w: RECYCLE.wood, s: RECYCLE.stone }))
    setLabel(toFunds, t('ui.recycle.toFunds', { r: RECYCLE.batch, f: formatNumber(world.emergencyFunds) }))
    setDisabled(toMat, spare < RECYCLE.batch)
    setDisabled(toFunds, spare < RECYCLE.batch)
    for (const s of supplies) s()
    const r = world.works.recycle
    saved.hidden = r.wood + r.stone + r.funds === 0
    setText(saved, t('ui.recycle.total', { w: formatNumber(r.wood), s: formatNumber(r.stone), f: formatNumber(r.funds) }))
  }
}
