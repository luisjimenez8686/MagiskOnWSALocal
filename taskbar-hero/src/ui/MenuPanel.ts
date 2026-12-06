import type { GameWorld } from '../game/GameWorld'
import { INTERACTIVE_ATTR } from '../input/ClickThroughController'
import { h, setText, toggleClass } from './dom'
import { EquipmentTab } from './EquipmentTab'
import { KingdomMapTab } from './KingdomMapTab'
import { ProgressTab } from './ProgressTab'
import { SettingsTab } from './SettingsTab'
import type { Tab, UiCallbacks } from './types'
import { UpgradesTab } from './UpgradesTab'

/**
 * Botón [▲ Menú] junto al mini HUD y panel desplegable hacia arriba con pestañas.
 * Botón y panel llevan `data-interactive`: el ClickThroughController los detecta y la ventana
 * captura el ratón solo mientras el cursor está sobre ellos.
 */
export class MenuPanel {
  private readonly button: HTMLButtonElement
  private readonly panel: HTMLElement
  private readonly tabs: Tab[]
  private readonly body: HTMLElement
  private readonly tabButtons = new Map<string, HTMLButtonElement>()
  private active: Tab
  private open = false
  private buttonLeft = -1

  constructor(
    root: HTMLElement,
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.tabs = [
      new KingdomMapTab(world, cb),
      new UpgradesTab(world, cb),
      new EquipmentTab(world, cb),
      new ProgressTab(world, cb),
      new SettingsTab(world, cb),
    ]
    const first = this.tabs[0]
    if (!first) throw new Error('Sin pestañas')
    this.active = first

    const tabBar = h('div', { class: 'tabs' })
    const body = h('div', { class: 'body' })
    this.body = body
    for (const tab of this.tabs) {
      const btn = h('button', { onclick: () => this.select(tab) }, tab.label)
      this.tabButtons.set(tab.id, btn)
      tabBar.append(btn)
      body.append(tab.el)
    }

    this.panel = h('div', { id: 'menu-panel', class: 'panel', [INTERACTIVE_ATTR]: true, hidden: true }, tabBar, body)
    this.button = h('button', { id: 'menu-button', [INTERACTIVE_ATTR]: true, onclick: () => this.toggle() }, '▲ Menú')
    root.append(this.panel, this.button)
    this.select(first)
  }

  get isOpen(): boolean {
    return this.open
  }

  /** Coloca el botón justo a la derecha del mini HUD (solo toca el DOM si cambia). */
  setButtonLeft(left: number): void {
    const rounded = Math.round(left)
    if (rounded === this.buttonLeft) return
    this.buttonLeft = rounded
    this.button.style.left = `${rounded}px`
  }

  /** Punto dorado en el botón: hay un contrato o el Cofre del Gremio por reclamar. */
  setAlert(on: boolean): void {
    toggleClass(this.button, 'alert', on)
  }

  setVisible(visible: boolean): void {
    this.button.hidden = !visible
    if (!visible) this.close()
  }

  toggle(): void {
    if (this.open) this.close()
    else this.show()
    this.cb.playClick()
  }

  show(): void {
    this.open = true
    this.panel.hidden = false
    setText(this.button, '▼ Menú')
    this.refresh()
  }

  close(): void {
    this.open = false
    this.panel.hidden = true
    setText(this.button, '▲ Menú')
  }

  private select(tab: Tab): void {
    if (this.active !== tab) this.body.scrollTop = 0
    this.active = tab
    for (const t of this.tabs) {
      t.el.hidden = t !== tab
      const btn = this.tabButtons.get(t.id)
      if (btn) toggleClass(btn, 'active', t === tab)
    }
    this.refresh()
  }

  /** Refresca solo la pestaña visible, y solo si el panel está abierto. */
  refresh(): void {
    if (this.open) this.active.refresh(this.world)
  }
}
