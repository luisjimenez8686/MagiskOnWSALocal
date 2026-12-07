import type { GameWorld } from '../game/GameWorld'
import { getLocale, t } from '../i18n'
import { h, setDisabled, setText } from './dom'
import { bindTitle, topt, tx } from './i18nDom'
import type { UiCallbacks } from './types'

/**
 * Reproductor compacto de estética medieval (≤ 70 px): pista actual, ⏮ ▶/⏸ ⏭, 📂 Añadir MP3,
 * volumen de Música (independiente de SFX) y los toggles de Pomodoro / fogata. Solo DOM.
 * Se usa en Progreso (junto al Pomodoro) y en Ajustes.
 */
export class MusicSection {
  readonly el: HTMLElement
  private readonly name = h('span', { class: 'music-name' })
  private readonly playBtn: HTMLButtonElement
  private readonly prevBtn: HTMLButtonElement
  private readonly nextBtn: HTMLButtonElement
  private readonly addBtn: HTMLButtonElement
  private readonly volume: HTMLInputElement
  private readonly sync: HTMLInputElement
  private readonly crackle: HTMLInputElement
  private readonly shuffle: HTMLInputElement
  private readonly source: HTMLSelectElement
  private readonly breakMode: HTMLSelectElement
  private sig = ''

  constructor(
    private readonly world: GameWorld,
    cb: UiCallbacks,
    compact = false,
  ) {
    const m = world.music
    const after = (): void => {
      cb.playClick()
      this.sig = ''
      this.refresh()
    }
    this.prevBtn = bindTitle(h('button', { class: 'music-btn', onclick: () => (m.prev(), after()) }, '⏮'), 'settings.music.prev')
    this.playBtn = bindTitle(h('button', { class: 'music-btn play', onclick: () => (m.toggle(), after()) }, '▶'), 'settings.music.play')
    this.nextBtn = bindTitle(h('button', { class: 'music-btn', onclick: () => (m.next(), after()) }, '⏭'), 'settings.music.next')
    this.addBtn = h(
      'button',
      {
        class: 'music-btn add',
        'data-i18n-title': cb.addMusicFiles ? 'settings.music.addTitle' : 'settings.twitch.desktopOnly',
        title: cb.addMusicFiles ? t('settings.music.addTitle') : t('settings.twitch.desktopOnly'),
        onclick: () => {
          if (!cb.addMusicFiles) return
          void cb.addMusicFiles().then(after)
        },
      },
      '📂 ',
      tx('settings.music.add'),
    )
    setDisabled(this.addBtn, !cb.addMusicFiles)
    this.volume = h('input', {
      type: 'range',
      class: 'music-volume',
      min: 0,
      max: 100,
      step: 1,
      title: t('settings.music.volume'),
      'data-i18n-title': 'settings.music.volume',
      oninput: () => cb.onSettingsChange({ musicVolume: Number(this.volume.value) / 100 }),
    })
    this.sync = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ musicSync: this.sync.checked }) })
    this.crackle = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ musicCrackle: this.crackle.checked }) })
    this.shuffle = h('input', { type: 'checkbox', onchange: () => cb.onSettingsChange({ musicShuffle: this.shuffle.checked }) })
    this.source = h(
      'select',
      { onchange: () => cb.onSettingsChange({ musicSource: this.source.value === 'local' ? 'local' : 'generative' }) },
      topt('generative', 'settings.music.generative'),
      topt('local', 'settings.music.local'),
    )
    this.breakMode = h(
      'select',
      { onchange: () => cb.onSettingsChange({ musicBreak: this.breakMode.value === 'pause' ? 'pause' : 'duck' }) },
      topt('duck', 'settings.music.duck'),
      topt('pause', 'settings.music.pause'),
    )
    const bar = h(
      'div',
      { class: 'music-bar' },
      h('div', { class: 'music-row' }, h('span', { class: 'music-icon' }, '🎵'), this.name),
      h('div', { class: 'music-row' }, this.prevBtn, this.playBtn, this.nextBtn, this.addBtn, this.volume),
    )
    const toggles = compact
      ? h(
          'div',
          { class: 'music-toggles' },
          h('label', {}, this.sync, ' ', tx('settings.music.sync')),
          h('label', {}, this.crackle, ' ', tx('settings.music.crackle')),
        )
      : h(
          'div',
          { class: 'music-toggles' },
          h('label', {}, this.sync, ' ', tx('settings.music.sync')),
          h('label', {}, this.crackle, ' ', tx('settings.music.crackle')),
          h('label', {}, this.shuffle, ' ', tx('settings.music.shuffle')),
          h('div', { class: 'row tight' }, this.source, this.breakMode),
        )
    this.el = h('div', { class: 'music-section' }, bar, toggles)
  }

  refresh(): void {
    const m = this.world.music
    const s = this.world.settings
    const sig = `${getLocale()}|${m.playing}|${m.trackName}|${m.tracks.length}|${m.source}|${s.musicVolume}|${s.musicSync}|${s.musicCrackle}|${s.musicShuffle}|${s.musicSource}|${s.musicBreak}`
    if (sig === this.sig) return
    this.sig = sig
    setText(this.name, m.trackName)
    this.name.title = m.trackName
    setText(this.playBtn, m.playing ? '⏸' : '▶')
    const local = m.source === 'local'
    setDisabled(this.prevBtn, !local)
    setDisabled(this.nextBtn, !local)
    if (document.activeElement !== this.volume) this.volume.value = String(Math.round(s.musicVolume * 100))
    this.sync.checked = s.musicSync
    this.crackle.checked = s.musicCrackle
    this.shuffle.checked = s.musicShuffle
    if (document.activeElement !== this.source) this.source.value = s.musicSource
    this.source.title = m.tracks.length === 0 ? t('settings.music.noTracks') : ''
    if (document.activeElement !== this.breakMode) this.breakMode.value = s.musicBreak
  }
}
