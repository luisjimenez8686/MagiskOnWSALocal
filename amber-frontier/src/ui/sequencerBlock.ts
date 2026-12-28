import { GENOME } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { button, el, section, setText, tip } from './dom'
import { dinoPortraitUrl, helixUrl, portraitImg } from './portraits'

/** Especie en el Secuenciador; null = la del huevo en curso o la más leída. Sobrevive a las reconstrucciones de la pestaña. */
let shown: SpeciesId | null = null
const STEPS = [GENOME.slot1, GENOME.slot2, GENOME.slot3] as const

/**
 * (L5·51) Secuenciador: la doble hélice de una especie, con los colores de su isla, llena hasta donde se ha leído su genoma. Las tres
 * marcas son los huecos de rasgo.
 */
export function sequencerBlock(world: GameWorld): { root: HTMLElement; show(id: SpeciesId): void; update(): void } {
  const inc = world.incubator
  const pool = SPECIES_IDS.filter((id) => world.album.state.entries[id].seen || inc.state.dna[id] > 0)
  const sec = section(t('ui.helix.title'), 'dna')
  sec.dataset['anchor'] = 'helix'
  sec.hidden = pool.length === 0
  const card = el('div', 'tb-card tb-col')
  const head = el('div', 'tb-row')
  const face = portraitImg('', 'tb-portrait-dino')
  const name = el('div', 'tb-strong')
  const amount = el('div', 'tb-small tb-muted')
  const mid = el('div', 'tb-grow')
  mid.append(name, amount)
  const step = (d: number): void => {
    const at = now()
    shown = pool[(pool.indexOf(at) + d + pool.length) % pool.length] ?? at
    update()
  }
  const prev = button('\u2039', () => step(-1))
  const next = button('\u203a', () => step(1))
  tip(prev, t('ui.real.prev'))
  tip(next, t('ui.real.next'))
  prev.hidden = next.hidden = pool.length < 2
  head.append(face, mid, prev, next)
  const helix = el('div', 'tb-helix')
  const dim = el('div', 'tb-helix-strand')
  const lit = el('div', 'tb-helix-strand')
  const read = el('div', 'tb-helix-read')
  read.append(lit)
  helix.append(dim, read)
  const marks = STEPS.map((n) => {
    const m = el('span', 'cal-gem tb-helix-mark s3')
    m.style.left = `${n}%`
    helix.append(m)
    return { n, m }
  })
  const purity = el('div', 'tb-small tb-strong')
  const goal = el('div', 'tb-small tb-muted')
  card.append(head, helix, purity, goal)
  sec.append(card)
  if (pool.length > 1) sec.append(el('div', 'tb-small tb-muted', t('ui.helix.hint')))

  /** Por defecto, la del huevo; si no hay, la que más se ha leído. */
  function now(): SpeciesId {
    if (shown && pool.includes(shown)) return shown
    const egg = inc.current?.species
    if (egg && pool.includes(egg)) return egg
    let best = pool[0] ?? 'triceratops'
    for (const id of pool) if (world.genome.purity(id) > world.genome.purity(best)) best = id
    return best
  }
  let drawn: SpeciesId | null = null
  let filled = -1
  function update(): void {
    if (pool.length === 0) return
    const id = now()
    const p = Math.floor(world.genome.purity(id))
    if (id !== drawn) {
      drawn = id
      face.src = dinoPortraitUrl(id, false)
      setText(name, world.album.state.entries[id].seen ? SPECIES[id].name : t('ui.album.unknown'))
      face.classList.toggle('unknown', !world.album.state.entries[id].seen)
      name.style.color = `var(--r-${SPECIES[id].rarity})`
      dim.style.backgroundImage = `url(${helixUrl(id, false)})`
      lit.style.backgroundImage = `url(${helixUrl(id, true)})`
      filled = -1
    }
    setText(amount, t('ui.lab.dnaAmount', { have: inc.state.dna[id], need: SPECIES[id].dnaForEgg }))
    if (p === filled) return
    filled = p
    read.style.width = `${p}%`
    setText(purity, t('ui.helix.purity', { n: p }))
    const after = STEPS.find((n) => p < n)
    setText(goal, after === undefined ? t('ui.helix.done') : t('ui.helix.next', { n: after, have: world.genome.slots(id), max: STEPS.length }))
    goal.classList.toggle('tb-good', after === undefined)
    for (const q of marks) q.m.classList.toggle('on', p >= q.n)
  }
  update()
  return {
    root: sec,
    show(id) {
      shown = id
      update()
      sec.scrollIntoView({ block: 'nearest' })
    },
    update,
  }
}
