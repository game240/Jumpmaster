import { describe, expect, it } from 'vitest';
import {
  buildRouteUrl,
  resolveLocaleFromPathname,
  resolveRouteFromUrl,
} from './mapUrl';

describe('resolveLocaleFromPathname', () => {
  it('defaults root and unknown pathnames to en', () => {
    expect(resolveLocaleFromPathname('/')).toBe('en');
    expect(resolveLocaleFromPathname('/unknown')).toBe('en');
    expect(resolveLocaleFromPathname('/korean')).toBe('en');
  });

  it('resolves /ko and /ko/ prefixes to ko', () => {
    expect(resolveLocaleFromPathname('/ko')).toBe('ko');
    expect(resolveLocaleFromPathname('/ko/')).toBe('ko');
    expect(resolveLocaleFromPathname('/KO/')).toBe('ko');
  });
});

describe('resolveRouteFromUrl', () => {
  it('defaults root and unknown queries to ranked rotation', () => {
    expect(resolveRouteFromUrl({ pathname: '/', search: '' })).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/ko/', search: '?mode=unknown' })
    ).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?map=unknown_map' })
    ).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
    // kings_canyon route is disabled until ready
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?map=kings_canyon' })
    ).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
  });

  it('resolves ?mode=rank and ?mode=pubs rotation routes', () => {
    expect(
      resolveRouteFromUrl({ pathname: '/ko/', search: '?mode=rank' })
    ).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?mode=pubs' })
    ).toEqual({
      kind: 'rotation',
      mode: 'pubs',
    });
    expect(resolveRouteFromUrl({ pathname: '/ko', search: '?pubs' })).toEqual({
      kind: 'rotation',
      mode: 'pubs',
    });
  });

  it('resolves map routes from ?map query parameter', () => {
    expect(
      resolveRouteFromUrl({ pathname: '/ko/', search: '?map=broken_moon' })
    ).toEqual({
      kind: 'map',
      mapKey: 'broken_moon',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?map=e-district' })
    ).toEqual({
      kind: 'map',
      mapKey: 'e_district',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/ko/', search: '?map=Storm%20Point' })
    ).toEqual({
      kind: 'map',
      mapKey: 'storm_point',
    });
  });

  it('prioritizes ?map over ?mode when both are present', () => {
    expect(
      resolveRouteFromUrl({ pathname: '/ko/', search: '?mode=pubs&map=olympus' })
    ).toEqual({
      kind: 'map',
      mapKey: 'olympus',
    });
  });
});

describe('buildRouteUrl', () => {
  it('builds canonical query URLs for en (root) and ko (/ko/)', () => {
    expect(buildRouteUrl({ kind: 'rotation', mode: 'ranked' })).toBe(
      '/?mode=rank'
    );
    expect(buildRouteUrl({ kind: 'rotation', mode: 'pubs' }, 'en')).toBe(
      '/?mode=pubs'
    );
    expect(buildRouteUrl({ kind: 'map', mapKey: 'broken_moon' }, 'en')).toBe(
      '/?map=broken_moon'
    );

    expect(buildRouteUrl({ kind: 'rotation', mode: 'ranked' }, 'ko')).toBe(
      '/ko/?mode=rank'
    );
    expect(buildRouteUrl({ kind: 'rotation', mode: 'pubs' }, 'ko')).toBe(
      '/ko/?mode=pubs'
    );
    expect(buildRouteUrl({ kind: 'map', mapKey: 'broken_moon' }, 'ko')).toBe(
      '/ko/?map=broken_moon'
    );
  });
});
