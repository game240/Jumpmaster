import type { POI } from '../../../../data/mapsData';
import { isSupportedLocale, type Locale } from '../../../../i18n/config';

const GLIDE_RADIUS_KEY = 'jumpmaster:glide_radius';
const DESIRED_POIS_PREFIX = 'jumpmaster:desired_pois:';
const LOCALE_KEY = 'jumpmaster:locale';

export function loadPreferredLocale(): Locale | null {
  try {
    const raw = window.localStorage.getItem(LOCALE_KEY);
    return isSupportedLocale(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function savePreferredLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Ignore storage access errors
  }
}

export function loadGlideRadius(fallback: number): number {
  try {
    const raw = window.localStorage.getItem(GLIDE_RADIUS_KEY);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 10 && parsed <= 40) {
      return parsed;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return fallback;
}

export function saveGlideRadius(radius: number): void {
  try {
    window.localStorage.setItem(GLIDE_RADIUS_KEY, String(radius));
  } catch {
    // Ignore storage access errors
  }
}

export function loadDesiredPois(
  mapId: string,
  pois: POI[]
): Record<string, boolean> {
  const defaults: Record<string, boolean> = {};
  for (const poi of pois) {
    defaults[poi.id] = true;
  }

  try {
    const raw = window.localStorage.getItem(`${DESIRED_POIS_PREFIX}${mapId}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const merged: Record<string, boolean> = {};
    for (const poi of pois) {
      merged[poi.id] =
        typeof parsed[poi.id] === 'boolean' ? (parsed[poi.id] as boolean) : true;
    }
    return merged;
  } catch {
    return defaults;
  }
}

export function saveDesiredPois(
  mapId: string,
  desired: Record<string, boolean>
): void {
  try {
    window.localStorage.setItem(
      `${DESIRED_POIS_PREFIX}${mapId}`,
      JSON.stringify(desired)
    );
  } catch {
    // Ignore storage access errors
  }
}
