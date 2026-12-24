// Los 6 bloques de balance del Bucle Híbrido (los ejecuta `scripts/test-sim.mjs`; solos: `npm run test:balance`).
//   1. expedición de campo ociosa, 1 h y 12 h      2. bonos del Parque con las 108 especies al máximo
//   3. curva pasada el nivel 20                    4. las 6 mecánicas de los Hitos Apex a 1/30 s y 0,1 s
//   5. emergencias de contención                   6. guardados anteriores
// Cada bloque comprueba y, además, anota sus números: salen juntos en una tabla al final.
import { readFileSync } from 'node:fs'
import path from 'node:path'

const STATIONS = ['excavation', 'safari', 'rescue', 'apex_milestone']
/** Los dos pasos que pide la suite: el de dibujar a 30 FPS y el mayor que admite el juego. */
const STEPS = [1 / 30, 0.1]
const es = (n, d = 0) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const pct = (n) => `${es(n * 100, 1)} %`
const secs = (n) => `${es(n, 1)} s`

/** Apunta en `r` los objetivos completados y el ADN reunido, se mire o no la expedición. Devuelve cómo dejar de hacerlo. */
export function tally(w, r) {
  r.done = Object.fromEntries(STATIONS.map((k) => [k, 0]))
  r.dna = 0
  const update = w.expedition.update.bind(w.expedition)
  const addDna = w.incubator.addDna.bind(w.incubator)
  w.expedition.update = (dt, p) => {
    const out = update(dt, p)
    for (const o of out) if (o.type === 'defeated' && o.station in r.done) r.done[o.station]++
    return out
  }
  w.incubator.addDna = (id, n) => { r.dna += n; return addDna(id, n) }
  return () => { delete w.expedition.update; delete w.incubator.addDna }
}

/** Partida que se juega sola: sin un clic. Devuelve lo que pasó en `hours`. */
function idleRun(m, w, hours, now, { shop = false } = {}) {
  const r = { marks: [], first: 0, gap: 0 }
  const stop = tally(w, r)
  let quiet = 0
  let closed = 0
  for (let i = 1; i <= hours * 36_000; i++) {
    now += 100
    w.update(0.1, now)
    quiet += 0.1
    w.events.drain()
    const n = r.done.excavation + r.done.safari + r.done.rescue + r.done.apex_milestone
    r.gap = Math.max(r.gap, quiet)
    if (n > closed) quiet = 0
    closed = n
    // Alguien trabaja en la computadora: la historia solo avanza así.
    if (i % 50 === 0) w.activityPulse()
    if (shop && i % 600 === 0) {
      w.upgradePark()
      w.upgradeAllGear(w.funds * 0.5)
      for (const id of m.SPECIES_IDS) w.upgradeFence(id)
    }
    if (r.first === 0 && w.park.speciesCount > 0) r.first = i / 10
    if (i % 9_000 === 0) r.marks.push({ level: w.expedition.level, best: Math.max(...Object.values(w.expedition.state.best)), dna: r.dna, funds: w.totalFunds, species: w.park.speciesCount })
  }
  stop()
  return { ...r, now }
}

/** El Parque entero: las 108 especies con cerca, bienestar y vínculo al máximo. */
function fillPark(m, park, ids, { fence = m.PARK.maxFence, welfare = 100, trust = 1e9 } = {}) {
  for (const id of ids) {
    if (!park.enclosure(id)) park.addDino(id, false)
    Object.assign(park.enclosure(id), { fence, welfare, trust })
  }
}

/** Equipo de un nivel, equipo y calibración dados. */
function crewOf(m, level, tier, cal) {
  const t = m.newTeamState()
  for (const id of m.SPECIALIST_IDS) {
    Object.assign(t.members[id], { level, gear: { gear: tier, outfit: tier, gadget: tier }, cal: { gear: cal, outfit: cal, gadget: cal } })
  }
  return t
}

const NO_BUFFS = { focus: false, hungry: false, weatherAtk: 0, formation: 'balanced', momentum: 0, defMult: 0, healMult: 0 }
const copyStats = (s) => ({ ...s, atk: { ...s.atk } })

/**
 * El equipo «calibrado» de una isla y nivel: el primero de una partida que crece paso a paso (especialistas, equipo,
 * Parque y, al final, calibración) que llega al Poder Recomendado de ese nivel y que el juego da por preparado.
 */
function calibrated(m, rng, biome, level) {
  const park = new m.GameWorld({ rng, hourNow: () => 12 }).park
  for (let k = 0; k <= 57 + m.CALIBRATION.max; k++) {
    const team = { level: Math.min(m.SPECIALIST.maxLevel, k <= 57 ? 3 + k : 60 + Math.floor((k - 57) / 5)), tier: Math.min(m.SPECIALIST.maxGearTier, Math.floor(k / 9)), cal: Math.max(0, k - 57), species: Math.min(108, 2 + 2 * k) }
    fillPark(m, park, m.SPECIES_IDS.slice(0, team.species), { fence: Math.min(4, 1 + Math.floor(k / 14)), welfare: 90, trust: 0 })
    const s = m.computeSquad(crewOf(m, team.level, team.tier, team.cal), park.getParkCombatBonuses(), NO_BUFFS, m.newSquadStats())
    if (m.readiness(s, biome, level) >= 1 && m.squadPower(s) >= m.recommendedPower(biome, level)) return { ...team, stats: copyStats(s), text: `Nv. ${team.level}, equipo ${team.tier}/5, ${team.species} especies${team.cal ? `, calibración ${team.cal}` : ''}` }
  }
  return null
}

