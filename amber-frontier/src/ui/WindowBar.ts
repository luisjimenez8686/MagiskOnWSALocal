import { STRIP_HEIGHTS, STRIP_SIZES, WINDOW_ANCHORS, type StripSize, type WindowAction, type WindowAnchor } from '../../shared/ipc'
import type { GameWorld } from '../game/GameWorld'
import type { Settings } from '../game/Settings'
import { t } from '../i18n'
import { button, el, tip } from './dom'

/** Lo que aguanta abierto el desplegable sin la flecha encima (ms). */
const POP_MS = 8000
/** Alto (px) del monitor de muestra y de la franja más alta dentro de él. */
const MONITOR_H = 16
const SHOWN_MAX = 7

/** Los tres dibujos, en una rejilla de 9×9: se pintan con el color del texto, así sirven para todos los temas. */
const GLYPHS = {
  minimize: ['.........', '.........', '.........', '.........', '.........', '.........', '.#######.', '.#######.', '.........'],
  size: ['.........', '.#######.', '.#######.', '.#.....#.', '.#.....#.', '.#.....#.', '.#.....#.', '.#######.', '.........'],
  close: ['.........', '.##...##.', '.###.###.', '..#####..', '...###...', '..#####..', '.###.###.', '.##...##.', '.........'],
} as const
export type WindowGlyph = keyof typeof GLYPHS

