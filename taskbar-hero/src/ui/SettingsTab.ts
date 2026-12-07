import { MusicSection } from './MusicSection'
import { isWeatherMode, WEATHER_MODE_LABEL, type WeatherMode } from '../game/world/WeatherSystem'
import { BACKGROUND, isSceneTime, SCENE_TIME_LABEL, type SceneTime } from '../game/world/BackgroundSystem'
import type { GameWorld } from '../game/GameWorld'
import { exportSteamItemDefsJson } from '../game/integrations/InventoryBridge'
import { h, setDisabled, setText, toggleClass } from './dom'

/** Descarga el JSON de itemdefs de Steam Inventory Service generado desde ItemCatalog. */
function exportItemDefs(): void {
  const json = exportSteamItemDefsJson()
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'taskbar-hero-itemdefs.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  void navigator.clipboard?.writeText(json).catch(() => undefined)
}
import type { SaveTransferResult, Tab, UiCallbacks } from './types'

export class SettingsTab implements Tab {
  readonly id = 'settings'
  readonly label = '⚙️'
  readonly el: HTMLElement
  private readonly volume: HTMLInputElement
  private readonly autoUlt: HTMLInputElement
  private readonly hitboxes: HTMLInputElement
  private readonly bgMode: HTMLSelectElement
  private readonly bgOpacity: HTMLInputElement
  private readonly bgOpacityLabel = h('span', { class: 'muted' })
  private readonly sceneTime: HTMLSelectElement
  private readonly weatherOn: HTMLInputElement
  private readonly music: MusicSection
  private readonly weatherMode: HTMLSelectElement
  private readonly volumeLabel = h('span', { class: 'muted' })
  private readonly muted: HTMLInputElement
  private readonly activity: HTMLInputElement
  private readonly login: HTMLInputElement
  private readonly reset: HTMLButtonElement
  private readonly afk: HTMLSelectElement
  private readonly workday: HTMLInputElement
  private readonly sunday: HTMLInputElement
  private confirmUntil = 0
  private importConfirmUntil = 0
  private readonly exportBtn: HTMLButtonElement
  private readonly importBtn: HTMLButtonElement
  private readonly saveStatus = h('span', { class: 'muted small' })
  private readonly channel: HTMLInputElement
  private readonly twitchBtn: HTMLButtonElement
  private readonly twitchStatus = h('span', { class: 'muted small twitch-status' })