const POWERS = { tracker: 1, vet: 1, photographer: 1, paleontologist: 1, findMult: 1, photoMult: 1, fossilMult: 1, calmMult: 1 }

/**
 * Una expedición entera hasta su Hito Apex, con ese equipo: llega con el desgaste de las cinco estaciones anteriores.
 * Los segundos son los del Hito. Replegarse a un nivel más bajo cuenta como no completarlo.
 */
function fightApex(m, rng, biome, level, stats, dt, limit = 900) {
  const x = new m.ExpeditionSystem({ ...m.newExpeditionState(), biome }, rng)
  x.resize(1280)
  x.state.level[biome] = x.state.best[biome] = level
  x.state.autoAdvance = false
  x.restart()
  Object.assign(x.squad.stats, copyStats(stats))
  x.squad.hp = stats.maxHp
  const r = { fires: 0, kinds: new Set(), won: false, downs: 0, seconds: 0, ended: false, low: 1, species: null, core: false, bad: '', peak: { shield: 0, frenzy: 0, healed: 0, slow: 0, bleed: 0 } }
  let t = 0
  for (; t < limit && !r.ended; t += dt) {
    const e = x.event
    const before = e.hp
    const wasRegen = e.apexLeft > 0
    for (const o of x.update(dt, POWERS)) {
      if (o.type === 'apex') {
        r.fires++
        r.kinds.add(o.kind)
      } else if (o.type === 'squadDown' || o.type === 'retreat') {
        r.downs++
        r.ended = true
      } else if (o.type === 'defeated' && o.boss && o.duo !== 1) {
        r.won = r.ended = true
      }
    }
    if (e.boss) {
      r.species ??= e.species
      r.core ||= e.core !== null
      if (e.active) r.seconds += dt
    }
    const sq = x.squad
    r.low = Math.min(r.low, sq.hp / sq.stats.maxHp)
    if (wasRegen && e.hp > before) r.peak.healed += (e.hp - before) / e.maxHp
    r.peak.shield = Math.max(r.peak.shield, e.shield / e.maxHp)
    r.peak.frenzy = Math.max(r.peak.frenzy, e.frenzy)
    r.peak.slow = Math.max(r.peak.slow, sq.roared, sq.spores)
    r.peak.bleed = Math.max(r.peak.bleed, sq.bleed)
    for (const v of [e.hp, e.shield, e.atk, e.frenzy, e.x, sq.hp, sq.energy, sq.shield]) if (!Number.isFinite(v)) r.bad ||= `${v} a los ${es(t, 1)} s`
  }
  return r
}

/** Una contención entera, sola (sin clics). */
function contain(m, sys, park, p, dt, limit = 200) {
  const r = { won: null, seconds: 0, backup: false, ended: false, bad: '', seen: [], low: 1 }
  for (let t = 0; t < limit && !r.ended; t += dt) {
    for (const o of sys.update(dt, park, p)) {
      if (o.type === 'hit' || o.type === 'miss' || o.type === 'heal') continue
      r.seen.push(o.type)
      if (o.type === 'backup') r.backup = true
      if (o.type === 'resolved') Object.assign(r, { won: o.won, seconds: o.seconds, ended: true })
    }
    r.low = Math.min(r.low, sys.squad.hp / sys.squad.stats.maxHp)
    for (const v of [sys.foe.hp, sys.foe.shield, sys.foe.x, sys.squad.hp, sys.squad.energy, sys.out01]) if (!Number.isFinite(v)) r.bad ||= `${v} (${sys.foe.species})`
  }
  return r
}

