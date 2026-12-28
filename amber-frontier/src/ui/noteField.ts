import { NOTE_MAX } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, tip } from './dom'

/** (L5·59) Nota de campo de una especie: una línea corta que se guarda al salir del campo o con Intro. Vacía, se borra. */
export function noteField(world: GameWorld, id: SpeciesId): HTMLElement {
  const row = el('div', 'tb-row tb-small tb-note')
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.note.place')
  input.maxLength = NOTE_MAX
  input.value = world.album.note(id)
  input.dataset['interactive'] = ''
  input.setAttribute('aria-label', `${t('ui.note.label')} · ${SPECIES[id].name}`)
  tip(input, t('ui.note.label'))
  input.addEventListener('change', () => {
    world.setNote(id, input.value)
    input.value = world.album.note(id)
  })
  row.append(iconImg('sketch'), input)
  return row
}
