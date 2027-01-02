import type { GameEvent as FxEvent } from '../game/events/FxEvents'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, el, isPressed, newDot, setLabel, tip } from './dom'
import { arrowNav, isTyping, markTab } from './keyboard'
import { renderAlbumTab } from './tabs/AlbumTab'
import { renderContractsTab } from './tabs/ContractsTab'
import { renderLabTab } from './tabs/LabTab'
import { renderMapTab } from './tabs/MapTab'
import { renderParkTab } from './tabs/ParkTab'
import { renderSettingsTab } from './tabs/SettingsTab'
import { openEquipment, renderTeamTab } from './tabs/TeamTab'
import { KEEP_FOCUS } from './speciesTools'
import { TAB_IDS, type TabId } from './tabIds'
import type { TabContext, TabRender } from './types'
import { bulletinCard } from './bulletinCard'
import { guideCard, guideOpen, hasGuide, setGuide } from './tabGuide'
import { forgetHome, goHome, revealAnchor } from './views'

const TABS: Readonly<Record<TabId, { icon: IconId; render: TabRender; live: boolean }>> = {
  map: { icon: 'map', render: renderMapTab, live: true },
  team: { icon: 'team', render: renderTeamTab, live: true },
  park: { icon: 'park', render: renderParkTab, live: true },
  lab: { icon: 'lab', render: renderLabTab, live: true },
  contracts: { icon: 'trophy', render: renderContractsTab, live: true },
  album: { icon: 'album', render: renderAlbumTab, live: true },
  // Ajustes no se reconstruye con el progreso (no interrumpe un deslizador en uso).
  settings: { icon: 'settings', render: renderSettingsTab, live: false },
}

/** Con qué se reconoce una pieza aunque se vuelva a crear. */
const labelOf = (e: Element): string => `${e.tagName}|${e.getAttribute('aria-label') ?? ''}|${e.textContent ?? ''}`

/** Eventos que cambian la estructura de las pestañas (no solo números). */
/** Pasadas (4 Hz) que una reconstrucción puede esperar a que la flecha se pare. */
const AIM_TICKS = 6
const STRUCTURAL: ReadonlySet<FxEvent['type']> = new Set(['progressChanged', 'rescue', 'hatch', 'achievement', 'photo', 'modeChanged'])

/**
 * «Tableta de Campo»: panel desplegable de 360x270 encima de la franja, con 7 pestañas de iconos
 * y scroll interno. Todo lo clicable lleva `data-interactive` (el resto de la ventana sigue siendo
 * click-through). Solo lee el mundo y llama a sus métodos públicos.
 */
export class Tablet {
  readonly root: HTMLDivElement
  private readonly title: HTMLSpanElement
  private readonly closeBtn: HTMLButtonElement
  private readonly guideBtn: HTMLButtonElement
  private readonly tabBar: HTMLDivElement
  private readonly body: HTMLDivElement
  /** Parque ⇄ Expedición: siempre a mano, aunque no esté entre los accesos rápidos de la barra. */
  private readonly modeBtn: HTMLButtonElement
  private modeShown = ''
  private readonly tabs = new Map<TabId, { b: HTMLButtonElement; dot: (on: boolean) => void }>()
  private current: TabId = 'map'
  private updater: (() => void) | null = null
  private dirty = false
  /** Pasadas que lleva esperando una reconstrucción porque la flecha no para dentro. */
  private held = 0
  private openState = false

  constructor(parent: HTMLElement, private readonly ctx: TabContext, private readonly onToggle: (open: boolean) => void) {
    this.root = el('div', 'tablet')
    this.root.setAttribute('data-interactive', '')
    this.root.hidden = true
    const head = el('div', 'tablet-head')
    this.title = el('span', 'tablet-title')
    const close = el('button', 'tb-icon-btn tablet-close')
    close.type = 'button'
    close.setAttribute('data-interactive', '')
    close.textContent = '\u00d7'
    close.addEventListener('click', (e) => {
      e.stopPropagation()
      this.close()
    })
    this.closeBtn = close
    this.modeBtn = button('', () => ctx.world.toggleMode(), 'park', 'tablet-mode')
    // (L5·97) «?»: el ciclo de la pestaña en cuatro líneas, donde hay mucho que ver.
    this.guideBtn = button('?', () => this.showGuide(!guideOpen(this.current)), undefined, 'tablet-guide')
    head.append(iconImg('tablet'), this.title, this.guideBtn, this.modeBtn, close)
    this.tabBar = el('div', 'tablet-tabs')
    arrowNav(this.tabBar, (b) => b.click())
    this.body = el('div', 'tablet-body')
    this.body.setAttribute('role', 'tabpanel')
    this.root.append(head, this.tabBar, this.body)
    parent.append(this.root)
    this.build()
  }

