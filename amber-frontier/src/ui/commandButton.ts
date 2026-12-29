import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { button, el, setText, tip } from './dom'

/** Lecturas (a 4 Hz) que aguanta en su sitio entre un animal y el siguiente, y que se recuerda un clic dado justo entonces. */
const LINGER = 12

/**
 * «Tomar el mando»: solo está donde sirve (en la mina o ante un animal). Con él puesto, el mismo botón lo suelta.
 */
export class CommandButton {
  readonly node: HTMLButtonElement
  private readonly label = el('span', 'hud-label')
  private gone = LINGER
  private asked = 0

  constructor(private readonly world: GameWorld) {
    this.node = button('', () => this.press(), 'gamepad', 'hud-btn command-btn hidden')
    this.node.append(this.label)
  }

  private press(): void {
    const w = this.world
    if (w.command.on) {
      this.asked = 0
      w.releaseCommand()
    } else this.asked = w.takeCommand() ? 0 : LINGER
    this.update()
  }

  relabel(): void {
    setText(this.label, t('ui.command.name'))
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    const { on } = w.command
    const here = on || w.commandPlace !== null
    this.gone = here ? 0 : Math.min(LINGER, this.gone + 1)
    if (this.asked > 0) this.asked = !on && here && w.takeCommand() ? 0 : this.asked - 1
    this.node.classList.toggle('hidden', this.gone >= LINGER)
    this.node.classList.toggle('active', w.command.on)
    this.node.setAttribute('aria-pressed', String(w.command.on))
    tip(this.node, t(w.command.on ? 'ui.command.drop' : 'ui.command.take'))
  }
}
