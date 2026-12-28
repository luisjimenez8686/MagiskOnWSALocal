/**
 * (L5·79) Tablas en CSV (RFC 4180): comas, CRLF y comillas dobladas. Lo usan el proceso principal, que escribe el archivo, y
 * la página en el navegador. Los textos los puede haber escrito cualquiera, así que ninguna celda puede ser una fórmula.
 */
export type CsvRow = readonly string[]

/** Topes de lo que se acepta por IPC. */
export const CSV_MAX_ROWS = 4000
export const CSV_MAX_CELLS = 12
export const CSV_MAX_TEXT = 200

/** Con esto delante, una hoja de cálculo ejecutaría la celda (también sus formas anchas, tras espacios o saltos). */
const FORMULA = /^[\s\u00a0]*[=+\-@\uff1d\uff0b\uff0d\uff20]|^[\t\r\n]/

export function csvCell(v: string): string {
  const safe = FORMULA.test(v) ? `'${v}` : v
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** El archivo entero. La marca del principio (BOM) hace que las hojas de cálculo lean bien los acentos. */
export function toCsv(rows: readonly CsvRow[]): string {
  return `\ufeff${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/** Filas llegadas por IPC: solo textos cortos y como mucho lo que cabe en el diario. null = no es una tabla. */
export function parseCsvRows(v: unknown): string[][] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > CSV_MAX_ROWS) return null
  const out: string[][] = []
  for (const row of v as unknown[]) {
    if (!Array.isArray(row) || row.length === 0 || row.length > CSV_MAX_CELLS) return null
    const cells: string[] = []
    for (const c of row as unknown[]) {
      if (typeof c !== 'string') return null
      cells.push(c.slice(0, CSV_MAX_TEXT))
    }
    out.push(cells)
  }
  return out
}
