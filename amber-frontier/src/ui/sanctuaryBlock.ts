import { t, type TranslationKey } from '../i18n'
import { SANCTUARY } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { stallCost, weatherWelfarePenalty, workshopCost, WORKSHOP_IDS, type StallId, type UpgradeCost } from '../game/park/Sanctuary'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg } from '../render/IconArt'
import { button, el, section, setDisabled, setText, toggle } from './dom'

const STALL_IDS: readonly StallId[] = ['cafe', 'shop']

function costButton(btn: HTMLButtonElement, cost: UpgradeCost | null, world: GameWorld): void {
  if (!cost) {
    setText(btn, t('ui.max'))
    setDisabled(btn, true)
    btn.title = ''
    return
  }
  const txt = formatNumber(cost.funds)
  if (btn.lastChild?.textContent !== txt) btn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
  btn.title = t('ui.res.cost', { w: cost.wood, s: cost.stone })
  setDisabled(btn, world.funds < cost.funds || world.resources.wood < cost.wood || world.resources.stone < cost.stone)
}

const pct = (v: number): number => Math.round(v * 100)

/**
 * (L3·17–24) Bloques del Santuario profundo en la pestaña Parque: Museo, Cúpula, Monorraíl y festival;
 * Puestos de visitantes; Taller del Safari; y Comentarios de visitantes (los 5 últimos).
 */
