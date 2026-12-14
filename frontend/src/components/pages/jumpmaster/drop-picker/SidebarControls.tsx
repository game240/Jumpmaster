import {
  CheckCircle2,
  CircleOff,
  Crosshair,
  Plane,
  RotateCcw,
} from 'lucide-react';
import type { MapConfig, POI } from '../../../../data/mapsData';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../atoms/Select';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../../../atoms/Tooltip';
import type { GameMode, RotationInfo, RotationStatus } from './types';

interface SidebarControlsProps {
  maps: MapConfig[];
  selectedMapKey: string;
  onSelectMap: (mapKey: string) => void;
  mode: GameMode | null;
  onChangeMode: (mode: GameMode) => void;
  rotationInfo: RotationInfo;
  rotationStatus: RotationStatus;
  onRetryRotation: () => void;
  maxGlideRadius: number;
  onChangeGlideRadius: (value: number) => void;
  hasFlightPath: boolean;
  onClearFlightPath: () => void;
  onToggleAllPois: (enabled: boolean) => void;
  candidateCount: number;
  totalPoiCount: number;
  onRollDrop: () => void;
  pickedPoi: POI | null;
  onClearPickedPoi: () => void;
}

function renderRotationHeaderLabel(status: RotationStatus) {
  if (status.state === 'loading') {
    return (
      <span className="text-neutral-400 font-medium">로테이션 확인 중</span>
    );
  }

  if (status.state === 'live') {
    return <span className="text-emerald-400 font-semibold">현재 로테이션</span>;
  }

  if (status.reason === 'error') {
    return (
      <span className="text-amber-400 font-medium">로테이션 연결 실패</span>
    );
  }

  return <span className="text-neutral-300 font-semibold">전술 맵 선택</span>;
}

function renderRotationBadge(status: RotationStatus) {
  if (status.state === 'live' && !status.matched) {
    return (
      <span className="text-[11px] text-amber-400 font-medium">
        현재 로테이션({status.activeMapName}) 미지원
      </span>
    );
  }

  return null;
}

