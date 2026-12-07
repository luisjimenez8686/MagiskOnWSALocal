import { CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { CELESTIAL_DEFS, ITEM_DEFS, MYTHIC_DEFS, type ItemDef } from '../game/items/ItemCatalog'
import {
  CAPE_IDS,
  CAPES,
  DYE_IDS,
  DYES,
  transmogValid,
  type CapeId,
  type DyeId,
  type WardrobeResult,
} from '../game/wardrobe/WardrobeSystem'
import { t } from '../i18n'
import { iconImg, iconUrl, SLOT_ICON, type IconId } from '../render/IconArt'
import { h, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

type Sub = 'weapon' | 'armor' | 'cape' | 'dye'

const SUBS: readonly Sub[] = ['weapon', 'armor', 'cape', 'dye']

/** Todas las armas y armaduras del catálogo (las que el Guardarropa puede llegar a registrar). */
const LOOK_DEFS: readonly ItemDef[] = [...ITEM_DEFS, ...MYTHIC_DEFS, ...CELESTIAL_DEFS].filter(
  (d) => d.slot === 'weapon' || d.slot === 'armor',
)

/**
 * Guardarropa (vista alternativa de la pestaña Equipo): aspecto cosmético por héroe. Solo DOM y
 * llamadas a GameWorld; nunca cambia estadísticas. Comparte el selector de héroe y la vista previa.
 */
export class WardrobeSection {
  readonly el: HTMLElement
  private sub: Sub = 'weapon'
  private readonly subButtons = new Map<Sub, HTMLButtonElement>()
  private readonly hideHelm = h('input', { type: 'checkbox' })
  private readonly hideGlow = h('input', { type: 'checkbox' })
  private readonly resetBtn: HTMLButtonElement
  private readonly count = h('div', { class: 'muted small' })
  private readonly grid = h('div', { class: 'wardrobe-grid' })
  private readonly note = h('div', { class: 'muted small' })
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
    private readonly getSelected: () => ClassId,
  ) {
    const subRow = h('div', { class: 'seg' })
    for (const s of SUBS) {
      const btn = h('button', {
        onclick: () => {
          this.sub = s
          cb.playClick()
          this.invalidate()
        },
      }, t(`wardrobe.${s}`))
      this.subButtons.set(s, btn)
      subRow.append(btn)
    }
    this.hideHelm.onchange = () => {
      world.setWardrobeFlag(getSelected(), 'hideHelm', this.hideHelm.checked)
      cb.playClick()
      this.invalidate()
    }
    this.hideGlow.onchange = () => {
      world.setWardrobeFlag(getSelected(), 'hideEnchantGlow', this.hideGlow.checked)
      cb.playClick()
      this.invalidate()
    }
    this.resetBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        world.resetWardrobe(getSelected())
        cb.playClick()
        this.invalidate()
      },
    }, t('wardrobe.original'))
    this.el = h(
      'div',
      { class: 'wardrobe-section' },
      h('div', { class: 'muted small' }, t('wardrobe.intro')),
      h(
        'div',
        { class: 'row tight wardrobe-flags' },
        h('label', { class: 'small' }, this.hideHelm, ` ${t('wardrobe.hideHelm')}`),
        h('label', { class: 'small' }, this.hideGlow, ` ${t('wardrobe.hideGlow')}`),
        h('div', { class: 'grow' }),
        this.resetBtn,
      ),
      subRow,
      this.count,
      this.grid,
      this.note,
    )
  }

  invalidate(): void {
    this.sig = ''
    this.refresh()
  }

  private apply(r: WardrobeResult): void {
    if (r === 'ok') this.cb.playClick()
    this.invalidate()
  }

  refresh(): void {
    const w = this.world.progress.wardrobe
    const sel = this.getSelected()
    const l = w.loadoutByClass[sel]
    const sig = `${sel}|${this.sub}|${w.unlockedDefIds.length}|${w.unlockedCapes.length}|${w.unlockedDyes.length}|${l.weaponTransmogDefId}|${l.armorTransmogDefId}|${l.capeId}|${l.dyeId}|${l.hideHelm}|${l.hideEnchantGlow}`
    if (sig === this.sig) return
    this.sig = sig
    for (const [s, btn] of this.subButtons) toggleClass(btn, 'active', s === this.sub)
    this.hideHelm.checked = l.hideHelm
    this.hideGlow.checked = l.hideEnchantGlow
    this.resetBtn.title = t('wardrobe.originalHint', { hero: CLASSES[sel].name })
    this.grid.replaceChildren()
    setText(this.note, '')
    if (this.sub === 'cape') this.renderCapes(sel, l.capeId)
    else if (this.sub === 'dye') this.renderDyes(sel, l.dyeId)
    else this.renderLooks(sel, this.sub, this.sub === 'weapon' ? l.weaponTransmogDefId : l.armorTransmogDefId)
  }

  private renderLooks(sel: ClassId, slot: 'weapon' | 'armor', current: number | null): void {
    const unlocked = this.world.progress.wardrobe.unlockedDefIds
    const defs = LOOK_DEFS.filter((d) => d.slot === slot && transmogValid(d.defId, slot, sel))
    const have = defs.filter((d) => unlocked.includes(d.defId)).length
    setText(this.count, t('wardrobe.unlocked', { n: have, total: defs.length }))
    this.grid.append(
      this.option(t('wardrobe.useEquipped'), current === null, true, '', () =>
        this.apply(this.world.setWardrobeTransmog(sel, slot, null)),
      ),
    )
    for (const d of defs) {
      const open = unlocked.includes(d.defId)
      this.grid.append(
        this.option(d.name, current === d.defId, open, open ? d.name : t('wardrobe.locked', { hint: t('wardrobe.itemHint') }), () =>
          this.apply(this.world.setWardrobeTransmog(sel, slot, d.defId)),
        [], SLOT_ICON[slot]),
      )
    }
    if (have === 0) setText(this.note, `${t('wardrobe.emptyLooks')} ${t('wardrobe.dormant')}`)
  }

  private renderCapes(sel: ClassId, current: CapeId | null): void {
    const unlocked = this.world.progress.wardrobe.unlockedCapes
    setText(this.count, t('wardrobe.unlocked', { n: unlocked.length, total: CAPE_IDS.length }))
    this.grid.append(this.option(t('wardrobe.noCape'), current === null, true, '', () => this.apply(this.world.setWardrobeCape(sel, null))))
    for (const id of CAPE_IDS) {
      const c = CAPES[id]
      const open = unlocked.includes(id)
      const name = t(`wardrobe.cape.${id}`)
      const tip = open ? `${name}\n${t(`wardrobe.capeHint.${id}`)}` : t('wardrobe.locked', { hint: t(`wardrobe.capeHint.${id}`) })
      this.grid.append(
        this.option(name, current === id, open, tip, () => this.apply(this.world.setWardrobeCape(sel, id)), [c.primary, c.shadow, c.trim]),
      )
    }
  }

  private renderDyes(sel: ClassId, current: DyeId | null): void {
    const unlocked = this.world.progress.wardrobe.unlockedDyes
    setText(this.count, t('wardrobe.unlocked', { n: unlocked.length, total: DYE_IDS.length }))
    this.grid.append(this.option(t('wardrobe.noDye'), current === null, true, '', () => this.apply(this.world.setWardrobeDye(sel, null))))
    for (const id of DYE_IDS) {
      const d = DYES[id]
      const open = unlocked.includes(id)
      const name = t(`wardrobe.dye.${id}`)
      const tip = open ? `${name}\n${t(`wardrobe.dyeHint.${id}`)}` : t('wardrobe.locked', { hint: t(`wardrobe.dyeHint.${id}`) })
      this.grid.append(
        this.option(name, current === id, open, tip, () => this.apply(this.world.setWardrobeDye(sel, id)), [d.primary, d.shadow, d.highlight, d.trim]),
      )
    }
  }

  /** Una opción de la cuadrícula: activa resaltada, bloqueada atenuada con candado y sin clic. */
  private option(label: string, active: boolean, open: boolean, tip: string, onPick: () => void, swatch: readonly string[] = [], icon: IconId | null = null): HTMLElement {
    const btn = h(
      'button',
      {
        class: `wardrobe-opt${active ? ' active' : ''}${open ? '' : ' locked'}`,
        title: active ? `${tip}${tip ? '\n' : ''}${t('wardrobe.active')}` : tip,
        disabled: !open,
        onclick: () => {
          if (open && !active) onPick()
        },
      },
      swatch.length > 0
        ? h('span', { class: 'swatch' }, ...swatch.map((c) => h('i', { style: `background:${c}` })))
        : '',
      icon ? iconImg(icon) : '',
      h('span', { class: 'wardrobe-name' }, label),
      open ? '' : h('img', { class: 'pix-icon lock-icon', src: iconUrl('lock_closed'), alt: '' }),
    )
    return btn
  }
}
