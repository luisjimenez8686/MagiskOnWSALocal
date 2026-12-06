export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

export function pointInRect(px: number, py: number, r: Rect, padding = 0): boolean {
  return (
    px >= r.x - padding &&
    px <= r.x + r.width + padding &&
    py >= r.y - padding &&
    py <= r.y + r.height + padding
  )
}
