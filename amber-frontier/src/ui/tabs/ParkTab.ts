import { t, type TranslationKey } from '../../i18n'
import { PARK } from '../../game/config'
import { formatNumber } from '../../game/format'
import { fenceUpgradeCost, parkLevelCost } from '../../game/ParkSystem'
import { RARITY_COLOR, SPECIES, SPECIES_IDS } from '../../game/speciesCatalog'
import { iconImg } from '../../render/IconArt'
import { bar, button, el, section, setDisabled, setText } from '../dom'
import { dinoPortraitUrl, portraitImg } from '../portraits'
import type { TabRender } from '../types'

function costLabel(btn: HTMLButtonElement, cost: number): void {
  const txt = formatNumber(cost)
  if (btn.lastChild?.textContent !== txt) btn.replaceChildren(iconImg('funds'), document.createTextNode(txt))
}

/** Parque: nivel del santuario, ingresos, recintos (bienestar y cercas) e incidentes. */
export const renderParkTab: TabRender = (root, { world }) => {
  const park = world.park
  const head = section(t('ui.park.title'), 'park')
  const levelLine = el('div', 'tb-row tb-strong')
  const levelText = el('div', 'tb-muted tb-small')
  const income = el('div', 'tb-row')
  const upRow = el('div', 'tb-row')
  const upLabel = el('span', 'tb-grow tb-small')
  const upBtn = button('', () => world.upgradePark(), 'funds')
  upRow.append(upLabel, upBtn)
  const incident = el('div', 'tb-alert')
  head.append(levelLine, levelText, income, upRow, incident)
  root.append(head)

  const encl = section(t('ui.park.enclosures'), 'fence')
  const slots = el('div', 'tb-small tb-muted')
  encl.append(slots)
  const rows: (() => void)[] = []
  // Primero los recintos a la vista, después la reserva (orden de catálogo dentro de cada grupo).
  const order = [...SPECIES_IDS].sort((a, b) => Number(park.isExhibited(b)) - Number(park.isExhibited(a)))
  for (const id of order) {
    const e = park.enclosure(id)
    if (!e) continue
    const def = SPECIES[id]
    const card = el('div', 'tb-card')
    card.append(portraitImg(dinoPortraitUrl(id, e.rare > 0), 'tb-portrait-dino'))
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-row')
    const nameText = el('span', 'tb-strong tb-grow', def.name)
    nameText.style.color = RARITY_COLOR[def.rarity]
    const tag = el('span', 'tb-tag')
    name.append(nameText, tag)
    const stats = el('div', 'tb-small tb-muted')
    const welfare = bar('#4ade80')
    const fenceRow = el('div', 'tb-row tb-small')
    const fenceLabel = el('span', 'tb-grow')
    const fenceBtn = button('', () => world.upgradeFence(id), 'funds')
    fenceRow.append(fenceLabel, fenceBtn)
    body.append(name, stats, welfare.root, fenceRow)
    card.append(body)
    encl.append(card)
    rows.push(() => {
      const shown = park.isExhibited(id)
      setText(tag, t(shown ? 'ui.park.exhibit' : 'ui.park.reserve'))
      tag.classList.toggle('active', shown)
      setText(stats, t('ui.park.enclosureStats', { count: e.count, rare: e.rare, welfare: Math.round(e.welfare) }))
      welfare.set(e.welfare / 100)
      const low = e.fence < def.fenceReq
      setText(fenceLabel, t(low ? 'ui.park.fenceLow' : 'ui.park.fence', { level: e.fence, req: def.fenceReq }))
      fenceLabel.classList.toggle('tb-warn', low)
      if (e.fence >= PARK.maxFence) {
        setText(fenceBtn, t('ui.max'))
        setDisabled(fenceBtn, true)
      } else {
        const cost = fenceUpgradeCost(e.fence)
        costLabel(fenceBtn, cost)
        setDisabled(fenceBtn, world.funds < cost)
      }
    })
  }
  if (rows.length === 0) encl.append(el('div', 'tb-muted tb-small', t('ui.park.empty')))
  root.append(encl)

  return () => {
    const lvl = park.state.level
    setText(levelLine, t('ui.park.level', { level: lvl, max: PARK.maxParkLevel }))
    setText(levelText, t(`parkLevel.${lvl}` as TranslationKey))
    setText(income, t('ui.park.income', { fpm: formatNumber(world.fundsPerMinute()), dinos: park.dinoCount, species: park.speciesCount }))
    const cost = parkLevelCost(lvl)
    if (cost === null) {
      setText(upLabel, t('ui.park.maxLevel'))
      setText(upBtn, t('ui.max'))
      setDisabled(upBtn, true)
    } else {
      setText(upLabel, t('ui.park.nextLevel', { name: t(`parkLevel.${lvl + 1}` as TranslationKey) }))
      costLabel(upBtn, cost)
      setDisabled(upBtn, world.funds < cost)
    }
    const inc = park.incident
    incident.hidden = inc === null
    if (inc) setText(incident, t('ui.park.incident', { name: SPECIES[inc.species].name }))
    setText(slots, t('ui.park.slots', { shown: park.exhibited().length, total: park.speciesCount }))
    slots.hidden = park.speciesCount === 0
    for (const r of rows) r()
  }
}
