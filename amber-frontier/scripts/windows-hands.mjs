// Herramientas comunes de las pruebas en un Windows real: el ratón y el teclado del sistema, el servidor de la compilación y
// la conexión con la ventana del juego. Las usan windows-command.mjs y windows-clicks.mjs.
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'

// Con Wine también se puede: AF_HANDS y AF_GAME son las órdenes que abren otras manos (con este mismo idioma) y el juego empaquetado.
const { AF_HANDS, AF_GAME } = process.env
if (process.platform !== 'win32' && !(AF_HANDS && AF_GAME)) {
  console.error('Esta prueba solo funciona en Windows (o con Wine, dando AF_HANDS y AF_GAME).')
  process.exit(2)
}
export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const temp = process.env.RUNNER_TEMP ?? os.tmpdir()
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** Resultados: lo que falla sale como aviso de GitHub Actions; lo que va bien, en uno solo al final (solo enseña diez por paso). */
export function reporter(title) {
  const passed = []
  let failed = 0
  const say = (level, text) => {
    if (process.env.GITHUB_ACTIONS) console.log(`::${level} title=${title}::${text.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`)
  }
  return {
    say,
    get failed() { return failed },
    check(name, ok, detail = '') {
      if (ok) passed.push(name + (detail ? ` (${detail})` : ''))
      else failed++
      const text = `${ok ? 'bien' : 'FALLA'} - ${name}${detail ? ` (${detail})` : ''}`
      console.log(text)
      if (!ok) say('error', text)
    },
    end() {
      say('notice', `${passed.length} bien, ${failed} mal: ${passed.join(' · ')}`)
      console.log(failed ? `${failed} comprobaciones fallidas` : 'Todo bien')
    },
  }
}

export async function until(fn, ms, every = 250) {
  const end = Date.now() + ms
  for (;;) {
    const v = await Promise.resolve().then(fn).catch(() => null)
    if (v || Date.now() > end) return v
    await wait(every)
  }
}

