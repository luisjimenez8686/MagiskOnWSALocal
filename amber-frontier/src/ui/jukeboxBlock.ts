import { MUSIC_SCENES, placesOf, type MusicScene } from '../game/audio/Themes'
import type { MusicPiece } from '../game/audio/MusicSystem'
import { DEFAULT_SETTINGS, parseFavs } from '../game/Settings'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, el, section, setLabel, setText, tip, toggle } from './dom'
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
 * (L4·81) Gramola lo-fi: la música la pone cada lugar («Dinámico por escena»), se elige una pieza a mano o (L5·85) se
 * marcan unas cuantas y suenan por turnos. (L5·81) «Solo naturaleza» calla los instrumentos y deja el lugar. El ambiente se mezcla
 * aparte (`studyBlock.ts`).
 */
export function jukeboxBlock({ world, actions }: TabContext): { root: HTMLElement; update: () => void } {
  const s = (): typeof world.settings => world.settings
  const root = section(t('ui.juke.title'), 'jukebox')
  root.dataset['anchor'] = 'jukebox'

  /** Elegir una pieza también enciende la música: se ha pedido oírla. */
  const choose = (piece: MusicPiece): void => {
    actions.setSettings({ musicPiece: piece, musicSource: 'generative', natureOnly: false })
    if (!actions.musicOn()) actions.toggleMusic()
    update()
  }
  const mark = (scene: MusicScene): void => {
    const favs = s().musicFavs
    const next = favs.includes(scene) ? favs.filter((x) => x !== scene) : [...favs, scene]
    // Sin ninguna marcada no hay nada que rotar: vuelve a mandar el lugar.
    actions.setSettings({ musicFavs: parseFavs(next), ...(next.length === 0 && s().musicPiece === 'favorites' ? { musicPiece: 'auto' as const } : null) })
    update()
  }
  const nature = (on: boolean): void => {
    // Con el paisaje a cero no se oiría nada: se le devuelve su volumen.
    actions.setSettings({ natureOnly: on, ...(on && s().ambientVolume <= 0 ? { ambientVolume: DEFAULT_SETTINGS.ambientVolume } : null) })
    update()
  }
  const step = (d: 1 | -1): void => {
    // Con las favoritas, los botones pasan de una a otra.
    if (s().musicPiece === 'favorites' && s().musicFavs.length > 0) {
      if (!actions.musicOn()) actions.toggleMusic()
      actions.turnFavourite(d)
      update()
      return
    }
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
  const favs = button('', () => {
    // Aún no hay ninguna marcada: se abre la lista para marcarlas.
    if (s().musicFavs.length > 0) choose('favorites')
    else {
      listOpen = true
      update()
    }
  })
  const wild = button(t('ui.juke.nature'), () => nature(!s().natureOnly), 'biome_fern')
  tip(wild, t('ui.juke.natureTip'))
  const row = el('div', 'tb-choice')
  row.append(auto, favs, more, wild)
  const list = el('div', 'tb-juke-list')
  const pieces = MUSIC_SCENES.map((scene) => {
    const b = button(t(`music.piece.${scene}`), () => choose(scene))
    tip(b, whereText(scene))
    const fav = button('', () => mark(scene), 'heart', 'tb-juke-fav')
    const item = el('div', 'tb-juke-item')
    item.append(b, fav)
    list.append(item)
    return { scene, b, fav }
  })

  root.append(deck, row, list, toggle(t('ui.juke.apex'), s().musicApex, (v) => actions.setSettings({ musicApex: v })), el('div', 'tb-small tb-muted', t('ui.juke.apexNote')))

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
    const { natureOnly, musicFavs } = s()
    const byHand = !local && !natureOnly
    setText(mode, natureOnly ? t('ui.juke.modeNature') : local ? t('ui.juke.modeLocal') : piece === 'favorites' ? t('ui.juke.modeFavs', { n: musicFavs.length }) : t(piece === 'auto' ? 'ui.juke.modeAuto' : 'ui.juke.modeHand'))
    const press = (b: HTMLButtonElement, active: boolean): void => {
      b.classList.toggle('active', active)
      b.setAttribute('aria-pressed', String(active))
    }
    press(auto, byHand && piece === 'auto')
    press(favs, byHand && piece === 'favorites')
    press(wild, natureOnly)
    setLabel(favs, t('ui.juke.favs', { n: musicFavs.length }))
    tip(favs, t(musicFavs.length > 0 ? 'ui.juke.favsTip' : 'ui.juke.favsNone'))
    more.classList.toggle('active', byHand && piece !== 'auto' && piece !== 'favorites')
    more.setAttribute('aria-expanded', String(listOpen))
    list.hidden = !listOpen
    for (const p of pieces) {
      const kept = musicFavs.includes(p.scene)
      p.b.classList.toggle('active', byHand && (p.scene === piece || (piece === 'favorites' && p.scene === actions.musicScene())))
      p.fav.setAttribute('aria-pressed', String(kept))
      tip(p.fav, t(kept ? 'ui.juke.unmark' : 'ui.juke.mark'))
    }
  }
  update()
  return { root, update }
}
