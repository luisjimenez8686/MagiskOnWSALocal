import { PANELS } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { PanelId } from '../game/ProgressionGates'
import { ownCrest, PIONEER, PIONEER_CREST } from '../game/progression/Pioneer'
import { isCalm } from '../game/Settings'
import { t } from '../i18n'
import { crestArt } from '../render/Crest'
import { button, el, tip } from './dom'
import { doctorPortraitUrl, portraitImg } from './portraits'
import type { TabId } from './tabIds'

/** Dónde está cada módulo: pestaña y sección (`data-anchor`). */
const WHERE: Readonly<Record<PanelId, readonly [TabId, string]>> = {
  calibration: ['team', 'cal'], relics: ['team', 'relics'], pets: ['team', 'pets'],
  mine: ['map', 'mine'], sky: ['map', 'sky'], challenges: ['map', 'challenges'],
  resonance: ['lab', 'reson'], seeds: ['lab', 'bank'], bones: ['lab', 'bones'], rd: ['lab', 'rd'],
  services: ['park', 'services'], inspection: ['park', 'inspect'],
  trade: ['contracts', 'barter'], research: ['contracts', 'research'], patents: ['contracts', 'patents'],
  clades: ['album', 'clade'], showcase: ['album', 'showcase'], breeding: ['lab', 'breed'], visit: ['park', 'visit'],
  pedestals: ['park', 'pedestals'], nightWatch: ['map', 'watch'],
}

/** Qué impide enseñarla ahora: el tutorial, otra tarjeta, un diálogo o una Tableta que ocupa todo el sitio. */
export interface DoctorCardHost {
  busy(): boolean
  show(tab: TabId, anchor: string): void
}

/**
 * (L5·1) La Dra. Mar Arce presenta en una línea el módulo que se acaba de destapar. Se cierra con su aspa, al ir a verlo o
 * sola al cabo de `PANELS.cardSeconds` (el cursor encima detiene la cuenta). Nunca hay dos a la vez.
 * (L5·93) También da la bienvenida, una sola vez, a quien viene de la demo: le entrega el emblema y el marco de Pionero.
 */
export class DoctorCard {
  private root: HTMLDivElement | null = null
  private panel: PanelId | 'pioneer' | null = null
  private left = 0

  constructor(private readonly parent: HTMLElement, private readonly world: GameWorld, private readonly host: DoctorCardHost) {}

  get isOpen(): boolean {
    return this.root !== null
  }

  close(): void {
    this.root?.remove()
    this.root = this.panel = null
  }

  relabel(): void {
    if (this.root === null || this.panel === null) return
    const fresh = this.build(this.panel)
    this.root.replaceWith(fresh)
    this.root = fresh
  }

  /** 4 Hz. */
  tick(dt: number): void {
    const w = this.world
    if (this.root) {
      // Lo que se abra encima manda: la tarjeta se retira (el módulo ya está a la vista en la Tableta).
      if (this.host.busy() || w.resting || w.settings.meeting) this.close()
      else if (!this.root.matches(':hover')) {
        this.left -= dt
        if (this.left <= 0) this.close()
      }
      return
    }
    if (w.resting || isCalm(w.settings) || this.host.busy()) return
    const gift = w.endgame.archive.pioneer === PIONEER.given
    const id = gift ? 'pioneer' : w.settings.allPanels ? null : w.panels.next()
    if (id === null) return
    if (id === 'pioneer') w.greetPioneer()
    else w.panels.tell(id)
    this.panel = id
    this.left = gift ? PANELS.giftSeconds : PANELS.cardSeconds
    this.root = this.build(id)
    this.parent.append(this.root)
  }

  private build(id: PanelId | 'pioneer'): HTMLDivElement {
    const root = el('div', 'doctor-card')
    root.setAttribute('data-interactive', '')
    root.setAttribute('role', 'status')
    const text = el('div', 'tb-grow')
    const gift = id === 'pioneer'
    text.append(el('div', 'doctor-title', t(gift ? 'pioneer.title' : `panel.${id}.name`)), el('div', 'tb-small', t(gift ? 'pioneer.text' : `panel.${id}.text`)))
    const shut = button('\u00d7', () => this.close(), undefined, 'doctor-close')
    tip(shut, t('ui.panel.close'))
    shut.setAttribute('aria-label', t('ui.panel.close'))
    const side = el('div', 'doctor-side')
    if (gift) {
      const crest = ownCrest(PIONEER_CREST, this.world.endgame.archive)
      if (crest) side.append(crestArt(12, crest))
      side.append(button(t('pioneer.wear'), () => {
        this.world.setPackCrest(PIONEER_CREST)
        this.close()
      }))
      side.prepend(shut)
    } else {
      side.append(shut, button(t('ui.panel.go'), () => {
        const [tab, anchor] = WHERE[id]
        this.close()
        this.host.show(tab, anchor)
      }))
    }
    root.append(portraitImg(doctorPortraitUrl(true), 'doctor-face'), text, side)
    return root
  }
}
