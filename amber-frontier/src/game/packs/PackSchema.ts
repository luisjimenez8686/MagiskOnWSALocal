/**
 * (L5·10) Paquetes cosméticos: un archivo JSON con temas de Tableta, uniformes y emblemas. Aquí solo se lee texto y se
 * comprueba, pieza a pieza, contra un esquema cerrado: claves conocidas, nombres limpios, colores `#rrggbb` y dibujos hechos
 * de cinco signos. No hay sitio para un script, una dirección, una ruta ni HTML. Con una sola cosa fuera de lugar, el
 * paquete entero se rechaza y se dice cuál. Lógica pura: la usan el proceso principal y el juego, cada uno por su cuenta.
 */
import { PACK } from '../config'
import { CREST_ICONS, SHIELD_IDS, type CrestIcon, type ShieldId } from '../progression/crestIds'

/** Tema: tres colores obligatorios y dos opcionales; los demás salen de ellos (`themeVars`). */
export interface PackTheme {
  readonly id: string
  readonly name: string
  readonly panel: string
  readonly ink: string
  readonly accent: string
  readonly muted: string | null
  readonly line: string | null
}

/** Uniforme: color del chaleco, su sombra y su luz. */
export interface PackUniform {
  readonly id: string
  readonly name: string
  readonly main: string
  readonly shadow: string
  readonly light: string
}

/** Emblema: forma, colores y figura; `icon` es la que se usa en los letreros pequeños (y en todos, si no trae dibujo). */
export interface PackCrest {
  readonly id: string
  readonly name: string
  readonly shield: ShieldId
  readonly icon: CrestIcon
  readonly field: string
  readonly mark: string
  /** 11 filas de 11 signos: `#` cuerpo, `+` luz, `-` sombra y `.` vacío. */
  readonly figure: readonly string[] | null
}

export interface Pack {
  readonly id: string
  readonly name: string
  readonly author: string
  readonly themes: readonly PackTheme[]
  readonly uniforms: readonly PackUniform[]
  readonly crests: readonly PackCrest[]
}

export const PACK_ERRORS = ['read', 'size', 'json', 'format', 'version', 'unknown', 'missing', 'text', 'id', 'color', 'contrast', 'choice', 'figure', 'limit', 'repeated', 'empty'] as const
export type PackError = (typeof PACK_ERRORS)[number]
export type PackResult = { readonly ok: true; readonly pack: Pack } | { readonly ok: false; readonly error: PackError; readonly at: string }

/** Lo que falla y dónde. Solo circula dentro de `parsePack`. */
class Reject extends Error {
  constructor(readonly code: PackError, readonly at: string) {
    super(code)
  }
}

type Rec = Readonly<Record<string, unknown>>

/** Objeto llano sin más claves que las dichas. */
function record(v: unknown, at: string, need: readonly string[], maybe: readonly string[] = []): Rec {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Reject('missing', at)
  for (const k of Object.keys(v)) if (!need.includes(k) && !maybe.includes(k)) throw new Reject('unknown', join(at, plain(k).slice(0, 24)))
  for (const k of need) if (!Object.hasOwn(v, k)) throw new Reject('missing', join(at, k))
  return v as Rec
}

const join = (at: string, k: string): string => (at === '' ? k : `${at}.${k}`)
/** Solo para enseñar una clave desconocida: letras, números y poco más. */
const plain = (s: string): string => s.replace(/[^\w-]/g, '?')

/** Nombre visible: de 1 a `nameMax` signos, sin control, sin marcas invisibles que cambien el orden y sin `<` ni `>`. */
function name(v: unknown, at: string): string {
  if (typeof v !== 'string' || v !== v.trim() || v === '' || [...v].length > PACK.nameMax || /[\p{C}\p{Zl}\p{Zp}<>]/u.test(v)) throw new Reject('text', at)
  return v
}

function ident(v: unknown, at: string): string {
  if (typeof v !== 'string' || !ID.test(v)) throw new Reject('id', at)
  return v
}
const ID = /^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?$/

function color(v: unknown, at: string): string {
  if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new Reject('color', at)
  return v.toLowerCase()
}

function choice<T extends string>(list: readonly T[], v: unknown, at: string): T {
  const hit = list.find((x) => x === v)
  if (hit === undefined) throw new Reject('choice', at)
  return hit
}

