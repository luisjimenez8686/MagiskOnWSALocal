import { t } from '../../i18n'
import { INCUBATOR } from '../../game/config'
import { formatClock } from '../../game/format'
import { eggSeconds } from '../../game/IncubatorSystem'
import { RARITY_COLOR, SPECIES, SPECIES_IDS } from '../../game/speciesCatalog'
import { bar, button, el, section, setDisabled, setText } from '../dom'
import { dinoPortraitUrl, portraitImg } from '../portraits'
import type { TabRender } from '../types'

/** Laboratorio: ADN por especie, preparar huevos, cola de la incubadora y enfoque. */
export const renderLabTab: TabRender = (root, { world }) => {
  const inc = world.incubator
  const head = section(t('ui.lab.incubator'), 'egg')
  const current = el('div', 'tb-row tb-strong')
  const progress = bar('#f59e0b')
  const detail = el('div', 'tb-small tb-muted')
  const queue = el('div', 'tb-row tb-small')
  head.append(current, progress.root, detail, queue)
  root.append(head)

  const dna = section(t('ui.lab.dna'), 'dna')
  const rows: (() => void)[] = []
  let hidden = 0
  for (const id of SPECIES_IDS) {
    const def = SPECIES[id]
    const seen = world.album.state.entries[id].seen
    // Con tantas especies, solo se listan las vistas o con ADN; el resto se resume en una línea.
    if (!seen && inc.state.dna[id] <= 0) {
      hidden++
      continue
    }
    const row = el('div', 'tb-card')
    row.append(portraitImg(dinoPortraitUrl(id, false), seen ? 'tb-portrait-dino' : 'tb-portrait-dino unknown'))
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-strong', seen ? def.name : t('ui.album.unknown'))
    name.style.color = RARITY_COLOR[def.rarity]
    const amount = el('div', 'tb-small tb-muted')
    const b = bar('#5eead4')
    body.append(name, amount, b.root)
    const btn = button(t('ui.lab.prepare'), () => world.prepareEgg(id), 'egg')
    row.append(body, btn)
    dna.append(row)
    rows.push(() => {
      const have = inc.state.dna[id]
      setText(amount, t('ui.lab.dnaAmount', { have, need: def.dnaForEgg }))
      b.set(have / def.dnaForEgg)
      setDisabled(btn, !inc.canPrepare(id) || !world.park.enclosure(id))
    })
  }
  if (hidden > 0) dna.append(el('div', 'tb-small tb-muted', t('ui.lab.undiscovered', { n: hidden })))
  root.append(dna)

  let lastQueue = ''
  return () => {
    const e = inc.current
    if (e) {
      setText(current, `${SPECIES[e.species].name}${e.amber ? ` · ${t('ui.lab.amber')}` : ''}${e.rare ? ` · ${t('ui.lab.rare')}` : ''}`)
      progress.set(inc.currentRatio)
      const left = Math.max(0, eggSeconds(e.species) - e.progress)
      setText(detail, t(inc.focusing ? 'ui.lab.focusing' : 'ui.lab.idle', { time: formatClock(left) }))
    } else {
      setText(current, t('ui.lab.noEgg'))
      progress.set(0)
      setText(detail, t('ui.lab.hint'))
    }
    const key = inc.state.queue.map((q) => q.species).join(',')
    if (key !== lastQueue) {
      lastQueue = key
      queue.replaceChildren(document.createTextNode(t('ui.lab.queue', { n: inc.state.queue.length, max: INCUBATOR.queueMax })))
      for (const q of inc.state.queue.slice(1)) queue.append(portraitImg(dinoPortraitUrl(q.species, q.rare), 'tb-mini'))
    }
    for (const r of rows) r()
  }
}
