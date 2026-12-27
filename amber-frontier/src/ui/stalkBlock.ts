import { t, type TranslationKey } from '../i18n'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { STUDY_KINDS, studyAct, type StudyAct } from '../game/StudyActs'
import type { IconId } from '../render/IconArt'
import { ATTACK_PLANS, canCharge } from '../game/Standoff'
import { button, choice, el, section, setDisabled, setLabel, setText } from './dom'
import { sealRow } from './herdBlock'

export const STUDY_ICON: Readonly<Record<StudyAct, IconId>> = {
  hunt: 'stalk_hunt', duel: 'stalk_duel', romp: 'stalk_romp', pounce: 'stalk_pounce', dive: 'stalk_dive', shoal: 'stalk_shoal', roar: 'stalk_roar', call: 'stalk_call', young: 'stalk_young',
}

/** Todo lo que se puede presenciar: tres escenas de cada especie de la partida. */
const STUDIES_TOTAL = SPECIES_IDS.length * STUDY_KINDS.length

/** Lo que está haciendo el equipo mientras acecha. */
function stage(world: GameWorld): TranslationKey {
  const k = world.expedition.stalk
  if (k.open) return k.near ? 'ui.stalk.now.meet' : 'ui.stalk.now.walk'
  if (k.facing) return k.phase === 'face' ? 'ui.stalk.now.face' : k.phase === 'stand' ? 'ui.stalk.now.stand' : 'ui.stalk.now.calm'
  return k.chased ? 'ui.stalk.now.flee' : k.phase === 'bluff' ? 'ui.stalk.now.bluff' : k.phase === 'bolt' ? 'ui.stalk.now.bolt' : k.phase === 'rest' ? 'ui.stalk.now.rest' : k.phase === 'watch' || k.phase === 'study' ? 'ui.stalk.now.watch' : 'ui.stalk.now.trail'
}

/** Botón que encarga un rastro (o lo deja). `id`: esa especie; sin ella, la primera que aparezca. */
function orderButton(world: GameWorld, id: SpeciesId | 'any'): { root: HTMLButtonElement; update: () => void } {
  const exp = world.expedition
  const mine = (): boolean => (id === 'any' ? exp.state.stalk.wanted !== null : exp.state.stalk.wanted === id)
  const root = button('', () => world.orderStalk(mine() ? null : id), 'station_stalk')
  const update = (): void => {
    setLabel(root, t(mine() ? 'ui.stalk.cancel' : 'ui.stalk.go'))
    root.classList.toggle('active', mine())
    setDisabled(root, !mine() && (exp.stalk.on || exp.raid !== null || exp.state.stalk.rest > 0 || !exp.canStalk(id)))
  }
  update()
  return { root, update }
}

/** «El Acecho» en el Mapa: qué es, por dónde va y el encargo de seguir un rastro. */
export function stalkBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const exp = world.expedition
  const root = section(t('ui.stalk.title'), 'station_stalk')
  const state = el('div', 'tb-small tb-strong')
  const order = orderButton(world, 'any')
  const row = el('div', 'tb-row')
  const count = el('div', 'tb-small tb-grow')
  row.append(count, order.root)
  root.append(el('div', 'tb-small tb-muted', t('ui.stalk.info')), state, row, el('div', 'tb-small tb-muted', t('ui.stalk.hint')), el('div', 'tb-small tb-muted', t('ui.attack.plan')))
  root.append(choice(ATTACK_PLANS.map((value) => ({ value, label: t(`ui.attack.plan.${value}`) })), world.settings.onAttack, (v) => {
    world.settings.onAttack = v
  }))
  const update = (): void => {
    const k = exp.stalk
    const s = exp.state.stalk
    setText(count, t('ui.stalk.count', { n: world.album.studyCount, max: STUDIES_TOTAL }))
    setText(state, k.on ? t(stage(world), { name: SPECIES[k.species].name })
      : s.wanted !== null ? t('ui.stalk.wanted', { name: s.wanted === 'any' ? t('ui.stalk.any') : SPECIES[s.wanted].name })
        : s.rest > 0 ? t('ui.stalk.resting', { n: s.rest })
          : exp.canStalk() ? t('ui.stalk.ready') : t('ui.stalk.none'))
    order.update()
  }
  update()
  return { root, update }
}

/** Sellos de los tres estudios de una especie, y el botón para ir a por los que falten. `null` si aún no se sabe acechar. */
export function studySeals(world: GameWorld, id: SpeciesId): HTMLElement | null {
  if (!world.expedition.stalkKnown) return null
  const seen = world.album.state.entries[id].studies
  const box = el('div', 'tb-col')
  box.append(el('div', 'tb-small tb-strong', t('ui.stalk.seals')))
  const seals = STUDY_KINDS.map((kind, i) => {
    const act = studyAct(id, kind)
    return { icon: STUDY_ICON[act], name: t(`stalk.act.${act}`), on: (seen & (1 << i)) !== 0 }
  })
  // Quien puede cargar tiene uno más: haberle aguantado la mirada.
  if (canCharge(id)) seals.push({ icon: 'stalk_face', name: t('ui.attack.seal'), on: world.album.state.entries[id].faced > 0 })
  box.append(sealRow(seals))
  if (world.expedition.canStalk(id)) {
    const order = orderButton(world, id)
    // La ficha no se repinta sola: el botón se pone al día al pulsarlo.
    order.root.addEventListener('click', () => order.update())
    box.append(order.root)
  }
  return box
}
