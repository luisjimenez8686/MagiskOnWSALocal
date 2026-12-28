import { COMBAT, ENDGAME, RAID, RETO, TRAVERSE } from '../game/config'
import { compareMarks, decodeReto, encodeReto, markOf, pairFits, readReto, retoAge, retoSpecies, type Reto } from '../game/endgame/Challenge'
import { DEMO_MODE } from '../game/demo'
import { clock, weeklyReward } from '../game/endgame/Endgame'
import { WEEKLY_MODS, type WeeklyMod } from '../game/endgame/WeeklyMods'
import { formatNumber } from '../game/format'
import type { GameWorld } from '../game/GameWorld'
import { isBiomeUnlocked } from '../game/ExpeditionSystem'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { currentLeg, TRAVERSE_WAVES } from '../game/world/Traverse'
import { BIOMES, V1_BIOMES, type BiomeId } from '../game/world/biomes'
import { t } from '../i18n'
import { iconImg } from '../render/IconArt'
import { BIOME_ICON } from './biomeIcons'
import { bar, button, copyText, el, section, setDisabled, setLabel, setText, tip } from './dom'
import { dinoPortraitUrl, portraitImg } from './portraits'
import type { TabRender } from './types'

export interface Block {
  root: HTMLElement
  update(): void
}

/** (L4·74–76) Vista Desafíos: Simulacro, Sin Fin, Reto entre amigos, Semanal y Travesía. */
export const renderChallengesPane: TabRender = (root, { world }) => {
  const live = raidLive(world)
  const blocks = [live, rush(world), endless(world), reto(world), weekly(world), traverse(world)]
  root.append(...blocks.map((b) => b.root))
  return () => {
    for (const b of blocks) b.update()
  }
}

/** Incursión en curso: por dónde va y cómo dejarla. */
export function raidLive(world: GameWorld): Block {
  const root = section(t('ui.raid.title'), 'dest_arena')
  root.classList.add('tb-weekly-on')
  const line = el('div', 'tb-strong')
  const b = bar('#fb923c')
  const home = el('div', 'tb-small tb-muted')
  root.append(line, b.root, home, button(t('ui.raid.leave'), () => world.leaveRaid(), 'expedition'))
  return {
    root,
    update: () => {
      const r = world.expedition.raid
      root.hidden = r === null
      if (!r) return
      const rushing = r.kind === 'rush'
      setText(line, rushing ? t('ui.raid.rush', { n: r.wave, max: RAID.rushBosses }) : t('ui.raid.endless', { n: r.wave, r: world.works.raids.depth }))
      b.set(rushing ? (r.wave - 1) / RAID.rushBosses : ((r.wave - 1) % RAID.endlessMark) / RAID.endlessMark)
      setText(home, t('ui.raid.home', { name: BIOMES[world.expedition.campaign.biome].name }))
    },
  }
}

/** Qué falta para abrir un desafío (en la demo no se abren). */
const lockText = (need: string): string => (DEMO_MODE ? t('ui.demo.lock') : need)

/** (74) Simulacro de Contención. */
function rush(world: GameWorld): Block {
  const root = section(t('ui.rush.title'), 'dest_arena')
  const lock = el('div', 'tb-small tb-muted', lockText(t('ui.rush.lock', { n: RAID.rushMinRuns })))
  const body = el('div', 'tb-stack')
  const bosses = el('div', 'tb-bosses')
  const times = el('div', 'tb-small tb-strong')
  const go = button(t('ui.rush.start'), () => world.startRush(), 'dest_arena')
  body.append(bosses, times, go)
  root.append(el('div', 'tb-small tb-muted', t('ui.rush.hint', { h: Math.round(RAID.rushHeal * 100), m: Math.round(RAID.rushMedicine * 100) })), lock, body)
  let key = ''
  let pays: HTMLElement[] = []
  return {
    root,
    update: () => {
      const ok = world.rushAvailable
      lock.hidden = ok
      body.hidden = !ok
      if (!ok) return
      const list = world.rushRoster().bosses
      const k = list.join()
      if (k !== key) {
        key = k
        pays = []
        bosses.replaceChildren(...list.map((id, i) => {
          const card = el('div', 'tb-boss')
          tip(card, t('ui.rush.pay', { n: i + 1, m: RAID.rushMedals[i] ?? 0, f: RAID.rushFossils[i] ?? 0 }))
          const pay = el('div', 'tb-row tb-small')
          pay.append(iconImg('medal'), el('span', '', String(RAID.rushMedals[i] ?? 0)), iconImg('fossil'), el('span', '', String(RAID.rushFossils[i] ?? 0)))
          card.append(portraitImg(dinoPortraitUrl(id, false)), el('div', 'tb-small tb-boss-name', SPECIES[id].name), pay)
          pays.push(card)
          return card
        }))
      }
      const r = world.works.raids
      pays.forEach((c, i) => c.classList.toggle('done', i < r.paid))
      const show = (s: number): string => (s > 0 ? clock(s) : '—')
      setText(times, t('ui.rush.times', { w: show(r.weekBest), b: show(r.best), n: r.wins }))
      setDisabled(go, world.expedition.raid !== null)
    },
  }
}

