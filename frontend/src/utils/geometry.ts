export interface Point {
  x: number; // 0 ~ 100 (%)
  y: number; // 0 ~ 100 (%)
}

/**
 * Computes the shortest Euclidean distance from point `p` to line segment `ab`
 * in normalized map percentage coordinates (0..100).
 */
export function getDistanceToFlightPath(p: Point, a: Point, b: Point): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);

  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));

  const projection = {
    x: a.x + t * (b.x - a.x),
    y: a.y + t * (b.y - a.y),
  };

  return Math.hypot(p.x - projection.x, p.y - projection.y);
}