/** Las manos: mueven el ratón y pulsan teclas de verdad, y dicen qué programa tiene el teclado. */
export async function openHands() {
  const script = path.join(temp, 'af-manos.ps1')
  if (!AF_HANDS) writeFileSync(script, `
Add-Type @'
using System; using System.Diagnostics; using System.Runtime.InteropServices; using System.Threading;
public static class Hands {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int i);
  [StructLayout(LayoutKind.Sequential)] public struct Spot { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out Spot s);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(Spot s);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int how);
  // Como lo haría un ratón: SetCursorPos solo recoloca la flecha y los programas que escuchan el ratón no se enteran.
  public static void Move(int x, int y) { mouse_event(0x8001, (int)Math.Ceiling(x * 65536.0 / GetSystemMetrics(0)), (int)Math.Ceiling(y * 65536.0 / GetSystemMetrics(1)), 0, UIntPtr.Zero); }
  public static string Where() { Spot s; GetCursorPos(out s); return s.X + "," + s.Y; }
  public static uint Under() { Spot s; GetCursorPos(out s); uint p; GetWindowThreadProcessId(WindowFromPoint(s), out p); return p; }
  static void Sleep(int ms) { var w = Stopwatch.StartNew(); while (w.ElapsedMilliseconds < ms) Thread.Sleep(1); }
  // Un clic como el de una persona: llega en unos pasos, espera un instante y pulsa. Todo aquí, para que los tiempos sean los pedidos.
  public static void Tap(int x0, int y0, int x, int y, int steps, int pause, int hold) {
    // (La mano arranca y frena: no va siempre igual de rápido.)
    for (int i = 1; i <= steps; i++) { double t = (double)i / steps, k = t * t * t * (10 - 15 * t + 6 * t * t); Move(x0 + (int)Math.Round((x - x0) * k), y0 + (int)Math.Round((y - y0) * k)); Sleep(8); }
    Sleep(pause); mouse_event(2, 0, 0, 0, UIntPtr.Zero); Sleep(hold); mouse_event(4, 0, 0, 0, UIntPtr.Zero);
  }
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
    'tap' { [Hands]::Tap([int]$a[1], [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5], [int]$a[6], [int]$a[7]); 'ok' }
    'where' { $p = Get-Process -Id ([Hands]::Under()) -ErrorAction SilentlyContinue; [Hands]::Where() + ' ' + $(if ($p) { $p.ProcessName } else { 'nadie' }) }
    'down' { [Hands]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); 'ok' }
    'up' { [Hands]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); 'ok' }
    'key' { [Hands]::keybd_event([byte]$a[1], [byte]$a[2], [uint32]$a[3], [UIntPtr]::Zero); 'ok' }
    'front' { $p = Get-Process -Id ([Hands]::Front()) -ErrorAction SilentlyContinue; if ($p) { $p.ProcessName } else { 'nadie' } }
    # Ventana principal de un programa: 'no' si no tiene botón en la barra de tareas; si no, si está minimizada y a la vista.
    'window' { $p = Get-Process -Name $a[1] -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1; if ($p) { 'minimizada=' + [Hands]::IsIconic($p.MainWindowHandle) + ' visible=' + [Hands]::IsWindowVisible($p.MainWindowHandle) } else { 'no' } }
    # Lo que hace la barra de tareas al pulsar el botón de una ventana minimizada.
    'restore' { $p = Get-Process -Name $a[1] -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1; if ($p) { [void][Hands]::ShowWindow($p.MainWindowHandle, 9); 'ok' } else { 'no' } }
  }
}
`)
  const child = AF_HANDS
    ? spawn(AF_HANDS, { shell: true, stdio: ['pipe', 'pipe', 'ignore'] })
    : spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], { stdio: ['pipe', 'pipe', 'inherit'] })
  const lines = readline.createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  const answer = async () => String((await lines.next()).value ?? '').trim()
  const ready = (await answer()) === 'listo'
  return { ready, child, hand: async (cmd) => { child.stdin.write(`${cmd}\n`); return answer() } }
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' }
/** Sirve `dist/` para abrir el juego con las herramientas de prueba. */
export function serveDist(port) {
  const dist = process.env.AF_DIST ?? path.join(root, 'dist')
  return http.createServer((req, res) => {
    const file = path.join(dist, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html')
    try {
      if (!file.startsWith(dist)) throw new Error('fuera')
      const body = readFileSync(file)
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body)
    } catch { res.writeHead(404).end() }
  }).listen(port, '127.0.0.1')
}

/** Abre el juego. El propio paquete `electron` dice dónde está el programa y, si falta (ya no se descarga al instalar), lo baja. */
export function openGame(debugPort, url) {
  const options = { cwd: root, stdio: 'ignore', env: { ...process.env, VITE_DEV_SERVER_URL: url } }
  const child = AF_GAME
    ? spawn(`${AF_GAME} --remote-debugging-port=${debugPort}`, { ...options, shell: true })
    : spawn(createRequire(import.meta.url)('electron'), ['.', `--remote-debugging-port=${debugPort}`], options)
  const state = { child, trouble: '', code: null }
  child.on('error', (e) => { state.trouble = e.message })
  child.on('exit', (code) => { state.code = code; state.trouble ||= `se cerró con ${code}` })
  return state
}

/** Habla con la ventana del juego por el protocolo de depuración de Chromium. */
export async function connect(port) {
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'), 60000)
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
  // Si la ventana se cierra, quien esperaba una respuesta no se queda colgado.
  ws.onclose = () => { for (const ok of pending.values()) ok({}); pending.clear() }
  const send = (method, params = {}) => new Promise((ok) => {
    if (ws.readyState !== WebSocket.OPEN) { ok({}); return }
    pending.set(++n, ok)
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  await send('Runtime.enable')
  return { errors, evaluate: async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.value }
}