/** (75) Expedición Sin Fin. */
function endless(world: GameWorld): Block {
  const root = section(t('ui.endless.title'), 'dest_shaft')
  const lock = el('div', 'tb-small tb-muted', lockText(t('ui.endless.lock')))
  const body = el('div', 'tb-stack')
  const record = el('div', 'tb-strong')
  const from = el('div', 'tb-small')
  const go = button(t('ui.endless.start'), () => world.startEndless(), 'dest_shaft')
  body.append(record, from, go)
  root.append(el('div', 'tb-small tb-muted', t('ui.endless.hint', { n: RAID.endlessMark })), lock, body)
  return {
    root,
    update: () => {
      const ok = world.endlessAvailable
      lock.hidden = ok
      body.hidden = !ok
      if (!ok) return
      const r = world.works.raids
      setText(record, t('ui.endless.record', { n: r.depth }))
      // En plena incursión el punto de partida ya no se puede calcular con el escuadrón de campaña: se deja el último.
      if (world.expedition.raid === null) setText(from, [t('ui.endless.from', { n: world.endlessFrom }), r.dayPaid > 0 ? t('ui.endless.paid', { p: r.dayPaid }) : ''].filter(Boolean).join(' '))
      setDisabled(go, world.expedition.raid !== null)
    },
  }
}

/** Lo que se está escribiendo o eligiendo; se recuerda al reconstruir la pestaña. */
const form: { text: string; open: boolean; biome: BiomeId; mods: WeeklyMod[]; species: SpeciesId | null } = { text: '', open: false, biome: 'fern_valley', mods: [], species: null }

