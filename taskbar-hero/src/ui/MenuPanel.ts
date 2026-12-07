import { WEATHER_INFO, type WeatherKind } from '../game/world/WeatherSystem'
import type { GameWorld } from '../game/GameWorld'
import { formatNumber } from '../game/format'
import { flameTier } from '../game/progression/StreakSystem'
import { INTERACTIVE_ATTR } from '../input/ClickThroughController'
import { iconUrl, type IconId } from '../render/IconArt'
import { h, setText, toggleClass } from './dom'
import { EquipmentTab } from './EquipmentTab'
import { KingdomMapTab } from './KingdomMapTab'
import { KingdomTab } from './KingdomTab'
import { ProgressTab } from './ProgressTab'
import { SettingsTab } from './SettingsTab'
import type { Tab, UiCallbacks } from './types'
import { UpgradesTab } from './UpgradesTab'

const WEATHER_ICON: Readonly<Record<WeatherKind, IconId>> = { clear: 'sun', storm: 'storm', fog: 'fog', ash: 'ash', blizzard: 'snow' }

/** Icono pixel art 16x16 (se escala a 12 px con `image-rendering: pixelated`). */
function pixIcon(id: IconId): HTMLImageElement {
  return h('img', { class: 'pix-icon', src: iconUrl(id), alt: '' })
}

/** Span de texto del chip (el icono va aparte y no se toca al actualizar). */
function chipText(chip: HTMLElement): HTMLElement {
  return chip.querySelector('span') ?? chip
}

/**
 * Botón [▲ Menú] junto al mini HUD y panel desplegable hacia arriba con pestañas.
 * Botón y panel llevan `data-interactive`: el ClickThroughController los detecta y la ventana
 * captura el ratón solo mientras el cursor está sobre ellos.
 */
export class MenuPanel {
  private readonly button: HTMLButtonElement
  /** Barra junto al mini HUD: insignia ☀️ 2x, botón 🏰 (en el Bastión) y [Menú]. */
  private readonly hudBar: HTMLElement
  private readonly sundayBadge: HTMLElement
  private readonly streakBadge: HTMLElement
  private readonly ultButton: HTMLButtonElement
  private readonly weatherBadge: HTMLElement
  private readonly musicButton: HTMLButtonElement
  private musicSig = ''
  private weatherSig = ''
  private ultSig = ''
  private readonly xpStrip: HTMLElement
  private readonly xpFill: HTMLElement
  private hudSig = ''
  private readonly bastionButton: HTMLButtonElement
  private readonly mapTab: KingdomMapTab
  private readonly panel: HTMLElement
  private readonly tabs: Tab[]
  private readonly body: HTMLElement
  private readonly tabButtons = new Map<string, HTMLButtonElement>()
  private active: Tab
  private open = false
  private buttonLeft = -1

