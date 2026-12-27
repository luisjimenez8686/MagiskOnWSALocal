import type { GameWorld } from '../game/GameWorld'
import { islandOf, seedFrom } from '../game/world/Island'
import { BIOMES, isPlayableBiome, type BiomeId } from '../game/world/biomes'
import { t } from '../i18n'
import { ISLE_MAP_H, ISLE_MAP_W, paintIslandMap } from '../render/IslandMap'
import { button, copyText, el, section, setDisabled, setText } from './dom'

/**
 * Semilla del mundo: la que genera todas las islas de la partida. Se puede copiar para compartirla, escribir otra (número o
 * palabra) o pedir una al azar, y ver cómo quedaría la isla elegida antes de desembarcar en ese mundo.
 */
export function worldBlock(world: GameWorld, selected: () => BiomeId): { root: HTMLElement; update(): void } {
  const root = section(t('ui.seed.title'), 'seed')
  const now = el('div', 'tb-strong tb-grow')
  const copy = button(t('ui.sector.copy'), () => {
    void copyText(String(world.expedition.campaign.seed)).then((ok) => setText(copy, t(ok ? 'ui.sector.copied' : 'ui.sector.shareFail')))
  })
  const head = el('div', 'tb-row')
  head.append(now, copy)
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.seed.placeholder')
  input.maxLength = 40
  input.dataset['interactive'] = ''
  input.value = String(world.expedition.campaign.seed)
  const random = button(t('ui.seed.random'), () => {
    input.value = String(world.randomSeed())
  }, 'rotate')
  const row = el('div', 'tb-row')
  row.append(input, random)
  const what = el('div', 'tb-small')
  const map = el('canvas', 'tb-isle')
  map.width = ISLE_MAP_W
  map.height = ISLE_MAP_H
  const keep = el('div', 'tb-small tb-muted', t('ui.seed.keep'))
  const go = button(t('ui.seed.apply'), () => {
    const seed = seedFrom(input.value)
    if (seed !== null && world.setSeed(seed)) setText(copy, t('ui.sector.copy'))
  }, 'expedition')
  root.append(el('div', 'tb-small tb-muted', t('ui.seed.text')), head, row, what, map, go, keep)

  let key = ''
  return {
    root,
    update: () => {
      const s = world.expedition.campaign
      const seed = seedFrom(input.value)
      const pick = selected()
      const biome = isPlayableBiome(pick) ? pick : s.biome
      const own = seed === s.seed
      const seen = world.atlas.state.wonders[biome]
      const k = `${s.seed}|${s.cleared}|${s.biome}|${seed}|${biome}|${seen}`
      if (k === key) return
      key = k
      setText(now, t('ui.seed.current', { n: s.seed }))
      setText(what, seed === null ? t('ui.seed.empty') : t('ui.seed.other', { n: seed, biome: BIOMES[biome].name }))
      map.hidden = seed === null
      if (seed !== null) paintIslandMap(map, islandOf(biome, seed), -1, 0, seen, world.forksKnown)
      setDisabled(go, seed === null || own)
      keep.hidden = own || seed === null
    },
  }
}
