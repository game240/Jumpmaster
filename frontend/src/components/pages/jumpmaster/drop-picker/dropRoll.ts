import type { POI } from '../../../../data/mapsData';

/**
 * Picks a random POI from candidates, avoiding the currently selected POI
 * whenever more than one candidate is available.
 */
export function pickRandomCandidate<T extends Pick<POI, 'id'>>(
  candidates: readonly T[],
  currentId: string | null,
  random: () => number = Math.random
): T | null {
  if (candidates.length === 0) return null;

  const filtered =
    currentId && candidates.length > 1
      ? candidates.filter((poi) => poi.id !== currentId)
      : candidates;
  const pool = filtered.length > 0 ? filtered : candidates;

  const idx = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[idx];
}