export function sanctuaryBlocks(world: GameWorld): { roots: HTMLElement[]; update: () => void } {
  const park = world.park
  // --- Santuario profundo.
  const deep = section(t('ui.sanct.title'), 'park')
  const museumLine = el('div', 'tb-small')
  const museumStop = toggle(t('ui.sanct.museumStop'), park.state.museumStop, (v) => world.setMuseumStop(v))
  const domeRow = el('div', 'tb-row tb-small')
  const domeLabel = el('span', 'tb-grow')
  const domeBtn = button('', () => world.buyDome(), 'funds')
  domeRow.append(domeLabel, domeBtn)
  const weatherLine = el('div', 'tb-small tb-muted')
  const trainLine = el('div', 'tb-small')
  const tourRow = el('div', 'tb-row tb-small')
  const tourLabel = el('span', 'tb-grow')
  const tourBtn = button(t('ui.sanct.tourClaim'), () => world.claimTour(), 'funds')
  tourRow.append(tourLabel, tourBtn)
  const festLine = el('div', 'tb-small tb-good')
  deep.append(museumLine, museumStop, domeRow, weatherLine, trainLine, tourRow, festLine)

  // --- Puestos de visitantes.
  const stalls = section(t('ui.sanct.stalls'), 'funds')
  const stallRows: (() => void)[] = []
  for (const id of STALL_IDS) {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    const btn = button('', () => world.upgradeStall(id), 'funds')
    row.append(label, btn)
    stalls.append(row)
    stallRows.push(() => {
      const lv = park.state[id]
      setText(label, t('ui.sanct.stallLine', {
        name: t(`stall.${id}`), lv, max: SANCTUARY.stallMax,
        fx: t(`stall.${id}.fx`, { m: (1 + SANCTUARY.stallTipPerLevel * lv).toFixed(2) }),
      }))
      costButton(btn, stallCost(lv), world)
    })
  }

  // --- Taller del Safari.
  const shop = section(t('ui.sanct.workshop'), 'expedition')
  const shopRows: (() => void)[] = []
  for (const id of WORKSHOP_IDS) {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    const btn = button('', () => world.upgradeWorkshop(id), 'funds')
    row.append(label, btn)
    shop.append(row)
    shopRows.push(() => {
      const lv = park.state.workshop[id]
      const n = id === 'speed' ? pct(SANCTUARY.workshopSpeed * lv) : id === 'harvest' ? pct(SANCTUARY.workshopHarvest * lv) : pct(SANCTUARY.workshopDna * lv)
      setText(label, t('ui.sanct.workshopLine', { name: t(`workshop.${id}`), lv, max: SANCTUARY.workshopMax, fx: t(`workshop.${id}.fx`, { n }) }))
      costButton(btn, workshopCost(lv), world)
    })
  }

  // --- Comentarios de visitantes.
  const talk = section(t('ui.sanct.comments'), 'camera')
  const empty = el('div', 'tb-small tb-muted', t('ui.sanct.commentsEmpty'))
  const list = el('div', 'tb-comments')
  const items: { root: HTMLDivElement; by: HTMLSpanElement; text: HTMLSpanElement }[] = []
  for (let i = 0; i < SANCTUARY.commentKeep; i++) {
    const root = el('div', 'tb-comment')
    const by = el('span', 'tb-comment-by')
    const text = el('span', '')
    root.append(by, text)
    root.hidden = true
    list.append(root)
    items.push({ root, by, text })
  }
  const listen = button(t('ui.sanct.listen'), () => world.refreshComments(), 'camera')
  talk.append(empty, list, listen)

  const update = (): void => {
    const lab = world.lab
    const n = lab.completeCount
    if (n > 0) {
      setText(museumLine, t('ui.sanct.museum', { n, f: pct(n * SANCTUARY.museumFundsPerSkeleton), v: n * SANCTUARY.museumVipWeightPerSkeleton }))
      museumLine.classList.add('tb-good')
    } else {
      setText(museumLine, t('ui.sanct.museumLocked'))
      museumLine.classList.remove('tb-good')
    }
    museumStop.hidden = n === 0
    const ps = park.state
    const kind = world.weather.kind
    if (ps.dome) {
      setText(domeLabel, t('ui.sanct.domeOn', { n: weatherWelfarePenalty('storm', true), m: weatherWelfarePenalty('storm', false) }))
      domeLabel.classList.add('tb-good')
      domeBtn.hidden = true
    } else if (ps.level < SANCTUARY.domeLevel) {
      setText(domeLabel, t('ui.sanct.domeLocked', { n: SANCTUARY.domeLevel }))
      domeLabel.classList.remove('tb-good')
      domeBtn.hidden = true
    } else {
      const c = SANCTUARY.domeCost
      setText(domeLabel, `${t('ui.sanct.dome')}: ${t('ui.sanct.domeOff', { cost: t('ui.sanct.matCost', { f: formatNumber(c.funds), w: c.wood, s: c.stone }) })}`)
      domeLabel.classList.remove('tb-good')
      domeBtn.hidden = false
      costButton(domeBtn, { funds: c.funds, wood: c.wood, stone: c.stone }, world)
    }
    const pen = Math.round(park.weatherPenalty)
    weatherLine.hidden = !world.weather.enabled || pen === 0
    setText(weatherLine, t('ui.sanct.weatherNow', { w: t(`weather.${kind}.name` as TranslationKey), n: pen }))
    weatherLine.classList.toggle('tb-warn', pen > 0)
    const rail = world.monorail
    if (world.hasMonorail) {
      setText(trainLine, t('ui.sanct.monorail', { n: ps.tours }))
      trainLine.classList.add('tb-good')
      tourRow.hidden = false
      if (rail.tourReady) {
        setText(tourLabel, t('ui.sanct.tourReady', { s: Math.ceil(rail.tourLeft), n: formatNumber(world.tourTip()) }))
        tourLabel.classList.add('tb-strong')
        tourBtn.hidden = false
      } else {
        setText(tourLabel, t('ui.sanct.tourNext', { m: Math.max(1, Math.ceil(rail.tourTimer / 60)) }))
        tourLabel.classList.remove('tb-strong')
        tourBtn.hidden = true
      }
    } else {
      setText(trainLine, t('ui.sanct.monorailLocked', { n: SANCTUARY.monorailLevel }))
      trainLine.classList.remove('tb-good')
      tourRow.hidden = true
    }
    const fest = world.festival
    festLine.hidden = fest === null
    if (fest) setText(festLine, t('ui.sanct.festival', { name: t(`festival.${fest}.name`), fx: t(`festival.${fest}.fx`) }))
    for (const r of stallRows) r()
    for (const r of shopRows) r()
    const feed = world.comments.list
    empty.hidden = feed.length > 0
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it) continue
      const c = feed[i]
      it.root.hidden = !c
      if (!c) continue
      setText(it.by, `${t(`comment.by.${c.profile}`)}: `)
      setText(it.text, t(`comment.${c.kind}`, { name: c.species ? SPECIES[c.species].name : '' }))
      it.root.classList.toggle('tb-comment-warn', c.warn)
    }
  }
  return { roots: [deep, stalls, shop, talk], update }
}
