import { t, type TranslationKey } from '../../i18n'
import { GRANT_IDS, GRANT_PRIZE } from '../../game/endgame/Grants'
import { PALETTE_COUNT, SHOP_PALETTES_END, TOTAL_PALETTES } from '../../game/progression/Wardrobe'
import { SYNERGIES, synergyLevel, type SynergyId } from '../../game/progression/Synergy'
import { PALETTES } from '../../render/people/specialists'
import { packCredit } from '../packsBlock'
import { ENERGY, MASTERY_HATCH, SPECIALIST } from '../../game/config'
import { formatNumber } from '../../game/format'
import {
  ABILITY_OF, abilityName, pieceName, GEAR_SLOTS, SPECIALIST_COLOR, SPECIALIST_IDS,
  specialistName, specialistRole, xpToNext, pendingSpec, specialistRank, type SpecialistId,
} from '../../game/SpecialistSystem'
import { hasNews } from '../../game/crew/SquadLife'
import { iconImg } from '../../render/IconArt'
import { bar, button, el, newDot, section, setDisabled, setText, toggle, tip } from '../dom'
import { livePortrait } from '../livePortrait'
import { squadBlock } from '../squadBlock'
import { parkBonusBlock } from '../parkBonus'
import { resourcesBlock } from '../resources'
import { crewBlock } from '../crewBlock'
import { hurtBlock } from '../hurtBlock'
import { paintBlock } from '../liveryBlock'
import { tacticsBlock } from '../tactics'
import { calibrationBlock, moduleRow, sealMarks, type ModuleRow } from '../calibrationBlock'
import { nextCost, type UpgradeCost } from '../../game/progression/Calibration'
import { pulseOf, STANCES, type Stance } from '../../game/combat/Affinity'
import type { TabRender } from '../types'

/** (L2·46) Sub-vista de la pestaña: Equipo o Guardarropa (sobrevive a las reconstrucciones). */
let wardrobeView = false

/** (L5·61) Especialistas con el diario abierto: tampoco se pliega al rehacer la pestaña. */
const reading = new Set<SpecialistId>()

/** Especialistas con «Personalizar» desplegado: elegir una rama rehace la pestaña y no debe plegarlos. */
const customizing = new Set<SpecialistId>()

const paletteName = (p: number): string => t((p < SHOP_PALETTES_END ? `palette.${p}` : `wardrobe.grant${p - SHOP_PALETTES_END}`) as TranslationKey)

/** Cómo se consigue una paleta de las Subvenciones Científicas. */
function paletteGrant(p: number): string {
  const id = GRANT_IDS.find((g) => { const z = GRANT_PRIZE[g]; return 'palette' in z && z.palette === p - SHOP_PALETTES_END })
  return id ? t('photo.need.grant', { name: t(`grant.${id}.name`) }) : ''
}

/** Equipo: nivel, energía, habilidad, líder y mejoras de equipo de campo de cada especialista. */
/** Los saltos a una sección del equipo (calibración, reliquias, mascota) no llevan al Guardarropa. */
export function openEquipment(): void {
  wardrobeView = false
}

