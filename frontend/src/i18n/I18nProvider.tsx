import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { LOCALE_META, type Locale } from './config';
import { formatMapLabel, interpolate, type TemplateParams } from './format';
import { LOCALE_BUNDLES } from './locales';
import type { CommonMessages, MapId, SeoMessages } from './types';

type NestedKeyOf<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends Record<string, unknown>
    ? `${K}.${NestedKeyOf<T[K]>}`
    : never;
}[keyof T & string];

export type CommonMessageKey = NestedKeyOf<CommonMessages>;

function lookupMessage(messages: CommonMessages, key: CommonMessageKey): string {
  const parts = key.split('.');
  let current: unknown = messages;
  for (const part of parts) {
    if (current && typeof current === 'object' && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  return typeof current === 'string' ? current : key;
}

export interface I18nContextValue {
  locale: Locale;
  onChangeLocale: (nextLocale: Locale) => void;
  t: (key: CommonMessageKey, params?: TemplateParams) => string;
  getMapName: (mapId: MapId | string) => string;
  getMapLabel: (mapId: MapId | string, apiName: string) => string;
  getPoiName: (mapId: MapId | string, poiId: string) => string;
  seo: SeoMessages;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  locale: Locale;
  onChangeLocale: (nextLocale: Locale) => void;
  children: ReactNode;
}

export function I18nProvider({
  locale,
  onChangeLocale,
  children,
}: I18nProviderProps) {
  const bundle = LOCALE_BUNDLES[locale];

  useEffect(() => {
    document.documentElement.lang = LOCALE_META[locale].htmlLang;
  }, [locale]);

  const t = useCallback(
    (key: CommonMessageKey, params?: TemplateParams) => {
      const template = lookupMessage(bundle.common, key);
      return interpolate(template, params);
    },
    [bundle.common]
  );

  const getMapName = useCallback(
    (mapId: MapId | string) => {
      const entry = (bundle.maps as Record<string, { name: string }>)[mapId];
      return entry?.name ?? mapId;
    },
    [bundle.maps]
  );

  const getMapLabel = useCallback(
    (mapId: MapId | string, apiName: string) => {
      return formatMapLabel(getMapName(mapId), apiName);
    },
    [getMapName]
  );

  const getPoiName = useCallback(
    (mapId: MapId | string, poiId: string) => {
      const entry = (
        bundle.maps as Record<string, { pois: Record<string, string> }>
      )[mapId];
      return entry?.pois?.[poiId] ?? poiId;
    },
    [bundle.maps]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      onChangeLocale,
      t,
      getMapName,
      getMapLabel,
      getPoiName,
      seo: bundle.seo,
    }),
    [locale, onChangeLocale, t, getMapName, getMapLabel, getPoiName, bundle.seo]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
