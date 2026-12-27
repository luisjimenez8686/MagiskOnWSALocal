import { t } from '../i18n'
import { HURT } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES } from '../game/speciesCatalog'
import { SPECIALIST_IDS, specialistName } from '../game/SpecialistSystem'
import { bar, button, el, section, setDisabled, setText } from './dom'
import { portraitImg, specialistPortraitUrl } from './portraits'

/** Enfermería (solo si hay alguien herido) y lo que el equipo lleva encima, que aún se puede perder. */
export function hurtBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-hurt')
  const ward = section(t('ui.hurt.title'), 'station_rescue')
  ward.dataset['anchor'] = 'hurt'
  ward.append(el('div', 'tb-small tb-muted', t('ui.hurt.hint', { p: Math.round(HURT.fit * 100) })))
  const rows = SPECIALIST_IDS.map((id) => {
    const row = el('div', 'tb-row')
    const text = el('div', 'tb-grow')
    const name = el('div', 'tb-small tb-strong', specialistName(id))
    name.style.color = `var(--s-${id})`
    const by = el('div', 'tb-small tb-muted')
    const heal = bar('#86efac')
    text.append(name, by, heal.root)
    const btn = button('', () => {
      if (world.treat(id)) update()
    }, 'rations')
    const label = document.createTextNode('')
    btn.append(label)
    row.append(portraitImg(specialistPortraitUrl(id, world.team.member(id), world.wardrobe[id])), text, btn)
    ward.append(row)
    return { id, row, by, heal, btn, label }
  })
  const haul = section(t('ui.haul.title'), 'briefcase')
  const what = el('div', 'tb-small tb-strong')
  const torn = el('div', 'tb-small tb-strong')
  torn.style.color = '#fb923c'
  haul.append(what, torn, el('div', 'tb-small tb-muted', t('ui.haul.hint')))
  root.append(ward, haul)

  function update(): void {
    const s = world.risk.state
    ward.hidden = world.risk.wounded === 0
    for (const r of rows) {
      const left = s.hurt[r.id]
      r.row.hidden = left <= 0
      if (left <= 0) continue
      const by = s.by[r.id]
      setText(r.by, t('ui.hurt.by', { name: by ? SPECIES[by].name : '…', n: Math.ceil(left / 60) }))
      r.heal.set(1 - left / HURT.heal)
      const text = t('ui.hurt.cure', { n: world.risk.cureCost(r.id) })
      if (r.label.data !== text) r.label.data = text
      setDisabled(r.btn, !world.canTreat(r.id))
    }
    setText(what, world.haulText() || t('ui.haul.none'))
    torn.hidden = s.torn <= 0
    if (s.torn > 0) setText(torn, t('ui.haul.torn', { p: Math.round(s.torn * 100) }))
  }
  update()
  return { root, update }
}
