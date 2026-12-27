import { NIGHT_WATCH } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { appearsIn } from '../game/demo'
import { NOCTURNAL } from '../game/nocturnal'
import { ALL_SPECIES, SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { el, section, setText, toggle } from './dom'

/** (L5·27) Guardia nocturna: el interruptor y qué fauna de esta isla anda de noche (por su nombre, si ya se conoce). */
export function watchBlock(world: GameWorld): { root: HTMLElement; update(): void } {
  const root = section(t('panel.nightWatch.name'), 'moon')
  root.dataset['anchor'] = 'watch'
  const fauna = el('div', 'tb-small tb-watch')
  root.append(
    toggle(t('ui.map.watch'), world.expedition.state.nightWatch, (v) => world.setNightWatch(v)),
    el('div', 'tb-small tb-muted', t('ui.map.watchHint', { n: Math.round(NIGHT_WATCH.fauna * 100) })),
    fauna,
  )
  let shown = ''
  const update = (): void => {
    const { biome } = world.expedition.state
    const key = `${biome}${world.album.seenCount}`
    if (key === shown) return
    shown = key
    const known: string[] = []
    let hidden = 0
    for (const s of ALL_SPECIES) {
      if (NOCTURNAL[s.id] === undefined || !appearsIn(s, biome)) continue
      if (world.album.state.entries[s.id].seen) known.push(SPECIES[s.id].name)
      else hidden++
    }
    if (hidden > 0) known.push(t('ui.map.watchMore', { n: hidden }))
    fauna.hidden = known.length === 0
    setText(fauna, t('ui.map.watchFauna', { names: known.join(', ') }))
  }
  update()
  return { root, update }
}

/** Línea de la ficha: por qué se cree que andaba de noche; null si no es de esas. */
export function nightLine(id: SpeciesId): HTMLElement | null {
  const why = NOCTURNAL[id]
  if (why === undefined) return null
  const box = el('div', 'tb-row tb-small tb-trust')
  box.append(iconImg('moon'), el('div', 'tb-grow', t(`ui.album.nightWhy.${why}`)))
  return box
}
