import { levelText } from '../game/world/Levels'
import { button, el, setDisabled, setText, tip } from './dom'

/**
 * El mando de niveles, como el panel de un ascensor: subir, el nivel en el que está el equipo y bajar. Es el mismo en la
 * superficie y bajo tierra, así que siempre está en el mismo sitio.
 */
export class LevelDial {
  readonly parts: readonly HTMLElement[]
  private readonly up: HTMLButtonElement
  private readonly down: HTMLButtonElement
  private readonly face: HTMLSpanElement

  constructor(onUp: () => void, onDown: () => void) {
    this.up = button('', onUp, 'nav_up', 'hud-btn level-dial')
    this.face = el('span', 'level-face level-dial')
    this.down = button('', onDown, 'nav_down', 'hud-btn level-dial')
    this.parts = [this.up, this.face, this.down]
  }

  /** `up`/`down`: si se puede; el título de cada botón dice a dónde lleva. */
  set(level: number, title: string, up: boolean, down: boolean, upTitle: string, downTitle: string): void {
    setText(this.face, levelText(level))
    this.face.classList.toggle('below', level < 0)
    this.face.classList.toggle('above', level > 0)
    tip(this.face, title)
    setDisabled(this.up, !up)
    setDisabled(this.down, !down)
    tip(this.up, upTitle)
    tip(this.down, downTitle)
  }
}
