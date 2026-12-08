import { t } from '../i18n'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { AUTO_FORGE, type AutoSellMode } from '../game/AutoForgeSystem'
import { h, setText, toggleClass } from './dom'
import type { UiCallbacks } from './types'

/** Reglas de la Auto-Herrería en la pestaña Equipo (Herrería del Bastión Nv.2). Solo DOM. */
export class AutoForgeSection {
  readonly el: HTMLElement
  private readonly lock = h('div', { class: 'muted small' })
  private readonly body: HTMLElement
  private readonly enabled: HTMLInputElement
  private readonly fuseCommon: HTMLInputElement
  private readonly fuseUncommon: HTMLInputElement
  private readonly modeButtons = new Map<AutoSellMode, HTMLButtonElement>()
  private readonly totals = h('div', { class: 'muted small' })
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    const box = (onchange: (on: boolean) => void): HTMLInputElement => {
      const el: HTMLInputElement = h('input', {
        type: 'checkbox',
        onchange: () => {
          onchange(el.checked)
          this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      })
      return el
    }
    this.enabled = box((on) => this.world.setAutoForge({ enabled: on }))
    this.fuseCommon = box((on) => this.world.setAutoForge({ fuseCommon: on }))
    this.fuseUncommon = box((on) => this.world.setAutoForge({ fuseUncommon: on }))
    const seg = h('div', { class: 'seg' })
    for (const [mode, key] of [['off', 'autoforge.sell.off'], ['drop', 'autoforge.sell.drop'], ['full', 'autoforge.sell.full']] as const) {
      const btn = h('button', {
        onclick: () => {
          this.world.setAutoForge({ sellCommon: mode })
          this.cb.playClick()
          this.sig = ''
          this.refresh()
        },
      }, t(key))
      this.modeButtons.set(mode, btn)
      seg.append(btn)
    }
    this.body = h(
      'div',
      { class: 'exp-list' },
      h('label', { class: 'row tight small' }, this.enabled, ` ${t('autoforge.enable')}`),
      h('div', { class: 'small' }, t('autoforge.sellLabel')),
      seg,
      h('label', { class: 'row tight small' }, this.fuseCommon, ` ${t('autoforge.fuseCommon')}`),
      h('label', { class: 'row tight small' }, this.fuseUncommon, ` ${t('autoforge.fuseUncommon')}`),
      h('div', { class: 'muted small' }, t('autoforge.safe')),
      this.totals,
    )
    this.el = h('div', { class: 'autoforge-section' }, h('div', { class: 'section' }, t('autoforge.title')), this.lock, this.body)
  }

  refresh(): void {
    const w = this.world
    const af = w.progress.expansion.autoForge
    const unlocked = w.autoForgeUnlocked
    const sig = `${unlocked}|${af.enabled}|${af.sellCommon}|${af.fuseCommon}|${af.fuseUncommon}|${af.totalGold}|${af.totalFusions}`
    if (sig === this.sig) return
    this.sig = sig
    this.body.hidden = !unlocked
    setText(this.lock, unlocked ? '' : t('autoforge.locked', { lv: AUTO_FORGE.smithyLevel }))
    this.enabled.checked = af.enabled
    this.fuseCommon.checked = af.fuseCommon
    this.fuseUncommon.checked = af.fuseUncommon
    for (const [m, btn] of this.modeButtons) toggleClass(btn, 'active', m === af.sellCommon)
    setText(this.totals, t('autoforge.totals', { gold: formatNumber(af.totalGold), n: af.totalFusions }))
  }
}
