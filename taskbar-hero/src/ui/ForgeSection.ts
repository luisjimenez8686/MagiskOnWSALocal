import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { ENCHANT_IDS, ENCHANTS, enchantCost, fusableCount, FUSABLE, fuseCost, nextRarity, type FusableRarity } from '../game/items/ForgeSystem'
import { RARITIES, type Enchant } from '../game/items/WeaponSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/** Forja: fusiona 3 armas iguales y encanta el arma equipada. */
export class ForgeSection {
  readonly el: HTMLElement
  private readonly fuseButtons = new Map<FusableRarity, HTMLButtonElement>()
  private readonly enchantButtons = new Map<Enchant, HTMLButtonElement>()
  private readonly enchantInfo = h('div', { class: 'muted small' })

  constructor(world: GameWorld, cb: UiCallbacks) {
    const fuseRow = h('div', { class: 'row wrap' })
    for (const r of FUSABLE) {
      const btn = h('button', {
        class: 'small-btn',
        title: `Fusiona tus 3 armas ${RARITIES[r].label} más débiles (no equipadas) en una ${RARITIES[nextRarity(r)].label}`,
        onclick: () => {
          if (world.fuseWeapons(r) === 'ok') cb.playClick()
          this.refresh(world)
        },
      })
      this.fuseButtons.set(r, btn)
      fuseRow.append(btn)
    }
    const enchantRow = h('div', { class: 'row wrap' })
    for (const id of ENCHANT_IDS) {
      const def = ENCHANTS[id]
      const btn = h('button', {
        class: 'small-btn',
        style: `border-color:${def.color}`,
        title: def.description,
        onclick: () => {
          if (world.enchantWeapon(id) === 'ok') cb.playClick()
          this.refresh(world)
        },
      }, def.name)
      this.enchantButtons.set(id, btn)
      enchantRow.append(btn)
    }
    this.el = h(
      'div',
      {},
      h('div', { class: 'section' }, 'Forja'),
      fuseRow,
      this.enchantInfo,
      enchantRow,
    )
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    for (const [r, btn] of this.fuseButtons) {
      const have = fusableCount(p.inventory, r)
      const cost = fuseCost(r, p.wave, world.forgeCostMult)
      setText(btn, `3 ${RARITIES[r].label} → ${RARITIES[nextRarity(r)].label} (${Math.min(have, 3)}/3 · ${formatNumber(cost)} oro)`)
      setDisabled(btn, have < 3 || p.gold < cost)
    }
    const w = p.inventory.equipped
    const cost = enchantCost(p.wave, world.forgeCostMult)
    const current = w?.enchant ? ENCHANTS[w.enchant] : null
    setText(
      this.enchantInfo,
      w
        ? `Encantar arma equipada (${formatNumber(cost)} oro) · Actual: ${current ? current.name : 'ninguno'}`
        : 'Equipa un arma para encantarla.',
    )
    for (const [id, btn] of this.enchantButtons) {
      toggleClass(btn, 'active', w?.enchant === id)
      setDisabled(btn, !w || w.enchant === id || p.gold < cost)
    }
  }
}
