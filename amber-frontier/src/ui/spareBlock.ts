import { FEVER, SPARES } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { button, el, section, setDisabled, setText } from './dom'

/** (L5·52) Repetidos: tallarlos en Esquirlas de Ámbar o preparar con ellos un Suero de Adaptación. */
export function spareBlock(world: GameWorld): { root: HTMLElement; update(): void } {
  const lab = world.lab
  const sec = section(t('ui.spare.title'), 'recycle')
  sec.dataset['anchor'] = 'spares'
  const have = el('div', 'tb-strong')
  const shards = el('div', 'tb-small tb-muted')
  const serum = el('div', 'tb-small')
  const row = el('div', 'tb-row tb-wrap')
  const carve = button(t('ui.spare.carve', { n: SPARES.shards }), () => world.carveSpare(), 'amber')
  const brew = button(t('ui.spare.brew', { n: SPARES.serum }), () => world.brewSerum(), 'syringe')
  row.append(carve, brew)
  sec.append(el('div', 'tb-small tb-muted', t('ui.spare.hint')), have, row, shards, serum)
  const update = (): void => {
    const s = lab.state
    setText(have, t('ui.spare.have', { a: s.spareAmber, b: s.spareBones }))
    setText(shards, t('ui.fever.shards', { n: world.expedition.state.amberShards, max: FEVER.shardsPerEgg }))
    setText(serum, t('ui.spare.serum', { n: s.serum, max: SPARES.serumMax, p: Math.round(SPARES.region * 100) }))
    serum.classList.toggle('tb-good', s.serum > 0)
    setDisabled(carve, lab.spares < 1)
    setDisabled(brew, !lab.canBrew)
  }
  update()
  return { root: sec, update }
}