/** (76) Reto entre amigos: leer, crear, aceptar y compartir códigos RETO-XXXX. */
function reto(world: GameWorld): Block {
  const root = section(t('ui.reto.title'), 'reto')
  const lock = el('div', 'tb-small tb-muted', lockText(t('ui.weekly.locked', { n: ENDGAME.weeklyMinRuns })))
  const body = el('div', 'tb-col')
  root.append(el('div', 'tb-small tb-muted', t('ui.reto.hint')), lock, body)

  // Entrada: acepta el código suelto o el mensaje entero de un amigo.
  const line = el('div', 'tb-row')
  const input = el('input', 'tb-input tb-grow')
  input.placeholder = t('ui.reto.placeholder')
  input.maxLength = 400
  input.value = form.text
  input.spellcheck = false
  input.dataset['interactive'] = ''
  input.setAttribute('aria-label', t('ui.reto.title'))
  const load = (code: string): void => {
    form.text = input.value = `RETO-${code}`
    paintCard()
  }
  input.addEventListener('input', () => {
    form.text = input.value
    paintCard()
  })
  // Al terminar de pegar, la marca del amigo se guarda y el texto se queda en el código.
  const take = (): void => {
    const r = world.importReto(input.value)
    if (r) load(r.code)
  }
  input.addEventListener('change', take)
  input.addEventListener('paste', () => setTimeout(take, 0))
  const dice = button(t('ui.reto.random'), () => load(encodeReto(world.randomReto())), 'rotate')
  line.append(input, dice)

  // Ficha del reto escrito.
  const card = el('div', 'tb-card tb-col tb-reto')
  const bad = el('div', 'tb-small tb-warn')
  const top = el('div', 'tb-row')
  const face = portraitImg('')
  const info = el('div', 'tb-grow tb-col')
  const place = el('div', 'tb-strong')
  const tags = el('div', 'tb-row tb-wrap')
  const tagEls = [el('span', 'tb-tag tb-mod'), el('span', 'tb-tag tb-mod')] as const
  tags.append(...tagEls)
  const age = el('div', 'tb-small tb-muted')
  info.append(place, tags, age)
  top.append(face, info)
  const mine = el('div', 'tb-small')
  const rival = el('div', 'tb-small')
  const verdict = el('div', 'tb-small tb-strong')
  const acts = el('div', 'tb-row tb-wrap')
  const go = button(t('ui.reto.start'), () => {
    const code = codeNow()
    if (!code) return
    if (world.works.reto.active === code) world.stopReto()
    else world.startReto(code)
    paintCard()
  }, 'target')
  const share = button(t('ui.reto.copy'), () => {
    const code = codeNow()
    if (code) void copyText(world.retoShareText(code)).then((ok) => setLabel(share, t(ok ? 'ui.sector.shared' : 'ui.sector.shareFail')))
  }, 'export')
  acts.append(go, share)
  card.append(top, mine, rival, verdict, acts)
  const pay = el('div', 'tb-small tb-muted tb-reto-pay')
  const kept = el('div', 'tb-row tb-wrap tb-small')
  const maker = button('', () => {
    form.open = !form.open
    paintForm()
  }, 'wrench')
  const editor = el('div', 'tb-card tb-col')
  body.append(line, bad, card, pay, kept, maker, editor)

  const codeNow = (): string | null => readReto(form.text)?.code ?? null

  function paintCard(): void {
    const code = codeNow()
    const r = code === null ? null : decodeReto(code)
    card.hidden = r === null
    const typed = form.text.trim() !== ''
    bad.hidden = r !== null || !typed
    setText(bad, t('ui.reto.invalid'))
    setLabel(share, t('ui.reto.copy'))
    if (code === null || r === null) return
    face.src = dinoPortraitUrl(r.species, false)
    tip(face, SPECIES[r.species].name)
    setText(place, `${BIOMES[r.biome].name} · ${SPECIES[r.species].name}`)
    r.mods.forEach((m, i) => {
      const e = tagEls[i]
      if (!e) return
      setText(e, t(`weekly.mod.${m}`))
      tip(e, t(`weekly.fx.${m}`))
    })
    const old = retoAge(r, world.weekly.week)
    setText(age, old === 0 ? t('ui.reto.week') : t('ui.reto.weekAgo', { n: old }))
  }

  /** Marcas, estado y botones: cambian mientras se juega. */
  function paintState(): void {
    const code = codeNow()
    const r = code === null ? null : decodeReto(code)
    if (code !== null && r !== null) {
      const m = markOf(world.works.reto, code)
      const text = (level: number, time: number): string => (level > 0 ? t('ui.reto.mark', { level, time: time > 0 ? clock(time) : '—' }) : t('ui.reto.none'))
      setText(mine, t('ui.reto.mine', { m: text(m?.level ?? 0, m?.best ?? 0) }))
      rival.hidden = !m || m.rivalLevel === 0
      if (m) setText(rival, t('ui.reto.rival', { m: text(m.rivalLevel, m.rivalTime) }))
      const vs = m ? compareMarks(m, { level: m.rivalLevel, time: m.rivalTime }) : 0
      const on = world.works.reto.active === code
      const open = isBiomeUnlocked(world.expedition.campaign, r.biome, world.stars)
      setText(verdict, !open ? t('ui.reto.locked') : on ? t(world.retoInPlay ? 'ui.reto.active' : 'ui.reto.away') : vs > 0 ? t('ui.reto.ahead') : vs < 0 ? t('ui.reto.behind') : '')
      verdict.hidden = verdict.textContent === ''
      verdict.classList.toggle('tb-warn', !open)
      card.classList.toggle('ready', on)
      setLabel(go, t(on ? 'ui.reto.stop' : 'ui.reto.start'))
      setDisabled(go, !on && !open)
    }
    const s = world.works.reto
    setText(pay, t('ui.reto.pay', { m: RETO.medals, f: RETO.fossils, n: s.paid, max: RETO.rewardsPerWeek }))
    const list = s.marks.map((m) => m.code).join()
    if (list !== shownMarks) {
      shownMarks = list
      kept.replaceChildren(...s.marks.map((m) => button(m.code, () => load(m.code), undefined, 'tb-code')))
      kept.hidden = s.marks.length === 0
    }
  }
  let shownMarks = '-'

  /** Editor: isla, dos modificadores y especie objetivo. El código se actualiza a cada cambio. */
  function paintForm(): void {
    setLabel(maker, t(form.open ? 'ui.reto.closeForm' : 'ui.reto.create'))
    editor.hidden = !form.open
    if (!form.open) return
    const isles = V1_BIOMES.filter((b) => isBiomeUnlocked(world.expedition.campaign, b, world.stars))
    if (!isles.includes(form.biome)) form.biome = isles[0] ?? 'fern_valley'
    const pool = retoSpecies(form.biome)
    if (form.species === null || !pool.includes(form.species)) form.species = pool[0] ?? null
    const isleRow = el('div', 'tb-choice')
    isleRow.append(...isles.map((b) => {
      const btn = button('', () => {
        form.biome = b
        change()
      }, BIOME_ICON[b], b === form.biome ? 'active' : '')
      tip(btn, BIOMES[b].name)
      btn.setAttribute('aria-label', BIOMES[b].name)
      return btn
    }))
    const modRow = el('div', 'tb-choice')
    modRow.append(...WEEKLY_MODS.map((m) => {
      const on = form.mods.includes(m)
      const btn = button(t(`weekly.mod.${m}`), () => {
        // Al elegir un tercero sale el más antiguo.
        form.mods = on ? form.mods.filter((x) => x !== m) : [...form.mods, m].slice(-2)
        change()
      }, undefined, on ? 'active' : '')
      tip(btn, t(`weekly.fx.${m}`))
      return btn
    }))
    const grid = el('div', 'tb-grid')
    grid.append(...pool.map((id) => {
      const tile = button('', () => {
        form.species = id
        change()
      }, undefined, id === form.species ? 'tb-tile active' : 'tb-tile')
      tile.classList.remove('tb-btn')
      tip(tile, SPECIES[id].name)
      tile.setAttribute('aria-label', SPECIES[id].name)
      const img = portraitImg(dinoPortraitUrl(id, false), 'tb-tile-img')
      tile.append(img)
      return tile
    }))
    const [a, b] = form.mods
    const clash = a !== undefined && b !== undefined && !pairFits(a, b, form.biome)
    const warn = el('div', 'tb-small tb-warn', t('ui.reto.pair'))
    warn.hidden = !clash
    editor.replaceChildren(
      el('div', 'tb-small tb-strong', t('ui.pair', { a: t('ui.reto.isle'), b: BIOMES[form.biome].name })), isleRow,
      el('div', 'tb-small tb-strong', t('ui.reto.mods', { n: form.mods.length })), modRow, warn,
      el('div', 'tb-small tb-strong', t('ui.pair', { a: t('ui.reto.target'), b: form.species ? SPECIES[form.species].name : '' })), grid,
    )
  }
  function change(): void {
    paintForm()
    const [a, b] = form.mods
    if (a === undefined || b === undefined || form.species === null) return
    const mods: Reto['mods'] = [a, b]
    const code = world.makeReto(form.biome, mods, form.species)
    if (code) load(code)
  }

  paintCard()
  paintForm()
  return {
    root,
    update: () => {
      const ok = world.retoAvailable
      lock.hidden = ok
      body.hidden = !ok
      if (ok) paintState()
    },
  }
}

