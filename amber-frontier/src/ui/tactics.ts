import { t } from '../i18n'
import { FEVER, FIELD_SUPPLIES, TACTICS } from '../game/config'
import { FORMATIONS, type Formation } from '../game/combat/Combat'
import { QUICK_IDS } from '../game/crew/FieldCrew'
import { SUPPLY_IDS, supplyCost } from '../game/combat/FieldSupplies'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { STATUS_IDS } from '../game/combat/Status'
import { SPECIALIST_IDS, specialistName } from '../game/SpecialistSystem'
import { button, el, section, setDisabled, setText, toggle } from './dom'

/** Módulo de vista: el monitor se recuerda abierto o cerrado entre reconstrucciones. */
let monitorOpen = false

/**
 * (L3·3/5/7/8) Bloque táctico de la pestaña Equipo: formación en 1 clic, Ímpetu, Maniobra
 * Coordinada, Insumos de Campo y el monitor de desempeño plegable con el estado del combate.
 */
export function tacticsBlock(world: GameWorld): { root: HTMLElement; update: () => void } {
  const root = section(t('ui.formation.title'), 'team')
  const exp = world.expedition

  // Formaciones.
  const forms = el('div', 'tb-choice')
  const formBtns: { f: Formation; b: HTMLButtonElement }[] = []
  for (const f of FORMATIONS) {
    const b = button(t(`ui.formation.${f}`), () => world.setFormation(f))
    formBtns.push({ f, b })
    forms.append(b)
  }
  const formHint = el('div', 'tb-small tb-muted')
  const momentum = el('div', 'tb-small')
  const combo = el('div', 'tb-small tb-muted')
  // (L4·7–9) Domo de Emergencia, esquirlas de ámbar y objetivo prioritario.
  const dome = el('div', 'tb-small')
  const shards = el('div', 'tb-small')
  root.append(forms, formHint, momentum, combo, dome, shards, el('div', 'tb-small tb-muted', t('ui.lock.hint')))

  // Insumos de Campo.
  root.append(el('div', 'tb-small tb-strong', t('ui.supplies.title')))
  const rows: { id: (typeof SUPPLY_IDS)[number]; stock: HTMLDivElement; btn: HTMLButtonElement; msg: HTMLDivElement }[] = []
  const useBtns: { id: (typeof QUICK_IDS)[number]; use: HTMLButtonElement }[] = []
  for (const id of SUPPLY_IDS) {
    const c = supplyCost(id)
    const row = el('div', 'tb-col')
    const head = el('div', 'tb-row')
    head.append(el('span', 'tb-small tb-strong tb-grow', t(`ui.supplies.${id}`)))
    const stock = el('div', 'tb-small')
    head.append(stock)
    const msg = el('div', 'tb-small tb-warn')
    const btn = button(t('ui.supplies.craft', { w: c.wood, s: c.stone, r: c.rations }), () => {
      const r = world.craft(id)
      setText(msg, r === 'materials' ? t('ui.supplies.missing') : r === 'max' ? t('ui.supplies.full') : '')
    })
    row.append(head, el('div', 'tb-small tb-muted', t(`ui.supplies.${id}.hint`)), btn, msg)
    // (L4·19) Batería y Kit: uso inmediato y automático contra Jefes Apex.
    const quick = QUICK_IDS.find((q) => q === id)
    if (quick !== undefined) {
      const line = el('div', 'tb-row tb-wrap')
      const use = button(t('ui.supplies.use'), () => world.useQuick(quick), quick === 'battery' ? 'overcharge' : 'repairkit')
      line.append(use, toggle(t('ui.supplies.auto'), world.crew.auto[quick], (v) => world.setAutoQuick(quick, v)))
      row.append(line)
      useBtns.push({ id: quick, use })
    }
    root.append(row)
    rows.push({ id, stock, btn, msg })
  }

  // Monitor de desempeño (plegable) y estado del combate.
  const monBtn = button('', () => {
    monitorOpen = !monitorOpen
    paint()
  })
  const mon = el('div', 'tb-col')
  mon.append(el('div', 'tb-small tb-strong', t('ui.monitor.title')))
  const monRows = SPECIALIST_IDS.map((id) => {
    const r = el('div', 'tb-small')
    mon.append(r)
    return { id, r }
  })
  const status = el('div', 'tb-small tb-col')
  mon.append(status)
  root.append(monBtn, mon)

  const statusLines = [el('div', 'tb-small'), el('div', 'tb-small'), el('div', 'tb-small'), el('div', 'tb-small'), el('div', 'tb-small'), el('div', 'tb-small')]
  status.append(...statusLines)

  function paint(): void {
    setText(monBtn, t(monitorOpen ? 'ui.monitor.hide' : 'ui.monitor.show'))
    mon.hidden = !monitorOpen
  }
  paint()

  const update = (): void => {
    const st = exp.state
    for (const { f, b } of formBtns) b.classList.toggle('active', f === st.formation)
    setText(formHint, t(`ui.formation.hint.${st.formation}`))
    setText(momentum, t('ui.momentum', { n: st.momentum, p: Math.round(st.momentum * TACTICS.momentumPer * 100) }))
    const partner = exp.comboPartner
    setText(combo, partner === null ? '' : t('ui.combo.hint', { name: specialistName(exp.leader), partner: specialistName(partner) }))
    setText(dome, t(st.domeUsed ? 'ui.dome.used' : 'ui.dome.ready'))
    dome.classList.toggle('tb-muted', st.domeUsed)
    setText(shards, t('ui.fever.shards', { n: st.amberShards, max: FEVER.shardsPerEgg }))
    for (const r of rows) {
      setText(r.stock, t('ui.supplies.stock', { n: world.supplies[r.id], max: FIELD_SUPPLIES.max }))
      setDisabled(r.btn, world.supplies[r.id] >= FIELD_SUPPLIES.max)
    }
    for (const u of useBtns) setDisabled(u.use, !exp.canQuick(u.id))
    if (!monitorOpen) return
    const perf = exp.squad.perf
    for (const { id, r } of monRows) {
      setText(r, t('ui.monitor.row', {
        name: specialistName(id),
        dps: formatNumber(Math.round(perf.rate('dmg', id))),
        heal: formatNumber(Math.round(perf.total('heal', id))),
        block: formatNumber(Math.round(perf.total('block', id))),
        dna: formatNumber(Math.round(perf.total('dna', id))),
      }))
    }
    const e = exp.event
    const sq = exp.squad
    const fighting = exp.hasEvent && e.kind === 'encounter' && e.active
    const active = fighting ? STATUS_IDS.filter((s) => e.status[s] > 0).map((s) => t(`status.${s}`)) : []
    const lines = [
      fighting && e.elite && e.affix !== 'none' ? t('ui.combat.elite', { affix: t(`combat.affix.${e.affix}`) }) : '',
      sq.adrenaline > 0 ? t('ui.combat.adrenaline', { s: Math.ceil(sq.adrenaline) }) : '',
      sq.slowed ? t('ui.combat.slowed') : '',
      fighting && sq.camouflaged ? t('ui.combat.camo') : '',
      fighting && e.boss && e.unleashed ? t('ui.combat.unleashed') : '',
      active.length > 0 ? t('ui.combat.status', { list: active.join(', ') }) : '',
    ]
    for (let i = 0; i < statusLines.length; i++) {
      const node = statusLines[i]
      if (!node) continue
      const txt = lines[i] ?? ''
      setText(node, txt)
      node.hidden = txt === ''
    }
  }
  update()
  return { root, update }
}