export const renderTeamTab: TabRender = (root, { world }) => {
  const team = world.team
  const views = el('div', 'tb-choice')
  const equipBtn = button(t('ui.team.viewEquip'), () => setView(false))
  const wardBtn = button(t('ui.team.viewWard'), () => setView(true))
  views.append(equipBtn, wardBtn)
  root.append(views)
  const equipEls: HTMLElement[] = []
  const wardEls: HTMLElement[] = []
  const folds: (() => void)[] = []
  function setView(w: boolean): void {
    wardrobeView = w
    equipBtn.classList.toggle('active', !w)
    wardBtn.classList.toggle('active', w)
    for (const e of equipEls) e.hidden = w
    for (const e of wardEls) e.hidden = !w
    for (const show of folds) show()
    if (w) paint.update()
  }
  const top = section(t('ui.team.title'), 'team')
  top.append(
    toggle(t('ui.team.auto'), team.state.autoAbilities, (v) => {
      team.state.autoAbilities = v
    }),
    toggle(t('hud.autoUltTip'), world.expedition.state.autoUltimate, (v) => world.setAutoUltimate(v)),
    toggle(t('hud.autoLvlTip'), world.expedition.state.autoAdvance, (v) => world.setAutoAdvance(v)),
  )
  root.append(top)
  equipEls.push(top)
  // Los heridos y lo que se juega esta salida.
  const hurt = hurtBlock(world)
  root.append(hurt.root)
  equipEls.push(hurt.root)
  // (Extra·4) Taller de calibración: mejorar todo de una vez o dejar que lo haga solo.
  const cal = calibrationBlock(world)
  root.append(cal.root)
  if (world.panelShown('calibration')) equipEls.push(cal.root)
  else cal.root.hidden = true
  // (L3) Formación, Ímpetu, Insumos de Campo y monitor de desempeño.
  const tac = tacticsBlock(world)
  root.append(tac.root)
  equipEls.push(tac.root)

  // (L4·14–17) Reliquias, cría acompañante, dron y vehículo.
  const gearUp = crewBlock(world)
  root.append(gearUp.root)
  equipEls.push(gearUp.root)

  // (L4·46) Pintura de los vehículos, en el Guardarropa.
  const paint = paintBlock(world)
  root.append(paint.root)
  wardEls.push(paint.root)

  // (F5·43) Sinergias de pareja y diálogos.
  const crew = section(t('ui.crew.title'), 'expedition')
  const synLines: { node: HTMLDivElement; a: SpecialistId; b: SpecialistId; id: SynergyId }[] = []
  for (const s of SYNERGIES) {
    const node = el('div', 'tb-small')
    crew.append(node)
    synLines.push({ node, a: s.a, b: s.b, id: s.id })
  }
  crew.append(toggle(t('ui.crew.banter'), world.settings.banter, (v) => {
    world.settings.banter = v
  }))
  const piecesLine = el('div', 'tb-small tb-strong')
  crew.append(piecesLine)
  root.append(crew)
  const res = resourcesBlock(world)
  root.append(res.root)
  const bonus = parkBonusBlock(world)
  root.append(bonus.root)
  equipEls.push(crew, res.root, bonus.root)

  const cost: UpgradeCost = { funds: 0, stone: 0 }
  const updaters: (() => void)[] = []
  SPECIALIST_IDS.forEach((id, slot) => {
    const m = team.member(id)
    const card = el('div', 'tb-card tb-col')
    const head = el('div', 'tb-row')
    // (L5·66) Retrato vivo: la ropa del bioma, el ánimo y algún parpadeo.
    const live = livePortrait(world, id, slot)
    const portrait = live.root
    head.append(portrait)
    const who = el('div', 'tb-grow')
    const name = el('div', 'tb-strong', specialistName(id))
    name.style.color = `var(--s-${id})`
    const role = el('div', 'tb-muted tb-small')
    // (L4·18) Insignia de maestría: rango actual o el siguiente nivel que la otorga.
    const rank = el('div', 'tb-small tb-rank')
    who.append(name, role, rank)
    head.append(who)
    const leaderBtn = button('', () => world.setLeader(id), 'leader', 'tb-icon-btn')
    tip(leaderBtn, t('ui.team.makeLeader'))
    head.append(leaderBtn)
    card.append(head)

    const xp = bar('#a3e635')
    const energy = bar(SPECIALIST_COLOR[id])
    const abilityBtn = button(abilityName(ABILITY_OF[id]), () => world.useAbility(id), id === 'engineer' ? 'turret' : 'flame')
    const energyRow = el('div', 'tb-row')
    energyRow.append(energy.root, abilityBtn)
    card.append(xp.root, energyRow)
    equipEls.push(xp.root, energyRow)

    // (L4·2) Modo de disparo: estándar o táctico, con el pulso que emite cada uno.
    const stance = el('div', 'tb-col')
    stance.append(el('div', 'tb-small tb-strong', t('ui.stance.title')))
    const stanceRow = el('div', 'tb-choice')
    const stanceBtns: { s: Stance; b: HTMLButtonElement }[] = []
    for (const s of STANCES) {
      const pulse = pulseOf(id, s)
      const b = button(t(`stance.${id}.${s}.name`), () => world.setStance(id, s), `pulse_${pulse}`)
      tip(b, t('ui.stance.emits', { pulse: t(`pulse.${pulse}`) }))
      stanceBtns.push({ s, b })
      stanceRow.append(b)
    }
    const stanceHint = el('div', 'tb-small tb-muted')
    stance.append(stanceRow, stanceHint)
    card.append(stance)
    equipEls.push(stance)
    updaters.push(() => {
      const cur = world.expedition.state.stances[id]
      for (const { s, b } of stanceBtns) b.classList.toggle('active', s === cur)
      setText(stanceHint, `${t('ui.stance.emits', { pulse: t(`pulse.${pulseOf(id, cur)}`) })}. ${t(`stance.${id}.${cur}.hint`)}`)
    })

    const gearRows: { btn: HTMLButtonElement; label: HTMLSpanElement; slot: (typeof GEAR_SLOTS)[number]; mod: ModuleRow; gems: ReturnType<typeof sealMarks> }[] = []
    for (const slot of GEAR_SLOTS) {
      const row = el('div', 'tb-row tb-small')
      const label = el('span', 'tb-grow')
      const btn = button('', () => world.upgradeGear(id, slot), 'funds')
      const gems = sealMarks()
      row.append(label, gems.root, btn)
      const mod = moduleRow(world, id, slot)
      card.append(row, mod.root)
      equipEls.push(row)
      gearRows.push({ btn, label, slot, mod, gems })
    }
    // (L5·61, 68, 70) Nombre, insignias de servicio y diario, plegados tras su botón.
    const life = squadBlock(world, id)
    const showLife = (): void => {
      const open = reading.has(id)
      life.root.hidden = wardrobeView || !open
      lifeBtn.classList.toggle('active', open)
      lifeBtn.setAttribute('aria-expanded', String(open))
    }
    const lifeBtn = button(t('ui.diary.title'), () => {
      if (!reading.delete(id)) reading.add(id)
      showLife()
    }, 'scroll')
    const lifeDot = newDot(lifeBtn)
    card.append(lifeBtn, life.root)
    equipEls.push(lifeBtn)
    folds.push(showLife)
    // (F5·39) Árbol de especialización y (F5·41) guardarropa, plegados tras un botón.
    const more = el('div', 'tb-col')
    const showMore = (): void => {
      const open = customizing.has(id)
      more.hidden = wardrobeView || !open
      moreBtn.classList.toggle('active', open)
      moreBtn.setAttribute('aria-expanded', String(open))
    }
    const moreBtn = button(t('ui.spec.customize'), () => {
      if (!customizing.delete(id)) customizing.add(id)
      showMore()
    })
    card.append(moreBtn, more)
    equipEls.push(moreBtn)
    folds.push(showMore)
    const treeTitle = el('div', 'tb-small tb-strong', t('ui.spec.tree'))
    more.append(treeTitle)
    const tierRows: { label: HTMLSpanElement; a: HTMLButtonElement; b: HTMLButtonElement }[] = []
    SPECIALIST.specLevels.forEach((lvl, i) => {
      const row = el('div', 'tb-row tb-small')
      const label = el('span', 'tb-grow')
      const a = button(t(`spec.${id}.branchA`), () => world.chooseSpec(id, i, 1))
      const b = button(t(`spec.${id}.branchB`), () => world.chooseSpec(id, i, 2))
      tip(a, t('ui.spec.aText', { n: Math.round((SPECIALIST.specAtk[i] ?? 0) * 100) }))
      tip(b, t('ui.spec.bText', { n: Math.round((SPECIALIST.specPower[i] ?? 0) * 100) }))
      row.append(label, a, b)
      more.append(row)
      tierRows.push({ label, a, b })
      void lvl
    })
    const ward = el('div', 'tb-col')
    card.append(ward)
    wardEls.push(ward)
    const wardTitle = el('div', 'tb-small tb-strong', t('ui.wardrobe.title'))
    const swatches = el('div', 'tb-row tb-wrap')
    const swBtns: HTMLButtonElement[] = []
    for (let p = 0; p < TOTAL_PALETTES; p++) {
      const sw = el('button', 'tb-swatch')
      sw.dataset['interactive'] = ''
      sw.style.background = PALETTES[p]?.[0] ?? SPECIALIST_COLOR[id]
      tip(sw, paletteName(p))
      sw.addEventListener('click', () => world.setPalette(id, p))
      swBtns.push(sw)
      swatches.append(sw)
    }
    // (L5·10) Uniformes de los paquetes, detrás de los del juego.
    const packBtns = world.packs.packs.flatMap((p) => p.uniforms.map((u) => {
      const key = `${p.id}/${u.id}`
      const sw = el('button', 'tb-swatch')
      sw.dataset['interactive'] = ''
      sw.style.background = u.main
      tip(sw, `${u.name} \u00b7 ${packCredit(p)}`)
      sw.addEventListener('click', () => world.setPackUniform(id, key))
      return { sw, key }
    }))
    const packRow = el('div', 'tb-row tb-wrap')
    if (packBtns.length > 0) packRow.append(el('span', 'tb-small tb-muted', t('ui.packs.yours')), ...packBtns.map((x) => x.sw))
    const packNote = el('div', 'tb-small tb-warn', t('ui.packs.missing'))
    const hat = toggle(t('ui.wardrobe.hideHat'), world.wardrobe[id].hideHat, (v) => world.setHideHat(id, v))
    const pieces = el('div', 'tb-small tb-muted')
    // (L2·46) Tier visual: Auto (el del equipo) o cualquiera ya alcanzado; cero estadísticas.
    const lookRow = el('div', 'tb-choice')
    const lookBtns: HTMLButtonElement[] = []
    for (let k = -1; k <= SPECIALIST.maxGearTier; k++) {
      const lb = button(k < 0 ? t('ui.wardrobe.lookAuto') : String(k), () => world.setLook(id, k))
      lookBtns.push(lb)
      lookRow.append(lb)
    }
    const palNote = el('div', 'tb-small tb-muted')
    ward.append(wardTitle, el('div', 'tb-small tb-muted', t('ui.wardrobe.look')), lookRow, swatches, packRow, packNote, palNote, hat, pieces)
    root.append(card)

    let lastLook = ''
    updaters.push(() => {
      // Retrato al día con el guardarropa y el equipo.
      const c = world.wardrobe[id]
      const unlocked = world.palettesUnlocked()
      const look = `${m.gear.gear}${m.gear.outfit}${m.gear.gadget}${c.palette}${c.hideHat ? 1 : 0}${c.look}${c.best}${unlocked}|${c.pack}|${world.endgame.shop.palettes}|${world.endgame.archive.grants}`
      if (look !== lastLook) {
        lastLook = look
        swBtns.forEach((s, i) => {
          s.classList.toggle('active', i === c.palette)
          s.classList.toggle('locked', !world.paletteAvailable(i))
          setDisabled(s, !world.paletteAvailable(i))
          // (L4·73) Las de las subvenciones dicen con cuál se ganan.
          if (i >= SHOP_PALETTES_END) tip(s, world.paletteAvailable(i) ? paletteName(i) : `${paletteName(i)} · ${paletteGrant(i)}`)
        })
        for (const x of packBtns) x.sw.classList.toggle('active', x.key === c.pack)
        packNote.hidden = c.pack === '' || world.packs.uniform(c.pack) >= 0
        lookBtns.forEach((b, i) => {
          b.classList.toggle('active', c.look === i - 1)
          setDisabled(b, i - 1 > c.best)
        })
        setText(palNote, t('ui.wardrobe.palettes', { n: unlocked, max: PALETTE_COUNT }))
        const names: string[] = []
        for (const slot of GEAR_SLOTS) for (let k = 1; k <= m.gear[slot]; k++) names.push(t(`piece.${slot}.${k}` as TranslationKey))
        setText(pieces, `${t('ui.pieces.count', { n: names.length, max: 15 })}${names.length ? ` · ${names.join(', ')}` : ''}`)
      }
      tierRows.forEach((r, i) => {
        const need = SPECIALIST.specLevels[i] ?? 99
        const v = m.spec[i] ?? 0
        setText(r.label, v === 0 ? t(m.level >= need ? 'ui.spec.choose' : 'ui.spec.locked', { n: need }) : t('ui.spec.chosen', { n: need }))
        r.a.classList.toggle('active', v === 1)
        r.b.classList.toggle('active', v === 2)
        setDisabled(r.a, v !== 0 ? v !== 1 : m.level < need)
        setDisabled(r.b, v !== 0 ? v !== 2 : m.level < need)
      })
      moreBtn.classList.toggle('tb-warn', pendingSpec(m) >= 0)
      const isLeader = team.leader === id
      leaderBtn.classList.toggle('active', isLeader)
      setText(role, `${specialistRole(id)} · ${t('ui.level', { n: m.level })}${isLeader ? ` · ${t('ui.team.leader')}` : ''}`)
      const rk = specialistRank(m.level)
      portrait.className = `tb-portrait rank-${rk}`
      live.update()
      if (!life.root.hidden) {
        life.update()
        world.openDiary(id)
      }
      lifeDot(hasNews(world.squad, id))
      rank.classList.toggle('tb-muted', rk === 0)
      const need = SPECIALIST.masteryLevels[rk]
      const now = rk > 0 ? t('ui.rank.now', { name: t(`rank.${rk}` as TranslationKey), p: Math.round(rk * SPECIALIST.masteryPerRank * 100) }) : ''
      setText(rank, now || (need === undefined ? '' : t('ui.rank.next', { name: t(`rank.${rk + 1}` as TranslationKey), n: need })))
      const ahead = need === undefined ? '' : t('ui.rank.next', { name: t(`rank.${rk + 1}` as TranslationKey), n: need })
      // (L5·65) Lo que trae el rango además de la contribución.
      tip(rank, [rk > 0 ? t('ui.rank.perk', { p: Math.round(rk * MASTERY_HATCH * 100) }) : '', ahead].filter(Boolean).join('\n'))
      xp.set(m.level >= SPECIALIST.maxLevel ? 1 : m.xp / xpToNext(m.level))
      energy.set(m.energy / ENERGY.max)
      setDisabled(abilityBtn, !team.isReady(id))
      for (const g of gearRows) {
        setText(g.label, pieceName(id, m, g.slot))
        g.gems.update(m.gear[g.slot], m.cal[g.slot])
        g.mod.update(wardrobeView)
        const c = nextCost(m, g.slot, cost)
        if (c === null) {
          setText(g.btn, t('ui.max'))
          setDisabled(g.btn, true)
        } else {
          const txt = formatNumber(c.funds) + (c.stone > 0 ? ` + ${c.stone}` : '')
          if (g.btn.textContent !== txt) {
            g.btn.replaceChildren(iconImg('funds'), document.createTextNode(formatNumber(c.funds) + (c.stone > 0 ? ' + ' : '')))
            if (c.stone > 0) g.btn.append(iconImg('stone'), document.createTextNode(String(c.stone)))
          }
          setDisabled(g.btn, world.funds < c.funds || world.resources.stone < c.stone)
        }
      }
    })
  })
  setView(wardrobeView)
  return () => {
    gearUp.update()
    cal.update()
    if (wardrobeView) paint.update()
    for (const s of synLines) {
      const lv = synergyLevel(team.state, s.a, s.b)
      setText(s.node, t('ui.crew.synergy', { name: t(`synergy.${s.id}.name`), a: specialistName(s.a), b: specialistName(s.b), lv, fx: t(`synergy.${s.id}.fx`) }))
      s.node.classList.toggle('tb-muted', lv === 0)
    }
    let total = 0
    for (const id of SPECIALIST_IDS) {
      const g = team.member(id).gear
      total += g.gear + g.outfit + g.gadget
    }
    setText(piecesLine, t('ui.pieces.team', { n: total, max: SPECIALIST_IDS.length * 15 }))
    res.update()
    tac.update()
    hurt.update()
    bonus.update()
    for (const u of updaters) u()
  }
}