/** Bloques por orden; cada uno puede ir en su propio hilo. `ctx.row(tabla, celdas)` apunta una fila para el resumen. */
export const BALANCE = [
  ['Balance 1a. Expedición de campo ociosa: 1 h de partida real', ({ m, check, row, newWorld, NOW, broken }) => {
    for (const [seed, shop] of [[2026, false], [7, true]]) {
      const w = newWorld(seed)
      w.skipOnboarding()
      w.resize(1280)
      const r = idleRun(m, w, 1, NOW, { shop })
      const last = r.marks[3]
      const tag = shop ? 'comprando mejoras' : 'sin tocar nada'
      check(`1 h ${tag}: pasa por las 4 modalidades y las completa`, STATIONS.every((k) => r.done[k] >= 5), JSON.stringify(r.done))
      check(`1 h ${tag}: entre 3 y 8 especies`, last.species >= 3 && last.species <= 8, String(last.species))
      check(`1 h ${tag}: cada cuarto de hora avanza en ADN y Fondos`, r.marks.every((k, i) => i === 0 || (k.dna > r.marks[i - 1].dna && k.funds > r.marks[i - 1].funds)), JSON.stringify(r.marks))
      check(`1 h ${tag}: sube de nivel y no se queda parada`, last.best >= 3 && r.gap < 240, `Nv. ${last.best}, ${es(r.gap)} s sin cerrar una estación`)
      const bad = broken(w.toSaveData(r.now))
      check(`1 h ${tag}: sin NaN ni Infinity`, bad.length === 0, bad.slice(0, 5).join(', '))
      row('campo', [`1 h real, ${tag}`, es(STATIONS.reduce((n, k) => n + r.done[k], 0)), STATIONS.map((k) => es(r.done[k])).join(' / '), `Nv. ${last.best}`, es(r.dna), es(w.totalFunds), `${last.species} especies · 1.ª a los ${es(r.first / 60, 1)} min`])
      if (shop) continue
      // El simulador rápido se contrasta con esa misma hora: el equipo medio, la misma isla.
      const f = m.forecastField({ stats: w.expedition.squad.stats, biome: 'fern_valley', level: 1, autoAdvance: true, hours: 1 })
      const near = (a, b, k) => a > b / k && a < b * k
      const real = STATIONS.reduce((n, k) => n + r.done[k], 0)
      const sim = m.total(f.done)
      check('la previsión rápida se parece a la hora real', near(sim, real, 2) && near(m.total(f.dna), r.dna, 2.5) && Math.abs(f.level - last.best) <= 4, `objetivos ${es(sim)} / ${es(real)}, ADN ${es(m.total(f.dna))} / ${es(r.dna)}, Nv. ${f.level} / ${last.best}`)
    }
  }],
  ['Balance 1b. Expedición de campo ociosa: 12 h previstas', ({ m, check, row, newWorld, NOW }) => {
    const w = newWorld(5)
    w.skipOnboarding()
    w.resize(1280)
    const sum = { stations: 0, done: Object.fromEntries(STATIONS.map((k) => [k, 0])), dna: 0, funds: 0, credits: 0 }
    const hours = []
    let level = 1
    for (let h = 1; h <= 12; h++) {
      const f = m.forecastField({ stats: w.expedition.squad.stats, biome: 'fern_valley', level, autoAdvance: true, hours: 1 })
      level = f.level
      for (const k of STATIONS) sum.done[k] += f.done[k]
      sum.stations += f.stations
      sum.dna += m.total(f.dna)
      sum.funds += m.total(f.funds)
      sum.credits += m.total(f.credits)
      // Con lo ganado, el equipo mejora como en el juego. El Parque lo mide la partida real de 12 h (sección 3).
      w.funds += m.total(f.funds)
      w.team.addTeamXp(Math.round(m.total(f.done) * m.COMBAT.xpBase * (1 + 0.2 * (level - 1))), [])
      w.upgradeAllGear(w.funds * 0.3)
      w.refreshSquad()
      hours.push({ level, dna: sum.dna, funds: sum.funds })
      if ([4, 8, 12].includes(h)) row('campo', [`${h} h previstas`, es(m.total(sum.done)), STATIONS.map((k) => es(sum.done[k])).join(' / '), `Nv. ${level}`, es(sum.dna), es(sum.funds), 'solo la expedición, sin Parque'])
    }
    check('12 h: pasa por las 4 modalidades', STATIONS.every((k) => sum.done[k] >= 60), JSON.stringify(sum.done))
    check('12 h: ADN y Fondos crecen cada hora', hours.every((k, i) => i === 0 || (k.dna > hours[i - 1].dna && k.funds > hours[i - 1].funds)))
    check('12 h: el nivel sube sin estancarse ni dispararse', hours[11].level > hours[5].level && hours[5].level > hours[0].level && hours[11].level < 60, hours.map((k) => k.level).join(' '))
    check('12 h: números finitos', hours.every((k) => Object.values(k).every(Number.isFinite)))
    const again = m.forecastField({ stats: w.expedition.squad.stats, biome: 'fern_valley', level: 3, autoAdvance: true, hours: 12 })
    check('la previsión no tira dados: da siempre lo mismo', JSON.stringify(again) === JSON.stringify(m.forecastField({ stats: w.expedition.squad.stats, biome: 'fern_valley', level: 3, autoAdvance: true, hours: 12 })))
  }],
  ['Balance 2. Bonos del Parque con las 108 especies al máximo', ({ m, check, row, rngOf }) => {
    const { PARK_COMBAT_CAPS: C, SPECIES_IDS: ids } = m
    // Bono del Parque → su techo en PARK_COMBAT_CAPS y cómo se llama en la tabla.
    const MAP = {
      atk: ['atkPct', 'Capacidad de Campo'], hp: ['maxHpPct', 'Aguante'], def: ['defPct', 'Protección Ambiental'], crit: ['critChance', 'Precisión'], critDmg: ['critMult', 'Precisión (efecto)'], aps: ['attackSpeed', 'Ritmo'],
      energy: ['energyGain', 'Energía'], airDmg: ['flierBonusDmg', 'Apoyo aéreo'], shieldPen: ['shieldPen', 'Penetración de Estrato'], bossRes: ['bossResist', 'Temple ante el Hito'], regen: ['hpRegenPerWave', 'Recuperación'],
    }
    check('cada techo del Parque tiene su bono', Object.values(MAP).map((x) => x[0]).sort().join() === Object.keys(C.park).sort().join())
    const keys = Object.keys(MAP)
    const newPark = () => new m.GameWorld({ rng: rngOf(1), hourNow: () => 12 }).park
    const read = (p) => ({ ...p.getParkCombatBonuses() })

    // Al añadir especies de una en una ningún bono baja, el que aporta sube, y nunca se toca el techo.
    const p = newPark()
    let prev = read(p)
    let falls = ''
    let flat = ''
    let over = ''
    check('un Parque vacío no da nada', keys.every((k) => prev[k] === 0), JSON.stringify(prev))
    for (const id of ids) {
      fillPark(m, p, [id])
      const raw = { ...p.getParkCombatBonusesRaw() }
      const now = read(p)
      if (keys.every((k) => now[k] === prev[k])) flat ||= id
      for (const k of keys) {
        if (now[k] < prev[k]) falls ||= `${id}: ${k} ${prev[k]} → ${now[k]}`
        if (now[k] >= C.park[MAP[k][0]].cap || (raw[k] > 0 && now[k] <= 0)) over ||= `${id}: ${k} ${now[k]}`
      }
      prev = now
    }
    check('añadir una especie nunca baja un bono', falls === '', falls)
    check('y siempre sube alguno', flat === '', flat)
    check('ninguno llega a su techo en ningún momento', over === '', over)
    check('con 108 especies al máximo: 0 < efectivo < techo en los 11 bonos', keys.every((k) => prev[k] > 0 && prev[k] < C.park[MAP[k][0]].cap), JSON.stringify(prev))
    // Subir la cerca (o el tanque) de todas, nivel a nivel.
    const q = newPark()
    let step = null
    let weak = ''
    for (let fence = 1; fence <= m.PARK.maxFence; fence++) {
      fillPark(m, q, ids, { fence })
      const now = read(q)
      if (step) for (const k of keys) if (now[k] <= step[k]) weak ||= `cerca ${fence}: ${k} ${step[k]} → ${now[k]}`
      step = now
    }
    check('subir cercas y tanques sube los 11 bonos en cada nivel', weak === '', weak)
    // Muy por encima de lo posible la curva sigue sin tocar el techo.
    check('la curva no toca el techo ni con aportes absurdos', Object.values(C.park).every((c) => [0.01, 1, 50, 1e4].every((raw) => m.applyParkSoftCap(raw, c.cap, c.knee) < c.cap && m.applyParkSoftCap(raw * 1.01, c.cap, c.knee) > m.applyParkSoftCap(raw, c.cap, c.knee))) && Object.values(C.park).every((c) => m.applyParkSoftCap(0, c.cap, c.knee) === 0 && m.applyParkSoftCap(-3, c.cap, c.knee) === 0))
    for (const k of keys) row('bonos', [MAP[k][1], pct(p.getParkCombatBonusesRaw()[k]), pct(prev[k]), pct(C.park[MAP[k][0]].cap), pct(prev[k] / C.park[MAP[k][0]].cap)])

    // Techos globales del escuadrón: Parque lleno, equipo y calibración al máximo, formación y todos los apoyos encima.
    const G = C.global
    const team = crewOf(m, m.SPECIALIST.maxLevel, m.SPECIALIST.maxGearTier, m.CALIBRATION.max)
    const within = (s) => s.def <= G.defPct && s.crit <= G.critChanceBase && s.critMult - m.COMBAT.critMult <= G.critMultBonus + 1e-9 && s.aps - 1 <= G.attackSpeedBonus + 1e-9 && s.energyGain - 1 <= G.energyGainBonus + 1e-9 && s.shieldPen <= G.shieldPen && s.bossRes <= G.bossResist && m.waveRecovery(s) <= G.hpRegenPerWave
    let broke = ''
    for (const formation of ['balanced', 'vanguard', 'containment', 'harvest']) for (const extra of [0, 1, 25]) {
      // `extra`: lo que suman además esqueletos, reliquias, patentes y cladograma, llevado al absurdo.
      const b = { ...prev }
      for (const k of keys) b[k] += extra
      const s = m.computeSquad(team, b, { focus: true, hungry: false, weatherAtk: 0.3, formation, momentum: m.TACTICS.momentumMax, defMult: 0.5, healMult: 1 }, m.newSquadStats())
      if (!within(s) || !Object.values(s.atk).every(Number.isFinite) || !Number.isFinite(s.maxHp)) broke ||= `${formation} +${extra}: ${JSON.stringify(s)}`
    }
    check('el escuadrón respeta todos los techos globales', broke === '', broke)
    const s = m.computeSquad(team, prev, { focus: true, hungry: false, weatherAtk: 0.1, formation: 'vanguard', momentum: m.TACTICS.momentumMax, defMult: 0.1, healMult: 0.2 }, m.newSquadStats())
    // Con todos los apoyos momentáneos la Precisión sube, pero tampoco pasa de su otro techo.
    const sq = new m.Squad()
    Object.assign(sq.stats, copyStats(s))
    sq.weakSpot = sq.adrenaline = 5
    const helped = sq.critNow
    sq.strobe = 5
    const buffed = sq.critNow
    check('con apoyos momentáneos la Precisión no pasa del 95 %', s.crit < helped && helped <= buffed && buffed <= G.critChanceBuffed, `${s.crit} → ${helped} → ${buffed}`)
    row('techos', ['Protección Ambiental', pct(s.def), pct(G.defPct)])
    row('techos', ['Precisión', pct(s.crit), pct(G.critChanceBase)])
    row('techos', ['Precisión con apoyos', pct(buffed), pct(G.critChanceBuffed)])
    row('techos', ['Precisión (efecto)', pct(s.critMult - m.COMBAT.critMult), pct(G.critMultBonus)])
    row('techos', ['Ritmo', pct(s.aps - 1), pct(G.attackSpeedBonus)])
    row('techos', ['Energía', pct(s.energyGain - 1), pct(G.energyGainBonus)])
    row('techos', ['Penetración de Estrato', pct(s.shieldPen), pct(G.shieldPen)])
    row('techos', ['Temple ante el Hito', pct(s.bossRes), pct(G.bossResist)])
    row('techos', ['Recuperación entre estaciones', pct(m.waveRecovery(s)), pct(G.hpRegenPerWave)])
  }],
  ['Balance 3. Curva pasada el nivel 20', ({ m, check, row, rngOf }) => {
    const { DIFFICULTY_CURVE: D } = m
    const at = (l) => m.levelMultipliers(l, 'fern_valley')
    const near = (a, b) => Math.abs(a / b - 1) < 1e-9
    check('Nv. 20: 1,38^19 de vida y 1,24^19 de ataque', near(at(20).hp, 1.38 ** 19) && near(at(20).atk, 1.24 ** 19), JSON.stringify(at(20)))
    for (const l of [25, 30]) {
      check(`Nv. ${l}: crece a 1,30 y 1,19 desde el 20`, near(at(l).hp, 1.38 ** 19 * 1.3 ** (l - 20)) && near(at(l).atk, 1.24 ** 19 * 1.19 ** (l - 20)), JSON.stringify(at(l)))
      check(`Nv. ${l}: por debajo de la curva sin suavizar`, at(l).hp < D.hpPerLevel ** (l - 1) && at(l).atk < D.atkPerLevel ** (l - 1))
    }
    const all = Array.from({ length: 120 }, (_, i) => at(i + 1))
    check('la curva sube siempre, sin saltos ni infinitos', all.every((k, i) => Number.isFinite(k.hp) && Number.isFinite(k.atk) && (i === 0 || (k.hp > all[i - 1].hp && k.atk > all[i - 1].atk && k.hp / all[i - 1].hp < 1.39))))
    check('la isla solo multiplica', m.PLAYABLE_BIOMES.every((b) => near(m.levelMultipliers(25, b).hp / at(25).hp, m.biomeDifficulty(b) / m.biomeDifficulty('fern_valley'))))
    for (const l of [1, 10, 20, 25, 30]) row('curva', [`Nv. ${l}`, `×${es(at(l).hp, 1)}`, `×${es(D.hpPerLevel ** (l - 1), 1)}`, `×${es(at(l).atk, 1)}`, `×${es(D.atkPerLevel ** (l - 1), 1)}`])
    const c = calibrated(m, rngOf(1), 'fern_valley', 25)
    check('hay un equipo alcanzable preparado para el nivel 25', c !== null)
    if (!c) return
    let won = 0
    let t = 0
    for (const dt of STEPS) for (let seed = 1; seed <= 5; seed++) {
      const r = fightApex(m, rngOf(seed), 'fern_valley', 25, c.stats, dt)
      if (r.won) won++
      t += r.seconds / 10
      if (r.bad) check('Hito Apex del nivel 25 sin números rotos', false, r.bad)
    }
    check('el equipo calibrado completa el Hito Apex del nivel 25', won === 10, `${won} de 10`)
    row('nivel25', [c.text, es(m.squadPower(c.stats)), es(m.recommendedPower('fern_valley', 25)), `${won} de 10`, secs(t)])
  }],
  ['Balance 4. Los 6 Hitos Apex y sus mecánicas a 1/30 s y 0,1 s', ({ m, check, row, rngOf }) => {
    // Nivel 7: el ejemplar solo. Nivel 19: llega en pareja, y cada uno usa la suya.
    for (const level of [7, 19]) for (const [biome, core] of Object.entries(m.CORE_APEX_BOSSES)) {
      const c = calibrated(m, rngOf(1), biome, level)
      check(`${biome} Nv. ${level}: hay un equipo preparado`, c !== null)
      if (!c) continue
      const cells = []
      const pair = m.isDuoLevel(level) ? 2 : 1
      for (const dt of STEPS) {
        const runs = [1, 2, 3, 4].map((seed) => fightApex(m, rngOf(seed * 31), biome, level, c.stats, dt))
        const tag = `${core.mechanic} Nv. ${level} a ${dt < 0.05 ? '1/30 s' : '0,1 s'}`
        check(`${tag}: es el ejemplar principal`, runs.every((x) => x.core && x.species === core.speciesId), runs.map((x) => x.species).join())
        check(`${tag}: termina sin bucles ni NaN`, runs.every((x) => x.ended && x.bad === ''), runs.map((x) => x.bad || secs(x.seconds)).join(' · '))
        check(`${tag}: ninguna mecánica ajena`, runs.every((x) => [...x.kinds].every((k) => k === core.mechanic)), runs.map((x) => [...x.kinds].join()).join(' · '))
        // En pareja y con un equipo de final de partida cada ejemplar dura poco: puede no darle tiempo.
        const fired = runs.filter((x) => x.fires > 0)
        if (pair === 1) check(`${tag}: su mecánica actúa`, core.mechanic === 'volcanic_bleed' ? fired.length > 0 : fired.length === runs.length, runs.map((x) => x.fires).join(' · '))
        const M = m.APEX_MECHANICS[core.mechanic]
        // La cota es la de la ficha: lo que cura, frena, protege, enfurece o desgasta no puede pasar de ahí.
        const felt = {
          regen: (x) => x.fires <= pair && x.peak.healed > 0 && x.peak.healed <= pair * M.perSecond * M.seconds + 1e-6,
          roar_slow: (x) => x.peak.slow > 0 && x.peak.slow <= M.seconds + 1e-9,
          current_shield: (x) => x.peak.shield >= M.shield * 0.9 && x.peak.shield <= Math.max(m.bossShieldPct(level), M.shield, m.COMBAT.currentShield) + 0.01,
          spore_cloud: (x) => x.peak.slow > 0 && x.peak.slow <= M.seconds + 1e-9,
          glacial_frenzy: (x) => x.peak.frenzy >= M.atk - 1e-9 && x.peak.frenzy <= M.max + 1e-9,
          volcanic_bleed: (x) => x.peak.bleed > 0 && x.peak.bleed <= M.seconds + 1e-9,
        }[core.mechanic]
        check(`${tag}: su efecto se nota y no pasa de lo escrito`, fired.every(felt), JSON.stringify(fired.map((x) => x.peak)))
        check(`${tag}: el equipo calibrado lo completa`, runs.every((x) => x.won), runs.map((x) => x.won).join())
        const mean = (f) => runs.reduce((n, x) => n + f(x), 0) / runs.length
        cells.push(`${secs(mean((x) => x.seconds))} · ${es(mean((x) => x.fires), 1)} veces · Aguante ${pct(mean((x) => x.low))}`)
      }
      row('apex', [`Nv. ${level} ${m.SPECIES[core.speciesId].name}${pair > 1 ? ' (pareja)' : ''}`, core.mechanic, ...cells, `${es(m.squadPower(c.stats))} / ${es(m.recommendedPower(biome, level))}`, c.text])
    }
  }],
  ['Balance 5a. Emergencias de contención: se resuelven solas', ({ m, check, row, newWorld, rngOf }) => {
    const w = newWorld(3)
    w.skipOnboarding()
    w.resize(1280)
    w.park.state.level = 5
    fillPark(m, w.park, m.SPECIES_IDS, { fence: 2, welfare: 70, trust: 0 })
    w.refreshSquad()
    const p = { ...w.emergencyContext(), blocked: false }
    const Sys = w.emergency.constructor
    const before = JSON.stringify(Object.keys(w.park.state.enclosures).sort())
    // Las 108 especies, con el equipo de esa partida: gana solo, en un rato razonable, y nada se rompe.
    for (const dt of STEPS) {
      const at = dt < 0.05 ? '1/30 s' : '0,1 s'
      const all = m.SPECIES_IDS.map((id, i) => {
        const s = new Sys(rngOf(i * 977 + 13))
        s.begin(w.park, id, false, p)
        return contain(m, s, w.park, p, dt)
      })
      const t = all.map((x) => x.seconds).sort((a, b) => a - b)
      check(`a ${at}: las 108 especies se contienen sin intervenir`, all.every((x) => x.ended && x.won && !x.backup), `${all.filter((x) => !x.won).length} con drones`)
      check(`a ${at}: ni bucles ni NaN`, all.every((x) => x.bad === ''), all.find((x) => x.bad)?.bad ?? '')
      check(`a ${at}: dura entre 12 y 45 s`, t[0] >= 12 && t[107] <= 45, `${es(t[0], 1)}–${es(t[107], 1)} s`)
      check(`a ${at}: aviso → contención → sedación → vuelta`, all.every((x) => x.seen[0] === 'alert' || x.seen[0] === 'engage') && all.every((x) => x.seen.indexOf('engage') < x.seen.indexOf('sedated') && x.seen.at(-1) === 'resolved'), all[0].seen.join())
      row('emergencias', [`Equipo de la partida, 108 especies a ${at}`, `${all.filter((x) => x.won).length} de 108`, `${es(t[0], 1)} – ${es(t[54], 1)} – ${es(t[107], 1)} s`, pct(all.reduce((n, x) => n + x.low, 0) / 108), 'recompensa completa y +15 de bienestar'])
      // Un equipo agotado cae: acuden los drones y el animal vuelve igual.
      const weak = { ...p, stats: { ...copyStats(p.stats), def: 0, healMult: 0 } }
      const down = m.SPECIES_IDS.slice(0, 30).map((id, i) => {
        const s = new Sys(rngOf(i * 53 + 5))
        s.begin(w.park, id, false, weak)
        s.foe.atk *= 12
        s.foe.maxHp = s.foe.hp *= 40
        return contain(m, s, w.park, weak, dt)
      })
      check(`a ${at}: si el equipo cae, los drones lo resuelven`, down.every((x) => x.ended && x.won === false && x.backup && x.bad === ''), JSON.stringify(down.find((x) => x.won !== false) ?? {}))
      const d = down.map((x) => x.seconds).sort((a, b) => a - b)
      row('emergencias', [`Equipo agotado, 30 especies a ${at}`, '0 de 30', `${es(d[0], 1)} – ${es(d[15], 1)} – ${es(d[29], 1)} s`, '0 %', 'drones de respaldo: recompensa base'])
    }
    check('ninguna especie ni recinto se pierde', JSON.stringify(Object.keys(w.park.state.enclosures).sort()) === before && w.park.speciesCount === 108 && m.SPECIES_IDS.every((id) => w.park.enclosure(id).count >= 1 && w.park.enclosure(id).fence === 2))
  }],
  ['Balance 5b. Emergencias de contención: cuándo saltan y qué pagan', ({ m, check, row, newWorld, NOW }) => {
    const C = m.CONTAINMENT_EMERGENCY
    const ids = m.SPECIES_IDS.slice(0, 8)
    const make = (seed, level = 3) => {
      const w = newWorld(seed)
      w.skipOnboarding()
      w.resize(1280)
      w.park.state.level = level
      fillPark(m, w.park, ids, { fence: 2, welfare: 60, trust: 0 })
      w.refreshSquad()
      w.emergency.state.cooldown = 0
      return w
    }
    /** Juega `sec` s mirando el Parque y devuelve los s que tardó en saltar una alerta (o null). */
    const wait = (w, sec, tick = (now) => w.update(0.1, now)) => {
      for (let i = 1; i <= sec * 10; i++) {
        tick(NOW + i * 100)
        w.events.drain()
        // Los demás incidentes del Parque tienen su propia prueba: aquí no pueden tapar la espera.
        if (w.park.incident) w.park.resolveIncident(false)
        if (w.emergency.active) return i / 10
      }
      return null
    }
    const hits = [1, 2, 3, 4].map((seed) => wait(make(seed), 900))
    check('saltan solas con el Parque en nivel 2 o más y la espera cumplida', hits.every((t) => t !== null), hits.join(' · '))
    check('con el Parque en nivel 1, nunca', wait(make(1, 1), 900) === null)
    const cold = make(1)
    cold.emergency.state.cooldown = 600
    check('mientras dura la espera, tampoco', wait(cold, 590) === null && cold.emergency.state.cooldown < 15, String(cold.emergency.state.cooldown))
    const calm = make(1)
    calm.settings = { ...calm.settings, peaceful: true }
    check('en el Modo Diorama Pacífico, nunca', wait(calm, 900) === null && calm.drillBlock() === 'calm' && !calm.startDrill())
    const hid = make(1)
    let hidden = 0
    for (let s = 1; s <= 900; s++) {
      hid.hiddenTick(1, NOW + s * 1000)
      hid.events.drain()
      if (hid.emergency.active) hidden++
    }
    check('con la ventana oculta (1 vez por segundo), nunca', hidden === 0, String(hidden))

    /** Una emergencia de verdad en la partida, de principio a fin y sin clics. */
    const live = (win) => {
      const w = make(9)
      wait(w, 900)
      const id = w.emergency.foe.species
      const e = w.park.enclosure(id)
      // Sin suerte de por medio: uno que el equipo puede con holgura y otro con el que no puede.
      w.emergency.foe.atk *= win ? 0.4 : 60
      const at = { funds: w.funds, welfare: e.welfare, species: w.park.speciesCount, count: e.count, fence: e.fence, state: { ...w.emergency.state } }
      let paid = 0
      const earn = w.settleEmergency.bind(w)
      w.settleEmergency = (...a) => {
        const f = w.funds
        const b = e.welfare
        earn(...a)
        paid = w.funds - f
        at.jump = e.welfare - b
      }
      let i = 0
      for (; i < 2000 && w.emergency.active; i++) {
        w.update(0.1, NOW + 1e6 + i * 100)
        w.events.drain()
      }
      return { w, id, e, at, paid, seconds: i / 10 }
    }
    const a = live(true)
    check('victoria: se cierra sola y paga la recompensa', !a.w.emergency.active && a.paid > 0 && a.w.emergency.state.contained === a.at.state.contained + 1, `${a.paid} fondos`)
    check('victoria: el recinto queda reforzado, con +15 de bienestar', C.reinforced.welfare === 15 && Math.abs(a.at.jump - 15) < 1e-6 && a.e.reinforced > 0, String(a.at.jump))
    const b = live(false)
    check('derrota: los drones lo contienen y pagan la recompensa base', !b.w.emergency.active && b.w.emergency.state.backup === b.at.state.backup + 1 && b.paid > 0 && b.paid < a.paid, `${b.paid} de ${a.paid}`)
    for (const [k, r] of [['victoria', a], ['derrota', b]]) check(`${k}: no se pierde ni un animal, ni el recinto, ni su cerca`, r.w.park.speciesCount === r.at.species && r.e === r.w.park.enclosure(r.id) && r.e.count >= r.at.count && r.e.fence === r.at.fence)
    // Simulacro a mano.
    const d = make(4)
    d.emergency.state.cooldown = 900
    check('el Simulacro se pide a mano y no se puede repetir al momento', d.drillBlock() === null && d.startDrill() && d.drillBlock() === 'busy')
    for (let i = 0; i < 1200 && d.emergency.active; i++) { d.update(0.1, NOW + i * 100); d.events.drain() }
    check('el Simulacro también se resuelve solo', !d.emergency.active && d.drillBlock() === 'cooldown', String(d.drillBlock()))
    row('alertas', ['Parque Nv. 3, espera cumplida', hits.map((t) => `${es(t)} s`).join(' · ')])
    row('alertas', ['Parque Nv. 1 / espera en marcha / Modo Pacífico / ventana oculta', 'ninguna en 15 min'])
    row('alertas', ['Recompensa: victoria / drones', `${es(a.paid)} / ${es(b.paid)} Fondos`])
  }],
  ['Balance 6. Partida guardada de la versión anterior', ({ m, check, row, newWorld, NOW, broken, root }) => {
    // Seis horas de juego real guardadas por la versión 8, la última antes de la Expedición de Campo.
    const text = readFileSync(path.join(root, 'scripts/fixtures/partida-v8.json'), 'utf8')
    const old = JSON.parse(text)
    const g = m.parseSaveText(text)
    check('la partida v8 se abre', old.version === 8 && g !== null)
    if (!g) return
    const w = newWorld(8)
    w.load(g, old.savedAt + 1000)
    const s = JSON.parse(JSON.stringify(w.toSaveData(old.savedAt + 1000)))
    const count = (x) => Object.fromEntries(Object.entries(x.park.enclosures).map(([k, e]) => [k, e.count]))
    const plain = (v) => JSON.stringify(v, Object.keys(v).sort())
    check('conserva todas las especies y sus individuos', plain(count(old)) === plain(count(s)), plain(count(s)))
    check('conserva el ADN de cada especie', Object.entries(old.incubator.dna).every(([k, n]) => s.incubator.dna[k] === n))
    check('conserva los Fondos', s.funds === old.funds && s.totalFunds === old.totalFunds, `${old.funds} → ${s.funds}`)
    check('conserva el progreso: islas, niveles, equipo, Parque, álbum y logros', plain(old.expedition.level) === plain(Object.fromEntries(Object.keys(old.expedition.level).map((k) => [k, s.expedition.level[k]])))
      && s.expedition.biome === old.expedition.biome && s.park.level === old.park.level && old.achievements.every((k) => s.achievements.includes(k))
      && m.SPECIALIST_IDS.every((k) => s.team.members[k].level === old.team.members[k].level && plain(s.team.members[k].gear) === plain(old.team.members[k].gear))
      && Object.entries(old.album.entries).every(([k, e]) => s.album.entries[k]?.photos === e.photos && s.album.entries[k]?.rescued === e.rescued))
    check('estrena las emergencias con su espera, sin sorpresas al abrir', !('containment' in old) && !w.emergency.active && s.containment.cooldown >= m.CONTAINMENT_EMERGENCY.cooldown.min - 1 && s.containment.contained === 0, JSON.stringify(s.containment))
    check('la vista automática de las emergencias llega apagada', !('autoFocusEmergency' in old.settings) && s.settings.autoFocusEmergency === false)
    check('se guarda con la versión nueva y se vuelve a leer', s.version === m.SAVE.version && m.parseSaveText(JSON.stringify(s)) !== null)
    const f0 = w.totalFunds
    const n0 = w.park.speciesCount
    const r = idleRun(m, w, 0.25, NOW)
    const bad = broken(w.toSaveData(r.now))
    check('y sigue jugando: 15 minutos sin números rotos ni pérdidas', bad.length === 0 && w.totalFunds > f0 && w.park.speciesCount >= n0 && STATIONS.some((k) => r.done[k] > 0), bad.slice(0, 4).join(', ') || JSON.stringify(r.done))
    row('guardado', ['Partida v8 de 6 h', `${Object.keys(old.park.enclosures).length} → ${n0}`, `${es(Object.values(old.incubator.dna).reduce((n, x) => n + x, 0))} → ${es(Object.values(s.incubator.dna).reduce((n, x) => n + x, 0))}`, `${es(old.funds)} → ${es(s.funds)}`, `${old.achievements.length} → ${s.achievements.length}`, `v${old.version} → v${s.version}`])
  }],
]

