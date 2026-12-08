import { t, type TranslationKey } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { LOADOUTS } from '../game/LoadoutSystem'
import { h, setDisabled, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

const DEFAULT_NAME: readonly TranslationKey[] = ['loadout.default1', 'loadout.default2', 'loadout.default3']

interface Row {
  name: HTMLInputElement
  apply: HTMLButtonElement
  save: HTMLButtonElement
}

/** Perfiles de equipo (3) en la pestaña Equipo: nombre editable, Aplicar (1 clic) y Guardar. Solo DOM. */
export class LoadoutSection {
  readonly el: HTMLElement
  private readonly rows: Row[] = []
  private readonly note = h('div', { class: 'muted small' })
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    const list = h('div', { class: 'list exp-list' })
    for (let i = 0; i < LOADOUTS.count; i++) {
      const name: HTMLInputElement = h('input', {
        type: 'text',
        class: 'loadout-name',
        maxLength: LOADOUTS.nameMax,
        placeholder: t(DEFAULT_NAME[i] ?? 'loadout.default1'),
        onchange: () => this.world.renameLoadout(i, name.value),
      })
      const apply = h('button', {
        class: 'small-btn',
        onclick: () => {
          const r = this.world.applyLoadout(i)
          if (r.ok) this.cb.playClick()
          setText(this.note, r.ok ? (r.missing > 0 ? t('loadout.missing', { n: r.missing }) : t('loadout.applied')) : r.reason === 'boss' ? t('loadout.boss') : t('loadout.empty'))
          this.sig = ''
          this.refresh()
        },
      }, t('loadout.apply'))
      const save = h('button', {
        class: 'small-btn',
        onclick: () => {
          if (this.world.saveLoadout(i)) this.cb.playClick()
          setText(this.note, t('loadout.saved'))
          this.sig = ''
          this.refresh()
        },
      }, t('loadout.save'))
      list.append(h('div', { class: 'row tight exp-row' }, h('span', { class: 'exp-badge' }, `${i + 1}`), name, apply, save))
      this.rows.push({ name, apply, save })
    }
    this.el = h('div', { class: 'loadout-section' }, h('div', { class: 'section' }, t('loadout.title')), list, this.note)
  }

  refresh(): void {
    const w = this.world
    const l = w.progress.expansion.loadouts
    const blocked = w.loadoutBlocked
    const sig = `${blocked}|${l.current}|${l.profiles.map((p) => `${p.saved}${p.name}`).join(',')}`
    if (sig === this.sig) return
    this.sig = sig
    l.profiles.forEach((p, i) => {
      const row = this.rows[i]
      if (!row) return
      if (document.activeElement !== row.name) row.name.value = p.name
      setDisabled(row.apply, !p.saved || blocked)
      toggleClass(row.apply, 'active', l.current === i)
    })
  }
}
