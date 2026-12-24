import type { GameEvent as FxEvent } from '../game/events/FxEvents'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { el } from './dom'
import { renderAlbumTab } from './tabs/AlbumTab'
import { renderContractsTab } from './tabs/ContractsTab'
import { renderLabTab } from './tabs/LabTab'
import { renderMapTab } from './tabs/MapTab'
import { renderParkTab } from './tabs/ParkTab'
import { renderSettingsTab } from './tabs/SettingsTab'
import { renderTeamTab } from './tabs/TeamTab'
import { KEEP_FOCUS } from './speciesTools'
import type { TabContext, TabRender } from './types'
import { revealAnchor } from './views'

export const TAB_IDS = ['map', 'team', 'park', 'lab', 'contracts', 'album', 'settings'] as const
export type TabId = (typeof TAB_IDS)[number]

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

/** Eventos que cambian la estructura de las pestañas (no solo números). */
const STRUCTURAL: ReadonlySet<FxEvent['type']> = new Set(['progressChanged', 'rescue', 'hatch', 'achievement', 'photo', 'modeChanged'])

/**
 * «Tableta de Campo»: panel desplegable de 360x270 encima de la franja, con 6 pestañas de iconos
 * y scroll interno. Todo lo clicable lleva `data-interactive` (el resto de la ventana sigue siendo
 * click-through). Solo lee el mundo y llama a sus métodos públicos.
 */
export class Tablet {
  readonly root: HTMLDivElement
  private readonly title: HTMLSpanElement
  private readonly closeBtn: HTMLButtonElement
  private readonly tabBar: HTMLDivElement
  private readonly body: HTMLDivElement
  private current: TabId = 'map'
  private updater: (() => void) | null = null
  private dirty = false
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
    head.append(iconImg('tablet'), this.title, close)
    this.tabBar = el('div', 'tablet-tabs')
    this.body = el('div', 'tablet-body')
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
    if (tab) this.current = tab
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

  select(tab: TabId): void {
    if (tab === this.current) return
    this.current = tab
    this.body.scrollTop = 0
    this.build()
  }

  /** (Extra·5) Abre una pestaña y la desplaza hasta una sección. */
  show(tab: TabId, anchor?: string): void {
    if (anchor !== undefined) revealAnchor(anchor)
    this.current = tab
    this.body.scrollTop = 0
    if (this.openState) this.build()
    else this.open()
    const to = anchor === undefined ? null : this.body.querySelector<HTMLElement>(`[data-anchor="${anchor}"]`)
    if (to) this.body.scrollTop = to.getBoundingClientRect().top - this.body.getBoundingClientRect().top - 2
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

  /** 4 Hz: refresca números; reconstruye si cambió la estructura (conservando el scroll). */
  tick(): void {
    if (!this.openState) return
    if (this.dirty && TABS[this.current].live && !this.typing()) {
      this.dirty = false
      const scroll = this.body.scrollTop
      // (L3·46) El buscador conserva el foco y el cursor aunque la lista cambie mientras se escribe.
      const a = document.activeElement
      const keep = a instanceof HTMLInputElement && this.body.contains(a) ? a.dataset[KEEP_FOCUS] : undefined
      const caret = a instanceof HTMLInputElement && keep !== undefined ? a.selectionStart : null
      this.buildBody()
      if (keep !== undefined) {
        const again = this.body.querySelector<HTMLInputElement>(`input[data-${KEEP_FOCUS}="${keep}"]`)
        again?.focus({ preventScroll: true })
        if (again && caret !== null) again.setSelectionRange(caret, caret)
      }
      this.body.scrollTop = scroll
      return
    }
    this.updater?.()
  }

  /** Se está escribiendo un apodo o una tarea: reconstruir ahora borraría lo que aún no se confirmó. */
  private typing(): boolean {
    const a = document.activeElement
    return a instanceof HTMLInputElement && a.type === 'text' && a.dataset[KEEP_FOCUS] === undefined && this.body.contains(a)
  }

  private build(): void {
    this.title.textContent = t('ui.tablet.title')
    this.closeBtn.title = t('ui.close')
    this.tabBar.replaceChildren()
    for (const id of TAB_IDS) {
      const b = el('button', id === this.current ? 'tablet-tab active' : 'tablet-tab')
      b.type = 'button'
      b.setAttribute('data-interactive', '')
      b.title = t(`ui.tab.${id}`)
      b.append(iconImg(TABS[id].icon), el('span', '', t(`ui.tab.${id}`)))
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        this.select(id)
      })
      this.tabBar.append(b)
    }
    if (this.openState) this.buildBody()
  }

  private buildBody(): void {
    this.dirty = false
    this.body.replaceChildren()
    this.updater = TABS[this.current].render(this.body, this.ctx)
    this.updater()
  }
}