/** Tablas del resumen: título y columnas. */
export const TABLES = {
  campo: ['Expedición de campo ociosa', ['Partida', 'Objetivos', 'Excavación / Safari / Rescate / Hito', 'Nivel', 'ADN', 'Fondos', '']],
  bonos: ['Bonos del Parque con 108 especies al máximo', ['Bono', 'Suma bruta', 'Efectivo', 'Techo', 'Del techo']],
  techos: ['Techos globales del equipo (todo al máximo)', ['Atributo', 'Alcanzado', 'Techo']],
  curva: ['Curva de dificultad (Valle de Helechos)', ['Nivel', 'Vida', 'Sin suavizar', 'Ataque', 'Sin suavizar']],
  nivel25: ['Hito Apex del nivel 25 con un equipo calibrado', ['Equipo', 'Poder', 'Recomendado', 'Completados', 'Duración media']],
  apex: ['Los 6 Hitos Apex con el equipo que pide cada nivel (Aguante: el más bajo del combate)', ['Hito', 'Mecánica', 'A 1/30 s', 'A 0,1 s', 'Poder / recomendado', 'Equipo']],
  emergencias: ['Emergencias de contención', ['Caso', 'Victorias', 'Mínimo – medio – máximo', 'Aguante más bajo', 'Desenlace']],
  alertas: ['Cuándo saltan', ['Situación', 'Resultado']],
  guardado: ['Guardado anterior', ['Partida', 'Especies', 'ADN', 'Fondos', 'Logros', 'Versión']],
}

/** Las filas que apuntaron los bloques, en tablas de texto. */
export function summary(rows) {
  const out = []
  for (const [id, [title, head]] of Object.entries(TABLES)) {
    const body = rows.filter((r) => r.table === id).map((r) => r.cells.map(String))
    if (body.length === 0) continue
    const cols = head.map((h, i) => Math.max(h.length, ...body.map((r) => (r[i] ?? '').length)))
    const line = (r) => `  ${r.map((c, i) => (c ?? '').padEnd(cols[i])).join('  ')}`.trimEnd()
    out.push('', title, line(head), `  ${cols.map((n) => '─'.repeat(n)).join('  ')}`.trimEnd(), ...body.map(line))
  }
  return out.join('\n')
}
