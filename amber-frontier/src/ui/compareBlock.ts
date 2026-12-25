import { formatSpan } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { cladeOf } from '../game/progression/Cladogram'
import { dietName, PALEO, periodName, rarityName, SPECIES, SPECIES_IDS, TEMPERAMENT_OF, temperamentName, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { COMPARE_COLOR } from '../render/ScaleArt'
import { button, el, tip } from './dom'
import { compareChartUrl, dinoPortraitUrl, portraitImg } from './portraits'
import { metresText, midKg, weightShort } from './realFacts'

/** Comparación abierta y con quién; sobreviven a las reconstrucciones de la pestaña. */
let open = false
let rival: SpeciesId | null = null

/** Diferencia de tamaño que mejor enseña la escala: los dos se ven bien y no hay duda de cuál es mayor. */
const TELLING = Math.log(2.6)

function suggest(id: SpeciesId, seen: readonly SpeciesId[]): SpeciesId | null {
  const m = PALEO[id][1]
  let best: SpeciesId | null = null
  let gap = Infinity
  for (const o of seen) {
    const d = Math.abs(Math.abs(Math.log(PALEO[o][1] / m)) - TELLING)
    if (d < gap) {
      gap = d
      best = o
    }
  }
  return best
}

/** (L4·56) Comparador de escala: dos especies descubiertas y una persona de 1,7 m, con sus datos en paralelo. */
export function compareBlock(world: GameWorld, id: SpeciesId): HTMLElement {
  const box = el('div', 'tb-col tb-duel')
  const toggleBtn = button('', () => {
    open = !open
    paint()
  }, 'compare')
  const label = document.createTextNode('')
  toggleBtn.append(label)
  const panel = el('div', 'tb-col')
  box.append(toggleBtn, panel)

  const paint = (): void => {
    label.textContent = open ? t('ui.compare.close') : t('ui.compare.open')
    toggleBtn.classList.toggle('active', open)
    toggleBtn.setAttribute('aria-expanded', String(open))
    panel.replaceChildren()
    panel.hidden = !open
    if (!open) return
    const seen = SPECIES_IDS.filter((o) => o !== id && world.album.state.entries[o].seen)
    if (seen.length === 0) {
      panel.append(el('div', 'tb-small tb-muted', t('ui.compare.none')))
      return
    }
    const other = rival !== null && rival !== id && seen.includes(rival) ? rival : suggest(id, seen) ?? seen[0]!
    // Con quién: una tira de retratos que se desplaza de lado.
    panel.append(el('div', 'tb-small tb-muted', t('ui.compare.with')))
    const strip = el('div', 'tb-strip')
    let current: HTMLElement | null = null
    for (const o of seen) {
      const b = el('button', o === other ? 'tb-strip-item active' : 'tb-strip-item')
      b.type = 'button'
      b.setAttribute('data-interactive', '')
      tip(b, SPECIES[o].name)
      b.setAttribute('aria-pressed', String(o === other))
      b.append(portraitImg(dinoPortraitUrl(o, false), 'tb-strip-img'))
      b.addEventListener('click', (ev) => {
        ev.stopPropagation()
        rival = o
        const at = strip.scrollLeft
        paint()
        const again = panel.querySelector('.tb-strip')
        if (again) again.scrollLeft = at
      })
      if (o === other) current = b
      strip.append(b)
    }
    // La rueda mueve la tira de lado.
    strip.addEventListener('wheel', (ev) => {
      if (ev.deltaY === 0 || strip.scrollWidth <= strip.clientWidth) return
      ev.preventDefault()
      strip.scrollLeft += ev.deltaY
    }, { passive: false })
    panel.append(strip)

    const ma = PALEO[id][1]
    const mb = PALEO[other][1]
    const chart = document.createElement('img')
    chart.className = 'tb-paleo-scale'
    chart.src = compareChartUrl(id, ma, other, mb)
    chart.alt = ''
    chart.draggable = false
    panel.append(chart)

    const big = ma >= mb ? id : other
    const small = big === id ? other : id
    const ratio = Math.max(ma, mb) / Math.min(ma, mb)
    panel.append(el('div', 'tb-small tb-strong', ratio < 1.1 ? t('ui.compare.same') : t('ui.compare.longer', { a: SPECIES[big].name, b: SPECIES[small].name, n: ratio >= 10 ? String(Math.round(ratio)) : ratio.toFixed(1).replace(/\.0$/, '') })))

    const table = el('div', 'tb-versus')
    const cell = (text: string, cls = ''): void => void table.append(el('div', `tb-small ${cls}`, text))
    cell('')
    for (const [i, s] of [id, other].entries()) {
      const h = el('div', 'tb-small tb-strong', SPECIES[s].name)
      h.style.borderBottomColor = COMPARE_COLOR[i === 0 ? 0 : 1]
      h.classList.add('tb-versus-head')
      table.append(h)
    }
    // El mayor de cada fila numérica va destacado.
    const row = (name: string, a: string, b: string, more = 0): void => {
      cell(name, 'tb-muted')
      cell(a, more > 0 ? 'tb-strong' : '')
      cell(b, more < 0 ? 'tb-strong' : '')
    }
    const A = SPECIES[id]
    const B = SPECIES[other]
    row(t('ui.compare.length'), metresText(id), metresText(other), ma - mb)
    row(t('ui.real.weight'), weightShort(id), weightShort(other), midKg(id) - midKg(other))
    row(t('ui.compare.period'), periodName(PALEO[id][0]), periodName(PALEO[other][0]))
    row(t('ui.compare.clade'), t(`clade.${cladeOf(id)}`), t(`clade.${cladeOf(other)}`))
    row(t('ui.compare.diet'), dietName(A.diet), dietName(B.diet))
    row(t('ui.compare.rarity'), rarityName(A.rarity), rarityName(B.rarity))
    row(t('ui.compare.temper'), temperamentName(TEMPERAMENT_OF[id]), temperamentName(TEMPERAMENT_OF[other]))
    row(t('ui.compare.appeal'), String(A.appeal), String(B.appeal), A.appeal - B.appeal)
    row(t('ui.compare.fence'), String(A.fenceReq), String(B.fenceReq), A.fenceReq - B.fenceReq)
    row(t('ui.compare.dna'), String(A.dnaForEgg), String(B.dnaForEgg), A.dnaForEgg - B.dnaForEgg)
    row(t('ui.compare.egg'), formatSpan(A.incubationMinutes * 60), formatSpan(B.incubationMinutes * 60), A.incubationMinutes - B.incubationMinutes)
    panel.append(table)
    if (current) strip.scrollLeft = Math.max(0, current.offsetLeft - strip.clientWidth / 2)
  }
  paint()
  return box
}
