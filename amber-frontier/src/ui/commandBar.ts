import type { CommandHint, CommandUse } from '../game/Command'
import { COMMAND } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { t, type TranslationKey } from '../i18n'
import { takeGround } from '../render/groundRow'
import { el, setText } from './dom'

const key = (...parts: readonly (string | HTMLElement)[]): HTMLElement => {
  const k = el('kbd', 'key-cap')
  k.append(...parts)
  return k
}
type Way = 'left' | 'right' | 'up' | 'down'
/** Una flecha, dibujada con sus tres lados: nítida a cualquier tamaño. */
const arrow = (way: Way): HTMLElement => key(el('i', `key-arrow ${way}`))

/**
 * Las teclas del mando, al principio de la franja de tierra mientras el jugador lleva a alguien: andar, saltar, lo que haría
 * ahora la herramienta (o lo que conviene hacer) y cómo soltarlo. Se explican unos segundos y luego quedan las teclas y lo que
 * va cambiando. Deja pasar los clics.
 */
export class CommandBar {
  readonly root: HTMLDivElement
  private readonly parts: Readonly<Record<'move' | 'jump' | 'next' | 'stop', HTMLSpanElement>>
  private readonly caps: Readonly<Record<'space' | 'tab' | 'esc', HTMLElement>>
  private readonly use: HTMLDivElement
  private readonly useText = el('span')
  private readonly hint: HTMLDivElement
  private readonly hintText = el('span')
  private readonly hintKeys = el('span', 'key-pair')
  private readonly auto = el('span', 'command-auto')
  private shown = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld) {
    this.root = el('div', 'command-bar hidden')
    this.root.setAttribute('role', 'status')
    const label = (): HTMLSpanElement => el('span', 'key-word')
    this.parts = { move: label(), jump: label(), next: label(), stop: label() }
    this.caps = { space: key(), tab: key(), esc: key() }
    const item = (cls: string, ...nodes: readonly Node[]): HTMLDivElement => {
      const d = el('div', `key-item ${cls}`)
      d.append(...nodes)
      return d
    }
    this.use = item('key-use', key('E'), this.useText)
    this.hint = item('key-hint', this.hintKeys, this.hintText)
    this.root.append(
      item('', arrow('left'), arrow('right'), this.parts.move),
      item('key-jump', this.caps.space, this.parts.jump),
      this.use, this.hint,
      item('key-next', this.caps.tab, this.parts.next),
      item('', this.caps.esc, this.parts.stop),
      this.auto,
    )
    parent.append(this.root)
    this.relabel()
  }

  relabel(): void {
    this.root.setAttribute('aria-label', t('ui.command.bar'))
    setText(this.parts.move, t('ui.command.move'))
    setText(this.parts.jump, t('ui.command.jump'))
    setText(this.parts.next, t('ui.command.next'))
    setText(this.parts.stop, t('ui.command.stop'))
    setText(this.caps.space, t('ui.command.key.space'))
    setText(this.caps.tab, t('ui.command.key.tab'))
    setText(this.caps.esc, t('ui.command.key.esc'))
    this.shown = ''
  }

  /** Cada fotograma: lo que se puede hacer cambia al andar. Solo toca la página si cambia algo. */
  follow(): void {
    const { on, use, hint, left, age } = this.world.command
    const soon = on && left <= COMMAND.warn ? Math.max(1, Math.ceil(left)) : 0
    const brief = age > COMMAND.learn
    const state = on ? `${use ?? ''}|${hint ?? ''}|${soon}|${brief}|${window.innerWidth}|${this.world.settings.uiScale}` : ''
    if (state === this.shown) return
    this.shown = state
    this.root.classList.toggle('hidden', !on)
    if (!on) return takeGround(0, 0)
    this.root.classList.toggle('brief', brief)
    this.use.classList.toggle('hidden', use === null)
    this.hint.classList.toggle('hidden', hint === null)
    this.hint.classList.toggle('urgent', hint === 'still')
    if (use) setText(this.useText, t(USE_TEXT[use]))
    if (hint) {
      setText(this.hintText, t(`ui.command.hint.${hint}`))
      const keys = HINT_KEYS[hint]
      this.hintKeys.replaceChildren(...keys.map(arrow))
      this.hintKeys.classList.toggle('hidden', keys.length === 0)
    }
    this.auto.classList.toggle('hidden', soon === 0)
    this.root.classList.toggle('soon', soon > 0)
    if (soon > 0) setText(this.auto, t('ui.command.auto', { n: soon }))
    // Los rótulos del suelo le hacen sitio.
    const r = this.root.getBoundingClientRect()
    const scale = this.world.width / Math.max(1, window.innerWidth)
    takeGround(r.left * scale, r.right * scale)
  }
}

const USE_TEXT: Readonly<Record<CommandUse, TranslationKey>> = {
  pick: 'ui.command.use.pick', torch: 'ui.command.use.torch', vault: 'ui.command.use.vault', fossil: 'ui.command.use.fossil', seeds: 'ui.command.use.seeds',
  photo: 'ui.command.use.photo', treat: 'ui.command.use.treat', stand: 'ui.command.use.stand', dart: 'ui.command.use.dart', flare: 'ui.command.use.flare',
}
/** Las teclas que acompañan a cada consejo. */
const HINT_KEYS: Readonly<Record<CommandHint, readonly Way[]>> = {
  follow: ['right'], still: [], angle: ['left', 'right'], near: ['right'], flee: ['left'], lift: ['up', 'down'],
}
