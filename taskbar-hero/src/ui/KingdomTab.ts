import { t } from '../i18n'
import { iconImg, REGION_ICON } from '../render/IconArt'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import {
  CITIES,
  cityTitle,
  describeCityBonus,
  FIELD_IDS,
  FIELDS,
  MAX_CITY_LEVEL,
  MAX_FIELD_LEVEL,
  productionPerHour,
  RESOURCE_IDS,
  RESOURCE_INFO,
  type FieldId,
} from '../game/kingdom/KingdomSystem'
import { PLAYABLE_REGIONS, REGIONS, type PlayableRegionId } from '../game/world/RegionRegistry'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { Tab, UiCallbacks } from './types'
import { ArmySection } from './ArmySection'
import { costLabel } from './costLabel'

interface FieldRow {
  id: FieldId
  level: HTMLElement
  info: HTMLElement
  button: HTMLButtonElement
}

interface CityRow {
  id: PlayableRegionId
  row: HTMLElement
  title: HTMLElement
  info: HTMLElement
  button: HTMLButtonElement
}

/**
 * Pestaña "👑 Reino": materias primas, tierras de producción y ciudades de las regiones
 * conquistadas. Todo se consigue jugando (botín por bioma + producción). Solo DOM.
 */
export class KingdomTab implements Tab {
  readonly id = 'kingdom'
  readonly labelKey = 'ui.tab.kingdom' as const
  readonly el: HTMLElement
  private readonly stock = h('div', { class: 'kingdom-stock' })
  private readonly stockCells = new Map<string, HTMLElement>()
  private readonly fieldRows: FieldRow[] = []
  private readonly cityRows: CityRow[] = []
  private readonly armySection: ArmySection
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.armySection = new ArmySection(world, cb)
    for (const id of RESOURCE_IDS) {
      const info = RESOURCE_INFO[id]
      const value = h('b', {})
      value.style.color = info.color
      const rate = h('span', { class: 'muted small' })
      this.stock.append(h('div', { class: 'kingdom-res', title: info.name }, `${info.icon} `, value, ' ', rate))
      this.stockCells.set(id, value)
      this.stockCells.set(`${id}-rate`, rate)
    }

    const fields = h('div', { class: 'list' })
    for (const id of FIELD_IDS) {
      const def = FIELDS[id]
      const level = h('span', { class: 'muted' })
      const info = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy kingdom',
        onclick: () => {
          if (this.world.upgradeField(id).ok) this.cb.playClick()
          this.refresh()
        },
      })
      fields.append(h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, `${def.icon} `, h('b', {}, def.name), ' ', level), info), button))
      this.fieldRows.push({ id, level, info, button })
    }

    const cities = h('div', { class: 'list' })
    for (const id of PLAYABLE_REGIONS) {
      const def = CITIES[id]
      const title = h('span', { class: 'muted' })
      const info = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy kingdom',
        onclick: () => {
          if (this.world.upgradeCity(id).ok) this.cb.playClick()
          this.refresh()
        },
      })
      const row = h(
        'div',
        { class: 'row city-row' },
        h('div', { class: 'grow' }, h('div', {}, iconImg(REGION_ICON[id]), ' ', h('b', {}, def.name), ' ', title), info),
        button,
      )
      cities.append(row)
      this.cityRows.push({ id, row, title, info, button })
    }

    this.el = h(
      'div',
      { class: 'tab tab-kingdom' },
      this.stock,
      h('div', { class: 'muted small keep-note' }, t('kingdom.dropsHint')),
      h('div', { class: 'section' }, t('kingdom.fields')),
      fields,
      h('div', { class: 'section' }, t('kingdom.cities')),
      h('div', { class: 'muted small' }, t('kingdom.citiesHint')),
      cities,
      this.armySection.el,
    )
  }

  refresh(): void {
    this.armySection.refresh()
    const w = this.world
    const res = w.resources
    const k = w.progress.kingdom
    const sig = `${w.progress.gold}|${res.wood}|${res.stone}|${res.wheat}|${Object.values(k.fields).join(',')}|${Object.values(k.cities).join(',')}|${PLAYABLE_REGIONS.map((id) => (w.cityUnlocked(id) ? 1 : 0)).join('')}`
    if (sig === this.sig) return
    this.sig = sig
    const rates = productionPerHour(k)
    for (const id of RESOURCE_IDS) {
      const v = this.stockCells.get(id)
      const r = this.stockCells.get(`${id}-rate`)
      if (v) setText(v, formatNumber(res[id]))
      if (r) setText(r, rates[id] > 0 ? `+${formatNumber(Math.round(rates[id] * 10) / 10)}/h` : '')
    }
    for (const row of this.fieldRows) {
      const def = FIELDS[row.id]
      const lv = k.fields[row.id]
      const info = RESOURCE_INFO[def.resource]
      setText(row.level, `${lv}/${MAX_FIELD_LEVEL}`)
      setText(
        row.info,
        lv > 0
          ? t('kingdom.fieldRate', { rate: formatNumber(Math.round(def.perHour * lv * 10) / 10), icon: info.icon, next: formatNumber(def.perHour * (lv + 1)) })
          : t('kingdom.fieldProduces', { n: def.perHour, icon: info.icon, name: info.name }),
      )
      const cost = w.kingdom.fieldCost(row.id)
      if (!cost) {
        setText(row.button, t('common.max'))
        setDisabled(row.button, true)
      } else {
        setText(row.button, costLabel(cost))
        setDisabled(row.button, !w.canAffordKingdom(cost))
      }
    }
    for (const row of this.cityRows) {
      const def = CITIES[row.id]
      const lv = k.cities[row.id]
      const open = w.cityUnlocked(row.id)
      toggleClass(row.row, 'locked', !open)
      setText(row.title, lv > 0 ? `${cityTitle(lv)} (${lv}/${MAX_CITY_LEVEL})` : '')
      if (!open) {
        setText(row.info, t('kingdom.cityLocked', { region: REGIONS[row.id].name }))
        setText(row.button, '🔒')
        setDisabled(row.button, true)
        continue
      }
      setText(row.info, lv > 0 ? describeCityBonus(def, lv) : t('kingdom.onFound', { bonus: describeCityBonus(def, 1) }))
      const cost = w.kingdom.cityCost(row.id)
      if (!cost) {
        setText(row.button, t('common.max'))
        setDisabled(row.button, true)
      } else {
        setText(row.button, `${t(lv === 0 ? 'kingdom.found' : 'bastion.upgrade')} ${costLabel(cost)}`)
        setDisabled(row.button, !w.canAffordKingdom(cost))
      }
    }
  }
}
