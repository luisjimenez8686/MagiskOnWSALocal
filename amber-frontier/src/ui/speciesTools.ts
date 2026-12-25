import type { GameWorld } from '../game/GameWorld'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { matchesQuery, sortSpecies, SPECIES_SORTS, type SpeciesFacts, type SpeciesSort } from '../game/speciesQuery'
import { t } from '../i18n'
import { button, el, setText, tip } from './dom'

/** Atributo de los campos cuyo foco y cursor sobreviven a una reconstrucción de la pestaña (ver Tablet). */
export const KEEP_FOCUS = 'keep'

export type ToolsKey = 'park' | 'lab' | 'album'
/** Búsqueda y orden de cada pestaña; sobreviven a sus reconstrucciones, no a cerrar el juego. */
const state: Record<ToolsKey, { query: string; sort: SpeciesSort | null }> = {
  park: { query: '', sort: null },
  lab: { query: '', sort: null },
  album: { query: '', sort: null },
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
  root.append(row, sorts, none)

  const facts = factsOf(world)
  return {
    root,
    apply(ids, extraName, total = ids.length) {
      const seen = world.album.state.entries
      const hit = ids.filter((id) => st.query.trim() === '' || (seen[id].seen && matchesQuery(st.query, SPECIES[id].name, id, extraName?.(id) ?? '')))
      setText(count, t('sort.count', { n: hit.length, total }))
      none.hidden = hit.length > 0 || ids.length === 0
      clear.hidden = st.query === ''
      return st.sort === null ? hit : sortSpecies(hit, st.sort, facts)
    },
  }
}
