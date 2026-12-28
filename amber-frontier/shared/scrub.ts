/**
 * (L5·98) Limpia un mensaje de error antes de que salga en el diagnóstico: fuera rutas, direcciones, correos, números
 * largos y todo lo que vaya entre comillas (ahí es donde un error cita nombres, archivos o trozos de la partida).
 * De una ruta solo queda el nombre si es de un archivo de código.
 */
const CODE_FILE = /^[\w$.-]+\.(?:js|mjs|cjs|ts|node|html|css)(?::\d+){0,2}$/
const HIDDEN = '\u2026'
/** Lo que un error sí puede citar: la propiedad o el módulo que faltaba. */
const NAMED = /\b(reading|setting|property|method|channel) (['"])([\w$.:-]{1,40})\2/g
const QUOTES = '\'"`\u00ab\u00bb\u201c\u201d\u201e\u2018\u2019'

function fileOnly(path: string): string {
  const last = path.split(/[?#]/)[0]?.split(/[\\/]/).pop() ?? ''
  const line = /(?::\d+){1,2}$/.exec(path)?.[0] ?? ''
  const name = last.endsWith(line) ? last : last + line
  return CODE_FILE.test(name) ? name : HIDDEN
}

/** Del primer signo de comillas al último: por dentro puede haber más, y todas sobran. */
function unquote(text: string): string {
  let from = -1
  let to = -1
  for (let i = 0; i < text.length; i++) {
    if (!QUOTES.includes(text[i] as string)) continue
    // Un apóstrofo entre letras no abre nada.
    if (/['\u2019]/.test(text[i] as string) && /[a-z]/i.test(text[i - 1] ?? '') && /[a-z]/i.test(text[i + 1] ?? '')) continue
    if (from < 0) from = i
    to = i
  }
  if (from < 0) return text
  return from === to ? text.slice(0, from) + HIDDEN : text.slice(0, from) + HIDDEN + text.slice(to + 1)
}

export function scrub(text: string, max = 140): string {
  const out = unquote(text
    .replace(NAMED, '$1 <$3>'))
    .replace(/\b(?:data|blob):\S+/gi, HIDDEN)
    .replace(/\b[a-z][a-z\d+.-]*:\/\/[^\s)<>]+/gi, fileOnly)
    // Carpetas con espacios incluidas: se llega hasta la última barra.
    .replace(/(?:\b[a-z]:[\\/]|\\\\|(?<![\w.<])~?\/)(?:[^\\/\n<>|*?:]+[\\/])*[^\\/\s<>|*?)]*/gi, fileOnly)
    .replace(/[^\s@<>()]+@[^\s@<>()]+/g, HIDDEN)
    .replace(/\d{9,}/g, HIDDEN)
    .replace(/\s+/g, ' ')
    .trim()
  return out.length > max ? `${out.slice(0, max - 1)}${HIDDEN}` : out
}

/** Un error en una línea: qué fue y en qué archivo del juego. */
export function errorLine(e: unknown, max = 140): string {
  if (!(e instanceof Error)) return scrub(typeof e === 'string' ? e : typeof e, max)
  const head = scrub(`${e.name}: ${e.message}`, max)
  const at = /(?:\(|at |@)((?:[a-z][a-z\d+.-]*:\/\/|[a-z]:[\\/]|\/)[^\s)]+:\d+:\d+)\)?/i.exec((e.stack ?? '').replace(e.message, ''))?.[1]
  const file = at ? fileOnly(at) : HIDDEN
  return file === HIDDEN ? head : `${head} (${file})`
}
