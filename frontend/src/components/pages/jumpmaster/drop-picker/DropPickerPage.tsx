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
    const modeLabel = activeMode === 'pubs' ? '일반' : '랭크';
    const activeRotationMap =
      activeMode === 'pubs' ? rotationInfo.pubs : rotationInfo.ranked;

    const title =
      route.kind === 'map'
        ? `${currentMap.displayName} (${currentMap.apiName}) 드롭 추천 | Jumpmaster`
        : `${modeLabel} 로테이션 드롭 추천${
            activeRotationMap ? ` (${activeRotationMap})` : ''
          } | Jumpmaster`;

    const description =
      route.kind === 'map'
        ? `에이펙스 레전드 ${currentMap.displayName}(${currentMap.apiName}) 전술 지도에서 수송선 활공 반경과 선호 POI를 선택해 랜덤 강하 지점을 추천받으세요.`
        : '에이펙스 레전드(Apex Legends) 실시간 랭크·일반 맵 로테이션 확인, 수송선 경로와 활공 반경 계산, 선호 POI 필터링을 통해 최적의 랜덤 강하 지점을 추천하는 전술 드롭 피커입니다.';

    document.title = title;

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', description);
    }

    const canonicalHref = `${window.location.origin}${buildRouteUrl(route)}`;
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalHref);
  }, [route, currentMap, activeMode, rotationInfo]);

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
