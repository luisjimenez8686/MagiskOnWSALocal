import { DUCK_KEYS, duckKeyLabel } from '../../shared/ipc'
import { sameLevels, STUDY_LAYERS, STUDY_WHEN, type StudyLayer, type StudyLevels } from '../game/audio/StudyMix'
import { DUCK } from '../game/config'
import { studyLevels, studyPatch } from '../game/Settings'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { button, choice, el, section, setLabel, setText, slider, tip, toggle } from './dom'
import type { TabContext } from './types'

const ICON: Readonly<Record<StudyLayer, IconId>> = { rain: 'rain', fire: 'flame', sea: 'water', cave: 'dest_cave', breeze: 'zone_aviary' }

/** Lo que lleva una mezcla, en una línea. */
function summary(l: StudyLevels): string {
  const parts = STUDY_LAYERS.flatMap((id, i) => {
    const v = l[i] ?? 0
    return v > 0 ? [`${t(`study.${id}`)} ${Math.round(v * 100)} %`] : []
  })
  return parts.length > 0 ? parts.join(' \u00b7 ') : t('ui.study.empty')
}

/** (L5·9) Mesa de ambiente: cinco capas, dos mezclas guardadas, cuándo suena y «Atenuar al 20 %». */
export function studyBlock({ world, actions }: TabContext): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.study.title'), 'sound')
  root.dataset['anchor'] = 'study'
  const s = (): typeof world.settings => world.settings
  const set = actions.setSettings
  const percent = (v: number): string => (v > 0 ? `${Math.round(v * 100)} %` : t('ui.juke.off'))

  const mix = el('div', 'tb-juke-mix')
  const paintRows = (): void => {
    mix.replaceChildren(...STUDY_LAYERS.map((id, i) => {
      const row = slider(t(`study.${id}`), studyLevels(s())[i] ?? 0, 0, 1, 0.05, (v) => {
        const next = [...studyLevels(s())]
        next[i] = v
        set(studyPatch([next[0] ?? 0, next[1] ?? 0, next[2] ?? 0, next[3] ?? 0, next[4] ?? 0]))
        update()
      }, percent)
      row.prepend(iconImg(ICON[id]))
      return row
    }))
  }

  const slots = ([0, 1] as const).map((k) => {
    const line = el('div', 'tb-row study-slot')
    const load = button(t('ui.study.preset', { n: k + 1 }), () => {
      set(studyPatch(s().mixPresets[k]))
      paintRows()
      update()
    }, 'nav_play')
    const what = el('div', 'tb-small tb-muted tb-grow')
    const save = button(t('ui.study.save'), () => {
      const now = studyLevels(s())
      const [a, b] = s().mixPresets
      set({ mixPresets: k === 0 ? [now, b] : [a, now] })
      update()
    })
    tip(save, t('ui.study.saveTip', { n: k + 1 }))
    line.append(load, what, save)
    return { k, line, load, what, save }
  })

  const pct = Math.round(DUCK.level * 100)
  const duck = toggle(t('ui.study.duck', { n: pct }), s().ducked, (v) => set({ ducked: v }))
  const duckBox = duck.querySelector('input')
  const keyNote = el('div', 'tb-small')
  root.append(
    el('div', 'tb-small tb-muted', t('ui.study.hint')),
    mix,
    ...slots.map((p) => p.line),
    choice(STUDY_WHEN.map((v) => ({ value: v, label: t(`ui.study.when.${v}`) })), s().mixWhen, (v) => set({ mixWhen: v })),
    duck,
    el('div', 'tb-small tb-muted', t('ui.study.duckNote')),
  )
  if (actions.desktop) {
    root.append(
      el('div', 'tb-small tb-muted', t('ui.study.duckKey')),
      choice(DUCK_KEYS.map((k) => ({ value: k, label: duckKeyLabel(k) || t('ui.set.noKey') })), s().duckKey, (v) => set({ duckKey: v })),
      keyNote,
    )
  }

  function update(): void {
    const now = studyLevels(s())
    for (const p of slots) {
      const saved = s().mixPresets[p.k]
      const same = sameLevels(now, saved)
      setText(p.what, summary(saved))
      p.load.classList.toggle('active', same)
      p.load.setAttribute('aria-pressed', String(same))
      p.save.disabled = same
      setLabel(p.save, t(same ? 'ui.study.saved' : 'ui.study.save'))
    }
    // El atajo y la barra también la cambian.
    if (duckBox) duckBox.checked = s().ducked
    if (actions.desktop) setText(keyNote, actions.duckKeyFree() ? '' : t('toast.keyTakenText'))
  }
  paintRows()
  update()
  return { root, update }
}
