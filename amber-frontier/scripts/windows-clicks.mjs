// Prueba de los botones en un Windows real, con clics como los de una persona (la usa amber-frontier-windows.yml): llegar y pulsar,
// pulsar varias veces sin mover el ratón, y pulsar en la Tableta mientras el juego sigue. Ningún clic se puede perder.
// Uso, en Windows: AF_DEBUG=1 npx vite build && node scripts/windows-clicks.mjs
import { spawn } from 'node:child_process'
import { connect, openGame, openHands, reporter, serveDist, until, wait } from './windows-hands.mjs'

const PORT = 9335, WEB = 4391
const report = reporter('Clics en Windows')
const { check, say } = report
const { ready: handsReady, child: hands, hand } = await openHands()
const server = serveDist(WEB)
check('las manos responden', handsReady)
// Otro programa delante, como cuando se trabaja.
const other = spawn('notepad.exe', [], { stdio: 'ignore' })
other.on('error', () => {})
await wait(3000)
const app = openGame(PORT, `http://127.0.0.1:${WEB}/index.html?debug`)
const game = await connect(PORT)
check('el juego abre su ventana', game !== null, app.trouble)
if (game) {
  await until(() => game.evaluate('!!window.amberDebug'), 30000)
  await wait(2000)
  await game.evaluate(`(() => {
    const w = window.amberDebug; window.amberSetSettings({ allPanels: true, parkTour: false }); w.skipOnboarding(); w.setMode('expedition')
    setInterval(() => w.presence.seen(), 1000)
    // Lo que le va llegando a la ventana, para saber dónde se perdió un clic.
    window.afLog = []; let last = ''
    const t0 = performance.now(), note = (s) => { afLog.push(Math.round(performance.now() - t0) + ' ' + s); if (afLog.length > 400) afLog.shift() }
    addEventListener('mousemove', (e) => { const over = !!e.target.closest?.('[data-interactive]'); if (last !== (last = 'ratón ' + (over ? 'en un botón' : 'fuera'))) note(last) }, true)
    document.documentElement.addEventListener('mouseleave', () => { last = ''; note('sale') })
    for (const k of ['pointerdown', 'pointerup', 'click']) addEventListener(k, (e) => note(k + ' ' + (e.target.closest?.('button')?.className ?? e.target.className ?? '')), true)
    for (const k of ['focus', 'blur']) addEventListener(k, (e) => { if (e.target === window) note(k) }, true)
    window.afClicks = 0; addEventListener('click', (e) => { if (e.target.closest?.('button')) afClicks++ }, true)
    let long = 0, n = 0, prev = performance.now(); const f = () => { const t = performance.now(); long = Math.max(long, t - prev); prev = t; n++; requestAnimationFrame(f) }; requestAnimationFrame(f)
    window.afFrames = () => { const r = [n, Math.round(long)]; n = 0; long = 0; return r }
    window.afSpot = (q, k = 0) => { const b = [...document.querySelectorAll(q)].filter((e) => e.offsetParent && !e.disabled)[k]; if (!b) return null; const r = b.getBoundingClientRect(), d = devicePixelRatio; return [Math.round((screenX + r.left + r.width / 2) * d), Math.round((screenY + r.top + r.height / 2) * d)] }
  })()`)
  await wait(1500)
  const spot = (q, k = 0) => game.evaluate(`window.afSpot(${JSON.stringify(q)}, ${k})`)
  const open = () => game.evaluate("!document.querySelector('.tablet').hidden")
  const since = () => game.evaluate('(() => { const l = afLog.slice(-14); return l.join(" · ") })()')
  const notes = []
  /** Una tanda de clics: `go` hace uno y dice si llegó. */
  async function round(name, times, go) {
    let ok = 0
    const missed = []
    for (let i = 0; i < times; i++) {
      if (await go(i)) ok++
      else { missed.push(i + 1); if (notes.length < 6) notes.push(`${name}, clic ${i + 1}: ${await since()}`) }
    }
    check(name, ok === times, `${ok} de ${times}${missed.length ? `, fallan: ${missed.join(' ')}` : ''}`)
  }
  const away = await game.evaluate('[Math.round(screen.width * devicePixelRatio * 0.5), 60]')
  const tap = (from, to, steps, pause, hold = 70) => hand(`tap ${from[0]} ${from[1]} ${to[0]} ${to[1]} ${steps} ${pause} ${hold}`)
  /** Abre o cierra la Tableta con un clic y dice si hizo caso. */
  const flip = async (from, steps, pause, rest) => {
    const was = await open()
    const at = await spot('.hud-tablet')
    await tap(from ?? at, at, steps, pause)
    const ok = (await until(async () => (await open()) !== was, 900, 30)) === true
    await wait(rest)
    return ok
  }
  // El viaje de la mano dura `steps` × 8 ms: de un manotazo a un movimiento tranquilo.
  for (const [steps, pause] of [[12, 0], [20, 0], [20, 30], [30, 100]]) {
    await round(`llegar al botón de la Tableta en ${steps * 8} ms y pulsar a los ${pause} ms`, 8, async (i) => {
      const from = [away[0] + [0, 300, -500, 120][i % 4], away[1] + [0, 260, 120, 380][i % 4]]
      await hand(`move ${from[0]} ${from[1]}`); await wait(250)
      return flip(from, steps, pause, 350)
    })
  }
  // Con el equipo muy cargado la ventana va a tirones: los clics tienen que llegar igual.
  await game.evaluate('window.afLoad = setInterval(() => { const t = performance.now(); while (performance.now() - t < 70); }, 85)')
  await round('llegar y pulsar con el equipo muy cargado', 10, async (i) => {
    const from = [away[0] + [0, 300, -500, 120][i % 4], away[1] + [0, 260, 120, 380][i % 4]]
    await hand(`move ${from[0]} ${from[1]}`); await wait(300)
    return flip(from, 24, [0, 40][i % 2], 500)
  })
  await game.evaluate('clearInterval(window.afLoad)')
  await flip(away, 4, 400, 600)
  await round('pulsar otra vez sin mover el ratón', 12, () => flip(null, 0, 0, 450))
  await round('pulsar deprisa sin mover el ratón', 12, () => flip(null, 0, 0, 60))
  if (!(await open())) await flip(away, 4, 400, 600)
  // Recién abierta: el primer clic dentro es el que pide el teclado.
  await round('primer clic en una pestaña, recién abierta la Tableta', 6, async (i) => {
    if (await open()) await flip(away, 4, 400, 500)
    await flip(away, 4, 400, 500)
    const n = 1 + (i % 5)
    const from = await spot('.hud-tablet'), at = await spot('.tablet-tab', n)
    if (!at) return false
    await tap(from, at, 4, 60)
    return (await until(() => game.evaluate(`document.querySelectorAll('.tablet-tab')[${n}].classList.contains('active')`), 900, 30)) === true
  })
  // Al cerrarla después de usarla se devuelve el teclado al otro programa: el siguiente clic, sin mover el ratón, también cuenta.
  await round('cerrar la Tableta después de usarla y volver a abrirla sin mover el ratón', 6, async (i) => {
    if (!(await open())) await flip(away, 4, 400, 400)
    const tab = await spot('.tablet-tab', 1 + (i % 5)), button = await spot('.hud-tablet')
    await tap(button, tab, 4, 60); await wait(300)
    const closed = await flip(tab, 4, 60, [450, 150, 700][i % 3])
    return closed && await flip(null, 0, 0, 300)
  })
  if (!(await open())) await flip(away, 4, 400, 600)
  await round('cambiar de pestaña seguido', 14, async (i) => {
    const n = (i + 1) % 7
    const at = await spot('.tablet-tab', n), from = await spot('.tablet-tab', i % 7)
    await tap(from, at, 3, 30)
    return (await until(() => game.evaluate(`document.querySelectorAll('.tablet-tab')[${n}].classList.contains('active')`), 900, 30)) === true
  })
  // El juego sigue: la Tableta se pone al día mientras se pulsa dentro.
  await game.evaluate("document.querySelectorAll('.tablet-tab')[1].click()"); await wait(400)
  const stir = "window.afStir = setInterval(() => window.amberDebug.events.push({ type: 'progressChanged' }), 120)"
  await game.evaluate(stir)
  await round('pulsar dentro de la Tableta mientras se pone al día', 12, async () => {
    const at = await spot('.tablet-body button')
    if (!at) return false
    const was = await game.evaluate('afClicks')
    await tap([at[0] + 30, at[1] + 40], at, 3, 30, 110)
    await wait(150)
    return (await game.evaluate('afClicks')) > was
  })
  await game.evaluate('clearInterval(window.afStir)')
  if (await open()) await flip(away, 4, 300, 500)
  // La flecha va una vez hasta el botón y ya no se mueve (con 0 pasos, `tap` pulsa donde esté).
  const at = await spot('.hud-btn[data-act="mode"]')
  if (at) { await hand(`move ${at[0]} ${at[1]}`); await wait(250) }
  await round('cambiar entre Parque y Expedición sin mover el ratón', 8, async () => {
    if (!at) return false
    const was = await game.evaluate('window.amberDebug.mode')
    await tap(at, at, 0, 20)
    const ok = (await until(async () => (await game.evaluate('window.amberDebug.mode')) !== was, 1200, 30)) === true
    await wait(500)
    return ok
  })
  say('notice', `Fotogramas de la ventana y el más largo (ms): ${JSON.stringify(await game.evaluate('afFrames()'))}`)
  for (const n of notes) { say('notice', n); console.log('  ' + n) }
  check('sin errores en la ventana', game.errors.length === 0, game.errors.slice(0, 2).join(' | ').slice(0, 400))
}
report.end()
// Cierra solo lo que ha abierto.
for (const p of [app.child, other, hands]) p.kill()
server.close()
process.exit(report.failed ? 1 : 0)
