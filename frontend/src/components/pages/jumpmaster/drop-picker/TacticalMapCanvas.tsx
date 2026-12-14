import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { MapConfig } from '../../../../data/mapsData';
import { useI18n } from '../../../../i18n/I18nProvider';
import type { Point } from '../../../../utils/geometry';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../../../atoms/Tooltip';
import type { EvaluatedPoi, FlightPath } from './types';

interface TacticalMapCanvasProps {
  mapConfig: MapConfig;
  isLoading: boolean;
  evaluatedPois: EvaluatedPoi[];
  flightPath: FlightPath | null;
  maxGlideRadius: number;
  pickedPoiId: string | null;
  pickCount: number;
  onStartFlightPath: (start: Point) => void;
  onUpdateFlightPath: (end: Point) => void;
  onTogglePoi: (poiId: string) => void;
}

const GRID_TICKS = [10, 20, 30, 40, 50, 60, 70, 80, 90];

export function TacticalMapCanvas({
  mapConfig,
  isLoading,
  evaluatedPois,
  flightPath,
  maxGlideRadius,
  pickedPoiId,
  pickCount,
  onStartFlightPath,
  onUpdateFlightPath,
  onTogglePoi,
}: TacticalMapCanvasProps) {
  const { t, getMapLabel, getPoiName } = useI18n();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [loadedImageUrl, setLoadedImageUrl] = useState<string | null>(null);
  const [missingImageUrl, setMissingImageUrl] = useState<string | null>(null);

  const imageMissing = missingImageUrl === mapConfig.imageUrl;
  const imageLoading =
    !isLoading && !imageMissing && loadedImageUrl !== mapConfig.imageUrl;
  const showCanvasLoading = isLoading || imageLoading;

  useEffect(() => {
    if (isLoading) return;
    const img = imgRef.current;
    if (img && img.complete) {
      if (img.naturalWidth > 0) {
        setLoadedImageUrl(mapConfig.imageUrl);
      } else {
        setMissingImageUrl(mapConfig.imageUrl);
      }
    }
  }, [isLoading, mapConfig.imageUrl]);

  const getRelativeCoords = (e: React.PointerEvent): Point | null => {
    if (!mapContainerRef.current) return null;
    const rect = mapContainerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const x = Number(
      Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)).toFixed(1)
    );
    const y = Number(
      Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)).toFixed(1)
    );
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (showCanvasLoading) return;
    if ((e.target as HTMLElement).closest('button')) return;
    const pt = getRelativeCoords(e);
    if (!pt) return;

    if (e.altKey) {
      const coordStr = `{ x: ${pt.x}, y: ${pt.y} }`;
      console.log('POI coords:', coordStr);
      navigator.clipboard?.writeText(coordStr).catch(() => {});
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    onStartFlightPath(pt);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawing) return;
    const pt = getRelativeCoords(e);
    if (!pt) return;
    onUpdateFlightPath(pt);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawing) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDrawing(false);
  };

  return (
    <main className="flex-1 min-h-0 flex items-center justify-center p-2 sm:p-4 lg:p-8 select-none">
      <div className="w-full h-full flex items-center justify-center [container-type:size] lg:[container-type:normal]">
        <div
          ref={mapContainerRef}
          data-testid="tactical-map-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`relative w-[min(100cqw,100cqh)] lg:w-full lg:max-w-[820px] aspect-square bg-neutral-900 rounded-xl sm:rounded-2xl overflow-hidden border border-neutral-800 touch-none ${
            showCanvasLoading ? 'cursor-wait' : 'cursor-crosshair'
          }`}
        >
          {!isLoading && !imageMissing && (
            <img
              ref={imgRef}
              src={mapConfig.imageUrl}
              alt={t('canvas.mapAlt', {
                mapLabel: getMapLabel(mapConfig.id, mapConfig.apiName),
              })}
              draggable={false}
              onLoad={() => setLoadedImageUrl(mapConfig.imageUrl)}
              onError={() => setMissingImageUrl(mapConfig.imageUrl)}
              className={`w-full h-full object-cover pointer-events-none brightness-[0.82] saturate-[0.88] transition-opacity duration-150 ${
                imageLoading ? 'opacity-0' : 'opacity-100'
              }`}
            />
          )}

          {showCanvasLoading ? (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 bg-neutral-950 flex flex-col items-center justify-center gap-3 text-neutral-400"
            >
              <Loader2 className="w-7 h-7 animate-spin text-neutral-400" />
              <p className="text-sm font-medium text-neutral-300">
                {isLoading
                  ? t('canvas.loadingRotation')
                  : t('canvas.loadingMap')}
              </p>
            </div>
          ) : (
            <>
              {imageMissing && (
                <div className="absolute inset-0 bg-neutral-950 pointer-events-none">
                  <svg viewBox="0 0 100 100" className="w-full h-full opacity-35">
                    {GRID_TICKS.map((tick) => (
                      <React.Fragment key={tick}>
                        <line
                          x1={tick}
                          y1={0}
                          x2={tick}
                          y2={100}
                          stroke="#525252"
                          strokeWidth={tick === 50 ? '0.35' : '0.15'}
                          strokeDasharray={tick === 50 ? undefined : '1 1'}
                        />
                        <line
                          x1={0}
                          y1={tick}
                          x2={100}
                          y2={tick}
                          stroke="#525252"
                          strokeWidth={tick === 50 ? '0.35' : '0.15'}
                          strokeDasharray={tick === 50 ? undefined : '1 1'}
                        />
                      </React.Fragment>
                    ))}
                    <circle
                      cx={50}
                      cy={50}
                      r={36}
                      fill="none"
                      stroke="#404040"
                      strokeWidth="0.25"
                      strokeDasharray="2 1.5"
                    />
                  </svg>
                  <div className="absolute top-3 left-3 max-w-[calc(100%-1.5rem)] px-2.5 py-1 rounded-lg bg-neutral-950/85 border border-neutral-700 text-[11px] text-neutral-300">
                    {t('canvas.missingImagePrefix')}{' '}
                    <code className="text-amber-400">
                      raw-maps/{mapConfig.id}.jpg
                    </code>{' '}
                    {t('canvas.missingImageMiddle')}{' '}
                    <code className="text-amber-400">pnpm crop-maps</code>
                    {t('canvas.missingImageSuffix')
                      ? ` ${t('canvas.missingImageSuffix')}`
                      : ''}
                  </div>
                </div>
              )}

              {flightPath && (
                <svg
                  viewBox="0 0 100 100"
                  className="absolute inset-0 w-full h-full pointer-events-none"
                >
                  <defs>
                    <marker
                      id="dropship-arrowhead"
                      markerWidth="4"
                      markerHeight="4"
                      refX="2"
                      refY="2"
                      orient="auto"
                    >
                      <polygon points="0 0, 4 2, 0 4" fill="rgba(245, 158, 11, 0.85)" />
                    </marker>
                  </defs>
                  <line
                    x1={flightPath.start.x}
                    y1={flightPath.start.y}
                    x2={flightPath.end.x}
                    y2={flightPath.end.y}
                    stroke="rgba(245, 158, 11, 0.1)"
                    strokeWidth={maxGlideRadius * 2}
                    strokeLinecap="round"
                  />
                  <line
                    x1={flightPath.start.x}
                    y1={flightPath.start.y}
                    x2={flightPath.end.x}
                    y2={flightPath.end.y}
                    stroke="rgba(245, 158, 11, 0.85)"
                    strokeWidth="0.55"
                    strokeDasharray="1.5 1"
                    markerEnd="url(#dropship-arrowhead)"
                  />
                  <circle cx={flightPath.start.x} cy={flightPath.start.y} r="0.9" fill="rgba(245, 158, 11, 0.85)" />
                </svg>
              )}

              <TooltipProvider delayDuration={150}>
                {evaluatedPois.map((poi) => {
                  const isPicked = pickedPoiId === poi.id;
                  return (
                    <Tooltip key={poi.id} open={isDrawing ? false : undefined}>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          aria-pressed={poi.isDesired}
                          onClick={() => onTogglePoi(poi.id)}
                          style={{ left: `${poi.coords.x}%`, top: `${poi.coords.y}%` }}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 px-1.5 py-0.5 sm:px-2 sm:py-0.5 rounded-full text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-[background-color,border-color,color,opacity] duration-150 cursor-pointer border ${
                            isPicked
                              ? 'bg-red-600 text-white border-red-300 z-40 ring-2 ring-red-500/35 shadow-md'
                              : poi.isCandidate
                              ? 'bg-neutral-950/90 text-neutral-100 border-neutral-500/80 hover:bg-neutral-900 hover:border-neutral-300 hover:text-white hover:z-30 z-20'
                              : poi.isDesired && !poi.isReachable
                              ? 'bg-neutral-950/70 text-neutral-400 border-neutral-700/70 opacity-60 hover:opacity-90 hover:border-neutral-500 hover:text-neutral-200 hover:z-30 z-10'
                              : 'bg-neutral-950/85 text-neutral-400 border-neutral-700/80 line-through opacity-75 lg:hover:opacity-95 lg:hover:border-neutral-500 lg:hover:text-neutral-200 hover:z-30 z-10'
                          }`}
                        >
                          {isPicked && (
                            <span
                              key={pickCount}
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-0.5 rounded-full border border-red-300/80 bg-red-400/35 animate-[ping_0.65s_ease-out_1_forwards]"
                            />
                          )}
                          {getPoiName(mapConfig.id, poi.id)}
                        </button>
                      </TooltipTrigger>
                      <TooltipContent
                        side="top"
                        sideOffset={6}
                        className="hidden lg:block"
                      >
                        {poi.isDesired
                          ? t('canvas.tooltipDisable')
                          : t('canvas.tooltipEnable')}
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </TooltipProvider>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
