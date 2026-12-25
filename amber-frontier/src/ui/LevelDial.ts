import { levelText } from '../game/world/Levels'
import { button, el, setDisabled, setText } from './dom'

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
    this.up = button('', onUp, 'nav_up', 'hud-btn')
    this.face = el('span', 'level-face')
    this.down = button('', onDown, 'nav_down', 'hud-btn')
    this.parts = [this.up, this.face, this.down]
  }

  /** `up`/`down`: si se puede; el título de cada botón dice a dónde lleva. */
  set(level: number, title: string, up: boolean, down: boolean, upTitle: string, downTitle: string): void {
    setText(this.face, levelText(level))
    this.face.classList.toggle('below', level < 0)
    this.face.classList.toggle('above', level > 0)
    if (this.face.title !== title) this.face.title = title
    setDisabled(this.up, !up)
    setDisabled(this.down, !down)
    if (this.up.title !== upTitle) this.up.title = upTitle
    if (this.down.title !== downTitle) this.down.title = downTitle
  }
}
