// (L3·41) Validador de traducciones: `npm run check:i18n`. Sale con código 1 si encuentra algo.
// Compara cada idioma con la base (`es.ts`) y las claves con el código que las usa:
//   · claves que faltan, sobran o están repetidas   · textos vacíos o con espacios sobrantes
//   · marcadores `{x}` distintos de los de la base   · emojis   · frases que se quedaron en inglés o español
//   · claves huérfanas (nadie las usa) y claves usadas en el código que no existen
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOCALES_DIR = path.join(root, 'src/i18n/locales')
const BASE = 'es'
const LINE = /^\s*("(?:[^"\\]|\\.)+"):\s*("(?:[^"\\]|\\.)*"),?\s*$/
const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u

/** Frases que se escriben igual en dos idiomas (revisadas a mano). */
const SAME = new Set(['pt save.fileFilter', 'pt ui.chronicle.progress', 'pt gear.ranger.outfit', 'pt ui.set.steamOn', 'pt ui.barter.lot'])

const problems = []
const report = (where, message) => problems.push(`${where}: ${message}`)

/** Se lee el archivo como texto (y no como módulo) para poder ver también las claves repetidas. */
function readLocale(code) {
  const dict = new Map()
  const text = readFileSync(path.join(LOCALES_DIR, `${code}.ts`), 'utf8')
  const start = text.indexOf('= {')
  const offset = text.slice(0, start).split('\n').length
  text.slice(text.indexOf('\n', start) + 1).split('\n').forEach((line, i) => {
    if (line.trim() === '' || /^\s*(\/\/|\}|\/?\*)/.test(line)) return
    const m = LINE.exec(line)
    if (!m) return report(code, `línea ${offset + i + 1} ilegible: ${line.trim().slice(0, 60)}`)
    const key = JSON.parse(m[1])
    if (dict.has(key)) report(code, `clave repetida «${key}»`)
    dict.set(key, JSON.parse(m[2]))
  })
  return dict
}

const placeholders = (s) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join(' ')
const words = (s) => s.replace(/\{\w+\}/g, '').match(/\p{L}{2,}/gu) ?? []

const codes = readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort()
const dicts = new Map(codes.map((c) => [c, readLocale(c)]))
const base = dicts.get(BASE)

for (const [code, dict] of dicts) {
  for (const key of base.keys()) if (!dict.has(key)) report(code, `falta «${key}»`)
  for (const [key, text] of dict) {
    const ref = base.get(key)
    if (ref === undefined) {
      report(code, `sobra «${key}» (no existe en ${BASE}.ts)`)
      continue
    }
    if (text.trim() === '') report(code, `«${key}» está vacía`)
    else if (text !== text.trim()) report(code, `«${key}» tiene espacios al principio o al final`)
    if (placeholders(text) !== placeholders(ref)) report(code, `«${key}» usa ${placeholders(text) || 'ningún marcador'}; se esperaba ${placeholders(ref) || 'ninguno'}`)
    if (EMOJI.test(text)) report(code, `«${key}» contiene un emoji`)
    // Una frase de cuatro palabras o más, idéntica en otro idioma, es una traducción olvidada.
    for (const other of ['es', 'en']) {
      if (other !== code && !SAME.has(`${code} ${key}`) && words(text).length >= 4 && dicts.get(other)?.get(key) === text) report(code, `«${key}» sigue en «${other}»: ${text}`)
    }
  }
}

// ---------------------------------------------------------------- uso en el código
const sources = ['src', 'electron', 'shared']
  .flatMap((d) => readdirSync(path.join(root, d), { recursive: true, withFileTypes: true }))
  .filter((d) => d.isFile() && d.name.endsWith('.ts') && !d.parentPath.startsWith(LOCALES_DIR))
  .map((d) => readFileSync(path.join(d.parentPath, d.name), 'utf8'))
  .join('\n')

const literals = new Set([...sources.matchAll(/(['"])([a-zA-Z]\w*(?:\.\w+)+)\1/g)].map((m) => m[2]))
/** Claves construidas: `spec.${id}.name` → /^spec\.\w+\.name$/ */
const patterns = [...new Set([...sources.matchAll(/`([a-zA-Z]\w*\.(?:[\w.]|\$\{[^`}]*\})*)`/g)].map((m) => m[1]))]
  .filter((s) => s.includes('${'))
  .map((s) => new RegExp(`^${s.replace(/\$\{[^}]*\}/g, '\0').replace(/\./g, '\\.').replace(/\0/g, '\\w+')}$`))

for (const key of base.keys()) {
  if (!literals.has(key) && !patterns.some((p) => p.test(key))) report('código', `clave huérfana «${key}»: nadie la usa`)
}
for (const [, key] of sources.matchAll(/\bt(?:In)?\((?:'\w+', )?'([\w.]+)'/g)) if (!base.has(key)) report('código', `se usa «${key}», que no existe`)

if (problems.length > 0) {
  for (const p of problems) console.error(`  ${p}`)
  console.error(`\ncheck:i18n · ${problems.length} problemas`)
  process.exit(1)
}
console.log(`check:i18n · ${codes.length} idiomas (${codes.join(', ')}) · ${base.size} claves cada uno · 0 problemas`)
