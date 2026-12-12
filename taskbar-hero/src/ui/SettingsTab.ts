import { ROAD_KINDS } from '../game/world/WorldEventSystem'
import { MusicSection } from './MusicSection'
import { isWeatherMode, WEATHER_MODE_LABEL, type WeatherMode } from '../game/world/WeatherSystem'
import { BACKGROUND, isSceneTime, SCENE_TIME_LABEL, type SceneTime } from '../game/world/BackgroundSystem'
import type { GameWorld } from '../game/GameWorld'
import { exportSteamItemDefsJson } from '../game/integrations/InventoryBridge'
import { getLocale, isLocale, LOCALE_INFO, LOCALES, t, type Locale } from '../i18n'
import { h, setDisabled, setText, toggleClass } from './dom'
import { bindPlaceholder, topt, tx } from './i18nDom'


/** Ajustes booleanos de la expansión AM que se muestran como casillas. */
type ExpToggleKey = 'autoRelic' | 'dimOnHover' | 'ambientOn' | 'banterOn'
const EXP_TOGGLES: ReadonlyArray<readonly [ExpToggleKey, TranslationKey]> = [
  ['autoRelic', 'settings.autoRelic'],
  ['dimOnHover', 'settings.dimOnHover'],
  ['banterOn', 'settings.banterOn'],
]
const AMBIENT_TOGGLE: readonly [ExpToggleKey, TranslationKey] = ['ambientOn', 'settings.ambientOn']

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
import type { TranslationKey } from '../i18n'

/** Botón de prueba: alterna Altar → Bardo → Caravana. */
let roadCycle = 0

