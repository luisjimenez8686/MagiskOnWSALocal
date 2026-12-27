import { formatClock, formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { specialistName } from '../game/SpecialistSystem'
import { t } from '../i18n'
import { SPECIES } from '../game/speciesCatalog'
import { iconImg, type IconId } from '../render/IconArt'
import { COMBAT, ONBOARDING } from '../game/config'
import type { StationKind } from '../game/ExpeditionSystem'
import { HUD_ACTIONS, shownQuick, type HudAction } from '../game/HudQuick'
import { DEFAULT_SETTINGS, isCalm, pomodoroPlan, type Settings } from '../game/Settings'
import { FOCUS_TAGS, type FocusTag } from '../game/wellbeing/FocusLog'
import { FOCUS_TAG_COLOR } from './focusChart'
import { waveShort, waveText } from './challengesPane'
import { bar, button, el, newDot, setText, tip } from './dom'
import { PAIR_NAME, STALK_ICON, STALK_NAME, STATION_ICON, STATION_NAME } from './stations'

/** Por debajo de esta parte del Aguante, su barra avisa. */
const LOW_STAMINA = 0.3
/** Grados de aprieto cuando la barra no cabe: primero los accesos se quedan en su icono; luego sobran las barritas. */
const TIGHT_MAX = 2
/** En una ventana pequeña comparte la fila con la barra de recorrido y aún se recoge más: racha y nivel; luego, los fondos. */
const TIGHT_SNUG = 4
/** Cada cuántas pasadas (4 Hz) se prueba a volver a desplegarla. */
const RELAX_EVERY = 16

/** Lo que la barra pide a main.ts. */
export interface HudHost {
  tablet(): void
  photo(): void
  set(patch: Partial<Settings>): void
}

/** Un acceso rápido: qué enseña ahora y qué hace. */
interface QuickNow { icon: IconId; label: string; lead?: string; tip: string; on: boolean }

/**
 * Barra compacta sobre el borde superior de la franja (zona de cielo): Tableta, fondos, racha, los dos accesos rápidos
 * que elige el jugador (L4·84) y el trabajo de campo. Lo demás solo aparece cuando hace falta: descanso, fin de semana,
 * flujo, la salida de la reunión, un Pomodoro en marcha o una emergencia. Cada botón lleva `data-interactive`.
 */
export class Hud {
  readonly root: HTMLDivElement
  private readonly funds: HTMLSpanElement
  private readonly rate: HTMLSpanElement
  private readonly streak: HTMLSpanElement
  private readonly tabletBtn: HTMLButtonElement
  private readonly news: (on: boolean) => void
  /** Accesos: los siete existen siempre y se ven los elegidos (y los que están en marcha). */
  private readonly quick = el('span', 'hud-quick')
  private readonly quickBtns = new Map<HudAction, { b: HTMLButtonElement; lead: HTMLSpanElement; label: HTMLSpanElement; key: string }>()
  private quickShown = ''
  // Trabajo de campo: estación, nivel · etapa, Aguante y Energía del equipo.
  private readonly waveChip: HTMLSpanElement
  private readonly waveIcon: HTMLSpanElement
  private readonly waveText: HTMLSpanElement
  private readonly waveMini: HTMLSpanElement
  private readonly hpBar = bar('var(--hud-stamina)')
  private readonly enBar = bar('var(--hud-energy)')
  private lastStation: StationKind | null = null
  private lastStalk = false
  /** Emergencia en el Parque sin nadie mirando: un clic y allí. */
  private readonly alertBtn: HTMLButtonElement
  private alertFor = ''
  /** (F6·48) Chip de flujo. */
  private readonly flowChip: HTMLSpanElement
  /** Sin nadie delante: el equipo está en la base y todo queda en pausa. */
  private readonly restChip: HTMLSpanElement
  /** (L3·36) Escudos de racha y (L3·33) bono del fin de semana. */
  private readonly streakBox: HTMLSpanElement
  private readonly shields: HTMLSpanElement
  private lastShields = -1
  private readonly weekendChip: HTMLSpanElement
  /** (L3·35) Selector de etiqueta que se abre al iniciar un Pomodoro. */
  private readonly tagPop: HTMLDivElement
  private readonly tagTitle: HTMLDivElement
  private readonly tagBtns: Record<FocusTag, HTMLButtonElement>
  private popUntil = 0
  /** Lo que se ha recogido para caber en la ventana. */
  private tight = 0
  private relax = 0
  /** Px de la fila que ocupa la barra de recorrido en una ventana pequeña (0 = cada una en la suya). */
  reserve = 0
  private edge = 0

  constructor(parent: HTMLElement, private readonly world: GameWorld, private readonly host: HudHost) {
    this.root = el('div', 'hud')
    this.tabletBtn = button('', () => host.tablet(), 'tablet', 'hud-btn hud-tablet')
    this.news = newDot(this.tabletBtn)
    const fundsBox = el('span', 'hud-chip hud-funds')
    this.funds = el('span')
    this.rate = el('span', 'hud-rate')
    fundsBox.append(iconImg('funds'), this.funds, this.rate)
    this.streakBox = el('span', 'hud-chip hud-streak')
    this.streak = el('span')
    this.shields = el('span', 'hud-shields')
    this.streakBox.append(iconImg('flame'), this.streak, this.shields)
    this.weekendChip = el('span', 'hud-chip hud-weekend hidden')
    this.flowChip = el('span', 'hud-chip hud-flow hidden')
    this.restChip = el('span', 'hud-chip hud-rest')
    this.waveChip = el('span', 'hud-chip hud-combat')
    this.waveIcon = el('span', 'hud-station')
    this.waveText = el('span', 'hud-wave')
    this.waveMini = el('span', 'hud-wave-mini')
    const bars = el('span', 'hud-bars')
    this.hpBar.root.classList.add('hud-bar')
    this.enBar.root.classList.add('hud-bar')
    bars.append(this.hpBar.root, this.enBar.root)
    this.waveChip.append(this.waveIcon, this.waveText, this.waveMini, bars)
    // Cuelga de los accesos rápidos: se ve en cualquier ancho y no mueve de sitio a los demás.
    this.alertBtn = button('', () => world.goToEmergency(), 'alert', 'hud-btn hud-alert hidden')
    for (const a of HUD_ACTIONS) {
      const b = button('', () => this.run(a), undefined, 'hud-btn')
      b.dataset['act'] = a
      this.quickBtns.set(a, { b, lead: el('span', 'hud-lead'), label: el('span', 'hud-label'), key: '' })
    }
    this.quick.append(this.alertBtn)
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
    this.root.append(this.tabletBtn, fundsBox, this.streakBox, this.restChip, this.weekendChip, this.quick, this.flowChip, this.waveChip, this.tagPop)
    parent.append(this.root)
    this.relabel()
  }

  /** Borde derecho en px de pantalla. */
  get right(): number {
    return this.edge
  }

  setTabletOpen(open: boolean): void {
    this.tabletBtn.classList.toggle('active', open)
  }

  /** Cierra el selector de etiqueta (tecla Escape). false = no estaba abierto. */
  dismiss(): boolean {
    const open = !this.tagPop.classList.contains('hidden')
    this.openTags(false)
    return open
  }

  /** Textos fijos (cambio de idioma). */
  relabel(): void {
    for (const q of this.quickBtns.values()) q.key = ''
    this.lastShields = -1
    this.lastStation = null
    this.alertFor = ''
    this.tagTitle.textContent = t('ui.hud.pickTag')
    for (const tag of FOCUS_TAGS) {
      const dot = el('span', 'tb-dot')
      dot.style.background = FOCUS_TAG_COLOR[tag]
      this.tagBtns[tag].replaceChildren(dot, document.createTextNode(t(`focus.${tag}`)))
    }
    this.flowChip.textContent = t('hud.flow')
    tip(this.flowChip, t('hud.flowTip'))
    this.restChip.replaceChildren(iconImg('moon'), document.createTextNode(t('ui.hud.resting')))
    tip(this.restChip, t('ui.hud.restingTip'))
    this.update()
  }

  // ---------------------------------------------------------------- (L4·84) accesos rápidos

  private quickNow(a: HudAction): QuickNow {
    const w = this.world
    const s = w.settings
    switch (a) {
      case 'mode': {
        // El botón muestra el modo al que se va.
        const toPark = w.mode === 'expedition'
        return { icon: toPark ? 'park' : 'expedition', label: t(toPark ? 'mode.park' : 'mode.expedition'), tip: t('ui.hud.mode'), on: false }
      }
      case 'leader': return { icon: 'rotate', label: specialistName(w.team.leader), tip: t('ui.hud.rotate'), on: false }
      case 'pomodoro': {
        const p = w.pomodoro
        if (p.state === 'idle') return { icon: 'timer', label: t('ui.hud.focus'), tip: t('ui.hud.focusStart', { m: Math.round(pomodoroPlan(s)[0] / 60) }), on: false }
        return { icon: 'timer', lead: p.state === 'focus' ? t(`focus.${s.focusTag}`) : t('ui.hud.break'), label: formatClock(p.remaining(Date.now())), tip: t('ui.hud.focusCancel'), on: true }
      }
      // (F6·45) Diorama ⇄ Foco: enseña la vista a la que se cambia.
      case 'focus': return { icon: 'frame', label: t(s.viewMode === 'focus' ? 'hud.toDiorama' : 'hud.toFocus'), tip: t('hud.viewTip'), on: s.viewMode === 'focus' }
      case 'peaceful': return { icon: 'peace', label: t('ui.hud.peaceful'), tip: t('ui.set.peaceful'), on: s.peaceful }
      case 'meeting': return { icon: 'briefcase', label: t('ui.hud.meeting'), tip: t(s.meeting ? 'ui.hud.meetingExit' : 'ui.hud.meetingEnter'), on: s.meeting }
      // (L5·9) Todo el sonido al 20 %, sin silenciarlo.
      case 'duck': return { icon: 'sound', label: t('ui.hud.duck'), tip: t(s.ducked ? 'ui.hud.duckOff' : 'ui.hud.duckTip'), on: s.ducked }
      case 'photo': return { icon: 'camera', label: t('ui.hud.photo'), tip: t('ui.hud.photoTip'), on: false }
    }
  }

  private run(a: HudAction): void {
    const w = this.world
    const s = w.settings
    switch (a) {
      case 'mode': w.toggleMode(); break
      case 'leader': w.rotateLeader(); break
      case 'pomodoro': this.togglePomodoro(); break
      case 'focus': this.host.set({ viewMode: s.viewMode === 'focus' ? 'diorama' : 'focus' }); break
      case 'peaceful': this.host.set({ peaceful: !s.peaceful }); break
      case 'meeting': this.host.set({ meeting: !s.meeting }); break
      case 'duck': this.host.set({ ducked: !s.ducked }); break
      case 'photo': this.host.photo(); break
    }
    this.updateQuick()
  }

  /** Los dos elegidos y, si no están entre ellos, el Pomodoro en marcha la salida de la reunión y la vuelta del sonido atenuado. */
  private updateQuick(): void {
    const w = this.world
    const list: HudAction[] = [...shownQuick(w.settings.hudQuick, w.routine.state.onboard < ONBOARDING.steps, DEFAULT_SETTINGS.hudQuick)]
    if (w.pomodoro.state !== 'idle' && !list.includes('pomodoro')) list.push('pomodoro')
    if (w.settings.meeting && !list.includes('meeting')) list.push('meeting')
    if (w.settings.ducked && !w.settings.meeting && !list.includes('duck')) list.push('duck')
    const shown = list.join()
    if (shown !== this.quickShown) {
      this.quickShown = shown
      this.quick.replaceChildren(...list.map((a) => this.quickBtns.get(a)?.b ?? ''), this.alertBtn)
    }
    for (const a of list) {
      const q = this.quickBtns.get(a)
      if (!q) continue
      const n = this.quickNow(a)
      const key = `${n.icon}|${n.on}`
      if (key !== q.key) {
        q.key = key
        q.b.replaceChildren(iconImg(n.icon), q.lead, q.label)
        q.b.classList.toggle('active', n.on)
      }
      setText(q.lead, n.lead ?? '')
      setText(q.label, n.label)
      // Recogida en su icono, la ayuda también dice qué es.
      tip(q.b, this.tight > 0 && !n.on ? `${n.label} · ${n.tip}` : n.tip)
    }
  }

  /** Un animal fuera de su recinto y nadie mirando: la píldora late hasta que se va a verlo o vuelve a casa. */
  private updateAlert(): void {
    const w = this.world
    // Con un animal encima, lo del Parque espera: ahí van los dos botones.
    const away = w.emergencyAway && !w.choosing
    this.alertBtn.classList.toggle('hidden', !away)
    const id = w.emergency.escaped
    if (!away || id === null || id === this.alertFor) return
    this.alertFor = id
    this.alertBtn.replaceChildren(iconImg('alert'), document.createTextNode(t('hud.alert')))
    tip(this.alertBtn, t('hud.alertTip', { name: w.park.nickname(id) ?? SPECIES[id].name }))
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
    const at = this.quickBtns.get('pomodoro')?.b
    const x = at ? at.offsetLeft + this.quick.offsetLeft : 0
    // En una ventana pequeña no se sale por la derecha.
    this.tagPop.style.left = `${Math.max(0, Math.min(x, window.innerWidth / this.world.settings.uiScale - this.tagPop.offsetWidth - 14))}px`
    for (const tag of FOCUS_TAGS) this.tagBtns[tag].classList.toggle('active', tag === this.world.settings.focusTag)
  }

  private startWith(tag: FocusTag): void {
    this.host.set({ focusTag: tag })
    this.world.startPomodoro(Date.now())
    this.openTags(false)
    this.update()
  }

  // ---------------------------------------------------------------- encajar en la ventana

  private contentRight(): number {
    let right = 0
    for (let c = this.root.firstElementChild; c; c = c.nextElementSibling) if (c !== this.tagPop) right = Math.max(right, c.getBoundingClientRect().right)
    return right
  }

  private setTight(level: number): void {
    this.tight = level
    for (let k = 1; k <= TIGHT_SNUG; k++) this.root.classList.toggle(`tight-${k}`, level >= k)
  }

  /** Si no cabe, se recoge un grado cada vez; de cuando en cuando prueba a desplegarse otra vez. */
  private fit(): void {
    const room = window.innerWidth - 4 - this.reserve
    const max = this.reserve > 0 ? TIGHT_SNUG : TIGHT_MAX
    if (this.tight > max) this.setTight(max)
    this.edge = this.contentRight()
    if (this.edge <= room && this.tight > 0 && ++this.relax >= RELAX_EVERY) {
      this.relax = 0
      this.setTight(this.tight - 1)
      this.edge = this.contentRight()
    }
    while (this.edge > room && this.tight < max) {
      this.setTight(this.tight + 1)
      this.edge = this.contentRight()
    }
  }

  /** 4 Hz. */
  update(): void {
    const w = this.world
    setText(this.funds, formatNumber(w.funds))
    setText(this.rate, t('ui.hud.rate', { fpm: formatNumber(w.fundsPerMinute()) }))
    setText(this.streak, String(w.streak.state.current))
    const sh = w.streak.state.shields
    if (sh !== this.lastShields) {
      this.lastShields = sh
      this.shields.replaceChildren(...Array.from({ length: sh }, () => iconImg('shield', 'hud-shield')))
    }
    tip(this.streakBox, t('ui.hud.streakTip', { n: w.streak.state.current, s: sh, max: w.streak.shieldCap }))
    const rested = w.streak.state.restedLeft
    this.weekendChip.classList.toggle('hidden', !w.sundayGuard && rested <= 0)
    if (w.sundayGuard) setText(this.weekendChip, t('ui.hud.sunday'))
    else if (rested > 0) setText(this.weekendChip, t('ui.hud.rested', { m: Math.ceil(rested / 60) }))
    // El selector se cierra solo si no se elige nada (no debe quedar flotando sobre el escritorio).
    if (Date.now() > this.popUntil && !this.tagPop.matches(':hover')) this.tagPop.classList.add('hidden')
    // (L4·89) Algo nuevo en la Tableta: un punto, y ni eso con el Diorama Pacífico o en una reunión.
    const news = !isCalm(w.settings) && (w.novelty.map || w.novelty.lab || w.novelty.contracts)
    this.news(news)
    tip(this.tabletBtn, news ? `${t('ui.tablet.title')} · ${t('ui.tab.new')}` : t('ui.tablet.title'))
    this.updateQuick()
    this.root.classList.toggle('focus', w.settings.viewMode === 'focus')
    this.flowChip.classList.toggle('hidden', !w.flowActive)
    this.root.classList.toggle('resting', w.resting)
    // Trabajo de campo (siempre visible: la expedición sigue en segundo plano en el Modo Parque).
    const ex = w.expedition
    const sq = ex.squad
    let wave = waveText(w)
    if (w.focusLeft > 0) wave += ` · ${t('hud.focus', { m: Math.ceil(w.focusLeft / 60) })}`
    setText(this.waveText, wave)
    setText(this.waveMini, waveShort(w))
    const station = ex.station
    const stalking = ex.stalk.on && !ex.raid
    if (station !== this.lastStation || stalking !== this.lastStalk) {
      this.lastStation = station
      this.lastStalk = stalking
      this.waveIcon.replaceChildren(iconImg(stalking ? STALK_ICON : STATION_ICON[station]))
      this.waveChip.classList.toggle('apex', station === 'apex_milestone')
      this.waveChip.classList.toggle('boss', station === 'containment')
    }
    const hp = sq.hp / Math.max(1, sq.stats.maxHp)
    const en = sq.energy / COMBAT.energyMax
    this.hpBar.set(hp)
    this.enBar.set(en)
    this.hpBar.root.classList.toggle('low', hp < LOW_STAMINA)
    tip(this.waveChip, `${t(stalking ? STALK_NAME : ex.pair.on && station === 'rescue' ? PAIR_NAME : STATION_NAME[station])} · ${t('hud.bars', { hp: Math.round(Math.max(0, hp) * 100), en: Math.round(en * 100) })}`)
    this.updateAlert()
    this.fit()
  }
}
