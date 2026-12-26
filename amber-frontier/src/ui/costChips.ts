import { formatNumber } from '../game/format'
import { SKY_GOOD_COLOR, type GameWorld } from '../game/GameWorld'
import { stock } from '../game/world/Mine'
import { SKY_GOODS, type SkyGood } from '../game/world/Sky'
import { t } from '../i18n'
import { iconImg, type IconId } from '../render/IconArt'
import { el, setText, tip } from './dom'

export const GOOD_ICON: Readonly<Record<SkyGood, IconId>> = { fiber: 'fiber', orchid: 'orchid', stone: 'skystone' }

/** Precio en materiales: lo que se tiene y lo que hace falta de cada cosa, en rojo lo que no llega. */
export interface CostChips {
  readonly root: HTMLElement
  /** Pone las cifras al día. True si alcanza para todo. */
  update(): boolean
}

/** Minerales por categoría: corrientes, raros y preciosos. */
export function mineralChips(world: GameWorld, need: readonly number[]): CostChips {
  const root = el('div', 'tb-row tb-wrap mine-cost')
  const list = need.flatMap((n, tier) => {
    if (n === 0 || (tier !== 0 && tier !== 1 && tier !== 2)) return []
    const chip = el('span', `tb-small mine-tier t${tier}`)
    tip(chip, t(`ui.mine.tier${tier}`))
    root.append(chip)
    return [{ n, tier, chip }] as const
  })
  return {
    root,
    update: () => {
      let ok = true
      for (const q of list) {
        const have = stock(world.mine, q.tier)
        if (have < q.n) ok = false
        q.chip.classList.toggle('tb-warn', have < q.n)
        setText(q.chip, `${formatNumber(have)}/${formatNumber(q.n)}`)
      }
      return ok
    },
  }
}

/** Fibra, orquídeas y piedra del cielo. */
export function goodsChips(world: GameWorld, need: Readonly<Partial<Record<SkyGood, number>>>): CostChips {
  const root = el('div', 'tb-row tb-wrap mine-cost')
  const list = SKY_GOODS.flatMap((id) => {
    const n = need[id] ?? 0
    if (n === 0) return []
    const chip = el('span', 'tb-small sky-good')
    chip.style.setProperty('--tier', SKY_GOOD_COLOR[id])
    tip(chip, t(`skyGood.${id}`))
    const text = el('span')
    chip.append(iconImg(GOOD_ICON[id]), text)
    root.append(chip)
    return [{ id, n, chip, text }]
  })
  return {
    root,
    update: () => {
      let ok = true
      for (const q of list) {
        const have = world.sky.goods[q.id]
        if (have < q.n) ok = false
        q.chip.classList.toggle('tb-warn', have < q.n)
        setText(q.text, `${formatNumber(have)}/${formatNumber(q.n)}`)
      }
      return ok
    },
  }
}
