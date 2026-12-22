import { t, type TranslationKey } from '../../i18n'
import { INCUBATOR, LAB } from '../../game/config'
import { formatClock } from '../../game/format'
import { eggSeconds } from '../../game/IncubatorSystem'
import { SKELETON_BONUS, SKELETON_IDS, SKELETON_PIECES } from '../../game/sanctuary/Lab'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../../game/world/biomes'
import type { IconId } from '../../render/IconArt'
import { bar, button, el, section, setDisabled, setText, toggle } from '../dom'
import { dinoPortraitUrl, portraitImg, skeletonPlateUrl } from '../portraits'
import { speciesTools } from '../speciesTools'
import type { TabRender } from '../types'

const BIOME_ICON: Readonly<Record<PlayableBiomeId, IconId>> = {
  fern_valley: 'biome_fern', amber_canyon: 'biome_canyon', tar_marsh: 'biome_marsh',
  frost_plateau: 'biome_boreal', coral_lagoon: 'biome_lagoon', ash_peaks: 'biome_caldera', geothermal_rift: 'biome_rift',
}

/**
 * Laboratorio: incubadora (con Cámara Climática, Catalizador de Morfo e inyección de Ámbar Puro),
 * Laboratorio Vivo (Ámbar Puro, refinado y micro-muestras), ADN por especie y esqueletos fósiles.
 */
