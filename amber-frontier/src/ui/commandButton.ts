import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { button, el, setText, tip } from './dom'

/** Lecturas (a 4 Hz) que aguanta encendido entre un animal y el siguiente, y que se recuerda un clic dado justo entonces. */
const LINGER = 12
/** Lo que se deja entre un aviso y el siguiente. */
const TOLD_MS = 8000

/**
 * «Tomar el mando». Está siempre junto al mapa; se enciende donde sirve (en la mina o ante un animal) y, con él puesto, el
 * mismo botón lo suelta. Donde no sirve, dice dónde.
 */
export class CommandButton {
  readonly node: HTMLButtonElement
  private readonly label = el('span', 'hud-label')
  private gone = LINGER
  private asked = 0
  private told = -TOLD_MS

  constructor(private readonly world: GameWorld) {
    this.node = button('', () => this.press(), 'gamepad', 'hud-btn command-btn off')
    this.node.append(this.label)
  }

  private press(): void {
    const w = this.world
    if (w.command.on) {
      this.asked = 0
      w.releaseCommand()
    } else if (!w.takeCommand()) {
      if (this.gone < LINGER) this.asked = LINGER
      else if (performance.now() - this.told > TOLD_MS) {
        this.told = performance.now()
        w.toasts.push(t('toast.command'), t('toast.commandText'), '#5eead4', 6)
      }
    }
    this.update()
  }

  relabel(): void {
    setText(this.label, t('ui.command.name'))
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    const here = w.command.on || w.commandPlace !== null
    this.gone = here ? 0 : Math.min(LINGER, this.gone + 1)
    if (this.asked > 0) this.asked = !w.command.on && here && w.takeCommand() ? 0 : this.asked - 1
    this.node.classList.toggle('off', this.gone >= LINGER)
    this.node.classList.toggle('active', w.command.on)
    this.node.setAttribute('aria-pressed', String(w.command.on))
    tip(this.node, t(w.command.on ? 'ui.command.drop' : 'ui.command.take'))
  }
}
