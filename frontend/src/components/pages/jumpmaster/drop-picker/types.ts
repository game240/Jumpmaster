import type { POI } from '../../../../data/mapsData';
import type { Point } from '../../../../utils/geometry';

export type GameMode = 'pubs' | 'ranked';

export interface FlightPath {
  start: Point;
  end: Point;
}

export interface RotationInfo {
  pubs?: string;
  ranked?: string;
}

export type RotationStatus =
  | { state: 'loading' }
  | { state: 'live'; matched: boolean; activeMapName?: string }
  | { state: 'manual'; reason: 'missing_key' | 'error' | 'url' };

export interface EvaluatedPoi extends POI {
  isDesired: boolean;
  isReachable: boolean;
  isCandidate: boolean;
}