  constructor(
    root: HTMLElement,
    private readonly world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.mapTab = new KingdomMapTab(world, cb)
    this.tabs = [
      this.mapTab,
      new UpgradesTab(world, cb),
      new EquipmentTab(world, cb),
      new KingdomTab(world, cb),
      new ProgressTab(world, cb),
      new SettingsTab(world, cb),
    ]
    const first = this.tabs[0]
    if (!first) throw new Error('Sin pestañas')
    this.active = first

    const tabBar = h('div', { class: 'tabs' })
    const body = h('div', { class: 'body' })
    this.body = body
    for (const tab of this.tabs) {
      // Icono pixel art con contorno (estilo Dragón Carmesí) + texto sin emoji.
      const text = tab.label.replace(/^[^\p{L}\p{N}]+/u, '').trim()
      const btn = h('button', { onclick: () => this.select(tab), title: text || tab.id }, pixIcon(tab.id as IconId), text ? h('span', {}, text) : null)
      this.tabButtons.set(tab.id, btn)
      tabBar.append(btn)
      body.append(tab.el)
    }

    this.panel = h('div', { id: 'menu-panel', class: 'panel', [INTERACTIVE_ATTR]: true, hidden: true }, tabBar, body)
    this.button = h('button', { id: 'menu-button', [INTERACTIVE_ATTR]: true, onclick: () => this.toggle() }, pixIcon('menu'), h('span', {}, 'Menú'))
    this.sundayBadge = h(
      'span',
      {
        id: 'sunday-badge',
        class: 'hud-chip',
        [INTERACTIVE_ATTR]: true,
        'data-tip': 'Guardia Dominical activa: 2x Oro, XP y Piedra de Reino',
        hidden: true,
      },
      pixIcon('sun'),
      h('span', {}, '2x'),
    )
    this.bastionButton = h(
      'button',
      { class: 'hud-chip', [INTERACTIVE_ATTR]: true, title: 'Gestionar Bastión', hidden: true, onclick: () => this.openBastion() },
      pixIcon('castle'),
    )
    this.streakBadge = h('span', { id: 'streak-badge', class: 'hud-chip', [INTERACTIVE_ATTR]: true, 'data-tip': '' }, pixIcon('flame'), h('span', {}, '0d'))
    this.ultButton = h(
      'button',
      {
        id: 'ult-button',
        class: 'hud-chip',
        [INTERACTIVE_ATTR]: true,
        title: 'Habilidad Definitiva',
        onclick: () => {
          if (world.castUltimate()) cb.playClick()
        },
      },
      pixIcon('bolt'),
      h('span', {}, '0%'),
    )
    this.musicButton = h(
      'button',
      {
        id: 'music-button',
        class: 'hud-chip',
        [INTERACTIVE_ATTR]: true,
        title: 'Pausar / reanudar música',
        onclick: () => {
          world.music.toggle()
          this.musicSig = ''
          this.updateMusicButton(world)
        },
      },
      pixIcon('music'),
    )
    this.weatherBadge = h('span', { id: 'weather-badge', class: 'hud-chip', [INTERACTIVE_ATTR]: true, 'data-tip': '', hidden: true }, h('img', { class: 'pix-icon', alt: '' }), h('span', {}, ''))
    this.xpFill = h('div', { class: 'xp-fill' })
    // Barra de XP de 2 px bajo el mini HUD (zona de 5 px para el tooltip).
    this.xpStrip = h('div', { id: 'xp-strip', [INTERACTIVE_ATTR]: true, 'data-tip': '' }, this.xpFill)
    this.hudBar = h('div', { id: 'hud-bar' }, this.ultButton, this.musicButton, this.weatherBadge, this.streakBadge, this.sundayBadge, this.bastionButton, this.button)
    root.append(this.panel, this.hudBar, this.xpStrip)
    this.select(first)
  }

  get isOpen(): boolean {
    return this.open
  }

  /** Coloca el botón justo a la derecha del mini HUD (solo toca el DOM si cambia). */
  setButtonLeft(left: number): void {
    const rounded = Math.round(left)
    if (rounded === this.buttonLeft) return
    this.buttonLeft = rounded
    this.hudBar.style.left = `${rounded}px`
    this.xpStrip.style.width = `${Math.max(20, rounded - 7)}px`
  }

  /** Insignia dominical y botón del Bastión (se llama a 5 Hz). */
  updateHud(world: GameWorld): void {
    const sunday = world.sundayMults.isActive
    if (this.sundayBadge.hidden === sunday) this.sundayBadge.hidden = !sunday
    const inBastion = world.scene.inBastion
    if (this.bastionButton.hidden === inBastion) this.bastionButton.hidden = !inBastion
    this.updateUltButton(world)
    this.updateWeatherBadge(world)
    this.updateMusicButton(world)
    // Solo toca el DOM si algo visible cambió.
    const p = world.progress
    const need = world.xpToNext
    const st = world.streak
    const s = st.state
    const today = Math.round(st.todayProgress * 100)
    const sig = `${p.level}|${p.xp}|${s.currentStreak}|${st.completedToday}|${today}|${s.shields}`
    if (sig === this.hudSig) return
    this.hudSig = sig
    const ratio = Math.min(1, p.xp / Math.max(1, need))
    this.xpFill.style.width = `${(ratio * 100).toFixed(1)}%`
    this.xpStrip.dataset['tip'] = `XP: ${formatNumber(p.xp)} / ${formatNumber(need)} (${Math.floor(ratio * 100)}%)`
    setText(chipText(this.streakBadge), `${s.currentStreak}d`)
    this.streakBadge.className = `hud-chip flame-${flameTier(s.currentStreak)}${st.completedToday ? ' lit' : ''}`
    const bonus = Math.round(world.streakBonus * 100)
    this.streakBadge.dataset['tip'] = [
      st.completedToday ? 'Hoy: ✔ racha completada' : `Hoy: ${today}% (5 min activos o 15 enemigos)`,
      `Bono de constancia: +${bonus}% XP y Oro`,
      `Escudos: ${s.shields}`,
    ].join(' · ')
  }

