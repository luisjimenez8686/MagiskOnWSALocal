import { t } from '../i18n'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import {
  armyCapacity,
  armySize,
  armyUpkeep,
  barracksCost,
  BARRACKS_CAPACITY,
  MAX_BARRACKS_LEVEL,
  UNIT_IDS,
  UNITS,
  type UnitId,
} from '../game/kingdom/ArmySystem'
import { productionPerHour } from '../game/kingdom/KingdomSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import { costLabel } from './costLabel'
import type { UiCallbacks } from './types'

interface UnitRow {
  id: UnitId
  row: HTMLElement
  count: HTMLElement
  info: HTMLElement
  button: HTMLButtonElement
}

/**
 * Ejército en la pestaña Reino: Cuartel (plazas y tropas disponibles), reclutamiento con
 * materias primas y el consumo de Trigo. Solo DOM.
 */
export class ArmySection {
  readonly el: HTMLElement
  private readonly header = h('div', { class: 'muted small army-header' })
  private readonly barracksInfo = h('div', { class: 'muted small' })
  private readonly barracksLevel = h('span', { class: 'muted' })
  private readonly barracksBtn: HTMLButtonElement
  private readonly rows: UnitRow[] = []
  private sig = ''
  private readonly modeButtons = new Map<'full' | 'garrison', HTMLButtonElement>()
  private readonly modeHint = h('div', { class: 'muted small' })

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.barracksBtn = h('button', {
      class: 'buy kingdom',
      onclick: () => {
        if (this.world.upgradeBarracks().ok) this.cb.playClick()
        this.refresh()
      },
    })
    const list = h('div', { class: 'list' })
    list.append(
      h(
        'div',
        { class: 'row' },
        h('div', { class: 'grow' }, h('div', {}, '⚔️ ', h('b', {}, t('army.barracks')), ' ', this.barracksLevel), this.barracksInfo),
        this.barracksBtn,
      ),
    )
    for (const id of UNIT_IDS) {
      const def = UNITS[id]
      const count = h('span', { class: 'muted' })
      const info = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy kingdom',
        onclick: () => {
          if (this.world.recruit(id).ok) this.cb.playClick()
          this.refresh()
        },
      })
      const row = h('div', { class: 'row city-row' }, h('div', { class: 'grow' }, h('div', {}, `${def.icon} `, h('b', {}, def.name), ' ', count), info), button)
      list.append(row)
      this.rows.push({ id, row, count, info, button })
    }
    const seg = h('div', { class: 'seg' })
    for (const [mode, key] of [['full', 'army.mode.full'], ['garrison', 'army.mode.garrison']] as const) {
      const btn = h('button', {
        onclick: () => {
          this.world.setArmyMode(mode)
          this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      }, t(key))
      this.modeButtons.set(mode, btn)
      seg.append(btn)
    }
    this.el = h('div', { class: 'army-section' }, h('div', { class: 'section' }, t('army.title')), seg, this.modeHint, this.header, list)
  }

  refresh(): void {
    const w = this.world
    const k = w.progress.kingdom
    const a = k.army
    const res = w.resources
    const sig = `${w.progress.gold}|${res.wood}|${res.stone}|${res.wheat}|${a.barracks}|${armySize(a)},${a.units.militia},${a.units.archers},${a.units.crossbowmen},${a.units.knights},${a.units.clerics}|${a.hungry}|${w.progress.expansion.armyMode}`
    if (sig === this.sig) return
    const mode = w.progress.expansion.armyMode
    for (const [m, btn] of this.modeButtons) toggleClass(btn, 'active', m === mode)
    setText(this.modeHint, t(mode === 'garrison' ? 'army.mode.garrisonHint' : 'army.mode.fullHint'))
    this.sig = sig
    const size = armySize(a)
    const cap = armyCapacity(a)
    const upkeep = mode === 'garrison' ? 0 : armyUpkeep(a)
    const net = productionPerHour(k).wheat - upkeep
    let food = t('army.noTroops')
    if (upkeep > 0) {
      const hours = net >= 0 ? null : k.wheat / -net
      food =
        t('army.upkeep', { n: formatNumber(upkeep) }) +
        (hours === null ? t('army.farmCovers') : t('army.reserves', { time: hours >= 1 ? `${Math.floor(hours)} h` : `${Math.round(hours * 60)} min` }))
    }
    setText(this.header, a.hungry ? t('army.hungry', { food }) : t('army.troops', { size, cap, food }))
    toggleClass(this.header, 'army-hungry', a.hungry)

    setText(this.barracksLevel, `${a.barracks}/${MAX_BARRACKS_LEVEL}`)
    if (a.barracks >= MAX_BARRACKS_LEVEL) {
      setText(this.barracksInfo, t('army.capMax', { cap }))
      setText(this.barracksBtn, t('common.max'))
      setDisabled(this.barracksBtn, true)
    } else {
      const next = BARRACKS_CAPACITY[a.barracks + 1] ?? cap
      const unlock = UNIT_IDS.map((id) => UNITS[id]).find((u) => u.barracks === a.barracks + 1)
      setText(this.barracksInfo, `${t(a.barracks === 0 ? 'army.build' : 'army.expand', { next })}${unlock ? t('army.unlocks', { unit: `${unlock.icon} ${unlock.name}` }) : ''}`)
      const cost = barracksCost(a.barracks)
      setText(this.barracksBtn, costLabel(cost))
      setDisabled(this.barracksBtn, !w.canAffordKingdom(cost))
    }

    for (const row of this.rows) {
      const def = UNITS[row.id]
      const open = a.barracks >= def.barracks
      toggleClass(row.row, 'locked', !open)
      setText(row.count, `×${a.units[row.id]}`)
      setText(row.info, open ? `${def.text} · ${def.upkeep} 🌾/h` : t('army.needsBarracks', { lv: def.barracks }))
      const check = w.recruitCheck(row.id)
      if (!open) {
        setText(row.button, '🔒')
        setDisabled(row.button, true)
      } else if (!check.ok && check.reason === 'full') {
        setText(row.button, t('army.full'))
        setDisabled(row.button, true)
      } else {
        setText(row.button, `+1 ${costLabel(check.cost)}`)
        setDisabled(row.button, !w.canAffordKingdom(check.cost))
      }
    }
  }
}
