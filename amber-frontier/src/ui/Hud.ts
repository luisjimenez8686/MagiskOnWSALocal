import { formatClock, formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { specialistName } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg } from '../render/IconArt'
import { COMBAT } from '../game/config'
import type { StationKind } from '../game/ExpeditionSystem'
import type { Settings } from '../game/Settings'
import { FOCUS_TAGS, type FocusTag } from '../game/wellbeing/FocusLog'
import { FOCUS_TAG_COLOR } from './focusChart'
import { waveText } from './challengesPane'
import { bar, button, el, setText } from './dom'
import { STATION_ICON, STATION_NAME } from './stations'

/** Por debajo de esta parte del Aguante, su barra avisa. */
const LOW_STAMINA = 0.3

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
  // Trabajo de campo: estación, nivel · etapa, Aguante y Energía del equipo, y los toggles Auto-Ult / Auto-Nv.
  private readonly waveChip: HTMLSpanElement
  private readonly waveIcon: HTMLSpanElement
  private readonly waveText: HTMLSpanElement
  private readonly hpBar = bar('var(--hud-stamina)')
  private readonly enBar = bar('var(--hud-energy)')
  private lastStation: StationKind | null = null
  /** Emergencia en el Parque sin nadie mirando: un clic y allí. */
  private readonly alertBtn: HTMLButtonElement
  private alertFor = ''
  private readonly autoUlt: HTMLButtonElement
  private readonly autoLvl: HTMLButtonElement
  /** (F6·45) Diorama ⇄ Foco y (F6·48) chip de flujo. */
  private readonly viewBtn: HTMLButtonElement
  private readonly flowChip: HTMLSpanElement
  private lastView = ''
  /** Sin nadie delante: el equipo está en la base y todo queda en pausa. */
  private readonly restChip: HTMLSpanElement
  /** (L2·40) Diorama Pacífico en un clic. */
  private readonly peaceBtn: HTMLButtonElement
  /** (L3·36) Escudos de racha, (L3·33) bono del fin de semana y (L3·37) salida del Modo Reunión. */
  private readonly streakBox: HTMLSpanElement
  private readonly shields: HTMLSpanElement
  private lastShields = -1
  private readonly weekendChip: HTMLSpanElement
  private readonly meetingBtn: HTMLButtonElement
  /** (L3·35) Selector de etiqueta que se abre al iniciar un Pomodoro. */
  private readonly tagPop: HTMLDivElement
  private readonly tagTitle: HTMLDivElement
  private readonly tagBtns: Record<FocusTag, HTMLButtonElement>
  private popUntil = 0

  constructor(parent: HTMLElement, private readonly world: GameWorld, onTablet: () => void, private readonly set: (patch: Partial<Settings>) => void) {
    this.root = el('div', 'hud')
    this.tabletBtn = button('', onTablet, 'tablet', 'hud-btn hud-tablet')
    const fundsBox = el('span', 'hud-chip')
    this.funds = el('span')
    fundsBox.append(iconImg('funds'), this.funds)
    const streakBox = el('span', 'hud-chip hud-streak')
    this.streakBox = streakBox
    this.streak = el('span')
    this.shields = el('span', 'hud-shields')
    streakBox.append(iconImg('flame'), this.streak, this.shields)
    this.weekendChip = el('span', 'hud-chip hud-weekend hidden')
    this.meetingBtn = button('', () => this.set({ meeting: false }), 'briefcase', 'hud-btn hud-meeting hidden')
    this.modeBtn = button('', () => world.toggleMode(), 'park', 'hud-btn')
    this.leaderBtn = button('', () => world.rotateLeader(), 'rotate', 'hud-btn hud-leader')
    this.viewBtn = button('', () => this.toggleView(), undefined, 'hud-btn')
    this.flowChip = el('span', 'hud-chip hud-flow hidden')
    this.restChip = el('span', 'hud-chip hud-rest')
    this.peaceBtn = button('', () => this.set({ peaceful: !world.settings.peaceful }), undefined, 'hud-btn hud-toggle')
    this.pomoBtn = button('', () => this.togglePomodoro(), 'timer', 'hud-btn')
    this.waveChip = el('span', 'hud-chip hud-combat')
    this.waveIcon = el('span', 'hud-station')
    this.waveText = el('span')
    const bars = el('span', 'hud-bars')
    this.hpBar.root.classList.add('hud-bar')
    this.enBar.root.classList.add('hud-bar')
    bars.append(this.hpBar.root, this.enBar.root)
    this.waveChip.append(this.waveIcon, this.waveText, bars)
    this.alertBtn = button('', () => world.goToEmergency(), 'alert', 'hud-btn hud-alert hidden')
    // Cuelga del botón del Parque: se ve en cualquier ancho y no mueve de sitio a los demás.
    const mode = el('span', 'hud-mode')
    mode.append(this.modeBtn, this.alertBtn)
    this.autoUlt = button('', () => world.setAutoUltimate(!world.expedition.state.autoUltimate), undefined, 'hud-btn hud-toggle')
    this.autoLvl = button('', () => world.setAutoAdvance(!world.expedition.state.autoAdvance), undefined, 'hud-btn hud-toggle')
    this.tagPop = el('div', 'hud-pop hidden')
    this.tagPop.setAttribute('data-interactive', '')
    this.tagTitle = el('div', 'tb-small tb-muted')
    const tagRow = el('div', 'tb-row')
    const mk = (tag: FocusTag): HTMLButtonElement => {
      const b = button('', () => this.startWith(tag))
      tagRow.append(b)
      return b
    }
    this.tagBtns = { work: mk('work'), study: mk('study'), code: mk('code'), reading: mk('reading') }
    this.tagPop.append(this.tagTitle, tagRow)
    this.root.append(this.tabletBtn, this.meetingBtn, fundsBox, streakBox, this.restChip, this.weekendChip, mode, this.leaderBtn, this.pomoBtn, this.flowChip, this.viewBtn, this.peaceBtn, this.waveChip, this.autoUlt, this.autoLvl, this.tagPop)
    parent.append(this.root)
    this.relabel()
  }

  /** Borde derecho en px de pantalla. */
  get right(): number {
    return this.root.getBoundingClientRect().right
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
    this.lastShields = -1
    this.lastStation = null
    this.alertFor = ''
    this.meetingBtn.replaceChildren(iconImg('briefcase'), document.createTextNode(t('ui.hud.meeting')))
    this.meetingBtn.title = t('ui.hud.meetingExit')
    this.tagTitle.textContent = t('ui.hud.pickTag')
    for (const tag of FOCUS_TAGS) {
      const dot = el('span', 'tb-dot')
      dot.style.background = FOCUS_TAG_COLOR[tag]
      this.tagBtns[tag].replaceChildren(dot, document.createTextNode(t(`focus.${tag}`)))
    }
    this.flowChip.textContent = t('hud.flow')
    this.peaceBtn.textContent = t('ui.hud.peaceful')
    this.peaceBtn.title = t('ui.set.peaceful')
    this.flowChip.title = t('hud.flowTip')
    this.restChip.replaceChildren(iconImg('moon'), document.createTextNode(t('ui.hud.resting')))
    this.restChip.title = t('ui.hud.restingTip')
    this.update()
  }

  /** Un animal fuera de su recinto y nadie mirando: la píldora late hasta que se va a verlo o vuelve a casa. */
  private updateAlert(): void {
    const w = this.world
    const away = w.emergencyAway
    this.alertBtn.classList.toggle('hidden', !away)
    const id = w.emergency.escaped
    if (!away || id === null || id === this.alertFor) return
    this.alertFor = id
    this.alertBtn.replaceChildren(iconImg('alert'), document.createTextNode(t('hud.alert')))
    this.alertBtn.title = t('hud.alertTip', { name: w.park.nickname(id) ?? SPECIES[id].name })
  }

  private toggleView(): void {
    this.set({ viewMode: this.world.settings.viewMode === 'focus' ? 'diorama' : 'focus' })
  }

  private togglePomodoro(): void {
    if (this.world.pomodoro.state !== 'idle') {
      this.world.cancelPomodoro()
      this.openTags(false)
    } else this.openTags(this.tagPop.classList.contains('hidden'))
  }

  /** (L3·35) Abre o cierra el selector de etiqueta, alineado con el botón de Enfoque. */
  private openTags(open: boolean): void {
    this.tagPop.classList.toggle('hidden', !open)
    if (!open) return
    this.popUntil = Date.now() + 8000
    this.tagPop.style.left = `${this.pomoBtn.offsetLeft}px`
    for (const tag of FOCUS_TAGS) this.tagBtns[tag].classList.toggle('active', tag === this.world.settings.focusTag)
  }

  private startWith(tag: FocusTag): void {
    this.set({ focusTag: tag })
    this.world.startPomodoro(Date.now())
    this.openTags(false)
    this.update()
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    setText(this.funds, t('ui.hud.funds', { funds: formatNumber(w.funds), fpm: formatNumber(w.fundsPerMinute()) }))
    setText(this.streak, String(w.streak.state.current))
    const sh = w.streak.state.shields
    if (sh !== this.lastShields) {
      this.lastShields = sh
      this.shields.replaceChildren(...Array.from({ length: sh }, () => iconImg('shield', 'hud-shield')))
      this.streakBox.title = t('ui.hud.streakTip', { n: w.streak.state.current, s: sh, max: w.streak.shieldCap })
    }
    const rested = w.streak.state.restedLeft
    this.weekendChip.classList.toggle('hidden', !w.sundayGuard && rested <= 0)
    if (w.sundayGuard) setText(this.weekendChip, t('ui.hud.sunday'))
    else if (rested > 0) setText(this.weekendChip, t('ui.hud.rested', { m: Math.ceil(rested / 60) }))
    this.meetingBtn.classList.toggle('hidden', !w.settings.meeting)
    // El selector se cierra solo si no se elige nada (no debe quedar flotando sobre el escritorio).
    if (Date.now() > this.popUntil && !this.tagPop.matches(':hover')) this.tagPop.classList.add('hidden')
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
    const label = p.state === 'idle' ? t('ui.hud.focus') : `${p.state === 'focus' ? t(`focus.${w.settings.focusTag}`) : t('ui.hud.break')} ${formatClock(p.remaining(Date.now()))}`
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
    this.root.classList.toggle('resting', w.resting)
    this.peaceBtn.classList.toggle('active', w.settings.peaceful)
    // Trabajo de campo (siempre visible: la expedición sigue en segundo plano en el Modo Parque).
    const ex = w.expedition
    const sq = ex.squad
    let wave = waveText(w)
    if (w.focusLeft > 0) wave += ` · ${t('hud.focus', { m: Math.ceil(w.focusLeft / 60) })}`
    setText(this.waveText, wave)
    const station = ex.station
    if (station !== this.lastStation) {
      this.lastStation = station
      this.waveIcon.replaceChildren(iconImg(STATION_ICON[station]))
      this.waveChip.classList.toggle('apex', station === 'apex_milestone')
      this.waveChip.classList.toggle('boss', station === 'containment')
    }
    const hp = sq.hp / Math.max(1, sq.stats.maxHp)
    const en = sq.energy / COMBAT.energyMax
    this.hpBar.set(hp)
    this.enBar.set(en)
    this.hpBar.root.classList.toggle('low', hp < LOW_STAMINA)
    const tip = `${t(STATION_NAME[station])} · ${t('hud.bars', { hp: Math.round(Math.max(0, hp) * 100), en: Math.round(en * 100) })}`
    if (this.waveChip.title !== tip) this.waveChip.title = tip
    this.updateAlert()
    this.autoUlt.classList.toggle('active', ex.state.autoUltimate)
    this.autoLvl.classList.toggle('active', ex.state.autoAdvance)
  }
}
