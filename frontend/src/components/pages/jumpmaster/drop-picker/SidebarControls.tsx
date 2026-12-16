import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  CircleOff,
  Crosshair,
  Globe,
  Plane,
  RotateCcw,
} from 'lucide-react';
import type { MapConfig, POI } from '../../../../data/mapsData';
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
} from '../../../../i18n/config';
import { useI18n, type CommonMessageKey } from '../../../../i18n/I18nProvider';
import type { MapId } from '../../../../i18n/types';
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
  selectedMapKey: MapId;
  onSelectMap: (mapKey: MapId) => void;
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

type TranslateFn = (
  key: CommonMessageKey,
  params?: Record<string, string | number>
) => string;

function renderRotationHeaderLabel(status: RotationStatus, t: TranslateFn) {
  if (status.state === 'loading') {
    return (
      <span className="text-neutral-400 font-medium">
        {t('rotation.loading')}
      </span>
    );
  }

  if (status.state === 'live') {
    return (
      <span className="text-emerald-400 font-semibold">
        {t('rotation.live')}
      </span>
    );
  }

  if (status.reason === 'error') {
    return (
      <span className="text-amber-400 font-medium">{t('rotation.error')}</span>
    );
  }

  return (
    <span className="text-neutral-300 font-semibold">
      {t('rotation.manual')}
    </span>
  );
}

function renderMobileStatusDot(status: RotationStatus, t: TranslateFn) {
  if (status.state === 'loading') {
    return (
      <span
        title={t('rotation.loading')}
        className="w-2 h-2 rounded-full bg-neutral-500 animate-pulse shrink-0"
      />
    );
  }

  if (status.state === 'live') {
    return (
      <span
        title={t('rotation.live')}
        className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
      />
    );
  }

  if (status.reason === 'error') {
    return (
      <span
        title={t('rotation.error')}
        className="w-2 h-2 rounded-full bg-amber-400 shrink-0"
      />
    );
  }

  return null;
}

