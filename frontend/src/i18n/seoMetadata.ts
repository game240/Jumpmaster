import {
  buildRouteUrl,
  type AppRoute,
} from '../components/pages/jumpmaster/drop-picker/mapUrl';
import { MAPS_DATA } from '../data/mapsData';
import {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
  type Locale,
} from './config';
import { formatMapLabel, interpolate } from './format';
import { LOCALE_BUNDLES } from './locales';

export interface AlternateLink {
  hreflang: string;
  href: string;
}

export interface ResolvedSeoMetadata {
  htmlLang: string;
  ogLocale: string;
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  ogImageAlt: string;
  twitterTitle: string;
  twitterDescription: string;
  canonicalUrl: string;
  alternates: AlternateLink[];
  jsonLd: string;
  noscriptTitle: string;
  noscriptDescription: string;
}

export function resolveSeoMetadata(params: {
  origin: string;
  locale: Locale;
  route: AppRoute;
}): ResolvedSeoMetadata {
  const { origin, locale, route } = params;
  const meta = LOCALE_META[locale];
  const bundle = LOCALE_BUNDLES[locale];
  const { maps, seo } = bundle;

  const title = seo.defaultTitle;
  let description = seo.defaultDescription;
  let ogTitle = seo.ogTitle;
  let ogDescription = seo.ogDescription;

  if (route.kind === 'map') {
    const mapConfig = MAPS_DATA[route.mapKey];
    const localizedName = maps[route.mapKey]?.name ?? route.mapKey;
    const mapLabel = formatMapLabel(
      localizedName,
      mapConfig?.apiName ?? route.mapKey
    );
    description = interpolate(seo.mapDescriptionTemplate, { mapLabel });
    ogTitle = interpolate(seo.mapTitleTemplate, { mapLabel });
    ogDescription = description;
  }

  const canonicalUrl = `${origin}${buildRouteUrl(route, locale)}`;
  const alternates: AlternateLink[] = [
    ...SUPPORTED_LOCALES.map((targetLocale) => ({
      hreflang: LOCALE_META[targetLocale].htmlLang,
      href: `${origin}${buildRouteUrl(route, targetLocale)}`,
    })),
    {
      hreflang: 'x-default',
      href: `${origin}${buildRouteUrl(route, DEFAULT_LOCALE)}`,
    },
  ];

  const jsonLd = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Apex Jumpmaster',
      alternateName: 'APEX Drop Picker',
      applicationCategory: 'GameApplication',
      operatingSystem: 'Any',
      inLanguage: meta.htmlLang,
      description: seo.jsonLdDescription,
      url: canonicalUrl,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: meta.currency,
      },
    },
    null,
    2
  ).replace(/</g, '\\u003c');

  return {
    htmlLang: meta.htmlLang,
    ogLocale: meta.ogLocale,
    title,
    description,
    keywords: seo.keywords,
    ogTitle,
    ogDescription,
    ogImageAlt: seo.ogImageAlt,
    twitterTitle: title,
    twitterDescription: ogDescription,
    canonicalUrl,
    alternates,
    jsonLd,
    noscriptTitle: seo.noscriptTitle,
    noscriptDescription: seo.noscriptDescription,
  };
}
