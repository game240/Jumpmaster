import type { Locale } from '../config';
import type { LocaleBundle } from '../types';
import { enCommon } from './en/common';
import { enMaps } from './en/maps';
import { enSeo } from './en/seo';
import { koCommon } from './ko/common';
import { koMaps } from './ko/maps';
import { koSeo } from './ko/seo';

export const LOCALE_BUNDLES: Record<Locale, LocaleBundle> = {
  en: {
    common: enCommon,
    maps: enMaps,
    seo: enSeo,
  },
  ko: {
    common: koCommon,
    maps: koMaps,
    seo: koSeo,
  },
};
