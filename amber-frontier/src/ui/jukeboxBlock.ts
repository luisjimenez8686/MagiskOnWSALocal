import { MUSIC_SCENES, placesOf, type MusicScene } from '../game/audio/Themes'
import type { MusicPiece } from '../game/audio/MusicSystem'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, el, section, setText, slider, tip, toggle } from './dom'
import type { TabContext } from './types'

/** Dónde suena esa pieza cuando la elige el juego. */
function whereText(scene: MusicScene): string {
  const p = placesOf(scene)
  const names = [
    ...(p.corner ? [t(p.corner === 'park' ? 'mode.park' : p.corner === 'oceanarium' ? 'park.zone.lagoon' : 'ui.juke.safari')] : []),
    ...p.biomes.map((b) => t(`biome.${b}.name`)),
  ].join(', ')
  return t(p.night ? 'ui.juke.whereNight' : 'ui.juke.where', { place: names })
}

let listOpen = false

/**
 * (L4·81) Gramola lo-fi: la música la pone cada lugar («Dinámico por escena») o se elige a mano entre las 18 piezas, y
 * lluvia, fogata y mar se mezclan aparte, con la música puesta o sin ella.
 */
export function jukeboxBlock({ world, actions }: TabContext): { root: HTMLElement; update: () => void } {
  const s = (): typeof world.settings => world.settings
  const root = section(t('ui.juke.title'), 'jukebox')
  root.dataset['anchor'] = 'jukebox'

  /** Elegir una pieza también enciende la música: se ha pedido oírla. */
  const choose = (piece: MusicPiece): void => {
    actions.setSettings({ musicPiece: piece, musicSource: 'generative' })
    if (!actions.musicOn()) actions.toggleMusic()
    update()
  }
  const step = (d: number): void => {
    // En «Dinámico» se parte de la pieza que está sonando.
    const from = s().musicPiece === 'auto' ? actions.musicScene() : s().musicPiece
    const at = MUSIC_SCENES.findIndex((x) => x === from)
    const next = MUSIC_SCENES[(at + d + MUSIC_SCENES.length) % MUSIC_SCENES.length]
    if (next) choose(next)
  }

  const deck = el('div', 'tb-juke')
  const disc = el('div', 'tb-juke-disc')
  const name = el('div', 'tb-strong')
  const mode = el('div', 'tb-small tb-muted')
  const text = el('div', 'tb-grow')
  text.append(name, mode)
  const prev = button('', () => step(-1), 'nav_prev')
  const play = button('', () => {
    actions.toggleMusic()
    update()
  }, 'nav_play')
  const next = button('', () => step(1), 'nav_next')
  tip(prev, t('ui.juke.prev'))
  tip(next, t('ui.juke.next'))
  deck.append(disc, text, prev, play, next)

  const auto = button(t('ui.juke.auto'), () => choose('auto'))
  tip(auto, t('ui.juke.autoTip'))
  const more = button(t('ui.juke.pick', { n: MUSIC_SCENES.length }), () => {
    listOpen = !listOpen
    update()
  })
  const row = el('div', 'tb-choice')
  row.append(auto, more)
  const list = el('div', 'tb-juke-list')
  const pieces = MUSIC_SCENES.map((scene) => {
    const b = button(t(`music.piece.${scene}`), () => choose(scene))
    tip(b, whereText(scene))
    list.append(b)
    return { scene, b }
  })

  const percent = (v: number): string => (v > 0 ? `${Math.round(v * 100)} %` : t('ui.juke.off'))
  const mix = el('div', 'tb-juke-mix')
  mix.append(
    el('div', 'tb-small tb-muted', t('ui.juke.mix')),
    slider(t('ui.juke.rain'), s().mixRain, 0, 1, 0.05, (v) => actions.setSettings({ mixRain: v }), percent),
    slider(t('ui.juke.fire'), s().mixFire, 0, 1, 0.05, (v) => actions.setSettings({ mixFire: v }), percent),
    slider(t('ui.juke.sea'), s().mixSea, 0, 1, 0.05, (v) => actions.setSettings({ mixSea: v }), percent),
  )
  root.append(deck, row, list, mix, toggle(t('ui.juke.apex'), s().musicApex, (v) => actions.setSettings({ musicApex: v })), el('div', 'tb-small tb-muted', t('ui.juke.apexNote')))

  let playing: boolean | null = null
  const update = (): void => {
    const on = actions.musicOn()
    const now = actions.nowPlaying()
    if (on !== playing) {
      playing = on
      play.replaceChildren(iconImg(on ? 'nav_pause' : 'nav_play'))
      tip(play, t(on ? 'ui.juke.pause' : 'ui.juke.play'))
      disc.classList.toggle('on', on)
    }
    setText(name, now || t('ui.juke.silent'))
    const piece = s().musicPiece
    const local = s().musicSource === 'local'
    setText(mode, t(local ? 'ui.juke.modeLocal' : piece === 'auto' ? 'ui.juke.modeAuto' : 'ui.juke.modeHand'))
    auto.classList.toggle('active', piece === 'auto' && !local)
    auto.setAttribute('aria-pressed', String(piece === 'auto' && !local))
    more.classList.toggle('active', piece !== 'auto' && !local)
    more.setAttribute('aria-expanded', String(listOpen))
    list.hidden = !listOpen
    for (const p of pieces) p.b.classList.toggle('active', p.scene === piece && !local)
  }
  update()
  return { root, update }
}