  /** [🎵]: encendido mientras suena la música. */
  private updateMusicButton(world: GameWorld): void {
    const m = world.music
    const sig = `${m.playing}|${m.trackName}`
    if (sig === this.musicSig) return
    this.musicSig = sig
    this.musicButton.className = `hud-chip${m.playing ? ' on' : ''}`
    this.musicButton.title = m.playing ? `Pausar música · ${m.trackName}` : `Reanudar música · ${m.trackName}`
  }

  /** Indicador del clima (oculto si está desactivado). Tooltip de 1 línea con el bono activo. */
  private updateWeatherBadge(world: GameWorld): void {
    const w = world.weather
    const sig = `${w.enabled}|${w.kind}|${world.progress.classId}`
    if (sig === this.weatherSig) return
    this.weatherSig = sig
    this.weatherBadge.hidden = !w.enabled
    const info = WEATHER_INFO[w.kind]
    const img = this.weatherBadge.querySelector('img')
    if (img) img.src = iconUrl(WEATHER_ICON[w.kind])
    setText(chipText(this.weatherBadge), info.name)
    this.weatherBadge.style.color = info.color
    this.weatherBadge.dataset['tip'] = world.weatherLabel || info.name
  }

  /** [⚡ ULT]: % de carga; dorado al 100% (en modo manual invita a pulsarlo). */
  private updateUltButton(world: GameWorld): void {
    const u = world.ultimate
    const auto = world.settings.autoUltimate
    const pct = Math.floor(u.ratio * 100)
    const sig = `${pct}|${auto}|${u.casting}|${world.combat.enemyInRange}`
    if (sig === this.ultSig) return
    this.ultSig = sig
    setText(chipText(this.ultButton), u.ready ? 'ULT' : `${pct}%`)
    const manualReady = u.ready && !auto
    this.ultButton.className = `hud-chip${u.ready ? ' ready' : ''}${manualReady ? ' manual' : ''}`
    this.ultButton.disabled = !u.ready || u.casting || !world.combat.enemyInRange
    this.ultButton.title = u.ready
      ? auto
        ? 'Definitiva lista: se lanzará sola con un enemigo en rango'
        : 'Definitiva lista: pulsa aquí o haz clic en el héroe'
      : `Definitiva: ${pct}% (actividad, ataques y enemigos derrotados la cargan)`
  }

  /** Abre el panel en el Mapa con la gestión del Bastión. */
  openBastion(): void {
    this.select(this.mapTab)
    this.mapTab.showBastion()
    if (!this.open) this.show()
    // Con el panel oculto el navegador ignora scrollTop: se reinicia ya visible.
    this.body.scrollTop = 0
    this.cb.playClick()
  }

  /**
   * Punto dorado en el botón: hay un contrato o el Cofre del Gremio por reclamar, o actos de la
   * Crónica sin leer (estos marcan además la pestaña Progreso).
   */
  setAlert(claimable: boolean, unreadStory = 0): void {
    toggleClass(this.button, 'alert', claimable || unreadStory > 0)
    const progress = this.tabButtons.get('progress')
    if (progress) {
      toggleClass(progress, 'alert', unreadStory > 0)
      progress.title = unreadStory > 0 ? `${unreadStory} acto(s) de la Crónica por leer` : ''
    }
  }

  setVisible(visible: boolean): void {
    this.hudBar.hidden = !visible
    if (!visible) this.close()
  }

  toggle(): void {
    if (this.open) this.close()
    else this.show()
    this.cb.playClick()
  }

  show(): void {
    this.open = true
    this.panel.hidden = false
    setText(chipText(this.button), 'Cerrar')
    this.refresh()
  }

  close(): void {
    this.open = false
    this.panel.hidden = true
    setText(chipText(this.button), 'Menú')
  }

  private select(tab: Tab): void {
    if (this.active !== tab) this.body.scrollTop = 0
    this.active = tab
    for (const t of this.tabs) {
      t.el.hidden = t !== tab
      const btn = this.tabButtons.get(t.id)
      if (btn) toggleClass(btn, 'active', t === tab)
    }
    this.refresh()
  }

  /** Refresca solo la pestaña visible, y solo si el panel está abierto. */
  refresh(): void {
    if (this.open) this.active.refresh(this.world)
  }
}
