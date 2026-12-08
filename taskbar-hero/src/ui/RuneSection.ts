import { t } from '../i18n'
import { CLASSES, type ClassId } from '../game/classes/ClassRegistry'
import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { itemName, RARITIES, type Item } from '../game/items/ItemCatalog'
import { ITEM_SLOTS } from '../game/items/ItemCatalog'
import { bagCount, RUNE_GRADES, RUNE_KINDS, RUNES, runeEffect, runeId, runeName, socketCount, type RuneId } from '../game/RuneSystem'
import { h, setText } from './dom'
import type { UiCallbacks } from './types'

/**
 * Herrería → Runas: saco de runas y engarces del equipo del héroe elegido. Engarzar o extraer cuesta
 * una pequeña tarifa de oro y nunca destruye el objeto ni la runa. Se reconstruye solo cuando cambia
 * su firma (no en cada refresco).
 */
export class RuneSection {
  readonly el: HTMLElement
  private readonly info = h('div', { class: 'muted small' })
  private readonly bag = h('div', { class: 'row wrap rune-bag' })
  private readonly sockets = h('div', { class: 'rune-sockets' })
  private selected: RuneId | null = null
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
    private readonly target: () => ClassId,
  ) {
    this.el = h('div', {}, h('div', { class: 'section' }, t('rune.title')), this.info, this.bag, this.sockets)
  }

  refresh(world: GameWorld): void {
    const bag = world.exp.runes
    const loadout = world.progress.inventory.equippedByClass[this.target()]
    const parts: string[] = [String(world.runeFee), this.selected ?? '-', String(world.progress.gold >= world.runeFee), this.target()]
    for (const k of RUNE_KINDS) for (const g of RUNE_GRADES) parts.push(String(bagCount(bag, runeId(k, g))))
    for (const slot of ITEM_SLOTS) {
      const it = loadout[slot]
      parts.push(it ? `${it.instanceId}:${(it.sockets ?? []).join(',')}` : '-')
    }
    const sig = parts.join('|')
    if (sig === this.sig) return
    this.sig = sig
    setText(this.info, t('rune.info', { fee: formatNumber(world.runeFee), hero: CLASSES[this.target()].name }))
    this.renderBag()
    this.renderSockets(loadout)
  }

  private renderBag(): void {
    const bag = this.world.exp.runes
    const chips: HTMLElement[] = []
    for (const k of RUNE_KINDS) {
      for (const g of RUNE_GRADES) {
        const id = runeId(k, g)
        const n = bagCount(bag, id)
        if (n <= 0) continue
        const btn = h(
          'button',
          {
            class: `small-btn rune-chip${this.selected === id ? ' active' : ''}`,
            style: `border-color:${RUNES.color[k]}`,
            title: `${runeName(id)}: ${runeEffect(id)}`,
            onclick: () => {
              this.selected = this.selected === id ? null : id
              this.cb.playClick()
              this.sig = ''
              this.refresh(this.world)
            },
          },
          `${runeName(id)} ×${n}`,
        )
        chips.push(btn)
      }
    }
    if (this.selected && bagCount(bag, this.selected) <= 0) this.selected = null
    this.bag.replaceChildren(...(chips.length > 0 ? chips : [h('span', { class: 'muted small' }, t('rune.empty'))]))
  }

  private renderSockets(loadout: Record<'weapon' | 'armor' | 'tool', Item | null>): void {
    const rows: HTMLElement[] = []
    for (const slot of ITEM_SLOTS) {
      const it = loadout[slot]
      if (!it) continue
      const n = socketCount(it)
      if (n === 0) continue
      const row = h('div', { class: 'row rune-row' }, h('span', { class: 'grow small', style: `color:${RARITIES[it.rarity].color}` }, itemName(it)))
      for (let i = 0; i < n; i++) {
        const r = it.sockets?.[i] ?? null
        const label = r ? runeName(r) : this.selected ? t('rune.socketHere') : t('rune.emptySocket')
        const btn = h(
          'button',
          {
            class: `small-btn rune-socket${r ? ' filled' : ''}`,
            style: r ? `border-color:${RUNES.color[r.split(':')[0] as keyof typeof RUNES.color]}` : '',
            title: r ? `${runeEffect(r)} · ${t('rune.extractTip', { fee: formatNumber(this.world.runeFee) })}` : t('rune.socketTip'),
            onclick: () => {
              const res = r ? this.world.unsocketRune(it.instanceId, i) : this.selected ? this.world.socketRune(it.instanceId, i, this.selected) : 'none'
              if (res === 'ok') this.cb.playClick()
              this.sig = ''
              this.refresh(this.world)
            },
          },
          label,
        )
        btn.disabled = this.world.progress.gold < this.world.runeFee || (!r && !this.selected)
        row.append(btn)
      }
      rows.push(row)
    }
    this.sockets.replaceChildren(...(rows.length > 0 ? rows : [h('div', { class: 'muted small' }, t('rune.noSockets'))]))
  }
}
