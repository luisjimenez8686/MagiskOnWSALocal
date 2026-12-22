import { formatNumber } from '../game/format'
import { previewWarnings, type SavePreview } from '../game/SavePreview'
import { SPECIES_IDS } from '../game/speciesCatalog'
import { getLocale, LOCALE_INFO, t, type TranslationKey } from '../i18n'
import { iconImg } from '../render/IconArt'
import { button, el } from './dom'

function dateText(ms: number): string {
  return new Date(ms).toLocaleString(LOCALE_INFO[getLocale()].htmlLang, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function hours(h: number): string {
  return `${h >= 10 ? Math.floor(h) : h.toFixed(1)} h`
}

/**
 * (L3·47) Vista previa segura: compara la partida actual con la del archivo, en el sitio del panel.
 * No toca nada hasta que se confirma; Escape, el aspa o Cancelar la cierran y la partida sigue igual.
 */
export function confirmImport(parent: HTMLElement, current: SavePreview, next: SavePreview): Promise<boolean> {
  return new Promise((resolve) => {
    const root = el('div', 'tablet tb-dialog')
    root.dataset['interactive'] = ''
    root.setAttribute('role', 'dialog')
    root.setAttribute('aria-modal', 'true')
    root.setAttribute('aria-label', t('import.title'))
    const done = (ok: boolean): void => {
      window.removeEventListener('keydown', onKey)
      root.remove()
      resolve(ok)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') done(false)
    }
    window.addEventListener('keydown', onKey)

    const head = el('div', 'tablet-head')
    head.append(iconImg('import'), el('span', 'tablet-title', t('import.title')))
    const table = el('div', 'tb-compare')
    table.append(el('span'), el('span', 'tb-compare-head', t('import.current')), el('span', 'tb-compare-head', t('import.file')))
    const row = (key: TranslationKey, a: string, b: string): void => {
      table.append(el('span', 'tb-muted', t(key)), el('span', '', a), el('span', a === b ? '' : 'tb-strong', b))
    }
    row('import.version', `v${current.version}`, `v${next.version}`)
    row('import.date', dateText(current.savedAt), dateText(next.savedAt))
    row('import.funds', formatNumber(current.funds), formatNumber(next.funds))
    row('import.species', `${current.species} / ${SPECIES_IDS.length}`, `${next.species} / ${SPECIES_IDS.length}`)
    row('import.park', String(current.parkLevel), String(next.parkLevel))
    row('import.level', String(current.deepest), String(next.deepest))
    row('import.focus', hours(current.focusHours), hours(next.focusHours))

    const body = el('div', 'tb-dialog-body')
    body.append(table)
    for (const w of previewWarnings(current, next)) body.append(el('div', 'tb-alert tb-small', t(`import.${w}` as TranslationKey)))
    body.append(el('div', 'tb-small tb-muted', t('import.note')))
    const cancel = button(t('import.cancel'), () => done(false))
    const foot = el('div', 'tb-dialog-foot')
    foot.append(button(t('import.confirm'), () => done(true), 'import'), cancel)
    root.append(head, body, foot)
    parent.append(root)
    // Lo seguro es lo que queda enfocado.
    cancel.focus()
  })
}
