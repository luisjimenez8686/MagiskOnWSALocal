import { formatClock } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { isCalm, pomodoroPlan } from '../game/Settings'
import { SPECIES } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, el, newDot, setText, shine, tip } from './dom'
import { glyph } from './WindowBar'

/** Lo que la barrita pide a main.ts. */
export interface MiniHost {
  /** Vuelve al alto de antes. */
  grow(): void
  tablet(): void
  /** Los botones de ventana; null en el navegador. */
  win: { minimize(): void; close(): void } | null
}

/**
 * (L5·76) Lo único que acompaña a la cinta mínima de 48 px: el Pomodoro, la alerta del Parque, las dos salidas (la Tableta y
 * el alto de antes) y minimizar o cerrar. Cada pieza lleva `data-interactive`; el resto de la cinta deja pasar los clics.
 */
export class MiniBar {
  readonly root = el('div', 'mini-bar')
  private readonly pomo: HTMLButtonElement
  private readonly pomoText = el('span', 'mini-clock')
  private readonly alert: HTMLButtonElement
  private readonly tabletBtn: HTMLButtonElement
  private readonly growBtn: HTMLButtonElement
  private readonly minBtn: HTMLButtonElement
  private readonly closeBtn: HTMLButtonElement
  private readonly news: (on: boolean) => void
  private alertFor = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld, host: MiniHost) {
    this.pomo = button('', () => this.press(), 'timer', 'hud-btn mini-pomo')
    this.pomo.append(this.pomoText)
    this.alert = button('', () => {
      host.grow()
      world.goToEmergency()
    }, 'alert', 'hud-btn mini-alert hidden')
    this.tabletBtn = button('', () => host.tablet(), 'tablet', 'hud-btn hud-tablet')
    this.news = newDot(this.tabletBtn)
    this.growBtn = button('', () => host.grow(), 'grow', 'hud-btn')
    this.minBtn = button('', () => host.win?.minimize(), undefined, 'win-btn')
    this.minBtn.append(glyph('minimize'))
    this.closeBtn = button('', () => host.win?.close(), undefined, 'win-btn win-close')
    this.closeBtn.append(glyph('close'))
    this.root.append(this.pomo, this.alert, this.tabletBtn, this.growBtn)
    if (host.win !== null) this.root.append(this.minBtn, this.closeBtn)
    parent.append(this.root)
    this.relabel()
  }

  /** Borde derecho en px de pantalla: el paseo empieza a partir de aquí. */
  get right(): number {
    return this.root.getBoundingClientRect().right
  }

  /** (L5·87) Un destello breve en el botón de la Tableta. */
  shine(): void {
    shine(this.tabletBtn)
  }

  relabel(): void {
    this.alertFor = ''
    tip(this.growBtn, t('ui.mini.grow'))
    tip(this.minBtn, t('ui.win.minTip'))
    tip(this.closeBtn, t('ui.win.close'))
    this.update()
  }

  private press(): void {
    this.world.pomodoroToggle(Date.now())
    this.update()
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    const p = w.pomodoro
    const s = w.settings
    const on = p.state !== 'idle'
    this.pomo.classList.toggle('active', on)
    this.pomo.classList.toggle('paused', p.paused)
    const left = on ? formatClock(p.remaining(Date.now())) : ''
    setText(this.pomoText, on && p.chained ? `${left} · ${p.link}/${p.links}` : left)
    tip(this.pomo, !on ? t('ui.mini.start', { m: Math.round(pomodoroPlan(s)[0] / 60), tag: t(`focus.${s.focusTag}`) })
      : p.state === 'focus' ? t(p.paused ? 'ui.hud.pomoResume' : 'ui.hud.pomoPause')
      : p.link < p.links ? t('ui.hud.pomoNext') : t('ui.hud.break'))
    const id = w.emergency.escaped
    this.alert.classList.toggle('hidden', id === null)
    if (id !== null && id !== this.alertFor) {
      this.alertFor = id
      this.alert.replaceChildren(iconImg('alert'), document.createTextNode(t('hud.alert')))
      tip(this.alert, t('hud.alertTip', { name: w.park.nickname(id) ?? SPECIES[id].name }))
    }
    const news = !isCalm(s) && (w.novelty.map || w.novelty.lab || w.novelty.contracts || w.bulletin.ready !== null)
    this.news(news)
    tip(this.tabletBtn, news ? `${t('ui.tablet.title')} · ${t('ui.tab.new')}` : t('ui.tablet.title'))
  }
}