export function SidebarControls({
  maps,
  selectedMapKey,
  onSelectMap,
  mode,
  onChangeMode,
  rotationInfo,
  rotationStatus,
  onRetryRotation,
  maxGlideRadius,
  onChangeGlideRadius,
  hasFlightPath,
  onClearFlightPath,
  onToggleAllPois,
  candidateCount,
  totalPoiCount,
  onRollDrop,
  pickedPoi,
  onClearPickedPoi,
}: SidebarControlsProps) {
  const isLoading = rotationStatus.state === 'loading';
  const showModeToggle =
    rotationStatus.state !== 'manual' || rotationStatus.reason === 'url';
  const rotationBadge = renderRotationBadge(rotationStatus);

  return (
    <aside className="w-full lg:w-96 p-5 lg:p-6 bg-neutral-900 border-b lg:border-b-0 lg:border-r border-neutral-800 flex flex-col gap-5">
      <header>
        <h1 className="flex items-center gap-2">
          <Crosshair className="w-6 h-6 shrink-0 text-red-500" />
          <span className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-2xl font-black tracking-tight text-red-500">
              Jumpmaster
            </span>
          </span>
        </h1>
        <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
          지도 위를 드래그해 수송선 경로를 그리고, 희망 지점을 토글하세요.
        </p>
      </header>

      <section className="space-y-2.5" aria-label="맵 및 로테이션 설정">
        <div className="flex items-center justify-between gap-2 text-xs min-h-[34px]">
          {renderRotationHeaderLabel(rotationStatus)}
          {showModeToggle ? (
            <div className="flex gap-1 bg-neutral-950 p-1 rounded-lg border border-neutral-800">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onChangeMode('ranked')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition disabled:opacity-45 disabled:cursor-not-allowed ${
                  mode === 'ranked'
                    ? 'bg-red-600 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                랭크{rotationInfo.ranked ? ` (${rotationInfo.ranked})` : ''}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onChangeMode('pubs')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition disabled:opacity-45 disabled:cursor-not-allowed ${
                  mode === 'pubs'
                    ? 'bg-red-600 text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                일반{rotationInfo.pubs ? ` (${rotationInfo.pubs})` : ''}
              </button>
            </div>
          ) : rotationStatus.reason === 'error' ? (
            <button
              type="button"
              onClick={onRetryRotation}
              className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-700 transition flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>다시 시도</span>
            </button>
          ) : null}
        </div>

        <Select
          value={isLoading ? '' : selectedMapKey}
          onValueChange={onSelectMap}
          disabled={isLoading}
        >
          <SelectTrigger
            aria-label="전술 맵 선택"
            className="w-full h-10 bg-neutral-950 border-neutral-700 rounded-lg px-3 text-sm font-medium text-neutral-100 hover:bg-neutral-950 focus-visible:border-red-500 focus-visible:ring-red-500/25"
          >
            <SelectValue placeholder="로테이션 확인 중" />
          </SelectTrigger>
          <SelectContent position="popper">
            <TooltipProvider delayDuration={150}>
              {maps.map((m) =>
                m.disabled ? (
                  <Tooltip key={m.id}>
                    <TooltipTrigger asChild>
                      <span className="block w-full cursor-not-allowed">
                        <SelectItem value={m.id} disabled>
                          {m.displayName} ({m.apiName})
                        </SelectItem>
                      </span>
                    </TooltipTrigger>
                    <TooltipContent
                      side="right"
                      sideOffset={8}
                      className="z-[60]"
                    >
                      준비중입니다.
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  <SelectItem key={m.id} value={m.id}>
                    {m.displayName} ({m.apiName})
                  </SelectItem>
                )
              )}
            </TooltipProvider>
          </SelectContent>
        </Select>

        {rotationBadge && (
          <div className="flex items-center justify-between px-0.5">
            {rotationBadge}
          </div>
        )}
      </section>

      <section
        className="p-4 bg-neutral-950 rounded-xl border border-neutral-800 space-y-3"
        aria-label="수송선 활공 반경 설정"
      >
        <div className="flex items-center justify-between">
          <label
            htmlFor="glide-radius-slider"
            className="text-sm font-semibold flex items-center gap-1.5 text-neutral-100"
          >
            <Plane className="w-4 h-4 text-amber-400" />
            <span>수송선 활공 반경</span>
          </label>
          <span className="text-xs font-mono text-amber-400 font-semibold">
            {maxGlideRadius}%
          </span>
        </div>

        <input
          id="glide-radius-slider"
          type="range"
          min={10}
          max={40}
          value={maxGlideRadius}
          onChange={(e) => onChangeGlideRadius(Number(e.target.value))}
          className="w-full accent-amber-500 cursor-pointer"
        />

        <button
          type="button"
          onClick={onClearFlightPath}
          disabled={!hasFlightPath}
          className="w-full py-1.5 text-xs bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 rounded-lg flex items-center justify-center gap-1.5 transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>수송선 경로 지우기</span>
        </button>
      </section>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onToggleAllPois(true)}
          disabled={isLoading}
          className="flex-1 py-2 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 disabled:cursor-not-allowed rounded-lg flex items-center justify-center gap-1.5 transition"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>전체 ON</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleAllPois(false)}
          disabled={isLoading}
          className="flex-1 py-2 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 disabled:cursor-not-allowed rounded-lg flex items-center justify-center gap-1.5 transition"
        >
          <CircleOff className="w-3.5 h-3.5 text-neutral-400" />
          <span>전체 OFF</span>
        </button>
      </div>

      <div className="mt-auto pt-3 border-t border-neutral-800 space-y-3">
        <div className="flex items-center justify-between gap-2 h-8">
          {isLoading ? (
            <span className="text-xs leading-none text-neutral-500">
              로테이션 확인 중
            </span>
          ) : pickedPoi ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 min-w-0 h-full"
            >
              <span className="text-xs leading-none text-neutral-400 shrink-0">
                추천
              </span>
              <span className="text-lg leading-none font-extrabold tracking-tight text-white truncate">
                {pickedPoi.name}
              </span>
            </div>
          ) : (
            <span className="text-xs leading-none text-neutral-400">
              후보 지점
            </span>
          )}

          {!isLoading && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs leading-none font-mono text-neutral-400">
                {candidateCount} / {totalPoiCount}
              </span>
              {pickedPoi && (
                <TooltipProvider delayDuration={150}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={onClearPickedPoi}
                        aria-label="추천 지점 초기화"
                        className="p-1 rounded text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={6}>
                      추천 초기화
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onRollDrop}
          disabled={isLoading || candidateCount === 0}
          className="w-full py-3.5 bg-red-600 hover:bg-red-500 active:bg-red-700 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed font-black text-lg rounded-lg transition cursor-pointer"
        >
          DROP!
        </button>
      </div>
    </aside>
  );
}