export class SettingsTab implements Tab {
  readonly id = 'settings'
  readonly labelKey = 'ui.tab.settings' as const
  readonly el: HTMLElement
  private readonly volume: HTMLInputElement
  private readonly autoUlt: HTMLInputElement
  /** Casillas de la expansión AM (clave booleana de Settings → casilla). */
  private readonly expToggles: Array<[ExpToggleKey, HTMLInputElement]> = []
  private readonly impactFx: HTMLInputElement
  private readonly hitboxes: HTMLInputElement
  private readonly bgMode: HTMLSelectElement
  private readonly bgOpacity: HTMLInputElement
  private readonly bgOpacityLabel = h('span', { class: 'muted' })
  private readonly sceneTime: HTMLSelectElement
  private readonly weatherOn: HTMLInputElement
  private readonly music: MusicSection
  private readonly weatherMode: HTMLSelectElement
  private readonly volumeLabel = h('span', { class: 'muted' })
  private readonly ambientVolume: HTMLInputElement
  private readonly ambientLabel = h('span', { class: 'muted' })
  private readonly muted: HTMLInputElement
  private readonly activity: HTMLInputElement
  private readonly login: HTMLInputElement
  private readonly reset: HTMLButtonElement
  private readonly language: HTMLSelectElement
  private readonly afk: HTMLSelectElement
  private readonly workday: HTMLInputElement
  private readonly sunday: HTMLInputElement
  private confirmUntil = 0
  private importConfirmUntil = 0
  private readonly exportBtn: HTMLButtonElement
  private readonly importBtn: HTMLButtonElement
  private readonly saveStatus = h('span', { class: 'muted small' })
  private readonly steamState = h('span', { class: 'small' })
  private readonly cloudState = h('span', { class: 'small' })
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
    this.ambientVolume = h('input', {
      type: 'range',
      min: 0,
      max: 100,
      step: 1,
      oninput: () => cb.onSettingsChange({ ambientVolume: Number(this.ambientVolume.value) / 100 }),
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
    this.impactFx = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ impactFxEnabled: this.impactFx.checked }),
    })
    this.hitboxes = h('input', {
      type: 'checkbox',
      onchange: () => cb.onSettingsChange({ debugHitboxes: this.hitboxes.checked }),
    })
    this.bgMode = h(
      'select',
      { onchange: () => cb.onSettingsChange({ backgroundMode: this.bgMode.value === 'ground' ? 'ground' : 'full' }) },
      topt('full', 'settings.bgMode.full'),
      topt('ground', 'settings.bgMode.ground'),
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
      ...(Object.keys(SCENE_TIME_LABEL) as SceneTime[]).map((k) => topt(k, `settings.sceneTime.${k}`)),
    )
    this.music = new MusicSection(world, cb)
    // Los nombres de idioma van siempre en su propio idioma; la lista sale de LOCALE_INFO.
    this.language = h(
      'select',
      {
        onchange: () => {
          const v = this.language.value
          if (isLocale(v)) cb.onSettingsChange({ locale: v satisfies Locale })
          cb.playClick()
        },
      },
      ...LOCALES.map((l) => h('option', { value: l }, LOCALE_INFO[l].native)),
    )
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
      ...(Object.keys(WEATHER_MODE_LABEL) as WeatherMode[]).map((k) => topt(k, `settings.weatherMode.${k}`)),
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
      ...[1, 3, 5, 10, 15, 30].map((m) => h('option', { value: m }, t('settings.afkMinutes', { min: m }))),
    )
    const debug = (label: TranslationKey, action: () => void): HTMLButtonElement =>
      h('button', {
        class: 'small-btn',
        onclick: () => {
          action()
          cb.playClick()
        },
      }, tx(label))
    this.channel = bindPlaceholder(h('input', { type: 'text', maxlength: 25, spellcheck: false }), 'settings.twitch.placeholder')
    this.twitchBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        const tw = cb.twitch
        if (!tw) return
        cb.playClick()
        const st = tw.status().state
        if (st === 'connected' || st === 'connecting') {
          tw.disconnect()
          return
        }
        const name = this.channel.value.trim().replace(/^#/, '').toLowerCase()
        if (!/^[a-z0-9_]{3,25}$/.test(name)) {
          setText(this.twitchStatus, t('settings.twitch.invalid'))
          return
        }
        cb.onSettingsChange({ twitchChannel: name })
        tw.connect(name)
      },
    })
    this.exportBtn = h('button', {
      class: 'small-btn',
      onclick: () => {
        cb.playClick()
        void cb.exportSave().then((r) => this.showSaveResult(r))
      },
    }, tx('settings.save.export'))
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
      h('div', { class: 'section' }, tx('settings.section.language')),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.language')), this.language),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.sfxVolume'), ' ', this.volumeLabel), this.volume),
      (() => {
        const [key, label] = AMBIENT_TOGGLE
        const box = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ [key]: box.checked }) })
        this.expToggles.push([key, box])
        return h('label', { class: 'row' }, box, h('span', { class: 'grow' }, tx(label)))
      })(),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.ambientVolume'), ' ', this.ambientLabel), this.ambientVolume),
      h('label', { class: 'row' }, this.muted, h('span', { class: 'grow' }, tx('settings.mute'))),
      h('label', { class: 'row' }, this.activity, h('span', { class: 'grow' }, tx('settings.activity'))),
      h('div', { class: 'muted small indent' }, tx('settings.activityHint')),
      h('div', { class: 'section' }, tx('settings.section.music')),
      this.music.el,
      h('div', { class: 'section' }, tx('settings.section.scene')),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.bgMode')), this.bgMode),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.bgOpacity'), ' ', this.bgOpacityLabel), this.bgOpacity),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.sceneTime')), this.sceneTime),
      h('div', { class: 'muted small indent' }, tx('settings.sceneTimeHint')),
      h('label', { class: 'row' }, this.weatherOn, h('span', { class: 'grow' }, tx('settings.weatherOn'))),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.weatherMode')), this.weatherMode),
      h('div', { class: 'section' }, tx('settings.section.combat')),
      h('label', { class: 'row' }, this.autoUlt, h('span', { class: 'grow' }, tx('settings.autoUlt'))),
      ...EXP_TOGGLES.map(([key, label]) => {
        const box = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ [key]: box.checked }) })
        this.expToggles.push([key, box])
        return h('label', { class: 'row' }, box, h('span', { class: 'grow' }, tx(label)))
      }),
      h('div', { class: 'muted small indent' }, tx('settings.autoUltHint')),
      h('label', { class: 'row' }, this.impactFx, h('span', { class: 'grow' }, tx('settings.impactFx'))),
      h('div', { class: 'muted small indent' }, tx('settings.impactFxHint')),
      h('label', { class: 'row' }, this.login, h('span', { class: 'grow' }, tx('settings.openAtLogin'))),
      h('label', { class: 'row' }, h('span', { class: 'grow' }, tx('settings.afk')), this.afk),
      h('div', { class: 'muted small' }, tx('settings.afkHint')),
      h('label', { class: 'row' }, this.workday, h('span', { class: 'grow' }, tx('settings.workday'))),
      h('div', { class: 'muted small indent' }, tx('settings.workdayHint')),
      h('div', { class: 'section' }, tx('settings.section.twitch')),
      h('div', { class: 'row' }, this.channel, this.twitchBtn, this.twitchStatus),
      h('div', { class: 'muted small' }, tx('settings.twitch.hint')),
      h('div', { class: 'section' }, tx('settings.section.save')),
      h('div', { class: 'row wrap' }, this.exportBtn, this.importBtn),
      h('div', { class: 'indent' }, this.saveStatus),
      h('div', { class: 'muted small indent' }, tx('settings.save.hint')),
      h('div', { class: 'section' }, tx('settings.section.steam')),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, tx('settings.steam.label')), this.steamState),
      h('div', { class: 'row' }, h('span', { class: 'muted small' }, tx('settings.steam.cloudLabel')), this.cloudState),
      h('div', { class: 'section' }, tx('settings.section.debug')),
      h('label', { class: 'row' }, this.hitboxes, h('span', { class: 'grow' }, tx('settings.debug.hitboxes'))),
      h(
        'div',
        { class: 'row wrap' },
        debug('settings.debug.afk', () => world.forceCamp()),
        debug('settings.debug.goblin', () => world.triggerWorldEvent('goblin')),
        debug('settings.debug.merchant', () => world.triggerWorldEvent('merchant')),
        debug('settings.debug.road', () => world.triggerRoadEvent(ROAD_KINDS[(roadCycle++) % ROAD_KINDS.length] ?? 'altar')),
        debug('settings.debug.dayNight', () => world.cycleDayNight()),
        debug('settings.debug.rotateQuests', () => world.debugRotateQuests()),
        debug('settings.debug.completeQuest', () => world.debugCompleteQuest()),
        debug('settings.debug.unlockRegions', () => world.debugUnlockRegions()),
        debug('settings.debug.jumpBoss', () => world.debugJumpToBoss()),
        debug('settings.debug.rotateCrisis', () => world.debugRotateCrisis()),
        debug('settings.debug.giveBastion', () => world.debugGiveBastion()),
        debug('settings.debug.bastionVisit', () => world.toggleBastionVisit()),
        debug('settings.debug.completeStreak', () => world.debugCompleteStreakDay()),
        debug('settings.debug.advanceStreak', () => world.debugAdvanceStreakDay()),
        debug('settings.debug.chargeUlt', () => world.debugChargeUltimate()),
        debug('settings.debug.mythic', () => world.debugMythicDrop()),
        debug('settings.debug.celestial', () => world.debugCelestialDrop()),
        debug('settings.debug.emblems', () => world.debugGiveEmblems(50)),
        debug('settings.debug.market', () => world.debugBuyMarketItem()),
        debug('settings.debug.mastery', () => world.debugMastery()),
        debug('settings.debug.resources', () => world.debugGiveResources()),
        debug('settings.debug.tenDrops', () => world.debugTenDrops()),
        debug('settings.debug.banter', () => world.forceBanter()),
        debug('settings.debug.itemDefs', () => exportItemDefs()),
      ),
      h('label', { class: 'row' }, this.sunday, h('span', { class: 'grow' }, tx('settings.debug.sunday'))),
      h('div', { class: 'row end' }, this.reset),
    )
  }

  private refreshSteam(): void {
    const st = this.cb.steamStatus()
    const name = st.personaName
    setText(this.steamState, st.available ? (name ? t('settings.steam.connectedAs', { name }) : t('settings.steam.connected')) : t('settings.steam.offline'))
    toggleClass(this.steamState, 'ok', st.available)
    setText(this.cloudState, st.cloudEnabled ? t('settings.steam.cloudOn') : t('settings.steam.cloudOff'))
    toggleClass(this.cloudState, 'ok', st.cloudEnabled)
  }

  refresh(world: GameWorld): void {
    const s = world.settings
    this.refreshTwitch(s.twitchChannel)
    this.refreshSteam()
    // No pisar el slider mientras el usuario lo arrastra.
    if (document.activeElement !== this.volume) this.volume.value = String(Math.round(s.volume * 100))
    setText(this.volumeLabel, `${Math.round(s.volume * 100)}%`)
    if (document.activeElement !== this.ambientVolume) this.ambientVolume.value = String(Math.round(s.ambientVolume * 100))
    setText(this.ambientLabel, `${Math.round(s.ambientVolume * 100)}%`)
    this.muted.checked = s.muted
    this.activity.checked = s.activityEnabled
    this.login.checked = s.openAtLogin
    this.workday.checked = s.workdayMode
    this.music.refresh()
    this.autoUlt.checked = s.autoUltimate
    for (const [key, box] of this.expToggles) if (box.checked !== s[key]) box.checked = s[key]
    this.impactFx.checked = s.impactFxEnabled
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
    setText(this.importBtn, importing ? t('settings.save.importConfirm') : t('settings.save.import'))
    toggleClass(this.importBtn, 'danger', importing)
    const confirming = performance.now() < this.confirmUntil
    setText(this.reset, confirming ? t('settings.resetConfirm') : t('settings.reset'))
    if (document.activeElement !== this.language) this.language.value = getLocale()
    // Los minutos de AFK llevan texto interpolado: se rehacen al cambiar de idioma.
    for (const o of this.afk.options) setText(o, t('settings.afkMinutes', { min: Number(o.value) }))
  }

  private showSaveResult(r: SaveTransferResult): void {
    const key: Record<Exclude<SaveTransferResult, 'canceled'>, TranslationKey> = {
      exported: 'settings.save.exported',
      imported: 'settings.save.imported',
      invalid: 'settings.save.invalid',
      error: 'settings.save.error',
    }
    setText(this.saveStatus, r === 'canceled' ? '' : t(key[r]))
    toggleClass(this.saveStatus, 'error', r === 'invalid' || r === 'error')
  }

  private refreshTwitch(saved: string): void {
    const tw = this.cb.twitch
    if (!tw) {
      setText(this.twitchStatus, t('settings.twitch.desktopOnly'))
      setDisabled(this.twitchBtn, true)
      setText(this.twitchBtn, t('settings.twitch.connect'))
      return
    }
    const st = tw.status()
    if (document.activeElement !== this.channel && !this.channel.value) this.channel.value = st.channel ?? saved
    const label: Record<string, string> = {
      connected: t('settings.twitch.connected', { channel: st.channel ?? '' }),
      connecting: st.message ?? t('settings.twitch.connecting'),
      disconnected: t('settings.twitch.disconnected'),
      error: st.message ? t('settings.twitch.errorDetail', { message: st.message }) : t('settings.twitch.error'),
    }
    setText(this.twitchStatus, label[st.state] ?? '')
    toggleClass(this.twitchStatus, 'connected', st.state === 'connected')
    toggleClass(this.twitchStatus, 'error', st.state === 'error')
    setText(this.twitchBtn, st.state === 'connected' || st.state === 'connecting' ? t('settings.twitch.disconnect') : t('settings.twitch.connect'))
    setDisabled(this.twitchBtn, false)
  }
}
