import { getLocale, LOCALE_INFO, LOCALES, t, type TranslationKey } from '../../i18n'
import { clampOpacity } from '../../game/Settings'
import { button, choice, el, section, setText, slider, toggle } from '../dom'
import type { TabRender } from '../types'

/** Ajustes: idioma, audio y paisajes sonoros, escenario, atenuar, privacidad, guardado, Steam y depuración. */
export const renderSettingsTab: TabRender = (root, { world, actions }) => {
  const s = (): typeof world.settings => world.settings
  const set = actions.setSettings

  const lang = section(t('ui.set.language'), 'settings')
  lang.append(choice(LOCALES.map((l) => ({ value: l, label: LOCALE_INFO[l].native })), getLocale(), (v) => set({ locale: v })))
  root.append(lang)

  const audio = section(t('ui.set.audio'), 'sound')
  audio.append(
    toggle(t('ui.set.mute'), s().muted, (v) => set({ muted: v })),
    slider(t('ui.set.volume'), s().volume, 0, 1, 0.05, (v) => set({ volume: v })),
    toggle(t('ui.set.ambient'), s().ambientOn, (v) => set({ ambientOn: v })),
    toggle(t('ui.set.office'), s().officeMode, (v) => set({ officeMode: v })),
    toggle(t('ui.set.safari'), s().parkView === 'safari', (v) => set({ parkView: v ? 'safari' : 'classic' })),
    slider(t('ui.set.ambientVolume'), s().ambientVolume, 0, 1, 0.05, (v) => set({ ambientVolume: v })),
  )
  root.append(audio)

  const music = section(t('ui.set.music'), 'music')
  music.append(
    toggle(t('ui.set.musicOn'), !s().musicMuted, (v) => set({ musicMuted: !v })),
    slider(t('ui.set.musicVolume'), s().musicVolume, 0, 1, 0.05, (v) => set({ musicVolume: v })),
    choice(
      [{ value: 'generative' as const, label: t('ui.set.musicGenerative') }, { value: 'local' as const, label: t('ui.set.musicLocal', { n: s().musicTracks.length }) }],
      s().musicSource,
      (v) => set({ musicSource: v }),
    ),
    toggle(t('ui.set.musicCrackle'), s().musicCrackle, (v) => set({ musicCrackle: v })),
    toggle(t('ui.set.musicSync'), s().musicSync, (v) => set({ musicSync: v })),
  )
  if (actions.desktop) music.append(button(t('ui.set.musicPick'), () => actions.pickMusic(), 'import'))
  root.append(music)

  const scene = section(t('ui.set.scenery'), 'biome_fern')
  scene.append(
    choice([{ value: 'full' as const, label: t('ui.set.sceneFull') }, { value: 'ground' as const, label: t('ui.set.sceneGround') }], s().sceneryMode, (v) => set({ sceneryMode: v })),
    slider(t('ui.set.opacity'), s().sceneryOpacity, 0.35, 1, 0.05, (v) => set({ sceneryOpacity: clampOpacity(v) })),
    toggle(t('ui.set.dim'), s().dimOnHover, (v) => set({ dimOnHover: v })),
    toggle(t('ui.set.weather'), s().weatherEnabled, (v) => set({ weatherEnabled: v })),
  )
  root.append(scene)

  const privacy = section(t('ui.set.privacy'), 'alert')
  privacy.append(
    toggle(t('ui.set.activity'), s().activityEnabled, (v) => set({ activityEnabled: v })),
    el('div', 'tb-small tb-muted', t('ui.set.activityNote')),
  )
  if (actions.desktop) privacy.append(toggle(t('ui.set.openAtLogin'), s().openAtLogin, (v) => set({ openAtLogin: v })))
  root.append(privacy)

  const save = section(t('ui.set.save'), 'export')
  const saveRow = el('div', 'tb-row tb-wrap')
  saveRow.append(
    button(t('ui.set.export'), () => actions.exportSave(), 'export'),
    button(t('ui.set.import'), () => actions.importSave(), 'import'),
    button(t('ui.set.card'), () => actions.exportCard(), 'card'),
  )
  if (actions.desktop) saveRow.append(button(t('ui.set.copyCard'), () => actions.copyCard(), 'card'))
  save.append(saveRow, el('div', 'tb-small tb-muted', t('ui.set.saveNote')))
  root.append(save)

  const steam = section(t('ui.set.steam'), 'steam')
  const steamLine = el('div', 'tb-small')
  steam.append(steamLine)
  root.append(steam)

  const debug = section(t('ui.set.debug'), 'alert')
  const phaseBtn = button('', () => world.dayNight.cycleOverride(), 'sun')
  debug.append(
    toggle(t('ui.set.hitboxes'), s().debugHitboxes, (v) => set({ debugHitboxes: v })),
    phaseBtn,
    button(t('ui.set.testPomodoro'), () => world.startPomodoro(Date.now(), true), 'timer'),
  )
  root.append(debug)

  return () => {
    const st = actions.steamStatus()
    setText(steamLine, st.available
      ? t('ui.set.steamOn', { name: st.personaName ?? '-', cloud: t(st.cloudEnabled ? 'ui.on' : 'ui.off') })
      : t('ui.set.steamOff'))
    const o = world.dayNight.override
    const label = t('ui.set.phase', { phase: o === 'auto' ? t('ui.auto') : t(`phase.${o}` as TranslationKey) })
    if (phaseBtn.lastChild?.textContent !== label) phaseBtn.lastChild!.textContent = label
  }
}
