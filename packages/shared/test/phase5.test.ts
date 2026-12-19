import { describe, expect, it } from 'vitest';
import * as v from 'valibot';
import { mergeSleepSamples } from '../src/index.ts';
import { ImportSplitInput } from '../src/schemas/index.ts';

describe('mergeSleepSamples', () => {
  it('joins stage segments into one night and drops awake parts and naps', () => {
    const nights = mergeSleepSamples([
      { start: '2026-12-14T17:30:00Z', end: '2026-12-14T19:00:00Z', state: 'light' },
      { start: '2026-12-14T19:00:00Z', end: '2026-12-14T20:30:00Z', state: 'deep' },
      { start: '2026-12-14T20:30:00Z', end: '2026-12-14T20:50:00Z', state: 'awake' },
      { start: '2026-12-14T20:50:00Z', end: '2026-12-15T01:00:00Z', state: 'rem' },
      { start: '2026-12-15T08:00:00Z', end: '2026-12-15T08:40:00Z', state: 'asleep' }, // nap
    ]);
    expect(nights).toEqual([
      { start: '2026-12-14T17:30:00.000Z', end: '2026-12-15T01:00:00.000Z' },
    ]);
  });

  it('keeps separate nights apart', () => {
    const n = mergeSleepSamples([
      { start: '2026-12-15T17:00:00Z', end: '2026-12-16T00:30:00Z' },
      { start: '2026-12-14T17:00:00Z', end: '2026-12-15T00:30:00Z' },
    ]);
    expect(n.map((x) => x.end.slice(0, 10))).toEqual(['2026-12-15', '2026-12-16']);
  });
});

describe('ImportSplitInput', () => {
  it('upper-cases the code and refuses confusable characters', () => {
    const gymId = '00000000-0000-4000-8000-000000000001';
    expect(v.parse(ImportSplitInput, { code: ' abc234 ', gymId }).code).toBe('ABC234');
    expect(v.safeParse(ImportSplitInput, { code: 'ABCD10', gymId }).success).toBe(false);
  });
});
