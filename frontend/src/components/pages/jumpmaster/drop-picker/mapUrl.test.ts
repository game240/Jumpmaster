import { describe, expect, it } from 'vitest';
import { buildRouteUrl, resolveRouteFromUrl } from './mapUrl';

describe('resolveRouteFromUrl', () => {
  it('defaults root and unknown queries to ranked rotation', () => {
    expect(resolveRouteFromUrl({ pathname: '/', search: '' })).toEqual({
      kind: 'rotation',
      mode: 'ranked',
    });
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?mode=unknown' })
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
      resolveRouteFromUrl({ pathname: '/', search: '?mode=rank' })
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
    expect(resolveRouteFromUrl({ pathname: '/', search: '?pubs' })).toEqual({
      kind: 'rotation',
      mode: 'pubs',
    });
  });

  it('resolves map routes from ?map query parameter', () => {
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?map=broken_moon' })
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
      resolveRouteFromUrl({ pathname: '/', search: '?map=Storm%20Point' })
    ).toEqual({
      kind: 'map',
      mapKey: 'storm_point',
    });
  });

  it('prioritizes ?map over ?mode when both are present', () => {
    expect(
      resolveRouteFromUrl({ pathname: '/', search: '?mode=pubs&map=olympus' })
    ).toEqual({
      kind: 'map',
      mapKey: 'olympus',
    });
  });
});

describe('buildRouteUrl', () => {
  it('builds canonical query URLs for rotation and map routes', () => {
    expect(buildRouteUrl({ kind: 'rotation', mode: 'ranked' })).toBe(
      '/?mode=rank'
    );
    expect(buildRouteUrl({ kind: 'rotation', mode: 'pubs' })).toBe(
      '/?mode=pubs'
    );
    expect(buildRouteUrl({ kind: 'map', mapKey: 'broken_moon' })).toBe(
      '/?map=broken_moon'
    );
  });
});