export const renderLabTab: TabRender = (root, { world }) => {
  const inc = world.incubator
  const lab = world.lab
  const head = section(t('ui.lab.incubator'), 'egg')
  const current = el('div', 'tb-row tb-strong')
  const progress = bar('#f59e0b')
  const detail = el('div', 'tb-small tb-muted')
  const queue = el('div', 'tb-row tb-small')
  head.append(current, progress.root, detail, queue)

  // (12) Cámara Climática: un botón por bioma (icono), activo el sintonizado.
  const chamberLine = el('div', 'tb-small')
  const chamberRow = el('div', 'tb-choice')
  const chamberBtns = new Map<PlayableBiomeId, HTMLButtonElement>()
  for (const b of PLAYABLE_BIOMES) {
    const btn = button('', () => world.setChamber(b), BIOME_ICON[b])
    btn.title = t(`biome.${b}.name` as TranslationKey)
    chamberBtns.set(b, btn)
    chamberRow.append(btn)
  }
  head.append(chamberLine, chamberRow)

  // (11) Catalizador de Morfo y (13) inyección de Ámbar Puro.
  const catalyst = toggle(t('ui.lab.catalyst', { a: LAB.catalystAmber, f: LAB.catalystFossils }), lab.state.catalystNext, (v) => world.setCatalyst(v))
  catalyst.title = t('ui.lab.catalystHint', { n: LAB.catalystMult })
  const inject = button(t('ui.lab.inject', { n: LAB.injectCost, p: Math.round(LAB.injectBoost * 100) }), () => world.injectAmber(), 'egg')
  head.append(catalyst, inject)
  root.append(head)

  // (13/15) Laboratorio Vivo.
  const live = section(t('ui.lab.live'), 'lab')
  const amberLine = el('div', 'tb-row tb-strong')
  const refineLine = el('div', 'tb-small tb-muted')
  const refineBtn = button(t('ui.lab.refineAll'), () => {
    for (const id of SPECIES_IDS) world.refine(id)
  }, 'dna')
  const auto = toggle(t('ui.lab.autoRefine'), lab.state.autoRefine, (v) => world.setAutoRefine(v))
  const sampleLine = el('div', 'tb-small')
  const sampleBtn = button(t('ui.lab.collect'), () => world.collectSample(), 'dna')
  const sampleRow = el('div', 'tb-row')
  sampleRow.append(sampleLine, sampleBtn)
  sampleLine.classList.add('tb-grow')
  live.append(amberLine, refineLine, refineBtn, auto, sampleRow)
  root.append(live)

  const dna = section(t('ui.lab.dna'), 'dna')
  const rows = new Map<SpeciesId, () => void>()
  const cards = new Map<SpeciesId, HTMLElement>()
  const listed: SpeciesId[] = []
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
    name.style.color = `var(--r-${def.rarity})`
    const amount = el('div', 'tb-small tb-muted')
    const b = bar('#5eead4')
    body.append(name, amount, b.root)
    const btn = button(t('ui.lab.prepare'), () => world.prepareEgg(id), 'egg')
    row.append(body, btn)
    listed.push(id)
    cards.set(id, row)
    rows.set(id, () => {
      const have = inc.state.dna[id]
      setText(amount, t('ui.lab.dnaAmount', { have, need: def.dnaForEgg }))
      b.set(have / def.dnaForEgg)
      setDisabled(btn, !inc.canPrepare(id) || !world.park.enclosure(id))
    })
  }
  // (L3·46) Búsqueda y orden del ADN.
  const list = el('div', 'tb-col tb-list')
  let visible: SpeciesId[] = []
  const tools = speciesTools(world, 'lab', () => arrange())
  const arrange = (): void => {
    visible = tools.apply(listed)
    const nodes: HTMLElement[] = []
    for (const id of visible) {
      const c = cards.get(id)
      if (c) nodes.push(c)
      rows.get(id)?.()
    }
    list.replaceChildren(...nodes)
  }
  if (listed.length > 1) dna.append(tools.root)
  dna.append(list)
  arrange()
  if (hidden > 0) dna.append(el('div', 'tb-small tb-muted', t('ui.lab.undiscovered', { n: hidden })))
  root.append(dna)

  // (9) Esqueletos fósiles: placa con las piezas halladas y bono al completarlo.
  const bones = section(t('ui.lab.skeletons', { n: lab.completeCount, total: SKELETON_IDS.length }), 'trophy')
  bones.append(el('div', 'tb-small tb-muted', t('ui.lab.skeletonsHint')))
  const plates: (() => void)[] = []
  for (const id of SKELETON_IDS) {
    const card = el('div', 'tb-card tb-skeleton')
    const img = portraitImg(skeletonPlateUrl(id, lab.state.skeletons[id]), 'tb-plate')
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-strong tb-small', t(`skeleton.${id}` as TranslationKey))
    const pieces = el('div', 'tb-small tb-muted')
    const bonus = el('div', 'tb-small', t(`skeleton.bonus.${SKELETON_BONUS[id]}` as TranslationKey, { n: Math.round(LAB.skeletonBonus * 100) }))
    body.append(name, pieces, bonus)
    card.append(img, body)
    bones.append(card)
    let lastMask = -1
    plates.push(() => {
      const mask = lab.state.skeletons[id]
      if (mask === lastMask) return
      lastMask = mask
      img.src = skeletonPlateUrl(id, mask)
      const missing: string[] = []
      for (let i = 0; i < SKELETON_PIECES.length; i++) if (!lab.hasPiece(id, i)) missing.push(t(`skeleton.piece.${SKELETON_PIECES[i] ?? 'skull'}` as TranslationKey))
      setText(pieces, lab.complete(id) ? t('ui.lab.skeletonDone') : t('ui.lab.skeletonPieces', { n: lab.pieces(id), max: SKELETON_PIECES.length, list: missing.join(', ') }))
      bonus.classList.toggle('tb-muted', !lab.complete(id))
    })
  }
  root.append(bones)

  let lastQueue = ''
  return () => {
    const e = inc.current
    if (e) {
      setText(current, `${SPECIES[e.species].name}${e.amber ? ` · ${t('ui.lab.amber')}` : ''}${e.rare ? ` · ${t('ui.lab.rare')}` : ''}${e.catalyst ? ` · ${t('ui.lab.catalyzed')}` : ''}`)
      progress.set(inc.currentRatio)
      const left = Math.max(0, eggSeconds(e.species) - e.progress)
      setText(detail, t(inc.focusing ? 'ui.lab.focusing' : 'ui.lab.idle', { time: formatClock(left / inc.speedMult) }))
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
    // Cámara Climática.
    const ch = lab.state.chamber
    const origin = e ? SPECIES[e.species].biome : null
    const chText = ch === null
      ? t('ui.lab.chamberOff')
      : world.chamberMatches
        ? t('ui.lab.chamberOn', { b: t(`biome.${ch}.name` as TranslationKey), n: Math.round(LAB.chamberBonus * 100) })
        : t('ui.lab.chamberOther', { b: t(`biome.${ch}.name` as TranslationKey), o: origin ? t(`biome.${origin}.name` as TranslationKey) : '-' })
    setText(chamberLine, `${t('ui.lab.chamber')}: ${chText}${world.chamberAuto ? ` · ${t('ui.lab.chamberAuto')}` : ''}`)
    for (const [b, btn] of chamberBtns) btn.classList.toggle('active', b === ch)
    setDisabled(inject, !e || lab.state.pureAmber < LAB.injectCost)
    // Laboratorio Vivo.
    setText(amberLine, t('ui.lab.pureAmber', { n: lab.state.pureAmber }))
    let ready = 0
    for (const id of SPECIES_IDS) if (world.canRefine(id)) ready++
    setText(refineLine, ready > 0 ? t('ui.lab.refineReady', { n: ready }) : t('ui.lab.refineNone'))
    setDisabled(refineBtn, ready === 0)
    const s = lab.state
    setText(sampleLine, s.sample !== null
      ? t('ui.lab.sampleReady', { k: t(`sample.${s.sample}` as TranslationKey), time: formatClock(s.sampleLeft) })
      : s.boostLeft > 0
        ? t('ui.lab.sampleBoost', { n: Math.round(LAB.sampleBoost * 100), time: formatClock(s.boostLeft) })
        : t('ui.lab.sampleNext', { time: formatClock(LAB.sampleEvery - s.sampleTimer) }))
    setDisabled(sampleBtn, s.sample === null)
    sampleBtn.hidden = s.sample === null
    for (const id of visible) rows.get(id)?.()
    for (const p of plates) p()
  }
}
