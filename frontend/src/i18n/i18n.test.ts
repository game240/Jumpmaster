import { describe, expect, it } from 'vitest';
import { MAPS_DATA } from '../data/mapsData';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from './config';
import { detectBrowserLocale } from './detect';
import { formatMapLabel, interpolate } from './format';
import { LOCALE_BUNDLES } from './locales';
import { resolveSeoMetadata } from './seoMetadata';

function extractPlaceholders(template: string): string[] {
  return Array.from(template.matchAll(/\{\{(\w+)\}\}/g), (m) => m[1]).sort();
}

function flattenLeaves(obj: unknown, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  if (typeof obj === 'string') {
    result[prefix] = obj;
    return result;
  }
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      const nextKey = prefix ? `${prefix}.${k}` : k;
      Object.assign(result, flattenLeaves(v, nextKey));
    }
  }
  return result;
}

describe('i18n dictionaries', () => {
  it('covers every map and POI ID in MAPS_DATA across all supported locales', () => {
    const mapIds = Object.keys(MAPS_DATA).sort();

    for (const locale of SUPPORTED_LOCALES) {
      const mapsBundle = LOCALE_BUNDLES[locale].maps;
      expect(Object.keys(mapsBundle).sort()).toEqual(mapIds);

      for (const map of Object.values(MAPS_DATA)) {
        const translation = mapsBundle[map.id];
        expect(translation.name.trim().length).toBeGreaterThan(0);

        const expectedPoiIds = map.pois.map((p) => p.id).sort();
        const actualPoiIds = Object.keys(translation.pois).sort();
        expect(actualPoiIds).toEqual(expectedPoiIds);

        for (const poiId of expectedPoiIds) {
          expect(translation.pois[poiId].trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('keeps identical common/seo message keys and placeholder variables across locales', () => {
    const baseCommon = flattenLeaves(LOCALE_BUNDLES[DEFAULT_LOCALE].common);
    const baseSeo = flattenLeaves(LOCALE_BUNDLES[DEFAULT_LOCALE].seo);

    for (const locale of SUPPORTED_LOCALES) {
      const targetCommon = flattenLeaves(LOCALE_BUNDLES[locale].common);
      const targetSeo = flattenLeaves(LOCALE_BUNDLES[locale].seo);

      expect(Object.keys(targetCommon).sort()).toEqual(Object.keys(baseCommon).sort());
      expect(Object.keys(targetSeo).sort()).toEqual(Object.keys(baseSeo).sort());

      for (const [key, baseVal] of Object.entries(baseCommon)) {
        expect(extractPlaceholders(targetCommon[key])).toEqual(
          extractPlaceholders(baseVal)
        );
      }

      for (const [key, baseVal] of Object.entries(baseSeo)) {
        expect(extractPlaceholders(targetSeo[key])).toEqual(
          extractPlaceholders(baseVal)
        );
        expect(targetSeo[key].trim().length).toBeGreaterThan(0);
      }
    }
  });
});

describe('i18n formatters', () => {
  it('interpolates placeholders and keeps unknown tokens intact', () => {
    expect(interpolate('Hello {{name}} ({{pct}}%)', { name: 'Skyhook', pct: 22 })).toBe(
      'Hello Skyhook (22%)'
    );
    expect(interpolate('Keep {{unknown}}', {})).toBe('Keep {{unknown}}');
  });

  it('avoids duplicate parentheses when localized map name matches apiName', () => {
    expect(formatMapLabel("World's Edge", "World's Edge")).toBe("World's Edge");
    expect(formatMapLabel('세상의 끝', "World's Edge")).toBe("세상의 끝 (World's Edge)");
  });
});

describe('resolveSeoMetadata', () => {
  it('keeps static locale title while updating canonical, alternates, and descriptions', () => {
    const enSeo = resolveSeoMetadata({
      origin: 'https://jumpmaster.example',
      locale: 'en',
      route: { kind: 'map', mapKey: 'worlds_edge' },
    });
    expect(enSeo.htmlLang).toBe('en');
    expect(enSeo.ogLocale).toBe('en_US');
    expect(enSeo.title).toBe('Apex Jumpmaster - Apex Legends Tactical Drop Picker');
    expect(enSeo.description).toContain("World's Edge");
    expect(enSeo.canonicalUrl).toBe('https://jumpmaster.example/?map=worlds_edge');
    expect(enSeo.alternates).toEqual([
      { hreflang: 'en', href: 'https://jumpmaster.example/?map=worlds_edge' },
      { hreflang: 'ko', href: 'https://jumpmaster.example/ko/?map=worlds_edge' },
      {
        hreflang: 'x-default',
        href: 'https://jumpmaster.example/?map=worlds_edge',
      },
    ]);

    const koSeo = resolveSeoMetadata({
      origin: 'https://jumpmaster.example',
      locale: 'ko',
      route: { kind: 'map', mapKey: 'worlds_edge' },
    });
    expect(koSeo.htmlLang).toBe('ko');
    expect(koSeo.ogLocale).toBe('ko_KR');
    expect(koSeo.title).toBe('Apex Jumpmaster - 에이펙스 레전드 강하 포인트 추천');
    expect(koSeo.description).toContain("세상의 끝 (World's Edge)");
    expect(koSeo.canonicalUrl).toBe(
      'https://jumpmaster.example/ko/?map=worlds_edge'
    );
  });
});

describe('detectBrowserLocale', () => {
  it('returns ko for Korean user browsers and en for foreign or bot agents', () => {
    expect(
      detectBrowserLocale({ languages: ['ko-KR', 'en-US'], webdriver: false })
    ).toBe('ko');
    expect(
      detectBrowserLocale({ languages: ['en-US', 'en'], webdriver: false })
    ).toBe('en');
    expect(
      detectBrowserLocale({ languages: ['fr-FR'], webdriver: false })
    ).toBe('en');
    expect(
      detectBrowserLocale({
        languages: ['ko-KR'],
        userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)',
      })
    ).toBe('en');
    expect(
      detectBrowserLocale({ languages: ['ko-KR'], webdriver: true })
    ).toBe('en');
  });
});