function renderRotationBadge(status: RotationStatus, t: TranslateFn) {
  if (status.state === 'live' && !status.matched) {
    return (
      <span className="text-[11px] text-amber-400 font-medium">
        {t('rotation.unsupportedMap', {
          mapName: status.activeMapName ?? '-',
        })}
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
  const { locale, onChangeLocale, t, getMapName, getMapLabel, getPoiName } =
    useI18n();
  const [isGlideOpen, setIsGlideOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const isLoading = rotationStatus.state === 'loading';
  const showModeToggle =
    rotationStatus.state !== 'manual' || rotationStatus.reason === 'url';
  const rotationBadge = renderRotationBadge(rotationStatus, t);

  const resolveModeMapLabel = (apiName?: string) => {
    if (!apiName) return '';
    const matched = maps.find(
      (m) => m.apiName.toLowerCase() === apiName.toLowerCase()
    );
    return matched ? getMapName(matched.id) : apiName;
  };

  const languageSwitcher = (
    <Select
      value={locale}
      onValueChange={(value) => onChangeLocale(value as Locale)}
    >
      <SelectTrigger
        size="sm"
        aria-label={t('header.languageAriaLabel')}
        className="h-7 lg:h-7 px-2 gap-1 bg-neutral-950 border-neutral-800 hover:bg-neutral-900 text-neutral-300 text-[11px] font-semibold rounded-lg"
      >
        <Globe className="w-3.5 h-3.5 text-neutral-400" />
        <SelectValue>{LOCALE_META[locale].shortLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" align="end" className="min-w-[7rem]">
        {SUPPORTED_LOCALES.map((code) => (
          <SelectItem key={code} value={code} className="text-xs">
            {LOCALE_META[code].nativeLabel}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const renderModeControls = (compact: boolean) => {
    if (showModeToggle) {
      const rankedMapLabel = resolveModeMapLabel(rotationInfo.ranked);
      const pubsMapLabel = resolveModeMapLabel(rotationInfo.pubs);

      return (
        <div className="flex gap-1 bg-neutral-950 p-0.5 lg:p-1 rounded-lg border border-neutral-800 shrink-0">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onChangeMode('ranked')}
            className={`px-2 lg:px-2.5 py-1 rounded text-xs font-medium transition whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'ranked'
                ? 'bg-red-600 text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            {t('mode.ranked')}
            {!compact && rankedMapLabel ? ` (${rankedMapLabel})` : ''}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onChangeMode('pubs')}
            className={`px-2 lg:px-2.5 py-1 rounded text-xs font-medium transition whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
              mode === 'pubs'
                ? 'bg-red-600 text-white'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            {t('mode.pubs')}
            {!compact && pubsMapLabel ? ` (${pubsMapLabel})` : ''}
          </button>
        </div>
      );
    }

    if (rotationStatus.reason === 'error') {
      return (
        <button
          type="button"
          onClick={onRetryRotation}
          className="px-2.5 py-1 rounded-lg bg-neutral-950 border border-neutral-800 text-xs font-medium text-neutral-300 hover:text-white hover:border-neutral-700 transition flex items-center gap-1 shrink-0"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('rotation.retry')}</span>
        </button>
      );
    }

    return null;
  };

  const glidePanelBody = (
    <>
      <input
        aria-label={t('glide.sliderAriaLabel')}
        type="range"
        min={10}
        max={40}
        value={maxGlideRadius}
        onChange={(e) => onChangeGlideRadius(Number(e.target.value))}
        className="w-full h-6 accent-amber-500 cursor-pointer"
      />

      <button
        type="button"
        onClick={onClearFlightPath}
        disabled={!hasFlightPath}
        className="w-full py-2 lg:py-1.5 text-xs bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 rounded-lg flex items-center justify-center gap-1.5 transition"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>{t('glide.clearPath')}</span>
      </button>
    </>
  );

  return (
    <aside className="relative shrink-0 z-30 w-full lg:w-96 px-3 py-2 sm:px-4 sm:py-2.5 lg:p-6 bg-neutral-900 border-b lg:border-b-0 lg:border-r border-neutral-800 flex flex-col gap-1.5 sm:gap-2 lg:gap-5">
      <header className="flex items-center justify-between gap-2 lg:block">
        <div className="flex items-center justify-between gap-2 min-w-0 flex-1 lg:flex-initial lg:w-full">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="flex items-center gap-1.5 lg:gap-2 min-w-0">
              <Crosshair className="w-5 h-5 lg:w-6 lg:h-6 shrink-0 text-red-500" />
              <span className="text-lg lg:text-2xl font-black tracking-tight text-red-500 truncate">
                Apex Jumpmaster
              </span>
            </h1>
            <span className="lg:hidden flex items-center">
              {renderMobileStatusDot(rotationStatus, t)}
            </span>
          </div>
          <div className="hidden lg:block shrink-0">{languageSwitcher}</div>
        </div>

        <div className="flex items-center gap-1.5 lg:hidden shrink-0">
          {languageSwitcher}
          {renderModeControls(true)}
        </div>

        <p className="hidden lg:block text-xs text-neutral-400 mt-1.5 leading-relaxed">
          {t('header.subtitle')}
        </p>
      </header>

      <section
        className="space-y-1.5 lg:space-y-2.5"
        aria-label={t('rotation.sectionAriaLabel')}
      >
        <div className="hidden lg:flex items-center justify-between gap-2 text-xs min-h-[34px]">
          {renderRotationHeaderLabel(rotationStatus, t)}
          {renderModeControls(false)}
        </div>

        <div className="flex items-center gap-1.5 lg:block">
          <div className="flex-1 min-w-0">
            <Select
              value={isLoading ? '' : selectedMapKey}
              onValueChange={(value) => onSelectMap(value as MapId)}
              disabled={isLoading}
            >
              <SelectTrigger
                aria-label={t('mapSelect.ariaLabel')}
                className="w-full h-9 lg:h-10 bg-neutral-950 border-neutral-700 rounded-lg px-2.5 lg:px-3 text-xs sm:text-sm font-medium text-neutral-100 hover:bg-neutral-950 focus-visible:border-red-500 focus-visible:ring-red-500/25"
              >
                <SelectValue placeholder={t('mapSelect.placeholder')} />
              </SelectTrigger>
              <SelectContent position="popper">
                <TooltipProvider delayDuration={150}>
                  {maps.map((m) => {
                    const mapLabel = getMapLabel(m.id, m.apiName);
                    return m.disabled ? (
                      <Tooltip key={m.id}>
                        <TooltipTrigger asChild>
                          <span className="block w-full cursor-not-allowed">
                            <SelectItem value={m.id} disabled>
                              <span>{mapLabel}</span>
                              <span className="ml-1.5 text-[11px] text-neutral-500 lg:hidden">
                                {t('mapSelect.comingSoonBadge')}
                              </span>
                            </SelectItem>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent
                          side="right"
                          sideOffset={8}
                          className="z-[60] hidden lg:block"
                        >
                          {t('mapSelect.comingSoonTooltip')}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <SelectItem key={m.id} value={m.id}>
                        {mapLabel}
                      </SelectItem>
                    );
                  })}
                </TooltipProvider>
              </SelectContent>
            </Select>
          </div>

          <button
            type="button"
            onClick={() => setIsGlideOpen((prev) => !prev)}
            aria-expanded={isGlideOpen}
            aria-controls="glide-radius-panel-mobile"
            aria-label={t('glide.sectionAriaLabel')}
            className={`lg:hidden shrink-0 h-9 px-2.5 rounded-lg border text-xs font-medium flex items-center gap-1 transition ${
              isGlideOpen
                ? 'bg-neutral-800 border-neutral-600 text-white'
                : 'bg-neutral-950 border-neutral-700 text-neutral-200'
            }`}
          >
            <Plane className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-mono text-amber-400 font-semibold">
              {maxGlideRadius}%
            </span>
            {hasFlightPath && (
              <span
                aria-label={t('glide.pathActiveAriaLabel')}
                className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
              />
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-neutral-400 transition-transform duration-150 ${
                isGlideOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {rotationBadge && (
          <div className="flex items-center justify-between px-0.5">
            {rotationBadge}
          </div>
        )}
      </section>

      {isGlideOpen && (
        <div
          id="glide-radius-panel-mobile"
          className="lg:hidden absolute inset-x-3 top-[calc(100%+6px)] z-40 p-3.5 bg-neutral-950/95 backdrop-blur-md rounded-xl border border-neutral-700 shadow-2xl space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-neutral-200 flex items-center gap-1.5">
              <Plane className="w-3.5 h-3.5 text-amber-400" />
              <span>
                {t('glide.titleWithPercent', { percent: maxGlideRadius })}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setIsGlideOpen(false)}
              className="text-xs text-neutral-400 hover:text-white px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800"
            >
              {t('glide.close')}
            </button>
          </div>
          {glidePanelBody}
        </div>
      )}

      <section
        className="hidden lg:block bg-neutral-950 rounded-xl border border-neutral-800 overflow-hidden"
        aria-label={t('glide.sectionAriaLabel')}
      >
        <button
          type="button"
          onClick={() => setIsGlideOpen((prev) => !prev)}
          aria-expanded={isGlideOpen}
          aria-controls="glide-radius-panel-desktop"
          className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-neutral-900/60 transition cursor-pointer"
        >
          <span className="text-sm font-semibold flex items-center gap-1.5 text-neutral-100">
            <Plane className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{t('glide.title')}</span>
          </span>
          <span className="flex items-center gap-2 shrink-0">
            {hasFlightPath && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-medium text-amber-300">
                {t('glide.pathActive')}
              </span>
            )}
            <span className="text-xs font-mono text-amber-400 font-semibold">
              {maxGlideRadius}%
            </span>
            <ChevronDown
              className={`w-4 h-4 text-neutral-400 transition-transform duration-150 ${
                isGlideOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {isGlideOpen && (
          <div
            id="glide-radius-panel-desktop"
            className="px-4 pb-4 pt-2 space-y-3 border-t border-neutral-800/70"
          >
            {glidePanelBody}
          </div>
        )}
      </section>

      <div className="flex gap-1.5 lg:gap-2">
        <button
          type="button"
          onClick={() => onToggleAllPois(true)}
          disabled={isLoading}
          className="flex-1 py-1.5 lg:py-2 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 disabled:cursor-not-allowed rounded-lg flex items-center justify-center gap-1.5 transition"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>{t('poi.allOn')}</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleAllPois(false)}
          disabled={isLoading}
          className="flex-1 py-1.5 lg:py-2 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 disabled:opacity-45 disabled:hover:bg-neutral-800 disabled:cursor-not-allowed rounded-lg flex items-center justify-center gap-1.5 transition"
        >
          <CircleOff className="w-3.5 h-3.5 text-neutral-400" />
          <span>{t('poi.allOff')}</span>
        </button>
      </div>

      <div className="pt-1.5 lg:pt-3 border-t border-neutral-800 lg:mt-auto space-y-1.5 lg:space-y-3">
        <div className="flex items-center justify-between gap-2 h-6 lg:h-8">
          {isLoading ? (
            <span className="text-xs leading-none text-neutral-500">
              {t('rotation.loading')}
            </span>
          ) : pickedPoi ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-1.5 lg:gap-2 min-w-0 h-full"
            >
              <span className="text-xs leading-none text-neutral-400 shrink-0">
                {t('poi.pickedLabel')}
              </span>
              <span className="text-base lg:text-lg leading-none font-extrabold tracking-tight text-white truncate">
                {getPoiName(selectedMapKey, pickedPoi.id)}
              </span>
            </div>
          ) : (
            <span className="text-xs leading-none text-neutral-400">
              {t('poi.candidatesLabel')}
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
                        aria-label={t('poi.clearPickAriaLabel')}
                        className="p-1 rounded text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800 transition cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent
                      side="top"
                      sideOffset={6}
                      className="hidden lg:block"
                    >
                      {t('poi.clearPickTooltip')}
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
          className="w-full py-2.5 lg:py-3.5 bg-red-600 hover:bg-red-500 active:bg-red-700 disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed font-black text-base lg:text-lg rounded-lg transition cursor-pointer"
        >
          {t('poi.rollButton')}
        </button>
      </div>
    </aside>
  );
}
