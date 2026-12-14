import { MAPS_DATA } from '../../../../data/mapsData';
import type { GameMode } from './types';

export type AppRoute =
  | { kind: 'rotation'; mode: GameMode }
  | { kind: 'map'; mapKey: string };

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[\s-]+/g, '_');
}

function findMapKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const token = normalizeToken(raw);
  if (!token) return null;

  for (const [key, config] of Object.entries(MAPS_DATA)) {
    // Disabled maps (e.g. kings_canyon) are excluded from URL routing until ready.
    if (config.disabled) continue;

    if (
      normalizeToken(key) === token ||
      normalizeToken(config.id) === token ||
      normalizeToken(config.apiName) === token
    ) {
      return key;
    }
  }
  return null;
}

/**
 * Resolves the active app route from query parameters (`?map=...`, `?mode=rank|pubs`) or falls back to ranked rotation.
 */
export function resolveRouteFromUrl(
  location: Pick<Location, 'pathname' | 'search'>
): AppRoute {
  const params = new URLSearchParams(location.search);
  const fromQueryMap = findMapKey(params.get('map'));
  if (fromQueryMap) {
    return { kind: 'map', mapKey: fromQueryMap };
  }

  const modeParam = params.get('mode');
  if (modeParam) {
    const normalizedMode = normalizeToken(modeParam);
    if (normalizedMode === 'pubs' || normalizedMode === 'normal') {
      return { kind: 'rotation', mode: 'pubs' };
    }
    if (normalizedMode === 'rank' || normalizedMode === 'ranked') {
      return { kind: 'rotation', mode: 'ranked' };
    }
  }

  if (params.has('pubs') || params.has('normal')) {
    return { kind: 'rotation', mode: 'pubs' };
  }

  return { kind: 'rotation', mode: 'ranked' };
}

/**
 * Returns the canonical query-based URL for the given app route.
 */
export function buildRouteUrl(route: AppRoute): string {
  if (route.kind === 'map') {
    return `/?map=${encodeURIComponent(route.mapKey)}`;
  }
  return route.mode === 'pubs' ? '/?mode=pubs' : '/?mode=rank';
}
