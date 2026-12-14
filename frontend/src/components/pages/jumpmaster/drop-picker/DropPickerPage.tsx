import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_MAP_KEY, MAPS_DATA, type POI } from '../../../../data/mapsData';
import type { Locale } from '../../../../i18n/config';
import { detectBrowserLocale } from '../../../../i18n/detect';
import { I18nProvider, useI18n } from '../../../../i18n/I18nProvider';
import { resolveSeoMetadata } from '../../../../i18n/seoMetadata';
import type { MapId } from '../../../../i18n/types';
import { getDistanceToFlightPath, type Point } from '../../../../utils/geometry';
import { SidebarControls } from './SidebarControls';
import { pickRandomCandidate } from './dropRoll';
import {
  buildRouteUrl,
  resolveLocaleFromPathname,
  resolveRouteFromUrl,
  type AppRoute,
} from './mapUrl';
import {
  loadDesiredPois,
  loadGlideRadius,
  loadPreferredLocale,
  saveDesiredPois,
  saveGlideRadius,
  savePreferredLocale,
} from './storage';
import { TacticalMapCanvas } from './TacticalMapCanvas';
import type {
  EvaluatedPoi,
  FlightPath,
  GameMode,
  RotationInfo,
  RotationStatus,
} from './types';

interface RotationApiResponse {
  unavailable?: boolean;
  reason?: string;
  battle_royale?: { current?: { map?: string } };
  ranked?: { current?: { map?: string } };
}

function upsertLinkTag(
  selector: string,
  attributes: Record<string, string>
): void {
  let el = document.querySelector(selector);
  if (!el) {
    el = document.createElement('link');
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attributes)) {
    el.setAttribute(key, value);
  }
}

function getInitialUrlState(): { locale: Locale; route: AppRoute } {
  const pathLocale = resolveLocaleFromPathname(window.location.pathname);
  const route = resolveRouteFromUrl(window.location);

  // When landing on bare root without explicit query, prefer saved user choice or browser locale (excluding bots).
  if (
    window.location.pathname === '/' &&
    window.location.search === ''
  ) {
    const preferred = loadPreferredLocale();
    if (preferred) {
      return { locale: preferred, route };
    }
    const detected = detectBrowserLocale({
      languages: navigator.languages,
      language: navigator.language,
      userAgent: navigator.userAgent,
      webdriver: navigator.webdriver,
    });
    if (detected !== pathLocale) {
      return { locale: detected, route };
    }
  }

  return { locale: pathLocale, route };
}

interface DropPickerContentProps {
  route: AppRoute;
  setRoute: React.Dispatch<React.SetStateAction<AppRoute>>;
}

