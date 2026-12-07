import { CLASS_IDS, CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { LIMITS } from '../game/config'
import { ENCHANTS } from '../game/items/ForgeSystem'
import {
  describeItem,
  formatStat,
  CELESTIAL_DEFS,
  isMarketable,
  ITEM_SLOTS,
  ITEM_STAT_KEYS,
  itemIcon,
  MYTHIC_DEFS,
  RARITIES,
  RARITY_ORDER,
  SLOT_INFO,
  type Item,
  type ItemSlot,
} from '../game/items/ItemCatalog'
import { attunement, isPurchased } from '../game/items/PurchaseRules'
import { h, setDisabled, setText, toggleClass } from './dom'
import { ClassMasterySection } from './ClassMasterySection'
import { ForgeSection } from './ForgeSection'
import { PetsSection } from './PetsSection'
import type { Tab, UiCallbacks } from './types'

type Filter = 'all' | ItemSlot

const FILTERS: readonly { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'armor', label: 'Armaduras' },
  { id: 'tool', label: 'Herramientas' },
]

/** Stat principal compacta para la ficha de la bóveda. */
/** Nota de un objeto comprado: cuánto rinde con el nivel actual (vacío si se ganó jugando). */
function purchaseNote(w: Item, level: number, power: number): string {
  if (!isPurchased(w)) return ''
  const a = attunement(w, level, power)
  if (a.factor >= 1 && a.passives) return '\n🛒 Comprado · rinde al 100%'
  return `\n🛒 Comprado · rinde al ${Math.round(a.factor * 100)}%${a.passives ? '' : ` · pasivas desde Nv.${a.passiveLevel}`}${a.factor < 1 ? ` (100% con nivel de botín ${a.fullAtLevel})` : ''}`
}

/** Etiquetas cortas: ⚖️ vendible en el Mercado de Steam y 🛒 % si es comprado y rinde menos. */
function tags(w: Item, level: number, power: number): string {
  let t = isMarketable(w) ? ' ⚖️' : ''
  if (isPurchased(w)) {
    const a = attunement(w, level, power)
    t += a.factor >= 1 && a.passives ? ' 🛒' : ` 🛒${Math.round(a.factor * 100)}%`
  }
  return t
}

function mainStat(w: Item): string {
  for (const key of ITEM_STAT_KEYS) {
    const v = w.stats[key]
    if (v !== undefined) return formatStat(key, v)
  }
  return ''
}

export class EquipmentTab implements Tab {
  readonly id = 'equipment'
  readonly labelKey = 'ui.tab.equipment' as const
  readonly el: HTMLElement
  private readonly classButtons = new Map<ClassId, HTMLButtonElement>()
  private readonly mastery = new ClassMasterySection()
  private readonly slots = new Map<ItemSlot, HTMLElement>()
  private readonly grid = h('div', { class: 'grid vault' })
  private readonly count = h('span', { class: 'muted small' })
  private readonly collection = h('div', { class: 'muted small collection' })
  private readonly filterButtons = new Map<Filter, HTMLButtonElement>()
  private filter: Filter = 'all'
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
    const slotRow = h('div', { class: 'equip-slots' })
    for (const slot of ITEM_SLOTS) {
      const el = h('div', { class: 'equip-slot' })
      this.slots.set(slot, el)
      slotRow.append(el)
    }
    const filterRow = h('div', { class: 'seg vault-filters' })
    for (const f of FILTERS) {
      const btn = h('button', {
        onclick: () => {
          this.filter = f.id
          this.signature = ''
          cb.playClick()
          this.refresh(world)
        },
      }, f.label)
      this.filterButtons.set(f.id, btn)
      filterRow.append(btn)
    }
    this.sellAll = h('button', {
      class: 'small-btn',
      title: 'Vende todos los objetos Comunes y Poco Comunes de la bóveda (ignora equipados y 🔒)',
      onclick: () => {
        if (world.sellCommonAndUncommon() > 0) cb.playClick()
        this.refresh(world)
      },
    }, 'Vender Comunes y Poco Comunes')
    this.forge = new ForgeSection(world, cb)
    this.pets = new PetsSection(world, cb)
    this.el = h(
      'div',
      { class: 'tab' },
      classRow,
      this.mastery.el,
      h('div', { class: 'label' }, 'Equipado'),
      slotRow,
      h('div', { class: 'row tight' }, h('div', { class: 'label grow' }, 'Bóveda ', this.count), this.sellAll),
      filterRow,
      this.grid,
      this.collection,
      this.forge.el,
      this.pets.el,
    )
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    for (const [id, btn] of this.classButtons) toggleClass(btn, 'active', p.classId === id)
    for (const [id, btn] of this.filterButtons) toggleClass(btn, 'active', this.filter === id)
    this.mastery.refresh(world)

