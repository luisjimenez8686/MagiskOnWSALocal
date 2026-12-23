// uso (copiado al proyecto como .x.mjs): node .x.mjs perfil horas → línea temporal de una partida real
import { createServer } from 'vite'
const v = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', define: { __AF_DEMO__: 'false', __AF_STORE__: '"steam"' } })
const L = (p) => v.ssrLoadModule('/src/game/' + p + '.ts')
const { GameWorld } = await L('GameWorld'); const cat = await L('speciesCatalog'); const cfg = await L('config'); const sp = await L('SpecialistSystem'); const ex = await L('ExpeditionSystem'); const sup = await L('combat/FieldSupplies'); const bi = await L('world/biomes')
const profile = process.argv[2] || 'normal', H = Number(process.argv[3] || 24)
const rngOf = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const rng = rngOf(Number(process.argv[4] || 5))
let now = Date.UTC(2026, 5, 10, 9)
const w = new GameWorld({ rng, hourNow: () => new Date(now).getUTCHours() })
const { t } = await v.ssrLoadModule('/src/i18n/index.ts')
w.skipOnboarding(); w.resize(1280)
const P = { idle: { visit: 1800, pulse: 0, click: 0 }, normal: { visit: 600, pulse: 0.35, click: 0.02 }, activo: { visit: 180, pulse: 0.6, click: 0.25 } }[profile]
const names = Object.keys(bi.BIOMES)
const log = [], buys = {}; let bought = 0, tries = 0, emptyVisits = 0, visits = 0, choices = 0
const G = {}; const tk = w.next.tick.bind(w.next); w.next.tick = (a, d) => { const r = tk(a, d); for (const g of d) G[g.kind] = (G[g.kind] || 0) + 1; return r }
const toasts = {}; const push = w.toasts.push.bind(w.toasts); w.toasts.push = (a, b, c, d) => { const k = String(a).replace(/\d+/g, '#'); toasts[k] = (toasts[k] || 0) + 1; push(a, b, c, d) }
const did = (k, r) => { if (r === 'ok' || r === true) { buys[k] = (buys[k] || 0) + 1; bought++; return true } return false }
function visit() {
  visits++; const b0 = bought
  for (let i = 0; i < 3; i++) if (w.contracts.state.list?.[i] || true) try { did('contrato', w.claimContract(i)) } catch {}
  for (let i = 0; i < 3; i++) try { did('tarea', w.claimDaily(i)) } catch {}
  did('mejora parque', w.upgradePark())
  for (const id of cat.SPECIES_IDS) if (w.park.enclosure(id)) { const s = cat.SPECIES[id]; const e = w.park.enclosure(id); if (e.fence < Math.min(5, s.fence ?? 5)) did('cerca', w.upgradeFence(id)) }
  let go = true; while (go) { go = false; for (const m of sp.SPECIALIST_IDS) for (const s of sp.GEAR_SLOTS) if (did('equipo', w.upgradeGear(m, s))) go = true }
  for (const k of ['cafe', 'shop']) try { did('puestos', w.upgradeStall(k)) } catch {}
  for (const k of ['speed', 'harvest', 'dna']) try { did('taller', w.upgradeWorkshop(k)) } catch {}
  try { did('vehículo', w.upgradeVehicle()) } catch {}
  for (const m of sp.SPECIALIST_IDS) for (let tier = 0; tier < 4; tier++) try { did('especialidad', w.chooseSpec(m, tier, 0) || w.chooseSpec(m, tier, 'a')) } catch {}
  for (const id of cat.SPECIES_IDS) { const e = w.park.enclosure(id); if (e && !e.enrich && w.funds > 5000) did('enriquecer', w.buyEnrichment(id)) }
  if (w.incubator.state.queue.length < 3) { const c = cat.SPECIES_IDS.filter((id) => w.park.enclosure(id) && w.incubator.canPrepare(id)); if (c.length) did('huevo', w.prepareEgg(c[Math.floor(rng() * c.length)])) }
  if (w.lab.state.sample && w.lab.state.sampleLeft === 0) try { did('muestra', w.collectSample()) } catch {}
  for (const f of sup.SUPPLY_IDS ?? sup.FIELD_SUPPLY_IDS ?? Object.keys(w.supplies).filter((k) => typeof w.supplies[k] === 'number')) try { if (w.supplies[f] < 2) did('insumo', w.craft(f)) } catch {}
  for (const b of bi.PLAYABLE_BIOMES ?? names) try { did('campamento', w.buildCamp(b)) } catch {}
  // Isla: la abierta con recomendado ≤ poder, la más dura.
  const pow = w.squadPower; let best = w.expedition.biome, bv = -1
  for (const b of bi.PLAYABLE_BIOMES ?? names) { if (!ex.isBiomeUnlocked(w.expedition.state, b, w.stars)) continue; const rec = w.recommended(b); if (rec <= pow * 1.05 && rec > bv) { bv = rec; best = b } }
  if (best !== w.expedition.biome) did('viaje', w.setBiome(best))
  if (bought === b0) emptyVisits++
}
const st = () => { const s = w.expedition.state; return { lv: w.team.member('tracker').level, biome: s.biome, L: s.level[s.biome], stage: s.stage, isl: (bi.PLAYABLE_BIOMES ?? names).filter((b) => { try { return ex.isBiomeUnlocked(s, b, w.stars) } catch { return false } }).length, sp: w.park.speciesCount, park: w.park.state.level, F: Math.round(w.funds), fpm: Math.round(w.fundsPerMinute()), pow: Math.round(w.squadPower), rec: Math.round(w.recommended()), wood: Math.round(w.resources.wood), stone: Math.round(w.resources.stone), rat: Math.round(w.resources.rations), cal: +(Object.values(w.team.state.members).reduce((a, m) => a + m.cal.gear + m.cal.outfit + m.cal.gadget, 0) / 18).toFixed(1), fos: w.contracts.state.fossils, esc: s.escapes, runs: Object.values(s.completed).reduce((a, b) => a + b, 0), amb: w.lab.state.pureAmber, med: w.endgame.medals, dna: Math.round(Object.values(w.incubator.state.dna).reduce((a, b) => a + b, 0)), hatched: w.incubator.state.hatched, stars: w.stars } }
let next = 60, step = 0, mark = 0, last = {}
const events = []
const watch = () => { const s = st(); for (const k of ['isl', 'park', 'stars']) if (s[k] !== last[k]) { if (last[k] !== undefined) events.push(`${(step / 3600).toFixed(2)} h ${k} ${s[k]}`); } last = s }
const T0 = Date.now()
for (step = 0; step < H * 3600; step++) {
  now += 1000
  if (P.pulse && rng() < P.pulse) w.activityPulse(1)
  if (P.click && rng() < P.click) { try { const e = w.expedition.event; if (w.mode === 'expedition' && w.expedition.hasEvent) w.click(Math.round(e.x), 100) } catch {} }
  for (let k = 0; k < 10; k++) w.update(0.1, now)
  w.events.length = 0
  if (step >= next) { visit(); next = step + P.visit }
  if (step % 60 === 0) watch()
  if (step >= mark) { log.push({ h: (step / 3600).toFixed(2), ...st() }); mark += step < 3600 ? 900 : step < 7200 ? 1800 : 7200 }
}
console.log(profile, `${H} h en ${((Date.now() - T0) / 1000).toFixed(0)} s`); console.table(log); console.log('compras', JSON.stringify(buys)); console.log('visitas', visits, 'sin nada que hacer', emptyVisits); console.log(events.join(' | '))
console.log('pasos', w.next.state.done, 'por tipo', JSON.stringify(G)); console.log('avisos', JSON.stringify(Object.fromEntries(Object.entries(toasts).sort((a, b) => b[1] - a[1]).slice(0, 45))))
await v.close(); process.exit(0)
