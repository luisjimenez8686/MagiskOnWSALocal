import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { isMaxed, upgradeCost, UPGRADES, type UpgradeId } from '../game/UpgradeSystem'
import { h, setDisabled, setText } from './dom'
import type { Tab, UiCallbacks } from './types'

interface Row {
  id: UpgradeId
  level: HTMLElement
  effect: HTMLElement
  button: HTMLButtonElement
}

export class UpgradesTab implements Tab {
  readonly id = 'upgrades'
  readonly label = 'Mejoras'
  readonly el: HTMLElement
  private readonly rows: Row[] = []
  private readonly summary = h('div', { class: 'summary' })

  constructor(world: GameWorld, cb: UiCallbacks) {
    const list = h('div', { class: 'list' })
    for (const def of UPGRADES) {
      const level = h('span', { class: 'muted' })
      const effect = h('div', { class: 'muted small' })
      const button = h('button', {
        class: 'buy',
        onclick: () => {
          if (world.buyUpgrade(def.id).ok) cb.playClick()
          this.refresh(world)
        },
      })
      list.append(
        h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', {}, h('b', {}, def.name), ' ', level), effect), button),
      )
      this.rows.push({ id: def.id, level, effect, button })
    }
    this.el = h('div', { class: 'tab' }, this.summary, list)
  }

  refresh(world: GameWorld): void {
    const s = world.stats
    setText(
      this.summary,
      `ATQ ${s.attack} · HP ${s.maxHp} · ${s.attackSpeed.toFixed(2)}/s · Crít ${Math.round(s.critChance * 100)}%`,
    )
    const gold = world.progress.gold
    for (const row of this.rows) {
      const level = world.progress.upgrades[row.id]
      const def = UPGRADES.find((u) => u.id === row.id)
      if (!def) continue
      setText(row.level, `Nv. ${level}`)
      setText(row.effect, `${def.stat} · ${def.describe(level)}`)
      if (isMaxed(row.id, level)) {
        setText(row.button, 'MÁX')
        setDisabled(row.button, true)
      } else {
        const cost = upgradeCost(row.id, level)
        setText(row.button, `${formatNumber(cost)} oro`)
        setDisabled(row.button, gold < cost)
      }
    }
  }
}