/** (L3·25) Expedición Semanal del Archipiélago: 2 modificadores fijos por semana y 3 premios. */
function weekly(world: GameWorld): Block {
  const root = section(t('ui.weekly.title'), 'calendar')
  const mods = el('div', 'tb-row tb-wrap')
  const modEls = [el('span', 'tb-tag tb-mod'), el('span', 'tb-tag tb-mod')] as const
  mods.append(...modEls)
  const fx = el('div', 'tb-small tb-muted')
  const isle = el('div', 'tb-small')
  const tiers = el('div', 'tb-row tb-small tb-tiers')
  const tierEls: HTMLSpanElement[] = []
  for (let k = 1; k <= ENDGAME.weeklyTiers; k++) {
    const r = weeklyReward(k)
    const tier = el('span', 'tb-tier', t('ui.weekly.tier', { n: k, m: r.medals, f: r.fossils, a: r.amber }))
    tierEls.push(tier)
    tiers.append(tier)
  }
  const state = el('div', 'tb-small tb-strong')
  const btn = button('', () => (world.endgame.weekly.active ? world.stopWeekly() : world.startWeekly()), 'calendar')
  const lock = el('div', 'tb-small tb-muted', lockText(t('ui.weekly.locked', { n: ENDGAME.weeklyMinRuns })))
  root.append(mods, fx, isle, tiers, state, btn, lock)
  let last = ''
  return {
    root,
    update: () => {
      const w = world.endgame.weekly
      const avail = world.weeklyAvailable
      const key = `${world.weekly.week}|${w.active ? 1 : 0}|${w.clears}|${avail ? 1 : 0}|${world.weeklyBiomeNow}|${world.weeklyDaysLeft}|${world.weeklyInPlay ? 1 : 0}`
      if (key === last) return
      last = key
      world.weekly.mods.forEach((m, i) => {
        const e = modEls[i]
        if (e) setText(e, t(`weekly.mod.${m}`))
      })
      setText(fx, world.weekly.mods.map((m) => t(`weekly.fx.${m}`)).join(' · '))
      setText(isle, t('ui.weekly.isle', { name: BIOMES[world.weeklyBiomeNow].name, d: world.weeklyDaysLeft }))
      tierEls.forEach((e, i) => e.classList.toggle('done', i < w.clears))
      setText(state, w.clears >= ENDGAME.weeklyTiers ? t('ui.weekly.complete') : w.active ? (world.weeklyInPlay ? t('ui.weekly.active') : t('ui.weekly.away')) : t('ui.weekly.idle', { n: w.clears, max: ENDGAME.weeklyTiers }))
      setLabel(btn, w.active ? t('ui.weekly.stop') : t('ui.weekly.start'))
      setDisabled(btn, !avail || (!w.active && w.clears >= ENDGAME.weeklyTiers))
      lock.hidden = avail
      root.classList.toggle('tb-weekly-on', world.weeklyInPlay)
    },
  }
}