    const inv = p.inventory
    const eq = ITEM_SLOTS.map((s) => {
      const it = inv.equippedByClass[p.classId][s]
      return it ? `${it.instanceId}${it.enchant ?? ''}${it.locked ? 'L' : ''}` : '-'
    }).join(',')
    const sig = `${this.filter}|${eq}|${inv.items.map((w) => `${w.instanceId}${w.locked ? 'L' : ''}`).join(',')}`
    setText(this.count, `${inv.items.length}/${LIMITS.inventory}`)
    setDisabled(this.sellAll, !inv.items.some((w) => !w.locked && (w.rarity === 'common' || w.rarity === 'uncommon')))
    this.forge.refresh(world)
    this.pets.refresh(world)
    if (sig === this.signature) return
    this.signature = sig
    for (const slot of ITEM_SLOTS) this.renderSlot(slot, inv.equippedByClass[p.classId][slot])
    this.renderGrid(this.filter === 'all' ? inv.items : inv.items.filter((w) => w.slot === this.filter))
    this.collection.replaceChildren(
      'Colección: ',
      ...RARITY_ORDER.map((r) => {
        const seen = inv.discovered.includes(r)
        return h('span', { style: `color:${seen ? RARITIES[r].color : '#57534e'}`, title: `${RARITIES[r].label}${seen ? '' : ' (sin descubrir)'}` }, seen ? '◆' : '◇')
      }),
      ` · Mít. ${inv.mythicsFound.filter((id) => id < 9500).length}/${MYTHIC_DEFS.length}`,
      ` · Cel. ${inv.mythicsFound.filter((id) => id >= 9500).length}/${CELESTIAL_DEFS.length}`,
    )
  }

  private renderSlot(slot: ItemSlot, item: Item | null): void {
    const el = this.slots.get(slot)
    if (!el) return
    el.replaceChildren()
    const info = SLOT_INFO[slot]
    if (!item) {
      el.style.borderColor = ''
      el.title = `${info.label}: vacío`
      el.append(h('div', { class: 'slot-icon muted' }, info.icon), h('div', { class: 'muted small' }, `[${info.label}]`))
      return
    }
    const color = RARITIES[item.rarity].color
    el.style.borderColor = color
    el.title = `${describeItem(item)}${purchaseNote(item, this.world.progress.level, this.world.progress.wave)}\n\nClic: quitar`
    el.append(
      h(
        'button',
        {
          class: 'slot-main',
          onclick: () => {
            this.world.unequip(slot)
            this.cb.playClick()
            this.refresh(this.world)
          },
        },
        h('div', { class: 'slot-icon' }, itemIcon(item)),
        h('div', { class: 'slot-name', style: `color:${color}` }, item.name, item.enchant ? ` [${ENCHANTS[item.enchant].name}]` : ''),
        h('div', { class: 'muted small' }, mainStat(item)),
      ),
    )
  }

  private renderGrid(items: readonly Item[]): void {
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
          { class: `item rarity-${w.rarity}`, style: `border-color:${color}`, title: `${describeItem(w)}${purchaseNote(w, this.world.progress.level, this.world.progress.wave)}\nVenta: ${w.sellValue} oro\n\nClic: equipar` },
          h(
            'button',
            {
              class: 'item-main',
              onclick: () => {
                this.world.equip(w.instanceId)
                this.cb.playClick()
                this.refresh(this.world)
              },
            },
            h('span', { style: `color:${color}` }, `${itemIcon(w)} ${w.name}`),
            h('span', { class: 'muted small' }, mainStat(w), tags(w, this.world.progress.level, this.world.progress.wave)),
          ),
          h('button', {
            class: `lock${w.locked ? ' on' : ''}`,
            title: w.locked ? 'Bloqueado: no se vende ni se fusiona (clic para desbloquear)' : 'Bloquear',
            onclick: () => {
              this.world.toggleItemLock(w.instanceId)
              this.cb.playClick()
              this.refresh(this.world)
            },
          }, w.locked ? '🔒' : '🔓'),
          h('button', {
            class: 'sell',
            title: w.locked ? 'Desbloquéalo para venderlo' : `Vender por ${w.sellValue} oro`,
            disabled: w.locked,
            onclick: () => {
              this.world.sell(w.instanceId)
              this.cb.playClick()
              this.refresh(this.world)
            },
          }, '$'),
        ),
      )
    }
  }
}
