import { t } from '../../i18n'
import { LAB, MORPHS, SPARES } from '../../game/config'
import { formatClock, formatSpan } from '../../game/format'
import { regionFor, regionName } from '../../game/sanctuary/Genome'
import { SKELETON_BONUS, SKELETON_IDS, SKELETON_PIECES } from '../../game/sanctuary/Lab'
import { SPECIES, SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../../game/world/biomes'
import { bar, button, el, section, setDisabled, setLabel, setText, toggle, tip } from '../dom'
import { BIOME_ICON } from '../biomeIcons'
import { dinoPortraitUrl, portraitImg, skeletonPlateUrl } from '../portraits'
import { renderRdPane } from '../rdBlock'
import { subviews } from '../views'
import { breedBlock } from '../breedBlock'
import { catalystEggButton, commonPending, morphPips, morphsQueue, traitList } from '../morphs'
import { speciesTools } from '../speciesTools'
import { sequencerBlock } from '../sequencerBlock'
import { spareBlock } from '../spareBlock'
import { pieceGuide } from '../pieceGuideBlock'
import type { TabRender } from '../types'

/** (L4·60) Filtro «Morfos incompletos» del ADN; sobrevive a las reconstrucciones de la pestaña. */
let morphsOnly = false

/** Laboratorio (genética) y Centro de I+D. */
export const renderLabTab: TabRender = (outer, ctx) => subviews(outer, ctx, 'lab', (v) => t(`ui.lab.view.${v}`), { lab: renderLabPane, rd: renderRdPane })

/**
 * Laboratorio: incubadora (con Cámara Climática, catalizadores, inyección de Ámbar Puro y relevo automático),
 * Resonancia Genética, Laboratorio Vivo (Ámbar Puro, refinado y micro-muestras), Banco de Semillas Genéticas,
 * ADN por especie y esqueletos fósiles.
 */
const renderLabPane: TabRender = (root, { world }) => {
  const inc = world.incubator
  const lab = world.lab
  const head = section(t('ui.lab.incubator'), 'egg')
  const current = el('div', 'tb-row tb-strong')
  const progress = bar('#f59e0b')
  const detail = el('div', 'tb-small tb-muted')
  const queue = el('div', 'tb-row tb-small')
  // (L4·51–52) Qué puede salir de este huevo.
  const odds = el('div', 'tb-small')
  const regionLine = el('div', 'tb-small tb-good')
  head.append(current, progress.root, detail, odds, queue)

  // (12) Cámara Climática: un botón por bioma (icono), activo el sintonizado.
  const chamberLine = el('div', 'tb-small')
  const chamberRow = el('div', 'tb-choice')
  const chamberBtns = new Map<PlayableBiomeId, HTMLButtonElement>()
  for (const b of PLAYABLE_BIOMES) {
    const btn = button('', () => world.setChamber(b), BIOME_ICON[b])
    tip(btn, t(`biome.${b}.name`))
    chamberBtns.set(b, btn)
    chamberRow.append(btn)
  }
  head.append(chamberLine, chamberRow, regionLine)
  const follow = toggle(t('ui.lab.chamberFollow'), world.chamberAuto, (v) => world.setChamberAuto(v))
  tip(follow, t('ui.lab.chamberFollowHint'))
  if (world.canChamberAuto) head.append(follow)

  // (11) Catalizador de Morfo y (13) inyección de Ámbar Puro.
  const catalyst = toggle(t('ui.lab.catalyst', { a: LAB.catalystAmber, f: LAB.catalystFossils }), lab.state.catalystNext, (v) => world.setCatalyst(v))
  tip(catalyst, t('ui.lab.catalystHint', { n: LAB.catalystMult }))
  const inject = button(t('ui.lab.inject', { n: LAB.injectCost, p: Math.round(LAB.injectBoost * 100) }), () => world.injectAmber(), 'egg')
  const supreme = button(t('ui.lab.supreme', { n: LAB.supremeAmber }), () => world.supremeCatalyst(), 'morph')
  tip(supreme, t('ui.lab.supremeHint', { p: Math.round(MORPHS.crystalChance * 100) }))
  const boosts = el('div', 'tb-row tb-wrap')
  boosts.append(inject, supreme)
  // (L4·57) Relevo automático.
  const relay = toggle(t('ui.lab.autoEgg'), lab.state.autoEgg, (v) => world.setAutoEgg(v))
  tip(relay, t('ui.lab.autoEggHint'))
  const relayNext = el('div', 'tb-row tb-small tb-muted')
  const relayFace = portraitImg('', 'tb-mini')
  const relayText = el('span', '')
  relayNext.append(relayFace, relayText)
  head.append(catalyst, boosts, relay, relayNext)
  root.append(head)

  // (L5·4) Cría dirigida.
  const breed = section(t('ui.breed.title'), 'clade')
  breed.dataset['anchor'] = 'breed'
  const pairs = breedBlock(world)
  breed.append(pairs.root)
  if (world.panelShown('breeding')) root.append(breed)

  // (L4·58) Resonancia Genética.
  const reson = section(t('ui.reson.title'), 'resonance')
  reson.dataset['anchor'] = 'reson'
  const minutes = Math.round(LAB.resonanceSeconds / 60)
  reson.append(el('div', 'tb-small tb-muted', t('ui.reson.text', { t: minutes, d: Math.round(LAB.resonanceDna * 100), m: Math.round(LAB.resonanceMorph * 100) })))
  const resonLine = el('div', 'tb-small tb-strong')
  const resonBar = bar('#5eead4')
  const resonBtn = button(t('ui.reson.start', { n: LAB.resonanceCost }), () => world.startResonance(), 'resonance')
  const resonRow = el('div', 'tb-row')
  resonRow.append(resonLine, resonBar.root)
  reson.append(resonRow, resonBtn)
  if (world.panelShown('resonance')) root.append(reson)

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

  // (L4·53) Banco de Semillas Genéticas.
  const bank = section(t('ui.bank.title'), 'seed')
  bank.dataset['anchor'] = 'bank'
  bank.append(el('div', 'tb-small tb-muted', t('ui.bank.hint', { n: LAB.bankSlots })))
  const ready100: SpeciesId[] = []
  const applyBtns: HTMLButtonElement[] = []
  for (let slot = 0; slot < LAB.bankSlots; slot++) {
    const set = lab.state.bank[slot]
    const row = el('div', set ? 'tb-seed' : 'tb-seed empty')
    row.append(el('span', 'tb-seed-n', String(slot + 1)))
    if (!set) {
      row.append(el('div', 'tb-small tb-muted tb-grow', t('ui.bank.empty', { n: slot + 1 })))
      bank.append(row)
      continue
    }
    const body = el('div', 'tb-grow tb-small tb-strong', traitList(set))
    const apply = button('', () => {
      for (const id of world.bankTargets([])) world.applyBank(slot, id)
    }, 'dna')
    applyBtns.push(apply)
    row.append(body, apply, button(t('ui.bank.clear'), () => world.clearBank(slot)))
    bank.append(row)
  }
  if (world.panelShown('seeds')) root.append(bank)

  // (L5·51) Secuenciador: la hebra de la especie que se elija en la lista.
  const helix = sequencerBlock(world)
  root.append(helix.root)

  const dna = section(t('ui.lab.dna'), 'dna')
  dna.dataset['anchor'] = 'dna'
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
    const face = el('button', 'tb-face-btn')
    face.type = 'button'
    face.dataset['interactive'] = ''
    tip(face, t('ui.helix.show', { name: seen ? def.name : t('ui.album.unknown') }))
    face.setAttribute('aria-label', face.title)
    face.append(portraitImg(dinoPortraitUrl(id, false), seen ? 'tb-portrait-dino' : 'tb-portrait-dino unknown'))
    face.addEventListener('click', (ev) => {
      ev.stopPropagation()
      helix.show(id)
    })
    row.append(face)
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-strong', seen ? def.name : t('ui.album.unknown'))
    name.style.color = `var(--r-${def.rarity})`
    const amount = el('div', 'tb-small tb-muted')
    const b = bar('#5eead4')
    body.append(name, amount, b.root)
    if (seen) body.append(morphPips(world, id))
    const btn = button(t('ui.lab.prepare'), () => world.prepareEgg(id), 'egg')
    const cata = catalystEggButton(world, id)
    // (L4·57) Objetivo del relevo.
    const goal = button('', () => world.setEggTarget(id), 'target', lab.state.target === id ? 'tb-icon-btn active' : 'tb-icon-btn')
    tip(goal, t('ui.lab.target'))
    goal.setAttribute('aria-pressed', String(lab.state.target === id))
    const side = el('div', 'tb-row')
    side.append(goal, btn, cata.root)
    row.append(body, side)
    listed.push(id)
    cards.set(id, row)
    rows.set(id, () => {
      const have = inc.state.dna[id]
      setText(amount, t('ui.lab.dnaAmount', { have, need: def.dnaForEgg }))
      b.set(have / def.dnaForEgg)
      setDisabled(btn, !inc.canPrepare(id) || !world.park.enclosure(id))
      setDisabled(goal, !world.park.enclosure(id))
      // (L4·60) Con el filtro de morfos, el botón prepara un huevo ya catalizado.
      const boost = morphsOnly && commonPending(world, id)
      btn.hidden = boost
      cata.root.hidden = !boost
      if (boost) cata.update()
    })
  }
  // (L3·46) Búsqueda y orden del ADN.
  const list = el('div', 'tb-col tb-list')
  const noMorphs = el('div', 'tb-small tb-muted', t('ui.morphs.empty'))
  let visible: SpeciesId[] = []
  const tools = speciesTools(world, 'lab', () => arrange())
  const arrange = (): void => {
    visible = tools.apply(morphsOnly ? morphsQueue(world, listed) : listed)
    noMorphs.hidden = !morphsOnly || visible.length > 0
    const nodes: HTMLElement[] = []
    for (const id of visible) {
      const c = cards.get(id)
      if (c) nodes.push(c)
      rows.get(id)?.()
    }
    list.replaceChildren(...nodes)
  }
  if (listed.length > 1) dna.append(tools.root)
  // (L4·60) Diario de Mutaciones: solo las que tienen morfos pendientes, primero las más cerca de completarse.
  const onlyBtn = button(t('ui.morphs.filter'), () => {
    morphsOnly = !morphsOnly
    onlyBtn.classList.toggle('active', morphsOnly)
    onlyBtn.setAttribute('aria-pressed', String(morphsOnly))
    arrange()
  }, 'morph', morphsOnly ? 'active' : '')
  dna.append(onlyBtn, noMorphs)
  dna.append(list)
  arrange()
  if (hidden > 0) dna.append(el('div', 'tb-small tb-muted', t('ui.lab.undiscovered', { n: hidden })))
  root.append(dna)

  // (9) Esqueletos fósiles: placa con las piezas halladas y bono al completarlo.
  const bones = section(t('ui.lab.skeletons', { n: lab.completeCount, total: SKELETON_IDS.length }), 'trophy')
  bones.dataset['anchor'] = 'bones'
  bones.append(el('div', 'tb-small tb-muted', `${t('ui.lab.skeletonsHint')} ${t('ui.guide.tap')}`))
  const plates: (() => void)[] = []
  for (const id of SKELETON_IDS) {
    const card = el('div', 'tb-card tb-skeleton')
    const img = portraitImg(skeletonPlateUrl(id, lab.state.skeletons[id]), 'tb-plate')
    const body = el('div', 'tb-grow tb-col')
    const name = el('div', 'tb-strong tb-small', t(`skeleton.${id}`))
    const pieces = el('div', 'tb-small tb-muted')
    const bonus = el('div', 'tb-small', t(`skeleton.bonus.${SKELETON_BONUS[id]}`, { n: Math.round(LAB.skeletonBonus * 100) }))
    body.append(name, pieces, bonus)
    // (L5·53) Los huecos se tocan: dicen dónde buscar lo que falta.
    const guide = pieceGuide(world, id, () => {
      for (const p of plates) p()
    })
    card.append(img, body, guide.root)
    bones.append(card)
    let lastMask = -1
    plates.push(() => {
      guide.update()
      const mask = lab.state.skeletons[id]
      if (mask === lastMask) return
      lastMask = mask
      img.src = skeletonPlateUrl(id, mask)
      setText(pieces, lab.complete(id) ? t('ui.lab.skeletonDone') : t('ui.lab.skeletonPieces', { n: lab.pieces(id), max: SKELETON_PIECES.length }))
      bonus.classList.toggle('tb-muted', !lab.complete(id))
    })
  }
  // (L5·52) Repetidos y Sueros de Adaptación.
  const spares = spareBlock(world)
  if (world.panelShown('bones') || lab.spares + lab.state.serum > 0) root.append(bones, spares.root)

  let lastQueue = ''
  return () => {
    if (breed.isConnected) pairs.update()
    helix.update()
    spares.update()
    const e = inc.current
    if (e) {
      setText(current, `${SPECIES[e.species].name}${e.amber ? ` · ${t('ui.lab.amber')}` : ''}${e.rare ? ` · ${t('ui.lab.rare')}` : ''}${e.catalyst ? ` · ${t('ui.lab.catalyzed')}` : ''}${e.crystal ? ` · ${t('morph.amber_crystal')}` : ''}${e.pair ? ` · ${t('ui.breed.tag')}` : ''}`)
      progress.set(inc.currentRatio)
      const left = Math.max(0, inc.eggTime(e.species) - e.progress)
      const s = left / inc.rate
      setText(detail, t(inc.focusing ? 'ui.lab.focusing' : 'ui.lab.idle', { time: s >= 3600 ? formatSpan(s) : formatClock(s) }))
    } else {
      setText(current, t('ui.lab.noEgg'))
      progress.set(0)
      setText(detail, t('ui.lab.hint'))
    }
    odds.hidden = !e
    if (e) setText(odds, e.crystal ? t('ui.lab.morphSure') : t('ui.lab.morphChance', { n: Math.round(world.morphChance(e.species, e.catalyst) * 100) }))
    odds.classList.toggle('tb-good', e?.crystal === true || lab.resonating)
    const mark = e ? regionFor(e.species, lab.state.chamber) : null
    regionLine.hidden = mark === null
    if (mark) {
      const serum = lab.state.serum > 0
      setText(regionLine, t(serum ? 'ui.lab.regionSerum' : 'ui.lab.regionHint', { n: Math.round((MORPHS.regionChance + (serum ? SPARES.region : 0)) * 100), r: regionName(mark) }))
    }
    // Relevo automático.
    relayNext.hidden = !lab.state.autoEgg && lab.state.target === null
    if (!relayNext.hidden) {
      const goal = lab.state.target
      const next = lab.state.autoEgg ? world.nextAutoEgg() : goal
      relayFace.hidden = next === null
      if (next) relayFace.src = dinoPortraitUrl(next, false)
      setText(relayText, next === null ? t('ui.lab.autoNone') : `${t('ui.lab.autoNext', { name: SPECIES[next].name })}${goal && goal !== next ? ` · ${t('ui.lab.autoTarget', { name: SPECIES[goal].name })}` : ''}`)
    }
    const key = inc.state.queue.map((q) => q.species).join(',')
    if (key !== lastQueue) {
      lastQueue = key
      queue.replaceChildren(document.createTextNode(t('ui.lab.queue', { n: inc.state.queue.length, max: inc.queueMax })))
      for (const q of inc.state.queue.slice(1)) queue.append(portraitImg(dinoPortraitUrl(q.species, q.rare), 'tb-mini'))
    }
    // Cámara Climática.
    const ch = lab.state.chamber
    const origin = e ? SPECIES[e.species].biome : null
    const chText = ch === null
      ? t('ui.lab.chamberOff')
      : world.chamberMatches
        ? t('ui.lab.chamberOn', { b: t(`biome.${ch}.name`), n: Math.round(LAB.chamberBonus * 100) })
        : t('ui.lab.chamberOther', { b: t(`biome.${ch}.name`), o: origin ? t(`biome.${origin}.name`) : '-' })
    setText(chamberLine, t('ui.pair', { a: t('ui.lab.chamber'), b: `${chText}${world.chamberAuto ? ` · ${t('ui.lab.chamberAuto')}` : ''}` }))
    for (const [b, btn] of chamberBtns) btn.classList.toggle('active', b === ch)
    setDisabled(inject, !e || lab.state.pureAmber < LAB.injectCost)
    setDisabled(supreme, !world.canSupreme)
    // Resonancia.
    const rl = lab.state.resonanceLeft
    setText(resonLine, rl > 0 ? t('ui.reson.left', { time: formatClock(rl) }) : t('ui.reson.off'))
    resonLine.classList.toggle('tb-good', rl > 0)
    resonBar.set(rl / LAB.resonanceMax)
    setLabel(resonBtn, rl > 0 ? t('ui.reson.extend', { t: minutes, n: LAB.resonanceCost }) : t('ui.reson.start', { n: LAB.resonanceCost }))
    setDisabled(resonBtn, lab.state.pureAmber < LAB.resonanceCost || rl >= LAB.resonanceMax)
    // Banco de Semillas.
    if (applyBtns.length > 0) {
      const n = world.bankTargets(ready100).length
      for (const b of applyBtns) {
        setLabel(b, t('ui.bank.apply', { n }))
        setDisabled(b, n === 0)
      }
    }
    // Laboratorio Vivo.
    setText(amberLine, t('ui.lab.pureAmber', { n: lab.state.pureAmber }))
    let ready = 0
    for (const id of SPECIES_IDS) if (world.canRefine(id)) ready++
    setText(refineLine, ready > 0 ? t('ui.lab.refineReady', { n: ready }) : t('ui.lab.refineNone'))
    setDisabled(refineBtn, ready === 0)
    const s = lab.state
    setText(sampleLine, s.sample !== null
      ? t('ui.lab.sampleReady', { k: t(`sample.${s.sample}`), time: formatClock(s.sampleLeft) })
      : s.boostLeft > 0
        ? t('ui.lab.sampleBoost', { n: Math.round(LAB.sampleBoost * 100), time: formatClock(s.boostLeft) })
        : t('ui.lab.sampleNext', { time: formatClock(LAB.sampleEvery - s.sampleTimer) }))
    setDisabled(sampleBtn, s.sample === null)
    sampleBtn.hidden = s.sample === null
    for (const id of visible) rows.get(id)?.()
    for (const p of plates) p()
  }
}
