import {
  resolveLocaleFromPathname,
  resolveRouteFromUrl,
} from '../frontend/src/components/pages/jumpmaster/drop-picker/mapUrl';
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
} from '../frontend/src/i18n/config';
import { resolveSeoMetadata } from '../frontend/src/i18n/seoMetadata';

interface Env {
  ASSETS: Fetcher;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isLocalizedHtmlPath(pathname: string): boolean {
  const normalized = pathname.toLowerCase();
  if (normalized === '/' || normalized === '/index.html') {
    return true;
  }

  for (const locale of SUPPORTED_LOCALES) {
    const prefix = LOCALE_META[locale].pathPrefix;
    if (!prefix) continue;
    if (normalized === prefix || normalized === `${prefix}/`) {
      return true;
    }
  }
  return false;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return context.next();
  }

  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/') || !isLocalizedHtmlPath(url.pathname)) {
    return context.next();
  }

  const isRoot = url.pathname === '/' || url.pathname === '/index.html';
  const baseResponse = isRoot
    ? await context.next()
    : await context.env.ASSETS.fetch(
        new Request(new URL('/', url.origin), { method: request.method })
      );

  const contentType = baseResponse.headers.get('content-type') ?? '';
  if (!baseResponse.ok || !contentType.includes('text/html')) {
    return baseResponse;
  }

  const locale = resolveLocaleFromPathname(url.pathname);
  const route = resolveRouteFromUrl({
    pathname: url.pathname,
    search: url.search,
  });
  const seo = resolveSeoMetadata({
    origin: url.origin,
    locale,
    route,
  });

  const headLinksHtml = [
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`,
    ...seo.alternates.map(
      (alt) =>
        `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`
    ),
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`,
  ].join('\n    ');

  const noscriptHtml = `\n      <main>\n        <h1>${escapeHtml(seo.noscriptTitle)}</h1>\n        <p>${escapeHtml(seo.noscriptDescription)}</p>\n      </main>\n    `;

  const rewritten = new HTMLRewriter()
    .on('html', {
      element(el) {
        el.setAttribute('lang', seo.htmlLang);
      },
    })
    .on('title', {
      element(el) {
        el.setInnerContent(seo.title);
      },
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('meta[name="keywords"]', {
      element(el) {
        el.setAttribute('content', seo.keywords);
      },
    })
    .on('meta[property="og:locale"]', {
      element(el) {
        el.setAttribute('content', seo.ogLocale);
      },
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', seo.ogTitle);
      },
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', seo.ogDescription);
      },
    })
    .on('meta[property="og:image:alt"]', {
      element(el) {
        el.setAttribute('content', seo.ogImageAlt);
      },
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', seo.twitterTitle);
      },
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', seo.twitterDescription);
      },
    })
    .on('script[type="application/ld+json"]', {
      element(el) {
        el.setInnerContent(seo.jsonLd);
      },
    })
    .on('noscript', {
      element(el) {
        el.setInnerContent(noscriptHtml, { html: true });
      },
    })
    .on('head', {
      element(el) {
        el.append(`    ${headLinksHtml}\n  `, { html: true });
      },
    })
    .transform(baseResponse);

  const headers = new Headers(rewritten.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Content-Language', seo.htmlLang);

  return new Response(rewritten.body, {
    status: 200,
    headers,
  });
};
