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
  /** Barra junto al mini HUD: insignia ☀️ 2x, botón 🏰 (en el Bastión) y [Menú]. */
  private readonly hudBar: HTMLElement
  private readonly sundayBadge: HTMLElement
  private readonly bastionButton: HTMLButtonElement
  private readonly mapTab: KingdomMapTab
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
    this.mapTab = new KingdomMapTab(world, cb)
    this.tabs = [
      this.mapTab,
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
    this.sundayBadge = h(
      'span',
      {
        id: 'sunday-badge',
        class: 'hud-chip',
        [INTERACTIVE_ATTR]: true,
        'data-tip': 'Guardia Dominical activa: 2x Oro, XP y Piedra de Reino',
        hidden: true,
      },
      '☀️ 2x',
    )
    this.bastionButton = h(
      'button',
      { class: 'hud-chip', [INTERACTIVE_ATTR]: true, title: 'Gestionar Bastión', hidden: true, onclick: () => this.openBastion() },
      '🏰',
    )
    this.hudBar = h('div', { id: 'hud-bar' }, this.sundayBadge, this.bastionButton, this.button)
    root.append(this.panel, this.hudBar)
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
    this.hudBar.style.left = `${rounded}px`
  }

  /** Insignia dominical y botón del Bastión (se llama a 5 Hz). */
  updateHud(world: GameWorld): void {
    const sunday = world.sundayMults.isActive
    if (this.sundayBadge.hidden === sunday) this.sundayBadge.hidden = !sunday
    const inBastion = world.scene.inBastion
    if (this.bastionButton.hidden === inBastion) this.bastionButton.hidden = !inBastion
  }

  /** Abre el panel en el Mapa con la gestión del Bastión. */
  openBastion(): void {
    this.select(this.mapTab)
    this.mapTab.showBastion()
    if (!this.open) this.show()
    // Con el panel oculto el navegador ignora scrollTop: se reinicia ya visible.
    this.body.scrollTop = 0
    this.cb.playClick()
  }

  /** Punto dorado en el botón: hay un contrato o el Cofre del Gremio por reclamar. */
  setAlert(on: boolean): void {
    toggleClass(this.button, 'alert', on)
  }

  setVisible(visible: boolean): void {
    this.hudBar.hidden = !visible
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
