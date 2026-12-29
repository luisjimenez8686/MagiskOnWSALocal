import { t, type TranslationKey } from '../i18n'
import { el, section } from './dom'

const ROWS: readonly (readonly [keys: TranslationKey, what: TranslationKey])[] = [
  ['ui.command.key.arrows', 'ui.command.move'],
  ['ui.command.key.space', 'ui.command.jump'],
  ['ui.command.key.use', 'ui.command.tool'],
  ['ui.command.key.updown', 'ui.command.updown'],
  ['ui.command.key.tab', 'ui.command.next'],
  ['ui.command.key.esc', 'ui.command.stop'],
]

/** En Ajustes: qué es el mando y sus teclas. */
export function commandHelp(): HTMLElement {
  const root = section(t('ui.command.title'), 'gamepad')
  const list = el('div', 'key-list')
  for (const [keys, what] of ROWS) list.append(el('kbd', 'key-cap', t(keys)), el('span', 'tb-small', t(what)))
  root.append(el('div', 'tb-small tb-muted', t('ui.command.note')), list)
  return root
}
