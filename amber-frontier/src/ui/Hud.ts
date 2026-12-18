import { formatClock, formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { specialistName } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { COMBAT } from '../game/config'
import { bar, button, el, setText } from './dom'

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
  // Combate: nivel · oleada, HP y Energía del escuadrón, y los toggles Auto-Ult / Auto-Nv.
  private readonly waveChip: HTMLSpanElement
  private readonly waveText: HTMLSpanElement
  private readonly hpBar = bar('#4ade80')
  private readonly enBar = bar('#38bdf8')
  private readonly autoUlt: HTMLButtonElement
  private readonly autoLvl: HTMLButtonElement
  /** (F6·45) Diorama ⇄ Foco y (F6·48) chip de flujo. */
  private readonly viewBtn: HTMLButtonElement
  private readonly flowChip: HTMLSpanElement
  private lastView = ''
  /** (L2·40) Diorama Pacífico en un clic. */
  private readonly peaceBtn: HTMLButtonElement

  constructor(parent: HTMLElement, private readonly world: GameWorld, onTablet: () => void, private readonly setView: (focus: boolean) => void, setPeaceful: (on: boolean) => void) {
    this.root = el('div', 'hud')
    this.tabletBtn = button('', onTablet, 'tablet', 'hud-btn hud-tablet')
    const fundsBox = el('span', 'hud-chip')
    this.funds = el('span')
    fundsBox.append(iconImg('funds'), this.funds)
    const streakBox = el('span', 'hud-chip')
    this.streak = el('span')
    streakBox.append(iconImg('flame'), this.streak)
    this.modeBtn = button('', () => world.toggleMode(), 'park', 'hud-btn')
    this.leaderBtn = button('', () => world.rotateLeader(), 'rotate', 'hud-btn hud-leader')
    this.viewBtn = button('', () => this.toggleView(), undefined, 'hud-btn')
    this.flowChip = el('span', 'hud-chip hud-flow hidden')
    this.peaceBtn = button('', () => setPeaceful(!world.settings.peaceful), undefined, 'hud-btn hud-toggle')
    this.pomoBtn = button('', () => this.togglePomodoro(), 'timer', 'hud-btn')
    this.waveChip = el('span', 'hud-chip hud-combat')
    this.waveText = el('span')
    this.hpBar.root.classList.add('hud-bar')
    this.enBar.root.classList.add('hud-bar')
    this.waveChip.append(this.waveText, this.hpBar.root, this.enBar.root)
    this.autoUlt = button('', () => world.setAutoUltimate(!world.expedition.state.autoUltimate), undefined, 'hud-btn hud-toggle')
    this.autoLvl = button('', () => world.setAutoAdvance(!world.expedition.state.autoAdvance), undefined, 'hud-btn hud-toggle')
    this.root.append(this.tabletBtn, fundsBox, streakBox, this.modeBtn, this.leaderBtn, this.pomoBtn, this.flowChip, this.viewBtn, this.peaceBtn, this.waveChip, this.autoUlt, this.autoLvl)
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
    this.autoUlt.textContent = t('hud.autoUlt')
    this.autoUlt.title = t('hud.autoUltTip')
    this.autoLvl.textContent = t('hud.autoLvl')
    this.autoLvl.title = t('hud.autoLvlTip')
    this.lastMode = ''
    this.lastView = ''
    this.flowChip.textContent = t('hud.flow')
    this.peaceBtn.textContent = t('ui.hud.peaceful')
    this.peaceBtn.title = t('ui.set.peaceful')
    this.flowChip.title = t('hud.flowTip')
    this.update()
  }

  private toggleView(): void {
    this.setView(this.world.settings.viewMode !== 'focus')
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
    // (F6·45) El botón muestra la vista a la que se cambia.
    const view = w.settings.viewMode
    if (view !== this.lastView) {
      this.lastView = view
      this.viewBtn.textContent = t(view === 'focus' ? 'hud.toDiorama' : 'hud.toFocus')
      this.viewBtn.title = t('hud.viewTip')
      this.root.classList.toggle('focus', view === 'focus')
    }
    this.flowChip.classList.toggle('hidden', !w.flowActive)
    this.peaceBtn.classList.toggle('active', w.settings.peaceful)
    // Combate (siempre visible: la expedición sigue en segundo plano en el Modo Parque).
    const ex = w.expedition
    const sq = ex.squad
    let wave = t('hud.wave', { level: ex.level, wave: ex.state.stage, waves: COMBAT.waves })
    if (w.focusLeft > 0) wave += ` · ${t('hud.focus', { m: Math.ceil(w.focusLeft / 60) })}`
    setText(this.waveText, wave)
    this.waveChip.classList.toggle('boss', ex.isBossWave)
    this.hpBar.set(sq.hp / sq.stats.maxHp)
    this.enBar.set(sq.energy / COMBAT.energyMax)
    this.autoUlt.classList.toggle('active', ex.state.autoUltimate)
    this.autoLvl.classList.toggle('active', ex.state.autoAdvance)
  }
}
