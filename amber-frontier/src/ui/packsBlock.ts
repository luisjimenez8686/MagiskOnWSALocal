import type { GameWorld } from '../game/GameWorld'
import type { Pack } from '../game/packs/PackSchema'
import { t } from '../i18n'
import { button, el, section, setDisabled, tip } from './dom'
import type { UiActions } from './types'

/** Paquete y autoría, tal como los escribe su archivo (siempre como texto). */
export const packCredit = (p: Pack): string => (p.author === '' ? p.name : t('ui.packs.by', { name: p.name, author: p.author }))

/** (L5·10) Paquetes cosméticos de la carpeta `packs/`: los que hay, los que tienen algo mal y por qué, y abrir la carpeta. */
export function packsBlock(world: GameWorld, actions: UiActions): HTMLElement {
  const root = section(t('ui.packs.title'), 'card')
  root.dataset['anchor'] = 'packs'
  root.append(el('div', 'tb-small tb-muted', t('ui.packs.hint')))
  const { packs, issues } = world.packs
  if (packs.length + issues.length === 0) root.append(el('div', 'tb-small', t('ui.packs.none')))
  for (const p of packs) {
    const row = el('div', 'pack-row')
    row.append(el('div', 'tb-small tb-strong', packCredit(p)), el('div', 'tb-small tb-muted', t('ui.packs.counts', { a: p.themes.length, b: p.uniforms.length, c: p.crests.length })))
    root.append(row)
  }
  for (const e of issues) {
    const row = el('div', 'pack-row bad')
    const where = e.at === '' ? '' : ` (${e.at})`
    row.append(el('div', 'tb-small tb-strong', e.file), el('div', 'tb-small tb-warn', `${t(`ui.packs.error.${e.error}`)}${where}`))
    root.append(row)
  }
  if (actions.desktop) {
    const line = el('div', 'tb-row tb-wrap')
    const again = button(t('ui.packs.reload'), () => {
      setDisabled(again, true)
      void actions.reloadPacks()
    }, 'rotate')
    tip(again, t('ui.packs.reloadTip'))
    line.append(button(t('ui.packs.open'), () => actions.openPacks(), 'export'), again)
    root.append(line)
  }
  return root
}
