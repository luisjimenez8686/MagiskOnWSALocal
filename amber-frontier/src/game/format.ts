/** Formato compacto para números grandes: 1234 → 1.2K. */
export function formatNumber(n: number): string {
  const v = Math.floor(n)
  if (v < 1000) return String(v)
  const units = ['K', 'M', 'B', 'T']
  let value = v
  let unit = ''
  for (const u of units) {
    if (value < 1000) break
    value /= 1000
    unit = u
  }
  return `${value < 10 ? value.toFixed(1) : Math.floor(value)}${unit}`
}

/** 1499 s → "24:59". */
/** Duración para leer: minutos, horas y minutos o, a partir de dos días, días y horas. */
export function formatSpan(seconds: number): string {
  const m = Math.max(1, Math.ceil(seconds / 60))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  if (h >= 48) return `${Math.floor(h / 24)} d ${h % 24} h`
  return m % 60 === 0 ? `${h} h` : `${h} h ${String(m % 60).padStart(2, '0')} min`
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}
