import {
  buildRouteUrl,
  type AppRoute,
} from '../frontend/src/components/pages/jumpmaster/drop-picker/mapUrl';
import { MAPS_DATA } from '../frontend/src/data/mapsData';
import {
  DEFAULT_LOCALE,
  LOCALE_META,
  SUPPORTED_LOCALES,
} from '../frontend/src/i18n/config';

interface SitemapEntrySpec {
  route: AppRoute;
  priority: string;
  changefreq: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const onRequestGet: PagesFunction = async (context) => {
  const { origin } = new URL(context.request.url);

  const enabledMapKeys = Object.values(MAPS_DATA)
    .filter((m) => !m.disabled)
    .map((m) => m.id);

  const routeSpecs: SitemapEntrySpec[] = [
    { route: { kind: 'rotation', mode: 'ranked' }, priority: '1.0', changefreq: 'hourly' },
    { route: { kind: 'rotation', mode: 'pubs' }, priority: '0.9', changefreq: 'hourly' },
    ...enabledMapKeys.map((mapKey) => ({
      route: { kind: 'map', mapKey } as const,
      priority: '0.8',
      changefreq: 'weekly',
    })),
  ];

  const urlNodes: string[] = [];

  for (const spec of routeSpecs) {
    const alternates = [
      ...SUPPORTED_LOCALES.map((loc) => ({
        hreflang: LOCALE_META[loc].htmlLang,
        href: `${origin}${buildRouteUrl(spec.route, loc)}`,
      })),
      {
        hreflang: 'x-default',
        href: `${origin}${buildRouteUrl(spec.route, DEFAULT_LOCALE)}`,
      },
    ];

    for (const locale of SUPPORTED_LOCALES) {
      const locUrl = `${origin}${buildRouteUrl(spec.route, locale)}`;
      const alternateLines = alternates.map(
        (alt) =>
          `    <xhtml:link rel="alternate" hreflang="${escapeXml(alt.hreflang)}" href="${escapeXml(alt.href)}" />`
      );
      urlNodes.push(
        [
          '  <url>',
          `    <loc>${escapeXml(locUrl)}</loc>`,
          ...alternateLines,
          `    <changefreq>${spec.changefreq}</changefreq>`,
          `    <priority>${spec.priority}</priority>`,
          '  </url>',
        ].join('\n')
      );
    }
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urlNodes,
    '</urlset>',
  ].join('\n');

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