/** Lista con un tope, cada pieza con su `id` distinto. */
function items<T extends { readonly id: string }>(o: Rec, key: string, max: number, one: (v: unknown, at: string) => T): readonly T[] {
  if (!Object.hasOwn(o, key)) return []
  const v = o[key]
  if (!Array.isArray(v)) throw new Reject('missing', key)
  if (v.length > max) throw new Reject('limit', key)
  const out: T[] = []
  v.forEach((x: unknown, i) => {
    const at = `${key}[${i}]`
    const it = one(x, at)
    if (out.some((q) => q.id === it.id)) throw new Reject('repeated', `${at}.id`)
    out.push(it)
  })
  return out
}

function theme(v: unknown, at: string): PackTheme {
  const o = record(v, at, ['id', 'name', 'panel', 'ink', 'accent'], ['muted', 'line'])
  const opt = (k: string): string | null => (Object.hasOwn(o, k) ? color(o[k], join(at, k)) : null)
  const it: PackTheme = {
    id: ident(o['id'], join(at, 'id')), name: name(o['name'], join(at, 'name')),
    panel: color(o['panel'], join(at, 'panel')), ink: color(o['ink'], join(at, 'ink')), accent: color(o['accent'], join(at, 'accent')),
    muted: opt('muted'), line: opt('line'),
  }
  const bad = unreadable(it)
  if (bad) throw new Reject('contrast', join(at, bad))
  return it
}

function uniform(v: unknown, at: string): PackUniform {
  const o = record(v, at, ['id', 'name', 'main', 'shadow', 'light'])
  return {
    id: ident(o['id'], join(at, 'id')), name: name(o['name'], join(at, 'name')),
    main: color(o['main'], join(at, 'main')), shadow: color(o['shadow'], join(at, 'shadow')), light: color(o['light'], join(at, 'light')),
  }
}

