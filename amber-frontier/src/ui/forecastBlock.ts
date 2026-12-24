import { FIELD_STATIONS, type FieldStationType } from '../game/config'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { forecastField } from '../game/OfflineSystem'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, section, setText } from './dom'
import { STATION_ICON, STATION_NAME } from './stations'

/** Cada estación, una sola vez y en su orden. */
const KINDS: readonly FieldStationType[] = [...new Set(FIELD_STATIONS.cycle)]
/** Aunque nada cambie, la previsión se rehace cada tanto (el nivel y los bonos se mueven poco a poco). */
const REFRESH_MS = 5000

/** Previsión de una hora en la isla actual, por estación. Es una estimación: no concede nada. */
export function forecastBlock(world: GameWorld): { root: HTMLDivElement; update: () => void } {
  const root = section(t('ui.forecast.title'), 'scroll')
  const level = el('div', 'tb-small tb-strong')
  root.append(level)
  const rows = KINDS.map((kind) => {
    const row = el('div', 'tb-row tb-small tb-forecast')
    const name = el('span', 'tb-grow')
    const funds = el('span', 'tb-row')
    const dna = el('span', 'tb-row')
    const fundsText = el('span')
    const dnaText = el('span')
    funds.append(iconImg('funds'), fundsText)
    dna.append(iconImg('dna'), dnaText)
    row.append(iconImg(STATION_ICON[kind]), name, funds, dna)
    root.append(row)
    return { kind, name, fundsText, dnaText }
  })
  root.append(el('div', 'tb-small tb-muted', t('ui.forecast.note')))
  let next = 0
  let key = ''
  const update = (): void => {
    const exp = world.expedition
    const now = performance.now()
    const k = `${exp.biome} ${exp.level} ${exp.state.autoAdvance} ${world.squadPower}`
    if (k === key && now < next) return
    key = k
    next = now + REFRESH_MS
    const f = forecastField({ stats: exp.squad.stats, biome: exp.biome, level: exp.level, autoAdvance: exp.state.autoAdvance, hours: 1 })
    setText(level, t('ui.forecast.level', { a: exp.level, b: f.level }))
    for (const r of rows) {
      setText(r.name, t('ui.forecast.row', { name: t(STATION_NAME[r.kind]), n: formatNumber(Math.round(f.done[r.kind])) }))
      setText(r.fundsText, `+${formatNumber(Math.round(f.funds[r.kind]))}`)
      setText(r.dnaText, `+${formatNumber(Math.round(f.dna[r.kind]))}`)
    }
  }
  return { root, update }
}
