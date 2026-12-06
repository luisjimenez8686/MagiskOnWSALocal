import type { GameWorld } from '../game/GameWorld'
import { h, setText } from './dom'
import type { Tab, UiCallbacks } from './types'

export class SettingsTab implements Tab {
  readonly id = 'settings'
  readonly label = 'Ajustes'
  readonly el: HTMLElement
  private readonly volume: HTMLInputElement
  private readonly volumeLabel = h('span', { class: 'muted' })
  private readonly muted: HTMLInputElement
  private readonly activity: HTMLInputElement
  private readonly login: HTMLInputElement
  private readonly reset: HTMLButtonElement
  private confirmUntil = 0

  constructor(world: GameWorld, cb: UiCallbacks) {
    this.volume = h('input', {
      type: 'range',
      min: 0,
      max: 100,
      step: 1,
      oninput: () => cb.onSettingsChange({ volume: Number(this.volume.value) / 100 }),
      onchange: () => cb.playClick(),
    })
    this.muted = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ muted: this.muted.checked }) })
    this.activity = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ activityEnabled: this.activity.checked }),
    })
    this.login = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ openAtLogin: this.login.checked }) })
    this.reset = h('button', {
      class: 'small-btn danger',
      onclick: () => {
        const now = performance.now()
        if (now < this.confirmUntil) {
          this.confirmUntil = 0
          cb.onResetGame()
        } else {
          this.confirmUntil = now + 3000
        }
        this.refresh(world)
      },
    })
    this.el = h(
      'div',
      { class: 'tab' },
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Volumen ', this.volumeLabel), this.volume),
      h('label', { class: 'row' }, this.muted, h('span', { class: 'grow' }, 'Silenciar audio')),
      h('label', { class: 'row' }, this.activity, h('span', { class: 'grow' }, 'Interacción con teclado/ratón')),
      h('div', { class: 'muted small indent' }, 'Solo cuenta "hubo actividad" para cargar la Energía. Nunca qué teclas pulsas.'),
      h('label', { class: 'row' }, this.login, h('span', { class: 'grow' }, 'Iniciar con Windows')),
      h('div', { class: 'row end' }, this.reset),
    )
  }

  refresh(world: GameWorld): void {
    const s = world.settings
    // No pisar el slider mientras el usuario lo arrastra.
    if (document.activeElement !== this.volume) this.volume.value = String(Math.round(s.volume * 100))
    setText(this.volumeLabel, `${Math.round(s.volume * 100)}%`)
    this.muted.checked = s.muted
    this.activity.checked = s.activityEnabled
    this.login.checked = s.openAtLogin
    const confirming = performance.now() < this.confirmUntil
    setText(this.reset, confirming ? '¿Seguro? Clic otra vez' : 'Reiniciar partida')
  }
}