export function glyph(id: WindowGlyph): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 9 9')
  svg.setAttribute('class', 'win-glyph')
  svg.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(ns, 'path')
  let d = ''
  GLYPHS[id].forEach((row, y) => {
    for (const run of row.matchAll(/#+/g)) d += `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`
  })
  path.setAttribute('d', d)
  svg.append(path)
  return svg
}

export interface WindowBarHost {
  set(patch: Partial<Settings>): void
  /** null en el navegador: allí la ventana es de la página. */
  act: ((action: WindowAction) => void) | null
  /** Ajustes de la Tableta, donde está todo lo demás de la ventana. */
  more(): void
}

/**
 * Botones de ventana, como los de Windows y en el mismo sitio: minimizar, tamaño y cerrar, en la esquina de arriba a la derecha de
 * la franja. El tamaño despliega los altos y dónde se coloca; cerrar pregunta antes, porque el juego está siempre a mano y un
 * clic de más no debería quitarlo. En una ventana pequeña son un solo botón que lo despliega todo.
 */
export class WindowBar {
  readonly root = el('div', 'win-bar')
  private readonly pop = el('div', 'win-pop hidden')
  private readonly minBtn: HTMLButtonElement
  private readonly sizeBtn: HTMLButtonElement
  private readonly closeBtn: HTMLButtonElement
  private showing: 'size' | 'close' | null = null
  private until = 0
  /** Para saber si el desplegable enseña lo que hay. */
  private shown = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld, private readonly host: WindowBarHost) {
    this.minBtn = button('', () => this.minimize(), undefined, 'win-btn')
    this.minBtn.append(glyph('minimize'))
    this.sizeBtn = button('', () => this.toggle('size'), undefined, 'win-btn win-size')
    this.sizeBtn.append(glyph('size'))
    this.closeBtn = button('', () => this.askClose(), undefined, 'win-btn win-close')
    this.closeBtn.append(glyph('close'))
    this.root.append(this.minBtn, this.sizeBtn, this.closeBtn)
    this.root.classList.toggle('web', host.act === null)
    this.pop.setAttribute('data-interactive', '')
    parent.append(this.root, this.pop)
    // Pulsar en cualquier otro sitio del juego lo recoge.
    window.addEventListener('pointerdown', (e) => {
      if (this.showing !== null && e.target instanceof Element && !e.target.closest('.win-pop, .win-bar, .mini-bar')) this.dismiss()
    }, { capture: true })
    this.relabel()
  }

  /** Lo que ocupan a la derecha de la franja (px de pantalla). */
  get room(): number {
    const r = this.root.getBoundingClientRect()
    return r.width === 0 ? 0 : Math.ceil(window.innerWidth - r.left)
  }

  get isOpen(): boolean {
    return this.showing !== null
  }

  relabel(): void {
    tip(this.minBtn, t('ui.win.minTip'))
    tip(this.sizeBtn, t('ui.win.size'))
    tip(this.closeBtn, t('ui.win.close'))
    this.shown = ''
    this.paint()
  }

  minimize(): void {
    this.dismiss()
    this.host.act?.('minimize')
  }

  askClose(): void {
    this.toggle('close')
  }

  /** false = no estaba abierto. */
  dismiss(): boolean {
    const open = this.showing !== null
    this.showing = null
    this.pop.classList.add('hidden')
    this.mark()
    return open
  }

  /** 4 Hz: se recoge solo si nadie lo usa, y sigue a los cambios hechos desde otro sitio. */
  update(): void {
    if (this.showing === null) return
    if (this.pop.matches(':hover') || this.root.matches(':hover')) this.until = Date.now() + POP_MS
    if (Date.now() > this.until) this.dismiss()
    else this.paint()
  }

  private toggle(what: 'size' | 'close'): void {
    if (this.showing === what) {
      this.dismiss()
      return
    }
    this.showing = what
    this.until = Date.now() + POP_MS
    this.shown = ''
    this.paint()
    this.pop.classList.remove('hidden')
    this.mark()
  }

  private mark(): void {
    this.sizeBtn.classList.toggle('active', this.showing === 'size')
    this.sizeBtn.setAttribute('aria-expanded', String(this.showing === 'size'))
    this.closeBtn.setAttribute('aria-expanded', String(this.showing === 'close'))
  }

  private paint(): void {
    if (this.showing === null) return
    const s = this.world.settings
    const key = `${this.showing}|${s.strip}|${s.anchor}|${s.edge}`
    if (key === this.shown) return
    this.shown = key
    this.pop.classList.toggle('asking', this.showing === 'close')
    this.pop.replaceChildren(...(this.showing === 'size' ? this.sizes(s) : this.question()))
  }

  private sizes(s: Settings): Node[] {
    const heights = el('div', 'win-grid')
    for (const id of STRIP_SIZES) heights.append(this.option(t(`strip.${id}`), `${STRIP_HEIGHTS[id]} px`, this.monitor(s, id, s.anchor), id === s.strip, () => this.host.set({ strip: id })))
    const places = el('div', 'win-grid')
    for (const id of WINDOW_ANCHORS) places.append(this.option(t(`tray.anchor.${id}`), '', this.monitor(s, s.strip, id), id === s.anchor, () => this.host.set({ anchor: id })))
    const foot = el('div', 'win-foot')
    // En la ventana pequeña, las otras dos viven aquí dentro.
    if (this.host.act !== null) {
      const min = button(t('ui.win.min'), () => this.minimize(), undefined, 'win-only-snug')
      min.prepend(glyph('minimize'))
      const close = button(t('ui.win.closeYes'), () => this.askClose(), undefined, 'win-only-snug win-close')
      close.prepend(glyph('close'))
      foot.append(min, close)
    }
    foot.append(button(t('ui.win.more'), () => {
      this.dismiss()
      this.host.more()
    }))
    return [el('div', 'win-title', t('ui.win.heights')), heights, el('div', 'win-title', t('ui.win.places')), places, foot]
  }

  private question(): Node[] {
    const row = el('div', 'win-foot')
    const yes = button(t('ui.win.closeYes'), () => this.host.act?.('close'), undefined, 'win-close')
    yes.prepend(glyph('close'))
    row.append(yes, button(t('ui.win.stay'), () => this.dismiss()))
    return [el('div', 'win-title', t('ui.win.closeAsk')), el('div', 'win-text', t('ui.win.closeText')), row]
  }

  private option(name: string, size: string, picture: HTMLElement, on: boolean, pick: () => void): HTMLButtonElement {
    const b = button('', pick, undefined, 'win-option')
    b.append(picture, el('span', '', name))
    if (size) b.append(el('span', 'win-px', size))
    b.classList.toggle('active', on)
    b.setAttribute('aria-pressed', String(on))
    return b
  }

  /** Un monitor en miniatura con el sitio que ocuparía la franja. */
  private monitor(s: Settings, strip: StripSize, anchor: WindowAnchor): HTMLElement {
    const m = el('i', `win-monitor at-${anchor}${s.edge === 'top' ? ' top' : ''}`)
    const bar = el('b')
    bar.style.height = `${Math.max(2, Math.round((STRIP_HEIGHTS[strip] / STRIP_HEIGHTS.huge) * SHOWN_MAX))}px`
    m.style.height = `${MONITOR_H}px`
    m.append(bar)
    return m
  }
}
