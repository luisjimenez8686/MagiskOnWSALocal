/** Lo que escribe quien juega, listo para guardar: sin caracteres de control ni marcas que cambian el orden del texto, sin espacios de sobra y con tope. */
export function cleanText(v: string, max: number, banned = ''): string {
  let out = ''
  for (const ch of v) {
    const c = ch.codePointAt(0) ?? 0
    if (c < 32 || (c >= 127 && c < 160) || c === 0x200e || c === 0x200f || c === 0x2028 || c === 0x2029 || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069) || c === 0xfeff || banned.includes(ch)) continue
    out += ch
  }
  return [...out.trim()].slice(0, max).join('').trim()
}