/** (L4·30) Travesía del Archipiélago: tres islas encadenadas, 18 oleadas y prima al final. */
function traverse(world: GameWorld): Block {
  const root = section(t('ui.traverse.title'), 'traverse')
  const hint = el('div', 'tb-small tb-muted', t('ui.traverse.hint', { w: TRAVERSE_WAVES, p: Math.round(TRAVERSE.bonus * 100) }))
  const legs = el('div', 'tb-row tb-wrap tb-small')
  const legEls: HTMLSpanElement[] = []
  for (let k = 0; k < TRAVERSE.legs; k++) {
    const s = el('span', 'tb-tier')
    legEls.push(s)
    legs.append(s)
  }
  const state = el('div', 'tb-small tb-strong')
  const b = bar('#67e8f9')
  const gains = el('div', 'tb-small tb-muted')
  const btn = button('', () => (world.endgame.traverse.active ? world.stopTraverse() : world.startTraverse()), 'traverse')
  root.append(hint, legs, state, b.root, gains, btn)
  return {
    root,
    update: () => {
      const s = world.endgame.traverse
      const ok = world.traverseAvailable
      legs.hidden = b.root.hidden = gains.hidden = !s.active
      if (s.active) {
        legEls.forEach((e, k) => {
          const id = s.legs[k]
          setText(e, id === undefined ? '' : `${k + 1}. ${BIOMES[id].name}`)
          e.classList.toggle('done', k < s.leg)
        })
        const here = currentLeg(s)
        setText(state, t('ui.traverse.progress', { n: Math.min(TRAVERSE_WAVES, world.traverseWaves + 1), max: TRAVERSE_WAVES, leg: here === null ? '' : BIOMES[here].name }))
        b.set(world.traverseWaves / TRAVERSE_WAVES)
        setText(gains, t('ui.traverse.gains', { f: formatNumber(s.funds), x: formatNumber(s.xp), b: formatNumber(Math.round(s.funds * TRAVERSE.bonus)) }))
      } else setText(state, ok ? t('ui.traverse.runs', { n: s.runs }) : lockText(t('ui.traverse.need', { n: TRAVERSE.legs, h: world.openIsles })))
      setLabel(btn, t(s.active ? 'ui.traverse.stop' : 'ui.traverse.start'))
      setDisabled(btn, !s.active && !ok)
      root.classList.toggle('tb-weekly-on', s.active)
    },
  }
}

/** Texto corto del progreso para el HUD: oleada de la isla, o Jefe y profundidad de una incursión. */
export function waveShort(world: GameWorld): string {
  const x = world.expedition
  return x.raid ? waveText(world) : t('hud.waveShort', { wave: x.state.stage, waves: COMBAT.waves })
}

export function waveText(world: GameWorld): string {
  const x = world.expedition
  const r = x.raid
  if (r) return r.kind === 'rush' ? t('hud.raid.rush', { n: r.wave, max: RAID.rushBosses }) : t('hud.raid.endless', { n: r.wave })
  return t('hud.wave', { level: x.level, wave: x.state.stage, waves: COMBAT.waves })
}
