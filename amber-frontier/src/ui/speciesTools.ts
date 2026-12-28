import type { GameWorld } from '../game/GameWorld'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { chipFilter, chipFits, matchesQuery, sortSpecies, SPECIES_CHIPS, SPECIES_SORTS, type SpeciesChip, type SpeciesFacts, type SpeciesSort } from '../game/speciesQuery'
import { t } from '../i18n'
import { button, el, setText, tip } from './dom'

/** Atributo de los campos cuyo foco y cursor sobreviven a una reconstrucción de la pestaña (ver Tablet). */
export const KEEP_FOCUS = 'keep'

export type ToolsKey = 'park' | 'lab' | 'album'
/** Búsqueda, orden y filtros de cada pestaña; sobreviven a sus reconstrucciones, no a cerrar el juego. */
const state: Record<ToolsKey, { query: string; sort: SpeciesSort | null; chips: Set<SpeciesChip> }> = {
  park: { query: '', sort: null, chips: new Set() },
  lab: { query: '', sort: null, chips: new Set() },
  album: { query: '', sort: null, chips: new Set() },
}

export function factsOf(world: GameWorld): SpeciesFacts {
  return {
    welfare: (id) => world.park.enclosure(id)?.welfare ?? null,
    defeats: (id) => world.album.state.entries[id].defeats,
    genome: (id) => world.genome.purity(id),
  }
}

export interface SpeciesTools {
  root: HTMLElement
  /**
   * Ordena y filtra `ids` (en el orden propio de la pestaña si no hay orden elegido) y actualiza el recuento.
   * Una especie sin descubrir nunca coincide con una búsqueda: el buscador no desvela nombres.
   */
  apply(ids: readonly SpeciesId[], extraName?: (id: SpeciesId) => string | undefined, total?: number): SpeciesId[]
}

/** (L3·46) Buscador por nombre y orden por Rareza / Bienestar / Bajas / Genoma / Bioma (otra pulsación lo quita). */
export function speciesTools(world: GameWorld, key: ToolsKey, onChange: () => void): SpeciesTools {
  const st = state[key]
  const root = el('div', 'tb-tools')
  const input = el('input', 'tb-input tb-grow')
  input.type = 'search'
  input.placeholder = t('sort.search')
  input.setAttribute('aria-label', t('sort.search'))
  input.maxLength = 30
  input.value = st.query
  input.dataset['interactive'] = ''
  input.dataset[KEEP_FOCUS] = `search-${key}`
  const count = el('span', 'tb-small tb-muted')
  const clear = button('\u00d7', () => {
    input.value = ''
    st.query = ''
    onChange()
    input.focus()
  })
  tip(clear, t('sort.clear'))
  input.addEventListener('input', () => {
    st.query = input.value
    onChange()
  })
  const row = el('div', 'tb-row')
  row.append(input, clear, count)

  const sorts = el('div', 'tb-choice tb-sorts')
  sorts.setAttribute('role', 'group')
  sorts.setAttribute('aria-label', t('sort.label'))
  const btns = SPECIES_SORTS.map((s) => {
    const b = button(t(`sort.${s}`), () => {
      st.sort = st.sort === s ? null : s
      paint()
      onChange()
    })
    sorts.append(b)
    return { s, b }
  })
  const none = el('div', 'tb-small tb-muted', t('sort.none'))
  const paint = (): void => {
    for (const { s, b } of btns) {
      b.classList.toggle('active', st.sort === s)
      b.setAttribute('aria-pressed', String(st.sort === s))
    }
  }
  paint()
  root.append(row, sorts)

  // (L5·58) Filtros rápidos: lo que pide atención en los recintos. Se pueden sumar varios.
  const chips = el('div', 'tb-choice tb-chips')
  chips.setAttribute('role', 'group')
  chips.setAttribute('aria-label', t('chip.label'))
  const chipBtns = key === 'lab' ? [] : SPECIES_CHIPS.map((c) => {
    const b = button('', () => {
      if (!st.chips.delete(c)) st.chips.add(c)
      onChange()
    })
    chips.append(b)
    return { c, b }
  })
  if (chipBtns.length > 0) root.append(chips)
  root.append(none)

  const facts = factsOf(world)
  return {
    root,
    apply(ids, extraName, total = ids.length) {
      const seen = world.album.state.entries
      for (const { c, b } of chipBtns) {
        let n = 0
        for (const id of ids) if (chipFits(world, c, id)) n++
        const on = st.chips.has(c)
        // Uno que se queda sin nadie se suelta solo: no deja la lista vacía sin que se sepa por qué.
        if (on && n === 0) st.chips.delete(c)
        setText(b, n > 0 ? t('chip.count', { name: t(`chip.${c}`), n }) : t(`chip.${c}`))
        b.disabled = n === 0
        b.classList.toggle('active', on && n > 0)
        b.setAttribute('aria-pressed', String(on && n > 0))
      }
      const hit = chipFilter(world, [...st.chips], ids).filter((id) => st.query.trim() === '' || (seen[id].seen && matchesQuery(st.query, SPECIES[id].name, id, extraName?.(id) ?? '')))
      setText(count, t('sort.count', { n: hit.length, total }))
      none.hidden = hit.length > 0 || ids.length === 0
      clear.hidden = st.query === ''
      return st.sort === null ? hit : sortSpecies(hit, st.sort, facts)
    },
  }
}
