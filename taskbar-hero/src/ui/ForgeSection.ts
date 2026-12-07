import { ENCHANT_ICON, iconImg, SLOT_ICON } from '../render/IconArt'
import { CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { ENCHANT_IDS, ENCHANTS, enchantCost, fusableCount, FUSABLE, fuseCost, nextRarity, type FusableRarity } from '../game/items/ForgeSystem'
import { ITEM_SLOTS, RARITIES, SLOT_INFO, type Enchant, type ItemSlot } from '../game/items/ItemCatalog'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/**
 * Forja: fusiona 3 objetos del mismo slot y rareza (no equipados ni 🔒) en uno de la rareza siguiente
 * (como máximo Legendario: los Míticos nunca se forjan) y encanta el arma equipada.
 */
export class ForgeSection {
  readonly el: HTMLElement
  private readonly fuseButtons = new Map<FusableRarity, HTMLButtonElement>()
  private readonly enchantButtons = new Map<Enchant, HTMLButtonElement>()
  private readonly enchantInfo = h('div', { class: 'muted small' })
  private readonly slotButtons = new Map<ItemSlot, HTMLButtonElement>()
  private slot: ItemSlot = 'weapon'

  constructor(
    world: GameWorld,
    cb: UiCallbacks,
    /** Héroe elegido en la pestaña Equipo: el encantamiento va a SU arma. */
    private readonly target: () => ClassId,
  ) {
    const slotRow = h('div', { class: 'seg' })
    for (const slot of ITEM_SLOTS) {
      const btn = h('button', {
        onclick: () => {
          this.slot = slot
          cb.playClick()
          this.refresh(world)
        },
      }, iconImg(SLOT_ICON[slot]), ` ${SLOT_INFO[slot].label}`)
      this.slotButtons.set(slot, btn)
      slotRow.append(btn)
    }
    const fuseRow = h('div', { class: 'row wrap' })
    for (const r of FUSABLE) {
      const btn = h('button', {
        class: 'small-btn',
        title: `Fusiona los 3 objetos ${RARITIES[r].label} más débiles del tipo elegido (sin equipar ni 🔒) en uno ${RARITIES[nextRarity(r)].label}`,
        onclick: () => {
          if (world.fuseItems(this.slot, r) === 'ok') cb.playClick()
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
          if (world.enchantWeapon(id, this.target()) === 'ok') cb.playClick()
          this.refresh(world)
        },
      }, iconImg(ENCHANT_ICON[id]), ` ${def.name}`)
      this.enchantButtons.set(id, btn)
      enchantRow.append(btn)
    }
    this.el = h(
      'div',
      {},
      h('div', { class: 'section' }, 'Forja'),
      slotRow,
      fuseRow,
      h('div', { class: 'muted small' }, 'La fusión llega hasta Legendario. Los Míticos solo caen por pura suerte.'),
      this.enchantInfo,
      enchantRow,
    )
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    for (const [slot, btn] of this.slotButtons) toggleClass(btn, 'active', this.slot === slot)
    for (const [r, btn] of this.fuseButtons) {
      const have = fusableCount(p.inventory, this.slot, r)
      const cost = fuseCost(r, p.wave, world.forgeCostMult)
      setText(btn, `3 ${RARITIES[r].label} → ${RARITIES[nextRarity(r)].label} (${Math.min(have, 3)}/3 · ${formatNumber(cost)} oro)`)
      setDisabled(btn, have < 3 || p.gold < cost)
    }
    const target = this.target()
    const w = p.inventory.equippedByClass[target].weapon
    const cost = enchantCost(p.wave, world.forgeCostMult)
    const current = w?.enchant ? ENCHANTS[w.enchant] : null
    setText(
      this.enchantInfo,
      w
        ? `Encantar arma de ${CLASSES[target].name} (${formatNumber(cost)} oro) · Actual: ${current ? current.name : 'ninguno'}`
        : `Equipa un arma a ${CLASSES[target].name} para encantarla.`,
    )
    for (const [id, btn] of this.enchantButtons) {
      toggleClass(btn, 'active', w?.enchant === id)
      setDisabled(btn, !w || w.enchant === id || p.gold < cost)
    }
  }
}
