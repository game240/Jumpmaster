import { describe, expect, it } from 'vitest';
import { pickRandomCandidate } from './dropRoll';

const POIS = [
  { id: 'skyhook', name: '스카이후크' },
  { id: 'countdown', name: '카운트다운' },
  { id: 'monument', name: '모뉴먼트' },
];

describe('pickRandomCandidate', () => {
  it('returns null when there are no candidates', () => {
    expect(pickRandomCandidate([], null)).toBeNull();
  });

  it('returns the only candidate even if it matches currentId', () => {
    expect(pickRandomCandidate([POIS[0]], 'skyhook')).toEqual(POIS[0]);
  });

  it('excludes currentId when multiple candidates exist', () => {
    expect(pickRandomCandidate(POIS, 'skyhook', () => 0)).toEqual(POIS[1]);
    expect(pickRandomCandidate(POIS, 'skyhook', () => 0.99)).toEqual(POIS[2]);
    expect(pickRandomCandidate(POIS.slice(0, 2), 'skyhook', () => 0)).toEqual(
      POIS[1]
    );
  });

  it('picks from all candidates when currentId is null', () => {
    expect(pickRandomCandidate(POIS, null, () => 0)).toEqual(POIS[0]);
    expect(pickRandomCandidate(POIS, null, () => 0.99)).toEqual(POIS[2]);
  });
});
