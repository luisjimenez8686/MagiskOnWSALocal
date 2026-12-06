import { CLASS_IDS, CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { formatStat, RARITIES, type Weapon, type WeaponStatKey } from '../game/items/WeaponSystem'
import { LIMITS } from '../game/config'
import { ENCHANTS } from '../game/items/ForgeSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import { ForgeSection } from './ForgeSection'
import { PetsSection } from './PetsSection'
import type { Tab, UiCallbacks } from './types'

function describeWeapon(w: Weapon): string {
  const lines = (Object.keys(w.stats) as WeaponStatKey[])
    .map((k) => {
      const v = w.stats[k]
      return v === undefined ? '' : formatStat(k, v)
    })
    .filter(Boolean)
  return `${w.name} (${RARITIES[w.rarity].label})\n${lines.join('\n')}\nVenta: ${w.sellValue} oro`
}

function shortStats(w: Weapon): string {
  return (Object.keys(w.stats) as WeaponStatKey[])
    .map((k) => {
      const v = w.stats[k]
      return v === undefined ? '' : formatStat(k, v)
    })
    .filter(Boolean)
    .join(' · ')
}

export class EquipmentTab implements Tab {
  readonly id = 'equipment'
  readonly label = '🎒 Equipo'
  readonly el: HTMLElement
  private readonly classButtons = new Map<ClassId, HTMLButtonElement>()
  private readonly passive = h('div', { class: 'muted small' })
  private readonly equipped = h('div', { class: 'slot' })
  private readonly grid = h('div', { class: 'grid' })
  private readonly count = h('span', { class: 'muted small' })
  private readonly sellAll: HTMLButtonElement
  private signature = ''
  private readonly forge: ForgeSection
  private readonly pets: PetsSection

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    const classRow = h('div', { class: 'seg' })
    for (const id of CLASS_IDS) {
      const btn = h('button', {
        onclick: () => {
          world.selectClass(id)
          cb.playClick()
          this.refresh(world)
        },
      }, CLASSES[id].name)
      this.classButtons.set(id, btn)
      classRow.append(btn)
    }
    this.sellAll = h('button', {
      class: 'small-btn',
      title: 'Vende todos los ítems Comunes y Raros no equipados',
      onclick: () => {
        if (world.sellCommonAndRare() > 0) cb.playClick()
        this.refresh(world)
      },
    }, 'Vender Común/Raro')
    this.forge = new ForgeSection(world, cb)
    this.pets = new PetsSection(world, cb)
    this.el = h(
      'div',
      { class: 'tab' },
      classRow,
      this.passive,
      h('div', { class: 'label' }, 'Arma equipada'),
      this.equipped,
      h('div', { class: 'row tight' }, h('div', { class: 'label grow' }, 'Inventario ', this.count), this.sellAll),
      this.grid,
      this.forge.el,
      this.pets.el,
    )
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    for (const [id, btn] of this.classButtons) toggleClass(btn, 'active', p.classId === id)
    setText(this.passive, `Pasiva: ${CLASSES[p.classId].passive} · Rango ${CLASSES[p.classId].attackRange}px`)

    const inv = p.inventory
    const sig = `${inv.equipped?.id ?? '-'}|${inv.items.map((w) => w.id).join(',')}`
    setText(this.count, `${inv.items.length}/${LIMITS.inventory}`)
    setDisabled(this.sellAll, !inv.items.some((w) => w.rarity === 'common' || w.rarity === 'rare'))
    this.forge.refresh(world)
    this.pets.refresh(world)
    const ench = inv.equipped?.enchant ?? '-'
    if (sig + ench === this.signature) return
    this.signature = sig + ench
    this.renderEquipped(inv.equipped)
    this.renderGrid(inv.items)
  }

  private renderEquipped(weapon: Weapon | null): void {
    this.equipped.replaceChildren()
    if (!weapon) {
      this.equipped.style.borderColor = ''
      this.equipped.append(h('span', { class: 'muted' }, 'Sin arma (derrota enemigos para conseguir una)'))
      return
    }
    const color = RARITIES[weapon.rarity].color
    this.equipped.style.borderColor = color
    this.equipped.title = describeWeapon(weapon)
    this.equipped.append(
      h('div', { class: 'grow' }, h('b', { style: `color:${color}` }, weapon.name, weapon.enchant ? ` [${ENCHANTS[weapon.enchant].name}]` : ''), h('div', { class: 'muted small' }, shortStats(weapon))),
      h('button', {
        class: 'small-btn',
        onclick: () => {
          this.world.unequip()
          this.cb.playClick()
          this.refresh(this.world)
        },
      }, 'Quitar'),
    )
  }

  private renderGrid(items: readonly Weapon[]): void {
    this.grid.replaceChildren()
    if (items.length === 0) {
      this.grid.append(h('div', { class: 'muted small empty' }, 'Vacío'))
      return
    }
    for (const w of items) {
      const color = RARITIES[w.rarity].color
      this.grid.append(
        h(
          'div',
          { class: 'item', style: `border-color:${color}`, title: `${describeWeapon(w)}\n\nClic: equipar` },
          h('button', {
            class: 'item-main',
            onclick: () => {
              this.world.equip(w.id)
              this.cb.playClick()
              this.refresh(this.world)
            },
          }, h('span', { style: `color:${color}` }, w.name), h('span', { class: 'muted small' }, `+${w.stats.attack ?? 0} ATQ`)),
          h('button', {
            class: 'sell',
            title: `Vender por ${w.sellValue} oro`,
            onclick: () => {
              this.world.sell(w.id)
              this.cb.playClick()
              this.refresh(this.world)
            },
          }, '$'),
        ),
      )
    }
  }
}
