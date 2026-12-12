import { formatClock, formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { specialistName } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, el, setText } from './dom'

/**
 * Barra compacta sobre el borde superior de la franja (zona de cielo): fondos, racha, modo,
 * rotar líder, Pomodoro y botón de la Tableta. Cada botón lleva `data-interactive`.
 */
export class Hud {
  readonly root: HTMLDivElement
  private readonly funds: HTMLSpanElement
  private readonly streak: HTMLSpanElement
  private readonly modeBtn: HTMLButtonElement
  private readonly leaderBtn: HTMLButtonElement
  private readonly pomoBtn: HTMLButtonElement
  private readonly tabletBtn: HTMLButtonElement
  private lastMode = ''

  constructor(parent: HTMLElement, private readonly world: GameWorld, onTablet: () => void) {
    this.root = el('div', 'hud')
    this.tabletBtn = button('', onTablet, 'tablet', 'hud-btn hud-tablet')
    const fundsBox = el('span', 'hud-chip')
    this.funds = el('span')
    fundsBox.append(iconImg('funds'), this.funds)
    const streakBox = el('span', 'hud-chip')
    this.streak = el('span')
    streakBox.append(iconImg('flame'), this.streak)
    this.modeBtn = button('', () => world.toggleMode(), 'park', 'hud-btn')
    this.leaderBtn = button('', () => world.rotateLeader(), 'rotate', 'hud-btn')
    this.pomoBtn = button('', () => this.togglePomodoro(), 'timer', 'hud-btn')
    this.root.append(this.tabletBtn, fundsBox, streakBox, this.modeBtn, this.leaderBtn, this.pomoBtn)
    parent.append(this.root)
    this.relabel()
  }

  setTabletOpen(open: boolean): void {
    this.tabletBtn.classList.toggle('active', open)
  }

  /** Textos fijos (cambio de idioma). */
  relabel(): void {
    this.tabletBtn.title = t('ui.tablet.title')
    this.leaderBtn.title = t('ui.hud.rotate')
    this.lastMode = ''
    this.update()
  }

  private togglePomodoro(): void {
    if (this.world.pomodoro.state === 'idle') this.world.startPomodoro(Date.now())
    else this.world.cancelPomodoro()
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    setText(this.funds, t('ui.hud.funds', { funds: formatNumber(w.funds), fpm: formatNumber(w.fundsPerMinute()) }))
    setText(this.streak, String(w.streak.state.current))
    if (w.mode !== this.lastMode) {
      this.lastMode = w.mode
      // El botón muestra el modo al que se va.
      const toPark = w.mode === 'expedition'
      this.modeBtn.replaceChildren(iconImg(toPark ? 'park' : 'expedition'), document.createTextNode(t(toPark ? 'mode.park' : 'mode.expedition')))
      this.modeBtn.title = t('ui.hud.mode')
    }
    const leader = specialistName(w.team.leader)
    if (this.leaderBtn.lastChild?.textContent !== leader) this.leaderBtn.replaceChildren(iconImg('rotate'), document.createTextNode(leader))
    const p = w.pomodoro
    const label = p.state === 'idle' ? t('ui.hud.focus') : `${t(p.state === 'focus' ? 'ui.hud.focusing' : 'ui.hud.break')} ${formatClock(p.remaining(Date.now()))}`
    if (this.pomoBtn.lastChild?.textContent !== label) this.pomoBtn.replaceChildren(iconImg('timer'), document.createTextNode(label))
    this.pomoBtn.classList.toggle('active', p.state !== 'idle')
    this.pomoBtn.title = t(p.state === 'idle' ? 'ui.hud.focusStart' : 'ui.hud.focusCancel')
  }
}
