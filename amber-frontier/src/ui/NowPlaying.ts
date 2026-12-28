import { isCalm, type Settings } from '../game/Settings'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, setText } from './dom'

/** Lo que se queda a la vista (ms), contando lo que tarda en entrar y salir. */
export const LABEL_MS = 3000
/** Entre un rótulo y el siguiente (ms): si se va de un sitio a otro, no parpadea a cada paso. */
export const LABEL_GAP_MS = 12000

/** ¿Hay sitio y ganas de rótulo? En calma, en la vista de foco y en la cinta mínima, no. */
export function labelFits(s: Settings): boolean {
  return s.musicLabel && !isCalm(s) && s.viewMode !== 'focus' && s.strip !== 'mini'
}

/**
 * (L5·89) «Sonando ahora»: al entrar una pieza, su nombre se asoma tres segundos por la esquina de la franja y se va. No se puede
 * pulsar y deja pasar los clics.
 */
export class NowPlaying {
  readonly root = el('div', 'now-playing')
  private readonly head = el('span', 'now-head')
  private readonly name = el('span', 'now-name')
  private last = ''
  private shownAt = -Infinity

  constructor(parent: HTMLElement) {
    const text = el('span', 'now-text')
    text.append(this.head, this.name)
    this.root.append(iconImg('music'), text)
    this.root.setAttribute('role', 'status')
    parent.append(this.root)
  }

  /** `piece`: lo que suena de verdad en este momento ('' en silencio). Se llama ~5 veces por segundo. */
  update(piece: string, s: Settings, now: number): void {
    const show = labelFits(s)
    if (piece !== '' && piece !== this.last) {
      this.last = piece
      if (show && now - this.shownAt >= LABEL_GAP_MS) {
        this.shownAt = now
        setText(this.head, t('ui.playing.now'))
        setText(this.name, piece)
      }
    }
    this.root.classList.toggle('on', show && piece !== '' && now - this.shownAt < LABEL_MS)
  }
}
