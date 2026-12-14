import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_MAP_KEY, MAPS_DATA, type POI } from '../../../../data/mapsData';
import { getDistanceToFlightPath, type Point } from '../../../../utils/geometry';
import { SidebarControls } from './SidebarControls';
import { pickRandomCandidate } from './dropRoll';
import {
  buildRouteUrl,
  resolveRouteFromUrl,
  type AppRoute,
} from './mapUrl';
import {
  loadDesiredPois,
  loadGlideRadius,
  saveDesiredPois,
  saveGlideRadius,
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

export function DropPickerPage() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromUrl(window.location)
  );
  const [selectedMapKey, setSelectedMapKey] = useState<string>(() =>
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
    setDesiredPois(loadDesiredPois(currentMap.id, currentMap.pois));
    setFlightPath(null);
    setPickedPoi(null);
  }, [currentMap]);

  useEffect(() => {
    saveGlideRadius(maxGlideRadius);
  }, [maxGlideRadius]);

  useEffect(() => {
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    const expectedUrl = buildRouteUrl(route);
    if (currentUrl !== expectedUrl) {
      window.history.replaceState(null, '', expectedUrl);
    }

    const handlePopState = () => {
      const nextRoute = resolveRouteFromUrl(window.location);
      setRoute(nextRoute);
      if (nextRoute.kind === 'map') {
        setSelectedMapKey(nextRoute.mapKey);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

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
        const matchedKey = Object.keys(MAPS_DATA).find(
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

  const handleSelectMap = (mapKey: string) => {
    if (MAPS_DATA[mapKey]?.disabled) return;
    const nextRoute: AppRoute = { kind: 'map', mapKey };
    setRoute(nextRoute);
    setSelectedMapKey(mapKey);
    const nextUrl = buildRouteUrl(nextRoute);
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.pushState(null, '', nextUrl);
    }
  };

  const handleChangeMode = (nextMode: GameMode) => {
    const nextRoute: AppRoute = { kind: 'rotation', mode: nextMode };
    setRoute(nextRoute);
    const nextUrl = buildRouteUrl(nextRoute);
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
