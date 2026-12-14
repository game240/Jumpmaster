export const SUPPORTED_LOCALES = ['en', 'ko'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

export interface LocaleMeta {
  code: Locale;
  shortLabel: string;
  nativeLabel: string;
  htmlLang: string;
  ogLocale: string;
  pathPrefix: string;
  currency: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: 'en',
    shortLabel: 'EN',
    nativeLabel: 'English',
    htmlLang: 'en',
    ogLocale: 'en_US',
    pathPrefix: '',
    currency: 'USD',
  },
  ko: {
    code: 'ko',
    shortLabel: 'KO',
    nativeLabel: '한국어',
    htmlLang: 'ko',
    ogLocale: 'ko_KR',
    pathPrefix: '/ko',
    currency: 'KRW',
  },
};

export function isSupportedLocale(value: string | null | undefined): value is Locale {
  if (!value) return false;
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}