  constructor(
    world: GameWorld,
    private readonly cb: UiCallbacks,
  ) {
    this.volume = h('input', {
      type: 'range',
      min: 0,
      max: 100,
      step: 1,
      oninput: () => cb.onSettingsChange({ volume: Number(this.volume.value) / 100 }),
      onchange: () => cb.playClick(),
    })
    this.muted = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ muted: this.muted.checked }) })
    this.activity = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ activityEnabled: this.activity.checked }),
    })
    this.login = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ openAtLogin: this.login.checked }) })
    this.workday = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ workdayMode: this.workday.checked }),
    })
    this.autoUlt = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ autoUltimate: this.autoUlt.checked }),
    })
    this.hitboxes = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ debugHitboxes: this.hitboxes.checked }),
    })
    this.bgMode = h(
      'select',
      { onchange: () => cb.onSettingsChange({ backgroundMode: this.bgMode.value === 'ground' ? 'ground' : 'full' }) },
      h('option', { value: 'full' }, 'Escenario Completo'),
      h('option', { value: 'ground' }, 'Solo Suelo / Transparente'),
    )
    this.bgOpacity = h('input', {
      type: 'range',
      min: Math.round(BACKGROUND.opacityMin * 100),
      max: 100,
      step: 1,
      oninput: () => cb.onSettingsChange({ backgroundOpacity: Number(this.bgOpacity.value) / 100 }),
    })
    this.sceneTime = h(
      'select',
      {
        onchange: () => {
          const v = this.sceneTime.value
          if (isSceneTime(v)) cb.onSettingsChange({ sceneTime: v })
        },
      },
      ...(Object.keys(SCENE_TIME_LABEL) as SceneTime[]).map((k) => h('option', { value: k }, SCENE_TIME_LABEL[k])),
    )
    this.music = new MusicSection(world, cb)
    this.weatherOn = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ weatherEnabled: this.weatherOn.checked }),
    })
    this.weatherMode = h(
      'select',
      {
        onchange: () => {
          const v = this.weatherMode.value
          if (isWeatherMode(v)) cb.onSettingsChange({ weatherMode: v })
        },
      },
      ...(Object.keys(WEATHER_MODE_LABEL) as WeatherMode[]).map((k) => h('option', { value: k }, WEATHER_MODE_LABEL[k])),
    )
    this.sunday = h('input', {
      type: 'checkbox',
      onchange: () => {
        world.setDebugSunday(this.sunday.checked)
        cb.playClick()
      },
    })
    this.afk = h(
      'select',
      { onchange: () => cb.onSettingsChange({ afkMinutes: Number(this.afk.value) }) },
      ...[1, 3, 5, 10, 15, 30].map((m) => h('option', { value: m }, `${m} min`)),
    )
    const debug = (label: string, action: () => void): HTMLButtonElement =>
      h('button', {
        class: 'small-btn',
        onclick: () => {
          action()
          cb.playClick()
        },
      }, label)
    this.channel = h('input', { type: 'text', placeholder: 'canal', maxlength: 25, spellcheck: false })
    this.twitchBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        const t = cb.twitch
        if (!t) return
        cb.playClick()
        const st = t.status().state
        if (st === 'connected' || st === 'connecting') {
          t.disconnect()
          return
        }
        const name = this.channel.value.trim().replace(/^#/, '').toLowerCase()
        if (!/^[a-z0-9_]{3,25}$/.test(name)) {
          setText(this.twitchStatus, 'Canal no válido')
          return
        }
        cb.onSettingsChange({ twitchChannel: name })
        t.connect(name)
      },
    })
    this.exportBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        cb.playClick()
        void cb.exportSave().then((r) => this.showSaveResult(r))
      },
    }, 'Exportar partida')
    this.importBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        cb.playClick()
        const now = performance.now()
        if (now >= this.importConfirmUntil) {
          // Primer clic: aviso. Segundo clic (en 4 s): abre el diálogo.
          this.importConfirmUntil = now + 4000
          this.refresh(world)
          return
        }
        this.importConfirmUntil = 0
        this.refresh(world)
        void cb.importSave().then((r) => this.showSaveResult(r))
      },
    })
    this.reset = h('button', {
      class: 'small-btn danger',
      onclick: () => {
        const now = performance.now()
        if (now < this.confirmUntil) {
          this.confirmUntil = 0
          cb.onResetGame()
        } else {
          this.confirmUntil = now + 3000
        }
        this.refresh(world)
      },
    })
    this.el = h(
      'div',
      { class: 'tab' },
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Volumen de Efectos ', this.volumeLabel), this.volume),
      h('label', { class: 'row' }, this.muted, h('span', { class: 'grow' }, 'Silenciar audio')),
      h('label', { class: 'row' }, this.activity, h('span', { class: 'grow' }, 'Interacción con teclado/ratón')),
      h('div', { class: 'muted small indent' }, 'Solo cuenta "hubo actividad" para cargar la Energía. Nunca qué teclas pulsas.'),
      h('div', { class: 'section' }, 'Música'),
      this.music.el,
      h('div', { class: 'section' }, 'Escenario'),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Modo de Fondo'), this.bgMode),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Opacidad del Escenario ', this.bgOpacityLabel), this.bgOpacity),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Hora del Escenario'), this.sceneTime),
      h('div', { class: 'muted small indent' }, 'Solo visual: la noche real sigue trayendo fantasmas y +30% botín.'),
      h('label', { class: 'row' }, this.weatherOn, h('span', { class: 'grow' }, 'Clima dinámico')),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Clima'), this.weatherMode),
      h('div', { class: 'section' }, 'Combate'),
      h('label', { class: 'row' }, this.autoUlt, h('span', { class: 'grow' }, 'Lanzar Ultimate automáticamente')),
      h('div', { class: 'muted small indent' }, 'Desactivado: pulsa [⚡ ULT] o haz clic en el héroe cuando la barra esté dorada.'),
      h('label', { class: 'row' }, this.login, h('span', { class: 'grow' }, 'Iniciar con Windows')),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, 'Descansar en el Bastión tras inactividad'), this.afk),
      h('div', { class: 'muted small' }, 'El descanso AFK necesita la interacción con teclado/ratón activada.'),
      h('label', { class: 'row' }, this.workday, h('span', { class: 'grow' }, 'Refugio de Fin de Semana en el Bastión')),
      h('div', { class: 'muted small indent' }, 'Modo Lunes–Viernes: no jugar sábado ni domingo no rompe tu racha ni gasta Escudos.'),
      h('div', { class: 'section' }, 'Twitch (solo lectura)'),
      h('div', { class: 'row' }, this.channel, this.twitchBtn, this.twitchStatus),
      h('div', { class: 'muted small' }, 'Chat: !atacar · !curar · !jefe (3 votos). Cooldown 30 s por espectador. Sin cuenta ni contraseña.'),
      h('div', { class: 'section' }, 'Partida'),
      h('div', { class: 'row wrap' }, this.exportBtn, this.importBtn),
      h('div', { class: 'indent' }, this.saveStatus),
      h('div', { class: 'muted small indent' }, 'Copia .json de tu progreso. Se guarda solo cada 10 s en tu carpeta de usuario (con 2 copias de seguridad).'),
      h('div', { class: 'section' }, 'Pruebas rápidas'),
      h('label', { class: 'row' }, this.hitboxes, h('span', { class: 'grow' }, 'Mostrar hitboxes y línea de suelo (Debug)')),
      h(
        'div',
        { class: 'row wrap' },
        debug('Test AFK (Descanso en el Bastión)', () => world.forceCamp()),
        debug('Goblin del Tesoro', () => world.triggerWorldEvent('goblin')),
        debug('Mercader', () => world.triggerWorldEvent('merchant')),
        debug('Ciclo día/noche', () => world.cycleDayNight()),
        debug('Rotar Contratos (Nuevo Día)', () => world.debugRotateQuests()),
        debug('Completar 1 Contrato (Test)', () => world.debugCompleteQuest()),
        debug('Desbloquear todas las Regiones (Test)', () => world.debugUnlockRegions()),
        debug('Saltar al Jefe de Expedición (Tramo 5/5)', () => world.debugJumpToBoss()),
        debug('Rotar Crisis del Día', () => world.debugRotateCrisis()),
        debug('Dar +50 Piedra de Reino y +2000 Oro', () => world.debugGiveBastion()),
        debug('Alternar Visita al Bastión (Test)', () => world.toggleBastionVisit()),
        debug('Completar Racha de Hoy (Test)', () => world.debugCompleteStreakDay()),
        debug('Simular +1 Día de Racha', () => world.debugAdvanceStreakDay()),
        debug('Cargar 100% Energía', () => world.debugChargeUltimate()),
        debug('Simular Drop Mítico', () => world.debugMythicDrop()),
        debug('Simular Drop Celestial', () => world.debugCelestialDrop()),
        debug('+50 Emblemas de Valor', () => world.debugGiveEmblems(50)),
        debug('Simular compra en el Mercado (Legendaria Nv.40)', () => world.debugBuyMarketItem()),
        debug('+1 Maestría (héroe actual)', () => world.debugMastery()),
        debug('+500 Madera/Trigo y +50 Piedra', () => world.debugGiveResources()),
        debug('Simular 10 Drops', () => world.debugTenDrops()),
        debug('Exportar Steam ItemDefs (JSON)', () => exportItemDefs()),
      ),
      h('label', { class: 'row' }, this.sunday, h('span', { class: 'grow' }, 'Simular Domingo (Paga Doble 2x)')),
      h('div', { class: 'row end' }, this.reset),
    )
  }

  refresh(world: GameWorld): void {
    const s = world.settings
    this.refreshTwitch(s.twitchChannel)
    // No pisar el slider mientras el usuario lo arrastra.
    if (document.activeElement !== this.volume) this.volume.value = String(Math.round(s.volume * 100))
    setText(this.volumeLabel, `${Math.round(s.volume * 100)}%`)
    this.muted.checked = s.muted
    this.activity.checked = s.activityEnabled
    this.login.checked = s.openAtLogin
    this.workday.checked = s.workdayMode
    this.music.refresh()
    this.autoUlt.checked = s.autoUltimate
    this.hitboxes.checked = s.debugHitboxes
    if (document.activeElement !== this.bgMode) this.bgMode.value = s.backgroundMode
    if (document.activeElement !== this.bgOpacity) this.bgOpacity.value = String(Math.round(s.backgroundOpacity * 100))
    setText(this.bgOpacityLabel, `${Math.round(s.backgroundOpacity * 100)}%`)
    setDisabled(this.bgOpacity, s.backgroundMode === 'ground')
    if (document.activeElement !== this.sceneTime) this.sceneTime.value = s.sceneTime
    this.weatherOn.checked = s.weatherEnabled
    if (document.activeElement !== this.weatherMode) this.weatherMode.value = s.weatherMode
    this.weatherMode.disabled = !s.weatherEnabled
    this.sunday.checked = world.sunday.debugForceSunday
    if (document.activeElement !== this.afk) this.afk.value = String(s.afkMinutes)
    const importing = performance.now() < this.importConfirmUntil
    setText(this.importBtn, importing ? 'Esto reemplazará tu partida actual. ¿Seguro?' : 'Importar partida')
    toggleClass(this.importBtn, 'danger', importing)
    const confirming = performance.now() < this.confirmUntil
    setText(this.reset, confirming ? '¿Seguro? Clic otra vez' : 'Reiniciar partida')
  }

  private showSaveResult(r: SaveTransferResult): void {
    const text: Record<SaveTransferResult, string> = {
      exported: 'Partida exportada',
      imported: 'Partida importada: cargando…',
      canceled: '',
      invalid: 'Ese archivo no es una partida válida de Taskbar Hero',
      error: 'No se pudo completar la operación',
    }
    setText(this.saveStatus, text[r])
    toggleClass(this.saveStatus, 'error', r === 'invalid' || r === 'error')
  }

  private refreshTwitch(saved: string): void {
    const t = this.cb.twitch
    if (!t) {
      setText(this.twitchStatus, 'Solo en la app de escritorio')
      setDisabled(this.twitchBtn, true)
      setText(this.twitchBtn, 'Conectar')
      return
    }
    const st = t.status()
    if (document.activeElement !== this.channel && !this.channel.value) this.channel.value = st.channel ?? saved
    const label: Record<string, string> = {
      connected: `Conectado a #${st.channel ?? ''}`,
      connecting: st.message ?? 'Conectando…',
      disconnected: 'Desconectado',
      error: st.message ? `Error: ${st.message}` : 'Error',
    }
    setText(this.twitchStatus, label[st.state] ?? '')
    toggleClass(this.twitchStatus, 'connected', st.state === 'connected')
    toggleClass(this.twitchStatus, 'error', st.state === 'error')
    setText(this.twitchBtn, st.state === 'connected' || st.state === 'connecting' ? 'Desconectar' : 'Conectar')
    setDisabled(this.twitchBtn, false)
  }
}
