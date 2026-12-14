const MAP_ROUTES = [
  'worlds_edge',
  'storm_point',
  'broken_moon',
  'olympus',
  'e_district',
] as const;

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
  const urls = [
    { loc: `${origin}/?mode=rank`, priority: '1.0', changefreq: 'hourly' },
    { loc: `${origin}/?mode=pubs`, priority: '0.9', changefreq: 'hourly' },
    ...MAP_ROUTES.map((mapKey) => ({
      loc: `${origin}/?map=${mapKey}`,
      priority: '0.8',
      changefreq: 'weekly',
    })),
  ];

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        `  <url><loc>${escapeXml(u.loc)}</loc><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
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
