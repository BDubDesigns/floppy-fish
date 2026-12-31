import { describe, expect, it } from 'vitest';
import { assetUrl } from '../src/core/assetUrl';
import { OneEuroFilter } from '../src/core/oneEuro';

describe('assetUrl', () => {
  it('never starts at the top of the site, where the model was a 404', () => {
    expect(assetUrl('/models/x.task', '/')).toBe('./models/x.task');
    expect(assetUrl('models/x.task', './')).toBe('./models/x.task');
    expect(assetUrl('wasm', '/game')).toBe('/game/wasm');
  });
});

describe('OneEuroFilter', () => {
  const options = { minCutoffHz: 1, beta: 0.5, slopeCutoffHz: 1 };

  it('hides jitter and follows a real move', () => {
    const filter = new OneEuroFilter({ ...options, beta: 0.02 });
    let out = 0;
    for (let i = 0; i <= 60; i++) out = filter.filter(0.5 + (i % 2 ? 0.02 : -0.02), i / 30);
    expect(Math.abs(out - 0.5)).toBeLessThan(0.015);
    const quick = new OneEuroFilter(options);
    quick.filter(0, 0);
    for (let i = 1; i <= 30; i++) out = quick.filter(1, i / 30);
    expect(out).toBeGreaterThan(0.9);
  });

  it('starts from its first sample and ignores a repeated time', () => {
    const filter = new OneEuroFilter(options);
    expect(filter.filter(5, 1)).toBe(5);
    expect(filter.filter(9, 1)).toBe(5);
    filter.reset();
    expect(filter.filter(9, 2)).toBe(9);
  });
});
