import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'

/**
 * (F6·46) Detecta si la ventana en primer plano ocupa todo su monitor (juego, vídeo, presentación)
 * para ocultar el overlay. Solo Windows: un único PowerShell oculto que consulta user32 cada 1,5 s
 * y escribe una línea ('1'/'0') solo cuando cambia. No lee títulos, teclas ni contenido: solo el
 * rectángulo de la ventana activa frente al del monitor. En otros sistemas no hace nada.
 */
const SCRIPT = String.raw`
Add-Type @"
using System; using System.Runtime.InteropServices; using System.Text;
public static class AfFs {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int cb; public RECT M; public RECT W; public uint F; }
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern IntPtr GetShellWindow();
  [DllImport("user32.dll")] static extern IntPtr GetDesktopWindow();
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MI i);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  public static int Check() {
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero || h == GetShellWindow() || h == GetDesktopWindow()) return 0;
    StringBuilder sb = new StringBuilder(64); GetClassName(h, sb, 64);
    string c = sb.ToString(); if (c == "WorkerW" || c == "Progman" || c == "Shell_TrayWnd") return 0;
    RECT r; if (!GetWindowRect(h, out r)) return 0;
    MI mi = new MI(); mi.cb = Marshal.SizeOf(typeof(MI));
    if (!GetMonitorInfo(MonitorFromWindow(h, 2), ref mi)) return 0;
    return (r.L <= mi.M.L && r.T <= mi.M.T && r.R >= mi.M.R && r.B >= mi.M.B) ? 1 : 0;
  }
}
"@
$last = -1
while ($true) {
  $v = [AfFs]::Check()
  if ($v -ne $last) { [Console]::Out.WriteLine($v); [Console]::Out.Flush(); $last = $v }
  Start-Sleep -Milliseconds 1500
}
`

export class FullscreenWatch {
  private child: ChildProcessWithoutNullStreams | null = null
  private buffer = ''
  private state = false

  constructor(private readonly onChange: (fullscreen: boolean) => void) {}

  get fullscreen(): boolean {
    return this.state
  }

  setEnabled(enabled: boolean): void {
    if (enabled) this.start()
    else this.stop()
  }

  private start(): void {
    if (this.child || process.platform !== 'win32') return
    try {
      const encoded = Buffer.from(SCRIPT, 'utf16le').toString('base64')
      const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
        windowsHide: true,
        stdio: 'pipe',
      })
      child.stdout.setEncoding('utf8')
      child.stdout.on('data', (chunk: string) => this.read(chunk))
      child.on('error', () => this.dispose())
      child.on('exit', () => this.dispose())
      this.child = child
    } catch {
      this.child = null
    }
  }

  private read(chunk: string): void {
    this.buffer += chunk
    let i = this.buffer.indexOf('\n')
    while (i >= 0) {
      const line = this.buffer.slice(0, i).trim()
      this.buffer = this.buffer.slice(i + 1)
      if (line === '0' || line === '1') this.set(line === '1')
      i = this.buffer.indexOf('\n')
    }
    if (this.buffer.length > 256) this.buffer = ''
  }

  private set(next: boolean): void {
    if (next === this.state) return
    this.state = next
    this.onChange(next)
  }

  private dispose(): void {
    this.child = null
    this.buffer = ''
    this.set(false)
  }

  stop(): void {
    const c = this.child
    this.child = null
    if (c && !c.killed) c.kill()
    this.buffer = ''
    this.set(false)
  }
}
