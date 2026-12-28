import type { GameWorld } from '../game/GameWorld'
import { CLADE_BONUS, CLADE_FACE, CLADE_IDS, CLADE_SPECIES, cladeBonusAt, cladeOrder, type CladeId, type CladeTier } from '../game/progression/Cladogram'
import { CLADE } from '../game/config'
import { PALEO, periodName, SPECIES, type Period, type SpeciesId } from '../game/speciesCatalog'
import { t } from '../i18n'
import { TREE_ORDER } from '../render/CladeArt'
import { bar, button, el, section, tip } from './dom'
import { cladeTreeUrl, dinoPortraitUrl, portraitImg } from './portraits'

/** Árbol abierto y rama elegida; sobreviven a las reconstrucciones de la pestaña. */
let open = false
let branch: CladeId | null = null

const AGE: Readonly<Record<Period, number>> = { devonian: 0, permian: 1, triassic: 2, jurassic: 3, cretaceous: 4 }
/** Color de la barra según el escalón (rama seca, viva o dorada). */
const TIER_BAR = ['#94a3b8', '#84cc16', '#fbbf24'] as const

const bonusText = (id: CladeId, tier: CladeTier): string => t(`clade.fx.${CLADE_BONUS[id]}`, { n: Math.round(cladeBonusAt(id, tier) * 100) })

/** (L4·55) Cladograma evolutivo: ocho ramas que brotan de un tronco común; al tocar una se despliegan sus especies. */
export function cladeBlock(world: GameWorld, onSpecies: (id: SpeciesId) => void): HTMLElement {
  const clade = world.cladogram
  const sec = section(t('ui.clade.title', { n: clade.atLeast(2), total: CLADE_IDS.length }), 'clade')
  sec.dataset['anchor'] = 'clade'
  const toggleBtn = button('', () => {
    open = !open
    paint()
  }, 'clade')
  const label = document.createTextNode('')
  toggleBtn.append(label)
  const panel = el('div', 'tb-clade')
  const tips = el('div', 'tb-clade-tips')
  const tree = portraitImg('', 'tb-clade-tree')
  const detail = el('div', 'tb-col')
  panel.append(tips, tree, detail)
  sec.append(el('div', 'tb-small tb-muted', t('ui.clade.hint')), toggleBtn, panel)

  const tipBtns = TREE_ORDER.map((id) => {
    const b = el('button', `tb-clade-tip tier${clade.tier(id)}`)
    b.type = 'button'
    b.setAttribute('data-interactive', '')
    tip(b, t(`clade.${id}`))
    b.append(portraitImg(dinoPortraitUrl(CLADE_FACE[id], false), clade.have[id] > 0 ? 'tb-clade-face' : 'tb-clade-face unknown'), el('span', '', `${clade.have[id]}/${CLADE_SPECIES[id].length}`))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      branch = branch === id ? null : id
      paint()
    })
    tips.append(b)
    return { id, b }
  })

  const paint = (): void => {
    label.textContent = open ? t('ui.clade.hide') : t('ui.clade.show')
    toggleBtn.classList.toggle('active', open)
    toggleBtn.setAttribute('aria-expanded', String(open))
    panel.hidden = !open
    if (!open) return
    tree.src = cladeTreeUrl(TREE_ORDER.map((id) => clade.tier(id)), branch === null ? -1 : TREE_ORDER.indexOf(branch))
    for (const { id, b } of tipBtns) {
      b.classList.toggle('active', id === branch)
      b.setAttribute('aria-pressed', String(id === branch))
    }
    detail.replaceChildren()
    if (branch === null) {
      // Sin rama elegida, el resumen de lo que ya da el árbol.
      for (const id of TREE_ORDER) {
        const tier = clade.tier(id)
        if (tier > 0) detail.append(el('div', 'tb-small tb-good', t('ui.pair', { a: t(`clade.${id}`), b: bonusText(id, tier) })))
      }
      return
    }
    detail.append(branchDetail(branch))
  }

  const branchDetail = (id: CladeId): HTMLElement => {
    const all = CLADE_SPECIES[id]
    const have = clade.have[id]
    const tier = clade.tier(id)
    const box = el('div', 'tb-card tb-col')
    const row = el('div', 'tb-row')
    row.append(el('div', 'tb-strong tb-grow', t(`clade.${id}`)), el('div', 'tb-small', `${have}/${all.length}`))
    // Barra con las dos muescas: la mitad y el total.
    const b = bar(TIER_BAR[tier])
    b.root.classList.add('tb-notched')
    b.set(have / all.length)
    const mark = el('span', 'tb-notch')
    const half = Math.ceil(all.length * CLADE.half)
    mark.style.left = `${(half / all.length) * 100}%`
    b.root.append(mark)
    box.append(row, b.root)
    if (tier === 2) box.append(el('div', 'tb-small tb-good', t('ui.clade.done', { fx: bonusText(id, 2) })))
    else {
      if (tier === 1) box.append(el('div', 'tb-small tb-good', t('ui.clade.now', { fx: bonusText(id, 1) })))
      box.append(el('div', 'tb-small', t('ui.clade.next', { n: (tier === 1 ? all.length : half) - have, fx: bonusText(id, tier === 1 ? 2 : 1) })))
    }
    // Sus especies, de la más antigua a la más reciente.
    let period: Period | null = null
    let line: HTMLElement | null = null
    for (const s of cladeOrder(all, (x) => AGE[PALEO[x][0]])) {
      const p = PALEO[s][0]
      if (p !== period || !line) {
        period = p
        box.append(el('div', 'tb-small tb-muted tb-period', periodName(p)))
        line = el('div', 'tb-kin')
        box.append(line)
      }
      line.append(kin(s))
    }
    return box
  }

  const kin = (id: SpeciesId): HTMLElement => {
    const seen = world.album.state.entries[id].seen
    const known = world.studied(id)
    const b = el('button', known ? 'tb-kin-item' : 'tb-kin-item pending')
    b.type = 'button'
    b.setAttribute('data-interactive', '')
    tip(b, seen ? SPECIES[id].name : t('ui.album.unknown'))
    b.append(portraitImg(dinoPortraitUrl(id, false), seen ? 'tb-strip-img' : 'tb-strip-img unknown'))
    b.addEventListener('click', (ev) => {
      ev.stopPropagation()
      onSpecies(id)
    })
    return b
  }
  paint()
  return sec
}