function crest(v: unknown, at: string): PackCrest {
  const o = record(v, at, ['id', 'name', 'shield', 'icon', 'field', 'mark'], ['figure'])
  const field = color(o['field'], join(at, 'field'))
  const mark = color(o['mark'], join(at, 'mark'))
  if (contrast(field, mark) < PACK.crestContrast) throw new Reject('contrast', join(at, 'mark'))
  let figure: readonly string[] | null = null
  if (Object.hasOwn(o, 'figure')) {
    const f: unknown = o['figure']
    const n = PACK.figure
    if (!Array.isArray(f) || f.length !== n || !f.every((r): r is string => typeof r === 'string' && r.length === n && /^[.#+-]+$/.test(r))) throw new Reject('figure', join(at, 'figure'))
    if (f.join('').replace(/\./g, '').length < PACK.figureMin) throw new Reject('figure', join(at, 'figure'))
    figure = f
  }
  return {
    id: ident(o['id'], join(at, 'id')), name: name(o['name'], join(at, 'name')),
    shield: choice(SHIELD_IDS, o['shield'], join(at, 'shield')), icon: choice(CREST_ICONS, o['icon'], join(at, 'icon')), field, mark, figure,
  }
}

/** Texto de un archivo → paquete, o qué tiene mal y dónde. Nunca lanza. */
export function parsePack(text: unknown): PackResult {
  if (typeof text !== 'string') return { ok: false, error: 'read', at: '' }
  if (text.length > PACK.maxBytes) return { ok: false, error: 'size', at: '' }
  let raw: unknown
  try {
    raw = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  } catch {
    return { ok: false, error: 'json', at: '' }
  }
  try {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw) || (raw as Rec)['format'] !== PACK.format) throw new Reject('format', 'format')
    if ((raw as Rec)['version'] !== PACK.version) throw new Reject('version', 'version')
    const o = record(raw, '', ['format', 'version', 'id', 'name'], ['author', 'themes', 'uniforms', 'crests'])
    const pack: Pack = {
      id: ident(o['id'], 'id'), name: name(o['name'], 'name'), author: Object.hasOwn(o, 'author') ? name(o['author'], 'author') : '',
      themes: items(o, 'themes', PACK.max.themes, theme), uniforms: items(o, 'uniforms', PACK.max.uniforms, uniform), crests: items(o, 'crests', PACK.max.crests, crest),
    }
    if (pack.themes.length + pack.uniforms.length + pack.crests.length === 0) throw new Reject('empty', '')
    return { ok: true, pack }
  } catch (e) {
    if (e instanceof Reject) return { ok: false, error: e.code, at: e.at }
    return { ok: false, error: 'json', at: '' }
  }
}

/** El paquete, otra vez como texto del mismo esquema (lo que el proceso principal entrega ya comprobado). */
export function writePack(p: Pack): string {
  const some = <T>(k: string, l: readonly T[]): Record<string, readonly T[]> => (l.length > 0 ? { [k]: l } : {})
  return JSON.stringify({
    format: PACK.format, version: PACK.version, id: p.id, name: p.name, ...(p.author === '' ? {} : { author: p.author }),
    ...some('themes', p.themes.map((t) => ({ id: t.id, name: t.name, panel: t.panel, ink: t.ink, accent: t.accent, ...(t.muted === null ? {} : { muted: t.muted }), ...(t.line === null ? {} : { line: t.line }) }))),
    ...some('uniforms', p.uniforms),
    ...some('crests', p.crests.map(({ figure, ...c }) => ({ ...c, ...(figure === null ? {} : { figure }) }))),
  })
}

// ---------------------------------------------------------------- colores

type Rgb = readonly [number, number, number]
const rgbOf = (c: string): Rgb => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
const hex = (c: Rgb): string => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`
/** `a` con una parte `k` de `b`. */
const blend = (a: string, b: string, k: number): string => {
  const [x, y] = [rgbOf(a), rgbOf(b)]
  return hex([x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k])
}

/** Luminancia relativa y contraste (WCAG 2). */
export function luminance(c: string): number {
  const [r, g, b] = rgbOf(c).map((v) => {
    const x = v / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const x = luminance(a)
  const y = luminance(b)
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** ¿Fondo claro? Los colores de aviso (bien, mal, rarezas…) se toman entonces del Pergamino; si no, del Pizarra. */
export const isLight = (t: PackTheme): boolean => luminance(t.panel) > 0.3
export const baseTheme = (t: PackTheme): 'parchment' | 'slate' => (isLight(t) ? 'parchment' : 'slate')

/** Los cuatro fondos sobre los que se escribe en la Tableta. */
function grounds(t: PackTheme): readonly [string, string, string, string] {
  return [t.panel, blend(t.panel, t.ink, 0.045), blend(t.panel, t.ink, 0.1), isLight(t) ? blend(t.panel, '#ffffff', 0.4) : blend(t.panel, '#000000', 0.35)]
}
const mutedOf = (t: PackTheme): string => t.muted ?? blend(t.ink, t.panel, 0.24)

/** Qué color impide leer la Tableta con comodidad (4,5:1 sobre todos sus fondos), o null si todo se lee. */
function unreadable(t: PackTheme): string | null {
  const g = grounds(t)
  // Los avisos del tema de base tienen que seguir leyéndose encima.
  if (g.some((c) => (isLight(t) ? luminance(c) < PACK.lightFrom : luminance(c) > PACK.darkTo))) return 'panel'
  for (const [k, c] of [['ink', t.ink], ['accent', t.accent], ['muted', mutedOf(t)]] as const) if (g.some((b) => contrast(c, b) < PACK.minContrast)) return k
  return null
}

/** Variables de la Tableta que cambia un tema: solo estas claves, siempre con un color escrito aquí. */
export const THEME_VARS = ['slate', 'slate-2', 'slate-3', 'amber', 'ink', 'muted', 'hud-bg', 'panel-image', 'edge', 'line', 'line-dim', 'line-strong', 'inset', 'inset-hover', 'track', 'paper'] as const
export type ThemeVar = (typeof THEME_VARS)[number]

export function themeVars(t: PackTheme): Readonly<Record<ThemeVar, string>> {
  const [a, b, c, inset] = grounds(t)
  const line = t.line ?? blend(a, t.ink, 0.24)
  const edge = isLight(t) ? blend(t.ink, a, 0.3) : blend(a, '#000000', 0.55)
  return {
    slate: a, 'slate-2': b, 'slate-3': c, amber: t.accent, ink: t.ink, muted: mutedOf(t),
    'hud-bg': `rgba(${rgbOf(a).join(', ')}, ${isLight(t) ? 0.94 : 0.85})`, 'panel-image': 'linear-gradient(transparent, transparent)',
    edge, line, 'line-dim': blend(line, a, 0.4), 'line-strong': blend(line, t.ink, 0.35),
    inset, 'inset-hover': isLight(t) ? blend(inset, '#ffffff', 0.5) : blend(inset, t.ink, 0.06), track: isLight(t) ? blend(t.ink, a, 0.12) : edge, paper: blend(t.ink, t.accent, 0.14),
  }
}
