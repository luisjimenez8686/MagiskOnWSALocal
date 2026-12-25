import { PEDESTAL } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { PIECE_IDS } from '../game/park/Pedestals'
import { t } from '../i18n'
import { button, el, section, setDisabled, setText, tip } from './dom'
import { pieceUrl, portraitImg } from './portraits'

/** (L5·10) Pedestales de la plaza: qué pieza va en cada uno, y qué falta para ganar las demás. */
export function pedestalBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.pedestal.title'), 'trophy')
  root.dataset['anchor'] = 'pedestals'
  root.append(el('div', 'tb-small tb-muted', t('ui.pedestal.hint')))
  const list = el('div', 'tb-col')
  const rows = PIECE_IDS.map((id) => {
    const row = el('div', 'tb-row honour-row')
    const face = portraitImg(pieceUrl(id), 'honour-face')
    const text = el('div', 'tb-grow')
    const note = el('div', 'tb-small tb-muted')
    text.append(el('div', 'tb-strong', t(`honour.${id}`)), note)
    const spots = el('div', 'tb-choice honour-slots')
    const btns = Array.from({ length: PEDESTAL.slots }, (_, i) => {
      const b = button(String(i + 1), () => {
        world.placePiece(id, i)
        update()
      })
      spots.append(b)
      return b
    })
    text.append(spots)
    row.append(face, text)
    list.append(row)
    return { id, row, note, spots, btns }
  })
  root.append(list)

  let drawn = ''
  function update(): void {
    const { earned, slots } = world.honour
    const key = `${earned.join()}|${slots.join()}|${PIECE_IDS.map((id) => world.pieceCount(id)).join()}`
    if (key === drawn) return
    drawn = key
    for (const r of rows) {
      const won = earned.includes(r.id)
      const at = slots.indexOf(r.id)
      r.row.classList.toggle('locked', !won)
      r.spots.hidden = !won
      setText(r.note, won ? t(at < 0 ? 'ui.pedestal.stored' : 'ui.pedestal.at', { n: at + 1 }) : `${t(`honour.${r.id}.need`, { n: PEDESTAL.goal[r.id] })} (${world.pieceCount(r.id)}/${PEDESTAL.goal[r.id]})`)
      r.btns.forEach((b, i) => {
        const here = at === i
        b.classList.toggle('active', here)
        b.setAttribute('aria-pressed', String(here))
        setDisabled(b, !won)
        const there = slots[i]
        tip(b, here ? t('ui.pedestal.take', { n: i + 1 }) : there ? t('ui.pedestal.swap', { n: i + 1, name: t(`honour.${there}`) }) : t('ui.pedestal.put', { n: i + 1 }))
      })
    }
  }
  update()
  return { root, update }
}
