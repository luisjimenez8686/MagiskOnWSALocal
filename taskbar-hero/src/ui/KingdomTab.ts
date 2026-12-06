import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import {
  CITIES,
  CITY_TITLES,
  describeCityBonus,
  FIELD_IDS,
  FIELDS,
  MAX_CITY_LEVEL,
  MAX_FIELD_LEVEL,
  productionPerHour,
  RESOURCE_IDS,
  RESOURCE_INFO,
  type FieldId,
  type KingdomCost,
} from '../game/kingdom/KingdomSystem'
import { PLAYABLE_REGIONS, REGIONS, type PlayableRegionId } from '../game/world/RegionRegistry'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { Tab, UiCallbacks } from './types'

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

/** Texto corto de un coste: "500🪙 60🪵 6🪨 40🌾" (omite lo que vale 0). */
export function costLabel(c: KingdomCost): string {
  const parts: string[] = []
  if (c.gold > 0) parts.push(`${formatNumber(c.gold)}🪙`)
  if (c.wood > 0) parts.push(`${formatNumber(c.wood)}🪵`)
  if (c.stone > 0) parts.push(`${formatNumber(c.stone)}🪨`)
  if (c.wheat > 0) parts.push(`${formatNumber(c.wheat)}🌾`)
  return parts.join(' ')
}

/**
 * Pestaña "👑 Reino": materias primas, tierras de producción y ciudades de las regiones
 * conquistadas. Todo se consigue jugando (botín por bioma + producción). Solo DOM.
 */
export class KingdomTab implements Tab {
  readonly id = 'kingdom'
  readonly label = '👑 Reino'
  readonly el: HTMLElement
  private readonly stock = h('div', { class: 'kingdom-stock' })
  private readonly stockCells = new Map<string, HTMLElement>()
  private readonly fieldRows: FieldRow[] = []
  private readonly cityRows: CityRow[] = []
  /** Secciones extra (el Ejército se añade aquí). */
  readonly extra = h('div', {})
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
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
        h('div', { class: 'grow' }, h('div', {}, `${REGIONS[id].icon} `, h('b', {}, def.name), ' ', title), info),
        button,
      )
      cities.append(row)
      this.cityRows.push({ id, row, title, info, button })
    }

    this.el = h(
      'div',
      { class: 'tab tab-kingdom' },
      this.stock,
      h('div', { class: 'muted small keep-note' }, 'Los enemigos sueltan materias primas según el bioma (Élites x3, Jefes x8). Las tierras producen también con el juego cerrado (hasta 8 h).'),
      h('div', { class: 'section' }, '🌾 Tierras de producción'),
      fields,
      h('div', { class: 'section' }, '🏘️ Ciudades del Reino'),
      h('div', { class: 'muted small' }, 'Funda una ciudad en cada región conquistada. Cada nivel: +2% oro y un bono propio.'),
      cities,
      this.extra,
    )
  }

  refresh(): void {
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
          ? `${formatNumber(Math.round(def.perHour * lv * 10) / 10)} ${info.icon}/h base (siguiente: ${formatNumber(def.perHour * (lv + 1))}/h)`
          : `Produce ${def.perHour} ${info.icon} ${info.name}/h por nivel`,
      )
      const cost = w.kingdom.fieldCost(row.id)
      if (!cost) {
        setText(row.button, 'MÁX')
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
      setText(row.title, lv > 0 ? `${CITY_TITLES[lv] ?? ''} (${lv}/${MAX_CITY_LEVEL})` : '')
      if (!open) {
        setText(row.info, `🔒 Derrota al Jefe de ${REGIONS[row.id].name} para fundarla`)
        setText(row.button, '🔒')
        setDisabled(row.button, true)
        continue
      }
      setText(row.info, lv > 0 ? describeCityBonus(def, lv) : `Al fundarla: ${describeCityBonus(def, 1)}`)
      const cost = w.kingdom.cityCost(row.id)
      if (!cost) {
        setText(row.button, 'MÁX')
        setDisabled(row.button, true)
      } else {
        setText(row.button, `${lv === 0 ? 'Fundar' : 'Mejorar'} ${costLabel(cost)}`)
        setDisabled(row.button, !w.canAffordKingdom(cost))
      }
    }
  }
}
