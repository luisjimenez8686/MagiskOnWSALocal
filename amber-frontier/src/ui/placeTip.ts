/** Aire hasta el borde del marco y hasta la pieza (px de pantalla). */
const EDGE = 5
const GAP = 5

export interface Box { left: number; top: number; right: number; bottom: number }

/**
 * (L4·88) Dónde va una ayuda de `w`×`h`: centrada sobre la pieza y, si no cabe, debajo. Nunca se sale de `frame`: en la
 * Tableta, su rectángulo de 360×270; fuera de ella, la ventana. Lógica pura.
 */
export function placeTip(target: Box, w: number, h: number, frame: Box): { x: number; y: number } {
  const lo = frame.left + EDGE
  const hi = frame.right - EDGE - w
  const x = Math.max(lo, Math.min(hi, (target.left + target.right) / 2 - w / 2))
  const top = frame.top + EDGE
  const low = frame.bottom - EDGE - h
  const above = target.top - GAP - h
  const below = target.bottom + GAP
  // Si no cabe en ningún lado, donde haya más sitio (y siempre dentro).
  const up = above >= top || (below > low && target.top - frame.top > frame.bottom - target.bottom)
  return { x, y: Math.max(top, Math.min(low, up ? above : below)) }
}
