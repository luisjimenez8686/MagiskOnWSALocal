// Prueba de «Tomar el mando» en un Windows real, con el ratón y el teclado del sistema (la usa amber-frontier-windows.yml).
// Comprueba lo que no se ve fuera de Windows: que la ventana toma el teclado solo mientras se lleva a alguien y luego lo devuelve.
// Uso, en Windows: AF_DEBUG=1 npx vite build && node scripts/windows-command.mjs
import { spawn } from 'node:child_process'
import { connect, openGame, openHands, reporter, serveDist, until, wait } from './windows-hands.mjs'

const PORT = 9334, WEB = 4390
const report = reporter('Mando en Windows')
const { check, say } = report
const { ready: handsReady, child: hands, hand } = await openHands()
const KEY = { right: [0x27, 0x4d, 1], left: [0x25, 0x4b, 1], e: [0x45, 0x12, 0], space: [0x20, 0x39, 0], esc: [0x1b, 0x01, 0], d: [0x44, 0x20, 0] }
const press = ([vk, scan, ext]) => hand(`key ${vk} ${scan} ${ext}`)
const lift = ([vk, scan, ext]) => hand(`key ${vk} ${scan} ${ext | 2}`)
const click = async (x, y) => {
  // Despacio y en varios pasos: la ventana deja pasar los clics hasta que ve el ratón encima de un botón.
  for (const k of [12, 6, 2, 0]) { await hand(`move ${Math.round(x + k)} ${Math.round(y)}`); await wait(90) }
  await wait(250)
  const under = await hand('where')
  await hand('down'); await wait(70); await hand('up')
  return under
}

// ---- el juego, con las herramientas de prueba
const server = serveDist(WEB)

check('las manos responden', handsReady)
// Otro programa delante, como cuando se trabaja.
const other = spawn('notepad.exe', [], { stdio: 'ignore' })
other.on('error', () => {})
await wait(3000)
const before = await hand('front')
const app = openGame(PORT, `http://127.0.0.1:${WEB}/index.html?debug`)
const game = await connect(PORT)
check('el juego abre su ventana', game !== null, app.trouble)
if (game) {
  await until(() => game.evaluate('!!window.amberDebug'), 30000)
  await wait(2000)
  check('al abrirse no le quita el teclado al otro programa', (await hand('front')) !== 'electron', `${before} antes, ${await hand('front')} ahora`)
  const ready = await game.evaluate(`(() => {
    const w = window.amberDebug; window.amberSetSettings({ allPanels: true, parkTour: false }); w.skipOnboarding(); w.setMode('expedition')
    const ff = (s, stop) => { for (let i = 0; i < s * 20; i++) { w.presence.seen(); w.update(0.05); if (stop()) return true } return false }
    const ok = ff(400, () => w.orderMine()) && ff(400, () => w.mineVisit.phase === 'work'); ff(3, () => false)
    setInterval(() => w.presence.seen(), 1000)
    // Lo que le va llegando a la ventana, por si algo falla: ratón, clics, foco y quién lleva el mando.
    const log = window.afLog = [], t0 = performance.now(); let moves = 0, last = ''
    const note = (s) => { if (log.length < 60) log.push(Math.round(performance.now() - t0) + ' ' + s) }
    addEventListener('mousemove', (e) => { const over = !!e.target.closest?.('[data-interactive]'); moves++; if (last !== (last = 'ratón ' + (over ? 'en un botón' : 'fuera'))) note(last + ' ' + e.clientX + ',' + e.clientY) }, true)
    for (const k of ['pointerdown', 'click', 'keydown', 'focus', 'blur']) addEventListener(k, (e) => note(k + ' ' + (k === 'keydown' ? 'una tecla' : e.target.className || '')), true)
    let was = false; setInterval(() => { if (w.command.on !== was) note((was = w.command.on) ? 'tomado' : 'soltado') }, 10)
    window.afMoves = () => moves
    window.afState = () => { const c = w.command, m = w.mineVisit.crew.members.find((q) => q.id === c.who); return { on: c.on, x: m ? m.x : null, hop: m ? m.hop : null, move: m ? m.move : null, focus: document.hasFocus() } }
    return ok })()`)
  check('el equipo baja a la mina', ready === true)
  await wait(1000)
  const state = () => game.evaluate('window.afState()')
  const button = () => game.evaluate(`(() => { const b = [...document.querySelectorAll('.command-btn')].find((e) => e.offsetParent); if (!b) return null; const r = b.getBoundingClientRect(), k = devicePixelRatio; return [(screenX + r.left + r.width / 2) * k, (screenY + r.top + r.height / 2) * k] })()`)
  await press(KEY.d); await wait(400); await lift(KEY.d)
  const idle = await state()
  check('sin pulsar el botón, las teclas no son para el juego', idle?.on === false && idle.focus === false, JSON.stringify(idle))
  const at = await button()
  check('el botón «Mando» está a la vista', Array.isArray(at), JSON.stringify(at))
  if (at) {
    const under = await click(...at)
    const taken = await until(async () => { const s = await state(); return s?.on && s.focus ? s : null }, 4000)
    check('un clic de verdad toma el mando y el teclado', Boolean(taken) && (await hand('front')) === 'electron', `${JSON.stringify(taken ?? (await state()))} ${await hand('front')}; bajo el ratón: ${under}`)
    const x0 = (await state())?.x ?? 0
    await press(KEY.left); await wait(900)
    const moving = await state()
    await lift(KEY.left); await wait(400)
    const x1 = (await state())?.x ?? 0
    check('la flecha lo hace andar', x1 < x0 - 12, `${Math.round(x0)} → ${Math.round(x1)}, ${moving?.move}`)
    await press(KEY.space); await wait(60); await lift(KEY.space)
    let top = 0
    for (let i = 0; i < 8; i++) { top = Math.max(top, (await state())?.hop ?? 0); await wait(25) }
    check('la barra espaciadora lo hace saltar', top > 1, top.toFixed(1))
    await press(KEY.esc); await wait(60); await lift(KEY.esc)
    const freed = await until(async () => { const s = await state(); return s && !s.on && !s.focus ? s : null }, 4000)
    const after = await hand('front')
    check('Escape lo suelta y devuelve el teclado', Boolean(freed) && after !== 'electron', `${JSON.stringify(freed ?? (await state()))} ${after}`)
    // Y si se va a otro programa sin soltarlo, se suelta solo.
    await wait(600)
    const again = await button()
    if (again) await click(...again)
    const on = await until(async () => (await state())?.on, 4000)
    const spot = await game.evaluate('[Math.round(screen.width * devicePixelRatio * 0.5), 120]')
    await click(...spot)
    check('al hacer clic en otra parte se suelta solo', Boolean(on) && Boolean(await until(async () => !(await state())?.on, 4000)), `${on} ${await hand('front')}`)
  }
  if (report.failed) say('notice', `Lo que recibió la ventana (${await game.evaluate('window.afMoves()')} movimientos): ${await game.evaluate("window.afLog.join(' · ')")}`)
  check('sin errores en la ventana', game.errors.length === 0, game.errors.slice(0, 2).join(' | ').slice(0, 400))
}
report.end()
// Cierra solo lo que ha abierto.
for (const p of [app.child, other, hands]) p.kill()
server.close()
process.exit(report.failed ? 1 : 0)
