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
  private readonly afk: HTMLSelectElement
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
    this.afk = h(
      'select',
      { onchange: () => cb.onSettingsChange({ afkMinutes: Number(this.afk.value) }) },
      ...[1, 3, 5, 10, 15, 30].map((m) => h('option', { value: m }, `${m} min`)),
    )
    const debug = (label: string, action: () => void): HTMLButtonElement =>
      h('button', {
        class: 'small-btn',
        onclick: () => {
          action()
          cb.playClick()
        },
      }, label)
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
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Acampar tras inactividad'), this.afk),
      h('div', { class: 'muted small' }, 'El campamento AFK necesita la interacción con teclado/ratón activada.'),
      h('div', { class: 'section' }, 'Pruebas rápidas'),
      h(
        'div',
        { class: 'row wrap' },
        debug('Acampar ya', () => world.forceCamp()),
        debug('Goblin del Tesoro', () => world.triggerWorldEvent('goblin')),
        debug('Mercader', () => world.triggerWorldEvent('merchant')),
        debug('Ciclo día/noche', () => world.cycleDayNight()),
      ),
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
    if (document.activeElement !== this.afk) this.afk.value = String(s.afkMinutes)
    const confirming = performance.now() < this.confirmUntil
    setText(this.reset, confirming ? '¿Seguro? Clic otra vez' : 'Reiniciar partida')
  }
}
