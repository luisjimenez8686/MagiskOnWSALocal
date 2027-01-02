// Prueba de los botones de ventana en un Windows real (la usa amber-frontier-windows.yml): minimizar y volver desde la barra de
// tareas, cambiar el tamaño y cerrar, siempre con clics de ratón de verdad. Al volver a abrir, la partida es la que se dejó.
// Uso, en Windows: AF_DEBUG=1 npx vite build && node scripts/windows-buttons.mjs
import { spawn } from 'node:child_process'
import { connect, openGame, openHands, reporter, serveDist, until, wait } from './windows-hands.mjs'

const PORT = 9337, WEB = 4393, NAME = 'electron'
const report = reporter('Botones de ventana')
const { check } = report
const { ready: handsReady, child: hands, hand } = await openHands()
check('las manos responden', handsReady)
const server = serveDist(WEB)
const url = `http://127.0.0.1:${WEB}/index.html?debug`
const other = spawn('notepad.exe', [], { stdio: 'ignore' })
other.on('error', () => {})
await wait(1500)

const SPOT = `window.afSpot = (q) => { const b = [...document.querySelectorAll(q)].find((e) => e.getClientRects().length); if (!b) return null; const r = b.getBoundingClientRect(), d = devicePixelRatio; return [Math.round((screenX + r.left + r.width / 2) * d), Math.round((screenY + r.top + r.height / 2) * d)] }`
async function enter(app) {
  const game = await connect(PORT)
  check('el juego abre su ventana', game !== null, app.trouble)
  if (!game) return null
  await until(() => game.evaluate('!!window.amberDebug'), 30000)
  await wait(1200)
  await game.evaluate(`(() => { const w = window.amberDebug; w.skipOnboarding(); ${SPOT}; window.afTicks = 0; const f = () => { afTicks++; requestAnimationFrame(f) }; requestAnimationFrame(f); setInterval(() => w.presence.seen(), 1000) })()`)
  return game
}
const app = openGame(PORT, url)
const game = await enter(app)
if (game) {
  const press = async (q) => {
    const at = await game.evaluate(`window.afSpot(${JSON.stringify(q)})`)
    if (!at) return false
    await hand(`tap ${at[0] - 140} ${at[1] - 90} ${at[0]} ${at[1]} 20 60 70`)
    await wait(350)
    return true
  }
  const size = () => game.evaluate('[innerWidth, innerHeight, screenX, screenY].join()')
  const open = () => game.evaluate("!document.querySelector('.tablet').hidden")
  const before = await size()

  // ---------- Minimizar y volver ----------
  for (let k = 1; k <= 3; k++) {
    await press('.win-bar .win-btn')
    const gone = await until(async () => /minimizada=True/.test(await hand(`window ${NAME}`)), 4000)
    check(`minimizar (${k}): queda en la barra de tareas`, gone === true, await hand(`window ${NAME}`))
    await wait(900)
    await hand(`restore ${NAME}`)
    const back = await until(async () => /minimizada=False visible=True/.test(await hand(`window ${NAME}`)), 4000)
    await wait(700)
    check(`volver (${k}): en su sitio y con su tamaño`, back === true && (await size()) === before, `${before} · ${await size()}`)
    const was = await open()
    await press('.hud-tablet')
    check(`volver (${k}): los botones siguen haciendo caso`, (await open()) !== was)
    if (await open()) await press('.hud-tablet')
  }
  const t0 = await game.evaluate('afTicks')
  await wait(1000)
  check('de vuelta se sigue dibujando', (await game.evaluate('afTicks')) - t0 > 10, `${(await game.evaluate('afTicks')) - t0} fotogramas`)

  // ---------- Tamaño ----------
  const options = '.win-pop .win-grid:nth-of-type(2) .win-option'
  await press('.win-bar .win-size')
  check('el tamaño despliega sus opciones', (await game.evaluate("document.querySelectorAll('.win-pop .win-option').length")) === 11)
  const pick = async (group, n) => {
    await game.evaluate(`document.querySelectorAll('.win-pop .win-option').forEach((b, i) => { b.id = 'af-opt-' + i })`)
    return press(`#af-opt-${group * 5 + n}`)
  }
  await pick(0, 1)
  await wait(500)
  check('franja compacta', (await game.evaluate('amberDebug.settings.strip')) === 'compact' && (await game.evaluate('innerHeight')) === 96 + 280, await size())
  await pick(1, 5)
  await wait(700)
  check('esquina derecha', (await game.evaluate('amberDebug.settings.anchor')) === 'cornerRight' && (await game.evaluate('innerWidth')) < 760, await size())
  // En la ventana pequeña, todo está en el mismo botón.
  if (!(await game.evaluate("!document.querySelector('.win-pop').classList.contains('hidden')"))) await press('.win-bar .win-size')
  await pick(1, 0)
  await wait(700)
  await pick(0, 3)
  await wait(700)
  check('de vuelta al tamaño de antes', (await size()) === before, `${before} · ${await size()}`)
  if (await game.evaluate("!document.querySelector('.win-pop').classList.contains('hidden')")) await press('.win-bar .win-size')

  // ---------- Cerrar ----------
  await press('.win-bar .win-close')
  await press('.win-pop .win-foot > button:last-child')
  check('«Seguir jugando» no cierra nada', app.code === null && (await game.evaluate("document.querySelector('.win-pop').classList.contains('hidden')")) === true)
  // Algo que solo está en memoria: tiene que estar al volver.
  await game.evaluate('void (amberDebug.funds = 424242)')
  const errors = game.errors.slice()
  await press('.win-bar .win-close')
  await press('.win-pop .win-close')
  const closed = await until(async () => (await hand(`window ${NAME}`)) === 'no', 6000)
  check('cerrar termina el juego', closed === true)
  check('sin errores en la ventana', errors.length === 0, errors.slice(0, 2).join(' | ').slice(0, 400))
  await until(() => app.code !== null, 6000)
  await wait(1500)
  const again = openGame(PORT, url)
  const second = await enter(again)
  const funds = second ? await second.evaluate('amberDebug.funds') : 0
  check('al abrirlo otra vez, la partida es la que se dejó', funds >= 424242 && funds < 430000, String(funds))
  again.child.kill()
}
report.end()
for (const p of [app.child, other, hands]) p.kill()
server.close()
process.exit(report.failed ? 1 : 0)
