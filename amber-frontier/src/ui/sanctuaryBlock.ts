import { t } from '../i18n'
import { CLINIC, INSPECTION, MINERALOGY, NURSERY, SANCTUARY, SHOWCASE, SURPRISE, SURVEY, VIEWPOINT } from '../game/config'
import { formatClock, formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { stallCost, weatherWelfarePenalty, workshopCost, WORKSHOP_IDS, type StallId, type UpgradeCost } from '../game/park/Sanctuary'
import { INSPECT_CRITERIA, INSPECT_RANKS, InspectionSystem } from '../game/park/Inspection'
import { SKELETON_IDS } from '../game/sanctuary/Lab'
import { SPECIES } from '../game/speciesCatalog'
import { MINERAL_IDS } from '../game/world/Minerals'
import { iconImg } from '../render/IconArt'
import { button, el, section, setDisabled, setText, toggle, tip } from './dom'

const STALL_IDS: readonly StallId[] = ['cafe', 'shop']

function costButton(btn: HTMLButtonElement, cost: UpgradeCost | null, world: GameWorld): void {
  if (!cost) {
    setText(btn, t('ui.max'))
    setDisabled(btn, true)
    tip(btn, '')
    return
  }
  const txt = formatNumber(cost.funds)
  if (btn.lastChild?.textContent !== txt) btn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
  tip(btn, t('ui.res.cost', { w: cost.wood, s: cost.stone }))
  setDisabled(btn, world.funds < cost.funds || world.resources.wood < cost.wood || world.resources.stone < cost.stone)
}

const pct = (v: number): number => Math.round(v * 100)

/**
 * (L3·17–24) Bloques del Santuario profundo en la pestaña Parque: Museo, Cúpula, Guardería, Clínica, Monorraíl y
 * festival; Inspección (L4·65);
 * Puestos de visitantes; Taller del Safari; y Comentarios de visitantes (los 5 últimos).
 */
export function sanctuaryBlocks(world: GameWorld): { roots: HTMLElement[]; update: () => void } {
  const park = world.park
  // --- Santuario profundo.
  const deep = section(t('ui.sanct.title'), 'park')
  deep.dataset['anchor'] = 'services'
  const museumLine = el('div', 'tb-small')
  const mineralLine = el('div', 'tb-small')
  const museumStop = toggle(t('ui.sanct.museumStop'), park.state.museumStop, (v) => world.setMuseumStop(v))
  const domeRow = el('div', 'tb-row tb-small')
  const domeLabel = el('span', 'tb-grow')
  const domeBtn = button('', () => world.buyDome(), 'funds')
  domeRow.append(domeLabel, domeBtn)
  // (L4·62–63) Guardería de Crías y Clínica Veterinaria.
  const nursRow = el('div', 'tb-row tb-small')
  const nursLabel = el('span', 'tb-grow')
  const nursBtn = button('', () => world.buyNursery(), 'funds')
  nursRow.append(nursLabel, nursBtn)
  const clinRow = el('div', 'tb-row tb-small')
  const clinLabel = el('span', 'tb-grow')
  const clinBtn = button('', () => world.buyClinic(), 'funds')
  const vaxBtn = button(t('ui.vaccine.all'), () => world.vaccinateAll(), 'syringe')
  clinRow.append(clinLabel, clinBtn, vaxBtn)
  // (L5·43) Mirador Fotográfico de la plaza.
  const viewRow = el('div', 'tb-row tb-small')
  const viewLabel = el('span', 'tb-grow')
  const viewBtn = button('', () => world.buyViewpoint(), 'funds')
  viewRow.append(viewLabel, viewBtn)
  const weatherLine = el('div', 'tb-small tb-muted')
  const trainLine = el('div', 'tb-small')
  const tourRow = el('div', 'tb-row tb-small')
  const tourLabel = el('span', 'tb-grow')
  const tourBtn = button(t('ui.sanct.tourClaim'), () => world.claimTour(), 'funds')
  tourRow.append(tourLabel, tourBtn)
  const festLine = el('div', 'tb-small tb-good')
  deep.append(museumLine, mineralLine, museumStop, domeRow, nursRow, clinRow, viewRow, weatherLine, trainLine, tourRow, festLine)

  // --- (L4·65) Visita de Inspectores: qué miran, cómo va cada cosa y qué rango darían ahora.
  const visit = section(t('ui.inspect.title'), 'trophy')
  visit.dataset['anchor'] = 'inspect'
  const visitLine = el('div', 'tb-small')
  // (L5·48) Lo que quieren ver además.
  const wishRow = el('div', 'tb-row tb-small')
  const wishLabel = el('span', 'tb-grow')
  const wishBtn = button(t('ui.surprise.show'), () => world.goToSurprise(), 'eye')
  wishRow.append(iconImg('medal'), wishLabel, wishBtn)
  visit.append(visitLine, wishRow)
  const marks = INSPECT_CRITERIA.map((c) => {
    const row = el('div', 'tb-row tb-small')
    const label = el('span', 'tb-grow')
    const pips = el('span', 'tb-pips')
    const dots = [0, 1, 2].map(() => el('span', 'tb-pip tb-pip-ok'))
    pips.append(...dots)
    row.append(label, pips)
    tip(row, t(`ui.inspect.tip.${c}`))
    visit.append(row)
    return { c, row, label, dots }
  })
  const wouldLine = el('div', 'tb-small tb-strong')
  visit.append(wouldLine)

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

  // (L5·45) Escaparate de la tienda.
  const windowLine = el('div', 'tb-small')
  stalls.append(windowLine)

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
  // (L4·66) Encuesta de la semana.
  const surveyLine = el('div', 'tb-small tb-strong')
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
  talk.append(surveyLine, empty, list, listen)

  const matCost = (c: { funds: number; wood: number; stone: number }): string => t('ui.sanct.matCost', { f: formatNumber(c.funds), w: c.wood, s: c.stone })
  const updateFacilities = (): void => {
    const ps = park.state
    const nursery = t('facility.nursery')
    const clinic = t('facility.clinic')
    nursBtn.hidden = ps.nursery || ps.level < NURSERY.level
    clinBtn.hidden = ps.clinic || ps.level < CLINIC.level
    vaxBtn.hidden = !ps.clinic || park.speciesCount === 0
    nursLabel.classList.toggle('tb-good', ps.nursery)
    clinLabel.classList.toggle('tb-good', ps.clinic)
    if (ps.nursery) {
      const n = park.newbornCount
      setText(nursLabel, n > 0 ? t(park.nursery.lively ? 'ui.facility.nurseryLively' : 'ui.facility.nurseryOn', { name: nursery, n, p: pct(NURSERY.familyTips), m: NURSERY.lively }) : t('ui.facility.nurseryEmpty', { name: nursery }))
    } else if (nursBtn.hidden) setText(nursLabel, t('ui.facility.nurseryLocked', { name: nursery, n: NURSERY.level }))
    else {
      setText(nursLabel, t('ui.facility.nurseryOff', { name: nursery, cost: matCost(NURSERY.cost) }))
      costButton(nursBtn, NURSERY.cost, world)
    }
    if (ps.clinic) {
      const left = world.unvaccinated
      setText(clinLabel, t('ui.facility.clinicOn', { name: clinic, n: park.speciesCount - left, total: park.speciesCount }))
      tip(vaxBtn, `${formatNumber(world.vaccineCost() * left)} · ${t('ui.vaccine.hint')}`)
      setDisabled(vaxBtn, left === 0 || world.funds < world.vaccineCost())
    } else if (clinBtn.hidden) setText(clinLabel, t('ui.facility.nurseryLocked', { name: clinic, n: CLINIC.level }))
    else {
      setText(clinLabel, t('ui.facility.clinicOff', { name: clinic, p: pct(1 - CLINIC.autoMult), cost: matCost(CLINIC.cost) }))
      costButton(clinBtn, CLINIC.cost, world)
    }
    const view = t('facility.viewpoint')
    viewBtn.hidden = ps.viewpoint || ps.level < VIEWPOINT.level
    viewLabel.classList.toggle('tb-good', ps.viewpoint)
    if (ps.viewpoint) setText(viewLabel, t('ui.facility.viewpointOn', { name: view, p: pct(VIEWPOINT.funds) }))
    else if (viewBtn.hidden) setText(viewLabel, t('ui.facility.nurseryLocked', { name: view, n: VIEWPOINT.level }))
    else {
      setText(viewLabel, t('ui.facility.viewpointOff', { name: view, p: pct(VIEWPOINT.funds), cost: matCost(VIEWPOINT.cost) }))
      costButton(viewBtn, VIEWPOINT.cost, world)
    }
  }
  const updateWish = (): void => {
    const ins = world.inspection
    const s = ins.surprise
    wishRow.hidden = !ins.active || s === null
    if (wishRow.hidden || s === null) return
    wishLabel.classList.toggle('tb-good', ins.met)
    setText(wishLabel, ins.met ? t('ui.surprise.met', { m: SURPRISE.medals }) : t('ui.surprise.line', { goal: t(`ui.surprise.${s}`), m: SURPRISE.medals }))
    wishBtn.hidden = ins.met
    const none = !ins.met && Number.isNaN(InspectionSystem.where(s, park))
    setDisabled(wishBtn, none)
    tip(wishBtn, none ? t('ui.surprise.none') : '')
  }
  const updateVisit = (): void => {
    const ins = world.inspection
    const few = park.speciesCount < INSPECTION.minSpecies
    updateWish()
    for (const m of marks) m.row.hidden = few
    wouldLine.hidden = few
    if (few) {
      setText(visitLine, t('ui.inspect.min', { n: INSPECTION.minSpecies }))
      return
    }
    const next = world.nextInspection()
    setText(visitLine, ins.active
      ? t('ui.inspect.now', { t: formatClock(ins.left) })
      : t('ui.inspect.next', { when: next.days === 0 ? t('ui.inspect.today') : next.days === 1 ? t('ui.inspect.tomorrow') : t('ui.inspect.days', { n: next.days }), n: next.contracts }))
    visitLine.classList.toggle('tb-good', ins.active)
    const r = ins.measure(park)
    for (const m of marks) {
      setText(m.label, t(`ui.inspect.${m.c}`, { v: m.c === 'fences' ? pct(r.value.fences) : Math.round(r.value[m.c]) }))
      for (let i = 0; i < m.dots.length; i++) m.dots[i]?.classList.toggle('on', i < r.points[m.c])
    }
    setText(wouldLine, t('ui.inspect.would', { rank: INSPECT_RANKS[r.rank] ?? 'C', n: formatNumber(world.inspectionGrant(r.rank)) }))
  }

  const update = (): void => {
    const lab = world.lab
    const n = lab.completeCount
    if (n > 0) {
      setText(museumLine, t('ui.sanct.museum', { n, total: SKELETON_IDS.length, f: pct(n * SANCTUARY.museumFundsPerSkeleton), v: n * SANCTUARY.museumVipWeightPerSkeleton }))
      museumLine.classList.add('tb-good')
    } else {
      setText(museumLine, t('ui.sanct.museumLocked'))
      museumLine.classList.remove('tb-good')
    }
    museumStop.hidden = n === 0
    // (L5·2) Ala de Mineralogía.
    const gems = park.mineralCount
    mineralLine.classList.toggle('tb-good', gems > 0)
    setText(mineralLine, gems > 0 ? t('ui.sanct.minerals', { n: gems, total: MINERAL_IDS.length, p: pct(gems * MINERALOGY.tips) }) : t('ui.sanct.mineralsLocked'))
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
      setText(domeLabel, t('ui.pair', { a: t('ui.sanct.dome'), b: t('ui.sanct.domeOff', { cost: t('ui.sanct.matCost', { f: formatNumber(c.funds), w: c.wood, s: c.stone }) }) }))
      domeLabel.classList.remove('tb-good')
      domeBtn.hidden = false
      costButton(domeBtn, { funds: c.funds, wood: c.wood, stone: c.stone }, world)
    }
    updateFacilities()
    updateVisit()
    const pen = Math.round(park.weatherPenalty)
    weatherLine.hidden = !world.weather.enabled || pen === 0
    setText(weatherLine, t('ui.sanct.weatherNow', { w: t(`weather.${kind}.name`), n: pen }))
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
    windowLine.hidden = ps.shop === 0
    const star = park.showcase
    windowLine.classList.toggle('tb-good', star !== null)
    setText(windowLine, star
      ? t('ui.sanct.window', { name: park.nickname(star) ?? SPECIES[star].name, p: pct(SHOWCASE.tips) })
      : t('ui.sanct.windowNone', { p: pct(SHOWCASE.tips) }))
    for (const r of shopRows) r()
    surveyLine.hidden = park.survey === null
    if (park.survey) {
      const family = t(`family.${park.survey}`)
      const n = park.demandCount
      setText(surveyLine, t(n > 0 ? 'ui.survey.line' : 'ui.survey.none', { family, p: pct(SURVEY.funds), n }))
    }
    const feed = world.comments.list
    empty.hidden = feed.length > 0
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      if (!it) continue
      const c = feed[i]
      it.root.hidden = !c
      if (!c) continue
      setText(it.by, t('ui.pair', { a: t(`comment.by.${c.profile}`), b: '' }))
      setText(it.text, t(`comment.${c.kind}`, { name: c.species ? SPECIES[c.species].name : '', family: park.survey ? t(`family.${park.survey}`) : '' }))
      it.root.classList.toggle('tb-comment-warn', c.warn)
    }
  }
  // (L5·1) Los servicios llegan con el Nv. 2 del Parque y los Inspectores, cuando hay algo que inspeccionar.
  const services = world.panelShown('services')
  const roots = [...(services ? [deep] : []), ...(world.panelShown('inspection') ? [visit] : []), ...(services ? [stalls, shop] : []), talk]
  return { roots, update }
}
