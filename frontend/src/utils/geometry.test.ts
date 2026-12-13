import { describe, expect, it } from 'vitest';
import { getDistanceToFlightPath } from './geometry';

describe('getDistanceToFlightPath', () => {
  it('returns perpendicular distance when projection falls inside the segment', () => {
    const dist = getDistanceToFlightPath(
      { x: 50, y: 30 },
      { x: 20, y: 50 },
      { x: 80, y: 50 }
    );
    expect(dist).toBeCloseTo(20, 6);
  });

  it('clamps to segment start point when projection precedes start', () => {
    const dist = getDistanceToFlightPath(
      { x: 10, y: 50 },
      { x: 20, y: 50 },
      { x: 80, y: 50 }
    );
    expect(dist).toBeCloseTo(10, 6);
  });

  it('clamps to segment end point when projection exceeds end', () => {
    const dist = getDistanceToFlightPath(
      { x: 85, y: 54 },
      { x: 20, y: 50 },
      { x: 80, y: 50 }
    );
    // dx = 5, dy = 4 -> sqrt(41)
    expect(dist).toBeCloseTo(Math.hypot(5, 4), 6);
  });

  it('handles zero-length flight path (single click point)', () => {
    const dist = getDistanceToFlightPath(
      { x: 53, y: 54 },
      { x: 50, y: 50 },
      { x: 50, y: 50 }
    );
    expect(dist).toBeCloseTo(5, 6);
  });

  it('calculates distance accurately for diagonal segments', () => {
    // Segment from (0, 0) to (100, 100), point at (0, 10) -> perpendicular distance 10 / sqrt(2)
    const dist = getDistanceToFlightPath(
      { x: 0, y: 10 },
      { x: 0, y: 0 },
      { x: 100, y: 100 }
    );
    expect(dist).toBeCloseTo(10 / Math.SQRT2, 6);
  });
});
