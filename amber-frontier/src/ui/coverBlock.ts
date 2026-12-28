import { t } from '../i18n'
import { COVER } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { coverLight } from '../game/park/Stores'
import { SUPPLY_IDS } from '../game/ParkSystem'
import { iconImg, type IconId } from '../render/IconArt'
import { el, setText, tip } from './dom'

const ICONS = { rations: 'rations', forage: 'fruit', protein: 'meat', power: 'battery' } as const satisfies Record<string, IconId>
const KEYS = ['rations', ...SUPPLY_IDS] as const

/** «3,4 h», «25 min», «no baja» o «agotado». */
function coverText(h: number): string {
  if (h === Infinity) return t('ui.cover.stable')
  if (h <= 0) return t('ui.cover.empty')
  if (h < 1) return t('ui.cover.minutes', { m: Math.max(1, Math.round(h * 60)) })
  return t('ui.cover.hours', { h: h >= 10 ? Math.round(h) : Math.round(h * 10) / 10 })
}

/** (L5·46) Semáforo de reservas: cuánto cubren las raciones y los suministros del Parque, con su luz y su cifra. */
export function coverBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = el('div', 'tb-cover')
  root.dataset['anchor'] = 'cover'
  tip(root, t('ui.cover.tip', { ok: COVER.ok, low: Math.round(COVER.low * 60) }))
  root.append(el('span', 'tb-small tb-muted tb-cover-title', t('ui.cover.title')))
  const cells = KEYS.map((k) => {
    const cell = el('span', 'tb-cover-cell')
    const light = el('span', 'tb-light')
    const name = el('span', 'tb-cover-name', t(k === 'rations' ? 'ui.cover.rations' : `supply.${k}`))
    const time = el('span', 'tb-strong')
    const text = el('span', 'tb-cover-text')
    text.append(name, time)
    cell.append(iconImg(ICONS[k]), text, light)
    root.append(cell)
    return { k, light, time }
  })
  const update = (): void => {
    for (const c of cells) {
      const h = c.k === 'rations' ? world.rationHours() : world.supplyHours(c.k)
      setText(c.time, coverText(h))
      c.light.className = `tb-light ${coverLight(h)}`
    }
  }
  update()
  return { root, update }
}
