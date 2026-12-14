import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_MAP_KEY, MAPS_DATA, type POI } from '../../../../data/mapsData';
import { getDistanceToFlightPath, type Point } from '../../../../utils/geometry';
import { SidebarControls } from './SidebarControls';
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
  const [selectedMapKey, setSelectedMapKey] = useState<string>(DEFAULT_MAP_KEY);
  const [mode, setMode] = useState<GameMode>('ranked');
  const [rotationInfo, setRotationInfo] = useState<RotationInfo>({});
  const [rotationStatus, setRotationStatus] = useState<RotationStatus>({
    state: 'loading',
  });
  const [rotationRetryCount, setRotationRetryCount] = useState(0);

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

        const targetName = mode === 'ranked' ? rankedMap : pubsMap;
        const matchedKey = Object.keys(MAPS_DATA).find(
          (k) => MAPS_DATA[k].apiName.toLowerCase() === targetName?.toLowerCase()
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
  }, [mode, rotationRetryCount]);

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
    if (candidates.length === 0) return;
    const randomIdx = Math.floor(Math.random() * candidates.length);
    setPickedPoi(candidates[randomIdx]);
    setPickCount((prev) => prev + 1);
  };

  const handleRetryRotation = () => {
    setRotationRetryCount((prev) => prev + 1);
  };

  const handleClearPickedPoi = () => {
    setPickedPoi(null);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col lg:flex-row">
      <SidebarControls
        maps={Object.values(MAPS_DATA)}
        selectedMapKey={currentMap.id}
        onSelectMap={setSelectedMapKey}
        mode={mode}
        onChangeMode={setMode}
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