  get isOpen(): boolean {
    return this.openState
  }

  get tab(): TabId {
    return this.current
  }

  open(tab?: TabId): void {
    if (tab && tab !== this.current) {
      setGuide(null)
      this.current = tab
    }
    this.openState = true
    this.root.hidden = false
    this.build()
    this.onToggle(true)
  }

  close(): void {
    if (!this.openState) return
    this.openState = false
    this.root.hidden = true
    this.updater = null
    this.onToggle(false)
  }

  toggle(): void {
    if (this.openState) this.close()
    else this.open()
  }

  /** `focus` = se ha elegido con el teclado: la pestaña se queda con el foco. */
  select(tab: TabId, focus = false): void {
    if (tab !== this.current) {
      this.current = tab
      setGuide(null)
      this.body.scrollTop = 0
      this.ctx.actions.uiSound('tab')
      this.markTabs()
      this.buildBody()
    }
    if (focus) this.tabs.get(tab)?.b.focus()
  }

  /**
   * (L4·88) Un paso atrás con Escape: pliega lo desplegado en la sección donde está el foco o vuelve a la primera
   * subvista. false = no queda nada que cerrar dentro.
   */
  back(): boolean {
    const a = document.activeElement
    const open = a && this.body.contains(a) ? a.closest('.tb-section')?.querySelector<HTMLElement>('[aria-expanded="true"]') : null
    if (open) {
      open.click()
      open.focus({ preventScroll: true })
      return true
    }
    if (guideOpen(this.current)) {
      this.showGuide(false)
      return true
    }
    if (!goHome()) return false
    this.ctx.actions.uiSound('tab')
    return true
  }

  /** (L5·97) Despliega o pliega la guía de la pestaña, arriba del todo. */
  private showGuide(on: boolean): void {
    setGuide(on ? this.current : null)
    this.ctx.actions.uiSound('tab')
    this.buildBody()
    if (on) this.body.scrollTop = 0
  }

  /** (Extra·5) Abre una pestaña y la desplaza hasta una sección. */
  show(tab: TabId, anchor?: string): void {
    if (anchor !== undefined) {
      revealAnchor(anchor)
      if (tab === 'team') openEquipment()
    }
    if (tab !== this.current) setGuide(null)
    this.current = tab
    this.body.scrollTop = 0
    if (this.openState) {
      this.markTabs()
      this.buildBody()
    } else this.open()
    const to = anchor === undefined ? null : this.body.querySelector<HTMLElement>(`[data-anchor="${anchor}"]`)
    if (to && to.offsetParent !== null) this.body.scrollTop = to.getBoundingClientRect().top - this.body.getBoundingClientRect().top - 2
  }

  /** Reconstruye todo (cambio de idioma o partida importada). */
  rebuild(): void {
    this.build()
  }

  onEvent(e: FxEvent): void {
    if (STRUCTURAL.has(e.type)) this.dirty = true
    // El Laboratorio solo lista especies vistas o con ADN: un ADN nuevo puede añadir una fila.
    else if (e.type === 'dna' && this.current === 'lab') this.dirty = true
  }

  /**
   * 4 Hz: refresca números; reconstruye si cambió la estructura (conservando el scroll). Nunca con algo de dentro pulsado (el
   * clic se perdería al cambiar el botón por otro) y, si la flecha se está moviendo por encima (`aiming`), espera un momento a
   * que llegue: nada se mueve de sitio justo antes de pulsarlo.
   */
  tick(aiming = false): void {
    if (!this.openState) return
    this.updateHead()
    const busy = isPressed(this.body) || (aiming && this.body.matches(':hover') && ++this.held <= AIM_TICKS)
    if (this.dirty && !busy && TABS[this.current].live && !this.typing()) {
      this.dirty = false
      const scroll = this.body.scrollTop
      // (L3·46) El buscador conserva el foco y el cursor aunque la lista cambie mientras se escribe.
      const a = document.activeElement
      const keep = a instanceof HTMLInputElement && this.body.contains(a) ? a.dataset[KEEP_FOCUS] : undefined
      const caret = a instanceof HTMLInputElement && keep !== undefined ? a.selectionStart : null
      const spot = keep === undefined ? this.focusSpot(a) : null
      this.buildBody()
      if (keep !== undefined) {
        const again = this.body.querySelector<HTMLInputElement>(`input[data-${KEEP_FOCUS}="${keep}"]`)
        again?.focus({ preventScroll: true })
        if (again && caret !== null) again.setSelectionRange(caret, caret)
      } else if (spot) this.refocus(spot)
      this.body.scrollTop = scroll
      return
    }
    this.updater?.()
  }

