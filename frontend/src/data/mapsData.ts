import type { Point } from '../utils/geometry';

export interface POI {
  id: string;
  name: string;
  coords: Point;
}

export interface MapConfig {
  id: string;
  apiName: string;
  displayName: string;
  imageUrl: string;
  pois: POI[];
}

export const DEFAULT_MAP_KEY = 'worlds_edge';

export const MAPS_DATA: Record<string, MapConfig> = {
  worlds_edge: {
    id: 'worlds_edge',
    apiName: "World's Edge",
    displayName: '세상의 끝',
    imageUrl: '/maps/worlds_edge.webp',
    pois: [
      { id: 'skyhook', name: '스카이훅', coords: { x: 31.5, y: 23.0 } },
      { id: 'countdown', name: '카운트다운', coords: { x: 24.0, y: 40.5 } },
      { id: 'lava_fissure', name: '용암 균열', coords: { x: 22.5, y: 55.0 } },
      { id: 'monument', name: '모뉴먼트', coords: { x: 52.0, y: 45.0 } },
      { id: 'fragment', name: '파편 동부', coords: { x: 58.5, y: 44.0 } },
      { id: 'epicenter', name: '진원지', coords: { x: 56.0, y: 28.5 } },
      { id: 'overlook', name: '전망대', coords: { x: 75.5, y: 36.0 } },
      { id: 'harvester', name: '하베스터', coords: { x: 46.5, y: 63.0 } },
      { id: 'thermal', name: '온천', coords: { x: 26.5, y: 74.0 } },
      { id: 'staging', name: '집결지', coords: { x: 34.5, y: 58.0 } },
      { id: 'launch_site', name: '발사 기지', coords: { x: 49.0, y: 81.5 } },
      { id: 'dome', name: '돔', coords: { x: 67.5, y: 81.0 } },
      { id: 'stacks', name: '스택', coords: { x: 71.5, y: 67.0 } },
      { id: 'big_maude', name: '빅 모드', coords: { x: 77.5, y: 69.5 } },
      { id: 'geyser', name: '간헐천', coords: { x: 71.0, y: 52.5 } },
      { id: 'tree', name: '나무', coords: { x: 37.5, y: 78.5 } },
    ],
  },
};
