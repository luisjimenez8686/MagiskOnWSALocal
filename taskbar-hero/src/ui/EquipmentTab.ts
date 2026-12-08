import { iconImg, SLOT_ICON } from '../render/IconArt'
import { CLASS_IDS, CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { LIMITS } from '../game/config'
import { formatNumber } from '../game/format'
import { familyOfDef, WEAPON_FAMILIES } from '../game/weaponStyles'
import { ENCHANTS } from '../game/items/ForgeSystem'
import {
  describeItem,
  formatStat,
  CELESTIAL_DEFS,
  isMarketable,
  ITEM_SLOTS,
  ITEM_STAT_KEYS,
  MYTHIC_DEFS,
  RARITIES,
  RARITY_ORDER,
  SLOT_INFO,
  type Item,
  type ItemSlot,
  type ItemStatKey,
  itemName,
} from '../game/items/ItemCatalog'
import { attunement, isPurchased } from '../game/items/PurchaseRules'
import { countSetPieces, setOfDef } from '../game/ItemSets'
import { h, setDisabled, setText, toggleClass } from './dom'
import { rowFor, type SpriteSheet } from '../render/sprites/AssetLoader'
import { ClassMasterySection } from './ClassMasterySection'
import { ForgeSection } from './ForgeSection'
import { AutoForgeSection } from './AutoForgeSection'
import { LoadoutSection } from './LoadoutSection'
import { RuneSection } from './RuneSection'
import { PetsSection } from './PetsSection'
import { WardrobeSection } from './WardrobeSection'
import type { Tab, UiCallbacks } from './types'
import { t } from '../i18n'

type Filter = 'all' | ItemSlot

const FILTERS: readonly { id: Filter; label: 'vault.filter.all' | 'vault.filter.weapon' | 'vault.filter.armor' | 'vault.filter.tool' }[] = [
  { id: 'all', label: 'vault.filter.all' },
  { id: 'weapon', label: 'vault.filter.weapon' },
  { id: 'armor', label: 'vault.filter.armor' },
  { id: 'tool', label: 'vault.filter.tool' },
]

/** Segundos que la Venta rápida espera la confirmación antes de volver a su estado normal. */
const SELL_CONFIRM_MS = 4000

/** Stat principal compacta para la ficha de la bóveda. */
/** Nota de un objeto comprado: cuánto rinde con el nivel actual (vacío si se ganó jugando). */
function purchaseNote(w: Item, level: number, power: number): string {
  if (!isPurchased(w)) return ''
  const a = attunement(w, level, power)
  if (a.factor >= 1 && a.passives) return `\n${t('buy.full')}`
  return `\n${t('buy.partial', { pct: Math.round(a.factor * 100) })}${a.passives ? '' : t('buy.passivesAt', { lv: a.passiveLevel })}${a.factor < 1 ? t('buy.fullAt', { lv: a.fullAtLevel }) : ''}`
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

/** Línea de familia de arma para el tooltip (vacía en armaduras y herramientas). */
/** Línea del Set de Equipo: nombre, piezas válidas que lleva el héroe elegido y sus bonos. */
function setNote(w: Item, world: GameWorld, hero: ClassId): string {
  const id = setOfDef(w.defId)
  if (!id) return ''
  const l = world.progress.inventory.equippedByClass[hero]
  const n = countSetPieces([l.weapon, l.armor, l.tool], world.progress.level, world.progress.wave)[id]
  const mark = (k: number): string => (n >= k ? '✔' : '·')
  return `\n${t('set.label', { name: t(`set.${id}`), n, hero: CLASSES[hero].name })}\n${mark(2)} ${t(`set.${id}.two`)}\n${mark(3)} ${t(`set.${id}.three`)}`
}

function familyNote(w: Item): string {
  const f = w.slot === 'weapon' ? familyOfDef(w.defId) : null
  if (!f) return ''
  const d = WEAPON_FAMILIES[f]
  return `\n${t('family.line', { name: d.name, hero: CLASSES[d.classId].name, speed: d.speedMult, dmg: d.damageMult })}\n${d.mechanicName}: ${d.text}`
}

/** Stat principal (para comparar con lo que lleva el héroe elegido). */
function mainKey(w: Item): ItemStatKey | null {
  for (const key of ITEM_STAT_KEYS) if (w.stats[key] !== undefined) return key
  return null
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
  /** Héroe cuyo equipo se ve y se cambia (no tiene por qué ser el líder). */
  private selected: ClassId
  private readonly leadBtn: HTMLButtonElement
  private readonly preview = h('canvas', { class: 'hero-preview', width: 48, height: 48 })
  private readonly summary = h('div', { class: 'small hero-summary' })
  private readonly toolNote = h('div', { class: 'muted small' })
  private previewSheet: SpriteSheet | null = null
  private readonly mastery = new ClassMasterySection()
  private readonly slots = new Map<ItemSlot, HTMLElement>()
  private readonly grid = h('div', { class: 'grid vault' })
  private readonly count = h('span', { class: 'muted small' })
  private readonly collection = h('div', { class: 'muted small collection' })
  private readonly filterButtons = new Map<Filter, HTMLButtonElement>()
  private filter: Filter = 'all'
  private readonly sellAll: HTMLButtonElement
  /** Venta rápida armada: el segundo clic (antes de 4 s) vende. */
  private sellArmedUntil = 0
  private sellLabel = ''
  private signature = ''
  private readonly forge: ForgeSection
  private readonly autoForge: AutoForgeSection
  private readonly loadouts: LoadoutSection
  private readonly runes: RuneSection
  private readonly pets: PetsSection
  private readonly wardrobe: WardrobeSection
  private readonly equipView: HTMLElement
  private readonly viewButtons: HTMLButtonElement[] = []
  private view: 'equip' | 'wardrobe' = 'equip'

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.selected = world.progress.classId
    const classRow = h('div', { class: 'seg' })
    for (const id of CLASS_IDS) {
      const btn = h('button', {
        onclick: () => {
          this.selected = id
          this.signature = ''
          cb.playClick()
          this.refresh(world)
        },
      }, CLASSES[id].name)
      this.classButtons.set(id, btn)
      classRow.append(btn)
    }
    this.leadBtn = h('button', {
      class: 'small-btn',
      title: t('equip.makeLeaderHint'),
      onclick: () => {
        world.selectClass(this.selected)
        cb.playClick()
        this.signature = ''
        this.refresh(world)
      },
    }, t('equip.makeLeader'))
    const slotRow = h('div', { class: 'equip-slots' })
    for (const slot of ITEM_SLOTS) {
      const el = h('div', { class: 'equip-slot' })
      this.slots.set(slot, el)
      slotRow.append(el)
    }
    const filterRow = h('div', { class: 'seg vault-filters' })
    for (const f of FILTERS) {
      const btn = h('button', {
        'data-interactive': '',
        onclick: () => {
          this.filter = f.id
          this.signature = ''
          cb.playClick()
          this.refresh(world)
        },
      }, t(f.label))
      this.filterButtons.set(f.id, btn)
      filterRow.append(btn)
    }
    this.sellAll = h('button', {
      class: 'small-btn quick-sell',
      'data-interactive': '',
      title: t('vault.quickSellHint'),
      onclick: () => {
        // Primer clic: muestra el oro exacto y pide confirmación; el segundo (antes de 4 s) vende.
        if (performance.now() > this.sellArmedUntil) {
          if (world.quickSellValue <= 0) return
          this.sellArmedUntil = performance.now() + SELL_CONFIRM_MS
          cb.playClick()
        } else {
          this.sellArmedUntil = 0
          if (world.sellCommonAndUncommon() > 0) cb.playClick()
        }
        this.refresh(world)
      },
    }, '')
    this.forge = new ForgeSection(world, cb, () => this.selected)
    this.autoForge = new AutoForgeSection(world, cb)
    this.loadouts = new LoadoutSection(world, cb)
    this.runes = new RuneSection(world, cb, () => this.selected)
    this.pets = new PetsSection(world, cb)
    this.wardrobe = new WardrobeSection(world, cb, () => this.selected)
    this.equipView = h(
      'div',
      { class: 'equip-view' },
      this.mastery.el,
      h('div', { class: 'label' }, t('equip.equipped')),
      slotRow,
      this.toolNote,
      h('div', { class: 'row tight' }, h('div', { class: 'label grow' }, `${t('equip.vault')} `, this.count), this.sellAll),
      filterRow,
      this.grid,
      this.collection,
      this.forge.el,
      this.autoForge.el,
      this.runes.el,
      this.loadouts.el,
      this.pets.el,
    )
    const viewRow = h('div', { class: 'seg equip-views' })
    for (const v of ['equip', 'wardrobe'] as const) {
      const btn = h('button', {
        onclick: () => {
          if (this.view === v) return
          this.view = v
          cb.playClick()
          this.signature = ''
          this.wardrobe.invalidate()
          this.refresh(world)
        },
      }, t(v === 'equip' ? 'wardrobe.tabEquip' : 'wardrobe.tabWardrobe'))
      this.viewButtons.push(btn)
      viewRow.append(btn)
    }
    this.el = h(
      'div',
      { class: 'tab' },
      classRow,
      h('div', { class: 'row tight hero-head' }, this.preview, h('div', { class: 'grow' }, this.summary, this.leadBtn)),
      viewRow,
      this.equipView,
      this.wardrobe.el,
    )
  }

  refresh(world: GameWorld): void {
    const p = world.progress
    const sel = this.selected
    const leader = p.classId
    for (const [id, btn] of this.classButtons) {
      toggleClass(btn, 'active', sel === id)
      setText(btn, id === leader ? `★ ${CLASSES[id].name}` : CLASSES[id].name)
      btn.title = id === leader ? t('equip.leader') : t('equip.companion')
    }
    setDisabled(this.leadBtn, sel === leader)
    setText(this.leadBtn, sel === leader ? t('equip.isLeader') : t('equip.makeLeader'))
    this.renderSummary(world)
    this.renderPreview()
    const wardrobe = this.view === 'wardrobe'
    this.viewButtons.forEach((b, i) => toggleClass(b, 'active', (i === 1) === wardrobe))
    this.equipView.hidden = wardrobe
    this.wardrobe.el.hidden = !wardrobe
    if (wardrobe) {
      this.wardrobe.refresh()
      return
    }
    for (const [id, btn] of this.filterButtons) toggleClass(btn, 'active', this.filter === id)
    this.mastery.refresh(world, this.selected)

    const inv = p.inventory
    const eq = ITEM_SLOTS.map((s) => {
      const it = inv.equippedByClass[sel][s]
      return it ? `${it.instanceId}${it.enchant ?? ''}${it.locked ? 'L' : ''}` : '-'
    }).join(',')
    const sig = `${sel}|${leader}|${this.filter}|${eq}|${inv.items.map((w) => `${w.instanceId}${w.locked ? 'L' : ''}`).join(',')}`
    setText(this.count, `${inv.items.length}/${LIMITS.inventory}`)
    const value = world.quickSellValue
    const armed = value > 0 && performance.now() <= this.sellArmedUntil
    const label = armed ? t('vault.quickSellConfirm', { gold: formatNumber(value) }) : t('vault.quickSell', { gold: formatNumber(value) })
    if (label !== this.sellLabel) {
      this.sellLabel = label
      setText(this.sellAll, label)
      toggleClass(this.sellAll, 'armed', armed)
    }
    setDisabled(this.sellAll, value <= 0)
    this.forge.refresh(world)
    this.autoForge.refresh()
    this.loadouts.refresh()
    this.runes.refresh(world)
    this.pets.refresh(world)
    if (sig === this.signature) return
    this.signature = sig
    for (const slot of ITEM_SLOTS) this.renderSlot(slot, inv.equippedByClass[sel][slot])
    setText(this.toolNote, sel === leader ? '' : t('equip.toolNote'))
    this.renderGrid(this.filter === 'all' ? inv.items : inv.items.filter((w) => w.slot === this.filter))
    this.collection.replaceChildren(
      t('equip.collection'),
      ...RARITY_ORDER.map((r) => {
        const seen = inv.discovered.includes(r)
        return h('span', { style: `color:${seen ? RARITIES[r].color : '#57534e'}`, title: `${RARITIES[r].label}${seen ? '' : t('equip.undiscovered')}` }, seen ? '◆' : '◇')
      }),
      t('equip.mythics', { n: inv.mythicsFound.filter((id) => id < 9500).length, max: MYTHIC_DEFS.length }),
      t('equip.celestials', { n: inv.mythicsFound.filter((id) => id >= 9500).length, max: CELESTIAL_DEFS.length }),
    )
  }

  private renderSlot(slot: ItemSlot, item: Item | null): void {
    const el = this.slots.get(slot)
    if (!el) return
    el.replaceChildren()
    const info = SLOT_INFO[slot]
    if (!item) {
      el.style.borderColor = ''
      toggleClass(el, 'dim', false)
      el.title = t('equip.slotEmpty', { slot: info.label })
      el.append(h('div', { class: 'slot-icon muted' }, iconImg(SLOT_ICON[slot], 'slot-pix')), h('div', { class: 'muted small' }, `[${info.label}]`))
      return
    }
    const color = RARITIES[item.rarity].color
    el.style.borderColor = color
    const inactive = slot === 'tool' && this.selected !== this.world.progress.classId
    el.title = `${describeItem(item)}${familyNote(item)}${setNote(item, this.world, this.selected)}${purchaseNote(item, this.world.progress.level, this.world.progress.wave)}${inactive ? `\n${t('equip.toolInactive')}` : ''}\n\n${t('equip.unequipOn', { hero: CLASSES[this.selected].name })}`
    toggleClass(el, 'dim', inactive)
    el.append(
      h(
        'button',
        {
          class: 'slot-main',
          onclick: () => {
            this.world.unequip(slot, this.selected)
            this.cb.playClick()
            this.refresh(this.world)
          },
        },
        h('div', { class: 'slot-icon' }, iconImg(SLOT_ICON[item.slot], 'slot-pix')),
        h('div', { class: 'slot-name', style: `color:${color}` }, itemName(item), item.enchant ? ` [${ENCHANTS[item.enchant].name}]` : ''),
        h('div', { class: 'muted small' }, mainStat(item)),
      ),
    )
  }

  private renderGrid(items: readonly Item[]): void {
    this.grid.replaceChildren()
    if (items.length === 0) {
      this.grid.append(h('div', { class: 'muted small empty' }, t('equip.empty')))
      return
    }
    const sel = this.selected
    const name = CLASSES[sel].name
    const worn = this.world.progress.inventory.equippedByClass[sel]
    for (const w of items) {
      const color = RARITIES[w.rarity].color
      const usable = this.world.canEquip(w.instanceId, sel)
      const cmp = usable ? compare(w, worn[w.slot]) : null
      const action = usable ? t('equip.equipOn', { hero: name }) : t('equip.cannotUse', { hero: name })
      this.grid.append(
        h(
          'div',
          { class: `item rarity-${w.rarity}${usable ? '' : ' dim'}`, style: `border-color:${color}`, title: `${describeItem(w)}${familyNote(w)}${setNote(w, this.world, this.selected)}${purchaseNote(w, this.world.progress.level, this.world.progress.wave)}\nVenta: ${w.sellValue} oro\n\n${action}` },
          h(
            'button',
            {
              class: 'item-main',
              disabled: !usable,
              onclick: () => {
                if (this.world.equip(w.instanceId, sel)) this.cb.playClick()
                this.refresh(this.world)
              },
            },
            h('span', { style: `color:${color}` }, iconImg(SLOT_ICON[w.slot]), ` ${itemName(w)}`),
            h(
              'span',
              { class: 'muted small' },
              mainStat(w),
              cmp ? h('span', { class: cmp.up ? 'cmp-up' : 'cmp-down' }, ` ${cmp.text}`) : '',
              tags(w, this.world.progress.level, this.world.progress.wave),
            ),
          ),
          h('button', {
            class: `lock${w.locked ? ' on' : ''}`,
            title: w.locked ? t('equip.lockedTip') : t('equip.lock'),
            onclick: () => {
              this.world.toggleItemLock(w.instanceId)
              this.cb.playClick()
              this.refresh(this.world)
            },
          }, iconImg(w.locked ? 'lock_closed' : 'lock_open')),
          h('button', {
            class: 'sell',
            title: w.locked ? t('equip.unlockToSell') : t('equip.sellFor', { gold: w.sellValue }),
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

  /** Líder: stats completas. Compañero: el ataque/PV que aporta con su propio equipo. */
  private renderSummary(world: GameWorld): void {
    const sel = this.selected
    if (sel === world.progress.classId) {
      const st = world.stats
      setText(this.summary, t('equip.summaryLeader', { atk: formatNumber(st.attack), hp: formatNumber(st.maxHp), crit: Math.round(st.critChance * 100) }))
      return
    }
    const g = world.companionStats[sel]
    const heal = sel === 'warrior' ? t('equip.heal', { v: g.healFactor.toFixed(2) }) : ''
    setText(this.summary, t('equip.summaryCompanion', { atk: formatNumber(g.attack), hp: formatNumber(g.maxHp), heal }))
  }

  /** Vista previa del Paper-Doll (pose de reposo); solo se repinta si la hoja cambió. */
  private renderPreview(): void {
    const sheet = this.cb.heroPreview(this.selected)
    if (sheet === this.previewSheet) return
    this.previewSheet = sheet
    const ctx = this.preview.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 48, 48)
    ctx.imageSmoothingEnabled = false
    const fw = sheet.frameWidth
    const fh = sheet.frameHeight
    const k = Math.min(48 / fw, 48 / fh)
    const w = Math.round(fw * k)
    const hh = Math.round(fh * k)
    ctx.drawImage(sheet.image, 0, rowFor(sheet, 'idle') * fh, fw, fh, Math.round((48 - w) / 2), 48 - hh, w, hh)
  }
}

/** Diferencia de la stat principal frente a lo que ya lleva el héroe en esa ranura. */
function compare(w: Item, current: Item | null): { text: string; up: boolean } | null {
  const key = mainKey(w)
  if (!key || (current && current.instanceId === w.instanceId)) return null
  const d = (w.stats[key] ?? 0) - (current?.stats[key] ?? 0)
  if (Math.abs(d) < 1e-9) return { text: '=', up: true }
  const a = Math.abs(d)
  const mag = key === 'attack' || key === 'maxHp' ? formatNumber(Math.round(a)) : key === 'attackSpeed' ? a.toFixed(2) : `${(a * 100).toFixed(1)}%`
  return { text: `${d > 0 ? '▲' : '▼'}${mag}`, up: d > 0 }
}