  /** Se está escribiendo un apodo o una tarea: reconstruir ahora borraría lo que aún no se confirmó. */
  private typing(): boolean {
    const a = document.activeElement
    return a instanceof HTMLInputElement && isTyping(a) && a.dataset[KEEP_FOCUS] === undefined && this.body.contains(a)
  }

  /** Dónde estaba el foco del teclado, para dejarlo en el mismo sitio tras reconstruir la pestaña. */
  private focusSpot(a: Element | null): { at: number; label: string } | null {
    if (!a || !this.body.contains(a)) return null
    return { at: this.focusables().indexOf(a as HTMLElement), label: labelOf(a) }
  }

  private refocus(spot: { at: number; label: string }): void {
    const list = this.focusables()
    let best: HTMLElement | undefined
    let gap = Infinity
    list.forEach((e, i) => {
      if (labelOf(e) === spot.label && Math.abs(i - spot.at) < gap) {
        gap = Math.abs(i - spot.at)
        best = e
      }
    })
    ;(best ?? list[Math.min(spot.at, list.length - 1)])?.focus({ preventScroll: true })
  }

  private focusables(): HTMLElement[] {
    return [...this.body.querySelectorAll<HTMLElement>('button, input, select, [tabindex]')]
  }

  /** Modo al que lleva el botón de la cabecera y puntos de novedad de las pestañas. */
  private updateHead(): void {
    const w = this.ctx.world
    if (w.mode !== this.modeShown) {
      this.modeShown = w.mode
      const toPark = w.mode === 'expedition'
      this.modeBtn.replaceChildren(iconImg(toPark ? 'park' : 'expedition'))
      setLabel(this.modeBtn, t(toPark ? 'mode.park' : 'mode.expedition'))
      tip(this.modeBtn, t('ui.hud.mode'))
    }
    const n = w.novelty
    this.news('team', n.team)
    this.news('map', n.map)
    this.news('lab', n.lab)
    this.news('contracts', n.contracts)
    this.news('album', n.album)
  }

  /** (L4·89) Punto de novedad de una pestaña; su ayuda también lo dice. */
  private news(id: TabId, on: boolean): void {
    const tab = this.tabs.get(id)
    if (!tab) return
    tab.dot(on)
    const base = t('ui.tab.key', { name: t(`ui.tab.${id}`), n: TAB_IDS.indexOf(id) + 1 })
    tip(tab.b, on ? `${base} · ${t('ui.tab.new')}` : base)
  }

  private markTabs(): void {
    for (const [id, { b }] of this.tabs) markTab(b, id === this.current)
  }

  private build(): void {
    this.title.textContent = t('ui.tablet.title')
    tip(this.closeBtn, t('ui.tablet.close'))
    this.tabBar.setAttribute('aria-label', t('ui.tablet.title'))
    tip(this.guideBtn, t('ui.guide.tip'))
    this.modeShown = ''
    // Al cambiar de idioma el foco se queda en la misma pestaña.
    const held = this.tabBar.contains(document.activeElement)
    this.tabBar.replaceChildren()
    this.tabs.clear()
    TAB_IDS.forEach((id, i) => {
      const b = el('button', 'tablet-tab')
      b.type = 'button'
      b.setAttribute('data-interactive', '')
      b.append(iconImg(TABS[id].icon), el('span', '', t(`ui.tab.${id}`)))
      tip(b, t('ui.tab.key', { name: t(`ui.tab.${id}`), n: i + 1 }))
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        this.select(id)
      })
      this.tabBar.append(b)
      this.tabs.set(id, { b, dot: newDot(b) })
    })
    this.markTabs()
    if (held) this.tabs.get(this.current)?.b.focus()
    this.updateHead()
    if (this.openState) this.buildBody()
  }

  private buildBody(): void {
    this.dirty = false
    this.held = 0
    forgetHome()
    this.body.replaceChildren()
    const guide = guideOpen(this.current)
    this.guideBtn.hidden = !hasGuide(this.current)
    this.guideBtn.classList.toggle('active', guide)
    this.guideBtn.setAttribute('aria-expanded', String(guide))
    if (guide) this.body.append(guideCard(this.current))
    // (L5·73) El boletín de la semana espera arriba, en la pestaña que sea, hasta que se cierre.
    const { world, actions } = this.ctx
    if (world.bulletin.ready) {
      this.body.append(bulletinCard(world.bulletin.ready, () => {
        world.bulletin.dismiss()
        actions.save()
        this.buildBody()
      }))
    }
    this.updater = TABS[this.current].render(this.body, this.ctx)
    this.updater()
  }
}
