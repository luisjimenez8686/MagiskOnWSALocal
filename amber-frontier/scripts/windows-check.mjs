// Prueba del instalador en un Windows real (la usa .github/workflows/amber-frontier-windows.yml).
// Instala en silencio, abre el juego, comprueba que dibuja y que guarda, lo cierra y lo desinstala.
// Uso, en Windows y después de `npm run dist:win`: node scripts/windows-check.mjs
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32') {
  console.error('Esta prueba solo funciona en Windows.')
  process.exit(2)
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
const release = path.join(root, 'release')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const PORT = 9333
let failed = 0
const passed = []
/** Lo que falla sale como aviso de GitHub Actions; lo que va bien, en un solo aviso al final (solo enseña diez por paso). */
function check(name, ok, detail = '') {
  if (ok) passed.push(name + (detail ? ` (${detail})` : ''))
  else failed++
  const text = `${ok ? 'bien' : 'FALLA'} - ${name}${detail ? ` (${detail})` : ''}`
  console.log(text)
  if (!ok) say('error', text)
}
function say(level, text) {
  if (process.env.GITHUB_ACTIONS) console.log(`::${level} title=Windows::${text.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`)
}
async function until(fn, ms) {
  const end = Date.now() + ms
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null)
    if (v || Date.now() > end) return v
    await wait(500)
  }
}

/** Habla con la ventana del juego por el protocolo de depuración de Chromium. */
async function connect() {
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'), 60000)
  if (!page) return null
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('sin conexión')) })
  let n = 0
  const pending = new Map()
  const errors = []
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id) { pending.get(msg.id)?.(msg.result ?? {}); pending.delete(msg.id) }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text)
  }
  const send = (method, params = {}) => new Promise((ok) => { pending.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })) })
  await send('Runtime.enable')
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value
  return { evaluate, errors, close: () => ws.close() }
}

async function tryGame(name, exe) {
  const child = spawn(exe, [`--remote-debugging-port=${PORT}`], { stdio: 'ignore' })
  child.on('error', () => {})
  const game = await connect()
  check(`${name}: el juego abre su ventana`, game !== null)
  if (game) {
    await wait(8000)
    const seen = await game.evaluate(`(() => {
      const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
      if (!c) return { painted: 0 }
      const t = document.createElement('canvas'); t.width = 200; t.height = 60
      const x = t.getContext('2d'); x.drawImage(c, 0, 0, 200, 60)
      const d = x.getImageData(0, 0, 200, 60).data; const tones = new Set(); let n = 0
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; tones.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)) }
      return { painted: n / 12000, tones: tones.size, w: innerWidth, h: innerHeight, screen: screen.availWidth, buttons: document.querySelectorAll('button').length }
    })()`)
    check(`${name}: la escena está dibujada`, seen?.painted > 0.2 && seen.tones > 20, JSON.stringify(seen))
    check(`${name}: la ventana ocupa el ancho de la pantalla`, Math.abs(seen?.w - seen?.screen) <= 2, `${seen?.w} de ${seen?.screen}`)
    check(`${name}: sin errores en la ventana`, game.errors.length === 0, game.errors.slice(0, 2).join(' | ').slice(0, 400))
    game.close()
  }
  return child
}
const image = `${pkg.build.productName}.exe`
const stop = async () => {
  try { execFileSync('taskkill', ['/IM', image, '/T', '/F'], { stdio: 'ignore' }) } catch { /* ya estaba cerrado */ }
  await wait(3000)
}

const files = readdirSync(release).filter((f) => f.endsWith('.exe'))
const setup = files.find((f) => /setup/i.test(f))
const portable = files.find((f) => /portable/i.test(f))
check('existen el instalador y la versión portable', Boolean(setup && portable), files.map((f) => `${f}: ${Math.round(statSync(path.join(release, f)).size / 1048576)} MB`).join(', '))

if (setup) {
  const dir = path.join(process.env.RUNNER_TEMP ?? os.tmpdir(), 'af-instalado')
  execFileSync(path.join(release, setup), ['/S', `/D=${dir}`], { windowsVerbatimArguments: true })
  const exe = path.join(dir, image)
  check('el instalador copia el juego', await until(() => existsSync(exe), 60000))
  const links = [path.join(process.env.APPDATA, 'Microsoft/Windows/Start Menu/Programs', `${pkg.build.productName}.lnk`), path.join(os.homedir(), 'Desktop', `${pkg.build.productName}.lnk`)]
  check('deja acceso directo en Inicio y en el escritorio', links.every((l) => existsSync(l)), links.map((l) => existsSync(l)).join(', '))
  await tryGame('instalado', exe)
  // El contador de actividad es un módulo nativo: si no cargara, el juego creería que nadie usa el equipo.
  const native = execFileSync('powershell', ['-NoProfile', '-Command', `(Get-Process '${pkg.build.productName}' | ForEach-Object { $_.Modules } | Where-Object { $_.ModuleName -match 'uiohook' } | Measure-Object).Count`]).toString().trim()
  check('el detector de actividad se carga', Number(native) > 0, native)
  // Cada partida vive en su ranura: saves/slot1/save.json, dentro de la carpeta de datos del usuario.
  const homes = [pkg.name, pkg.build.productName].map((d) => path.join(process.env.APPDATA, d))
  const saves = () => homes.map((d) => path.join(d, 'saves', 'slot1', 'save.json')).find((f) => existsSync(f) && JSON.parse(readFileSync(f, 'utf8')))
  const saved = await until(saves, 60000)
  check('guarda la partida', Boolean(saved), saved ? path.relative(process.env.APPDATA, saved) : homes.filter((d) => existsSync(d)).flatMap((d) => readdirSync(d)).join(', '))
  await stop()
  const un = readdirSync(dir).find((f) => /^Uninstall.*\.exe$/i.test(f))
  check('trae desinstalador', Boolean(un), un ?? '')
  if (un) {
    execFileSync(path.join(dir, un), ['/S'])
    check('se desinstala', await until(() => !existsSync(exe), 60000))
    check('y conserva la partida', Boolean(saved && saves()))
  }
}
if (portable) {
  await tryGame('portable', path.join(release, portable))
  await stop()
}
say('notice', `${passed.length} bien, ${failed} mal: ${passed.join(' · ')}`)
console.log(failed ? `${failed} comprobaciones fallidas` : 'Todo bien')
process.exit(failed ? 1 : 0)