function DropPickerContent({ route, setRoute }: DropPickerContentProps) {
  const { locale } = useI18n();
  const [selectedMapKey, setSelectedMapKey] = useState<MapId>(() =>
    route.kind === 'map' ? route.mapKey : DEFAULT_MAP_KEY
  );
  const [rotationInfo, setRotationInfo] = useState<RotationInfo>({});
  const [rotationStatus, setRotationStatus] = useState<RotationStatus>(() =>
    route.kind === 'map'
      ? { state: 'manual', reason: 'url' }
      : { state: 'loading' }
  );
  const [rotationRetryCount, setRotationRetryCount] = useState(0);

  const isRotationRoute = route.kind === 'rotation';
  const activeMode: GameMode | null = isRotationRoute ? route.mode : null;

  const currentMap = MAPS_DATA[selectedMapKey] ?? MAPS_DATA[DEFAULT_MAP_KEY];

  const [desiredPois, setDesiredPois] = useState<Record<string, boolean>>(() =>
    loadDesiredPois(currentMap.id, currentMap.pois)
  );
  const [flightPath, setFlightPath] = useState<FlightPath | null>(null);
  const [maxGlideRadius, setMaxGlideRadius] = useState<number>(() =>
    loadGlideRadius(22)
  );
  const [pickedPoi, setPickedPoi] = useState<POI | null>(null);
  const [pickCount, setPickCount] = useState(0);

  useEffect(() => {
    const seo = resolveSeoMetadata({
      origin: window.location.origin,
      locale,
      route,
    });

    document.title = seo.title;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', seo.description);
    }

    upsertLinkTag('link[rel="canonical"]', {
      rel: 'canonical',
      href: seo.canonicalUrl,
    });

    for (const alt of seo.alternates) {
      upsertLinkTag(`link[rel="alternate"][hreflang="${alt.hreflang}"]`, {
        rel: 'alternate',
        hreflang: alt.hreflang,
        href: alt.href,
      });
    }
  }, [route, locale]);

  useEffect(() => {
    setDesiredPois(loadDesiredPois(currentMap.id, currentMap.pois));
    setFlightPath(null);
    setPickedPoi(null);
  }, [currentMap]);

  useEffect(() => {
    saveGlideRadius(maxGlideRadius);
  }, [maxGlideRadius]);

  useEffect(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const expectedUrl = buildRouteUrl(route, locale);
    if (currentUrl !== expectedUrl) {
      window.history.replaceState(null, '', expectedUrl);
    }
  }, [route, locale]);

  useEffect(() => {
    if (route.kind === 'map') {
      setSelectedMapKey(route.mapKey);
      setRotationStatus({ state: 'manual', reason: 'url' });
      return;
    }

    const targetMode = route.mode;
    let cancelled = false;
    setRotationStatus({ state: 'loading' });

    fetch('/api/rotation')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP_${res.status}`);
        }
        return (await res.json()) as RotationApiResponse;
      })
      .then((data) => {
        if (cancelled) return;

        if (data.unavailable) {
          setRotationStatus({ state: 'manual', reason: 'missing_key' });
          return;
        }

        const pubsMap = data.battle_royale?.current?.map;
        const rankedMap = data.ranked?.current?.map;
        setRotationInfo({ pubs: pubsMap, ranked: rankedMap });

        const targetName = targetMode === 'ranked' ? rankedMap : pubsMap;
        const matchedKey = (Object.keys(MAPS_DATA) as MapId[]).find(
          (k) =>
            !MAPS_DATA[k].disabled &&
            MAPS_DATA[k].apiName.toLowerCase() === targetName?.toLowerCase()
        );

        if (matchedKey) {
          setSelectedMapKey(matchedKey);
        }

        setRotationStatus({
          state: 'live',
          matched: Boolean(matchedKey),
          activeMapName: targetName,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setRotationStatus({ state: 'manual', reason: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [route, rotationRetryCount]);

  const evaluatedPois: EvaluatedPoi[] = useMemo(() => {
    return currentMap.pois.map((poi) => {
      const isDesired = Boolean(desiredPois[poi.id]);
      const isReachable = flightPath
        ? getDistanceToFlightPath(poi.coords, flightPath.start, flightPath.end) <=
          maxGlideRadius
        : true;
      return {
        ...poi,
        isDesired,
        isReachable,
        isCandidate: isDesired && isReachable,
      };
    });
  }, [currentMap, desiredPois, flightPath, maxGlideRadius]);

  const candidates = useMemo(
    () => evaluatedPois.filter((p) => p.isCandidate),
    [evaluatedPois]
  );

  const handleTogglePoi = (poiId: string) => {
    setDesiredPois((prev) => {
      const next = { ...prev, [poiId]: !prev[poiId] };
      saveDesiredPois(currentMap.id, next);
      return next;
    });
    if (pickedPoi?.id === poiId) {
      setPickedPoi(null);
    }
  };

  const handleToggleAllPois = (enabled: boolean) => {
    const next: Record<string, boolean> = {};
    for (const poi of currentMap.pois) {
      next[poi.id] = enabled;
    }
    setDesiredPois(next);
    saveDesiredPois(currentMap.id, next);
    setPickedPoi(null);
  };

  const handleStartFlightPath = (start: Point) => {
    setFlightPath({ start, end: start });
    setPickedPoi(null);
  };

  const handleUpdateFlightPath = (end: Point) => {
    setFlightPath((prev) => (prev ? { ...prev, end } : null));
  };

  const handleClearFlightPath = () => {
    setFlightPath(null);
    setPickedPoi(null);
  };

  const handleRollDrop = () => {
    const nextPoi = pickRandomCandidate(candidates, pickedPoi?.id ?? null);
    if (!nextPoi) return;
    setPickedPoi(nextPoi);
    setPickCount((prev) => prev + 1);
  };

  const handleRetryRotation = () => {
    setRotationRetryCount((prev) => prev + 1);
  };

  const handleClearPickedPoi = () => {
    setPickedPoi(null);
  };

  const handleSelectMap = (mapKey: MapId) => {
    if (MAPS_DATA[mapKey]?.disabled) return;
    const nextRoute: AppRoute = { kind: 'map', mapKey };
    setRoute(nextRoute);
    setSelectedMapKey(mapKey);
    const nextUrl = buildRouteUrl(nextRoute, locale);
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  };

  const handleChangeMode = (nextMode: GameMode) => {
    const nextRoute: AppRoute = { kind: 'rotation', mode: nextMode };
    setRoute(nextRoute);
    const nextUrl = buildRouteUrl(nextRoute, locale);
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  };

  return (
    <div className="h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible bg-neutral-950 text-neutral-100 flex flex-col lg:flex-row">
      <SidebarControls
        maps={Object.values(MAPS_DATA)}
        selectedMapKey={currentMap.id}
        onSelectMap={handleSelectMap}
        mode={activeMode}
        onChangeMode={handleChangeMode}
        rotationInfo={rotationInfo}
        rotationStatus={rotationStatus}
        onRetryRotation={handleRetryRotation}
        maxGlideRadius={maxGlideRadius}
        onChangeGlideRadius={setMaxGlideRadius}
        hasFlightPath={Boolean(flightPath)}
        onClearFlightPath={handleClearFlightPath}
        onToggleAllPois={handleToggleAllPois}
        candidateCount={candidates.length}
        totalPoiCount={currentMap.pois.length}
        onRollDrop={handleRollDrop}
        pickedPoi={pickedPoi}
        onClearPickedPoi={handleClearPickedPoi}
      />

      <TacticalMapCanvas
        mapConfig={currentMap}
        isLoading={rotationStatus.state === 'loading'}
        evaluatedPois={evaluatedPois}
        flightPath={flightPath}
        maxGlideRadius={maxGlideRadius}
        pickedPoiId={pickedPoi?.id ?? null}
        pickCount={pickCount}
        onStartFlightPath={handleStartFlightPath}
        onUpdateFlightPath={handleUpdateFlightPath}
        onTogglePoi={handleTogglePoi}
      />
    </div>
  );
}

export function DropPickerPage() {
  const [initialState] = useState(getInitialUrlState);
  const [locale, setLocale] = useState<Locale>(initialState.locale);
  const [route, setRoute] = useState<AppRoute>(initialState.route);

  useEffect(() => {
    const handlePopState = () => {
      setLocale(resolveLocaleFromPathname(window.location.pathname));
      setRoute(resolveRouteFromUrl(window.location));
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleChangeLocale = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    savePreferredLocale(nextLocale);
    const nextUrl = buildRouteUrl(route, nextLocale);
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  };

  return (
    <I18nProvider locale={locale} onChangeLocale={handleChangeLocale}>
      <DropPickerContent route={route} setRoute={setRoute} />
    </I18nProvider>
  );
}
