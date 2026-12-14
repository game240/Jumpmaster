import { MAPS_DATA } from '../../../../data/mapsData';
import {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
} from '../../../../i18n/config';
import type { MapId } from '../../../../i18n/types';
import type { GameMode } from './types';

export type AppRoute =
  | { kind: 'rotation'; mode: GameMode }
  | { kind: 'map'; mapKey: MapId };

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[\s-]+/g, '_');
}

function findMapKey(raw: string | null | undefined): MapId | null {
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
      return key as MapId;
    }
  }
  return null;
}

/**
 * Resolves the active locale from the URL pathname prefix (e.g. `/ko/` -> `'ko'`, `/` -> `'en'`).
 */
export function resolveLocaleFromPathname(pathname: string): Locale {
  const normalized = pathname.toLowerCase();
  for (const locale of SUPPORTED_LOCALES) {
    const prefix = LOCALE_META[locale].pathPrefix;
    if (!prefix) continue;
    if (normalized === prefix || normalized.startsWith(`${prefix}/`)) {
      return locale;
    }
  }
  return DEFAULT_LOCALE;
}

export interface UrlLocationLike {
  pathname: string;
  search: string;
}

/**
 * Resolves the active app route from query parameters (`?map=...`, `?mode=rank|pubs`) or falls back to ranked rotation.
 */
export function resolveRouteFromUrl(location: UrlLocationLike): AppRoute {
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
 * Returns the canonical query-based URL for the given app route and locale.
 */
export function buildRouteUrl(
  route: AppRoute,
  locale: Locale = DEFAULT_LOCALE
): string {
  const prefix = LOCALE_META[locale].pathPrefix;
  if (route.kind === 'map') {
    return `${prefix}/?map=${encodeURIComponent(route.mapKey)}`;
  }
  return route.mode === 'pubs' ? `${prefix}/?mode=pubs` : `${prefix}/?mode=rank`;
}
