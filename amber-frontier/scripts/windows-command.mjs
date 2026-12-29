// Prueba de «Tomar el mando» en un Windows real, con el ratón y el teclado del sistema (la usa amber-frontier-windows.yml).
// Comprueba lo que no se ve fuera de Windows: que la ventana toma el teclado solo mientras se lleva a alguien y luego lo devuelve.
// Uso, en Windows: AF_DEBUG=1 npx vite build && node scripts/windows-command.mjs
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32') {
  console.error('Esta prueba solo funciona en Windows.')
  process.exit(2)
}
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const temp = process.env.RUNNER_TEMP ?? os.tmpdir()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const PORT = 9334, WEB = 4390
let failed = 0
const passed = []
function say(level, text) {
  if (process.env.GITHUB_ACTIONS) console.log(`::${level} title=Mando en Windows::${text.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`)
}
function check(name, ok, detail = '') {
  if (ok) passed.push(name + (detail ? ` (${detail})` : ''))
  else failed++
  const text = `${ok ? 'bien' : 'FALLA'} - ${name}${detail ? ` (${detail})` : ''}`
  console.log(text)
  if (!ok) say('error', text)
}
async function until(fn, ms) {
  const end = Date.now() + ms
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null)
    if (v || Date.now() > end) return v
    await wait(250)
  }
}

// ---- las manos: mueven el ratón y pulsan teclas de verdad, y dicen qué programa tiene el teclado
const script = path.join(temp, 'af-manos.ps1')
writeFileSync(script, `
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class Hands {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [StructLayout(LayoutKind.Sequential)] public struct Spot { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out Spot s);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Spot s);
  // Como lo haría un ratón: SetCursorPos solo recoloca la flecha y los programas que escuchan el ratón no se enteran.
  public static void Move(int x, int y) { mouse_event(0x8001, (int)Math.Ceiling(x * 65536.0 / GetSystemMetrics(0)), (int)Math.Ceiling(y * 65536.0 / GetSystemMetrics(1)), 0, UIntPtr.Zero); }
  public static string Where() { Spot s; GetCursorPos(out s); return s.X + "," + s.Y; }
  public static uint Under() { Spot s; GetCursorPos(out s); uint p; GetWindowThreadProcessId(WindowFromPoint(s), out p); return p; }
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  public static uint Front() { uint p; GetWindowThreadProcessId(GetForegroundWindow(), out p); return p; }
}
'@
[void][Hands]::SetProcessDPIAware()
Write-Output 'listo'
while ($null -ne ($l = [Console]::In.ReadLine())) {
  $a = $l.Split(' ')
  switch ($a[0]) {
    'move' { [Hands]::Move([int]$a[1], [int]$a[2]); 'ok' }
    'where' { $p = Get-Process -Id ([Hands]::Under()) -ErrorAction SilentlyContinue; [Hands]::Where() + ' ' + $(if ($p) { $p.ProcessName } else { 'nadie' }) }
    'down' { [Hands]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); 'ok' }
    'up' { [Hands]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); 'ok' }
    'key' { [Hands]::keybd_event([byte]$a[1], [byte]$a[2], [uint32]$a[3], [UIntPtr]::Zero); 'ok' }
    'front' { $p = Get-Process -Id ([Hands]::Front()) -ErrorAction SilentlyContinue; if ($p) { $p.ProcessName } else { 'nadie' } }
  }
}
`)
const hands = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], { stdio: ['pipe', 'pipe', 'inherit'] })
const lines = readline.createInterface({ input: hands.stdout })[Symbol.asyncIterator]()
const answer = async () => String((await lines.next()).value ?? '').trim()
const hand = async (cmd) => { hands.stdin.write(`${cmd}\n`); return answer() }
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
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' }
const dist = path.join(root, 'dist')
const server = http.createServer((req, res) => {
  const file = path.join(dist, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html')
  try {
    if (!file.startsWith(dist)) throw new Error('fuera')
    const body = readFileSync(file)
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body)
  } catch { res.writeHead(404).end() }
}).listen(WEB, '127.0.0.1')

async function connect() {
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page'), 60000)
  if (!page) return null
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('sin conexión')) })
  let n = 0
  const pending = new Map(), errors = []
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id) { pending.get(msg.id)?.(msg.result ?? {}); pending.delete(msg.id) }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text)
  }
  const send = (method, params = {}) => new Promise((ok) => { pending.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })) })
  await send('Runtime.enable')
  return { errors, evaluate: async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value }
}

check('las manos responden', (await answer()) === 'listo')
// Otro programa delante, como cuando se trabaja.
const other = spawn('notepad.exe', [], { stdio: 'ignore' })
other.on('error', () => {})
await wait(3000)
const before = await hand('front')
// El propio paquete dice dónde está el programa y, si falta (ya no se descarga al instalar), lo baja.
const electron = createRequire(import.meta.url)('electron')
let trouble = ''
const child = spawn(electron, ['.', `--remote-debugging-port=${PORT}`], { cwd: root, stdio: 'ignore', env: { ...process.env, VITE_DEV_SERVER_URL: `http://127.0.0.1:${WEB}/index.html?debug` } })
child.on('error', (e) => { trouble = e.message })
child.on('exit', (code) => { trouble ||= `se cerró con ${code}` })
const game = await connect()
check('el juego abre su ventana', game !== null, trouble)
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
  if (failed) say('notice', `Lo que recibió la ventana (${await game.evaluate('window.afMoves()')} movimientos): ${await game.evaluate("window.afLog.join(' · ')")}`)
  check('sin errores en la ventana', game.errors.length === 0, game.errors.slice(0, 2).join(' | ').slice(0, 400))
}
say('notice', `${passed.length} bien, ${failed} mal: ${passed.join(' · ')}`)
console.log(failed ? `${failed} comprobaciones fallidas` : 'Todo bien')
// Cierra solo lo que ha abierto.
for (const p of [child, other, hands]) p.kill()
server.close()
process.exit(failed ? 1 : 0)
