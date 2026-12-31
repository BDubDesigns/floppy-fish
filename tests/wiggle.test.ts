import { describe, expect, it } from 'vitest';
import { readBody } from '../src/core/body';
import { WiggleMeter } from '../src/core/wiggle';
import { loadGameData } from '../src/data';
import { personFrame, type Stance } from './helpers/person';

const data = loadGameData();
const TORSO = 0.2;

/** Feeds the meter a pretend player and returns how hard she swam at every look. */
function watch(
  seconds: number,
  stance: (tS: number) => Stance,
  { perS = 30, meter = new WiggleMeter(data.wiggle), from = 0 } = {},
): number[] {
  const swims: number[] = [];
  for (let i = 1; i <= seconds * perS; i++) {
    const tS = from + i / perS;
    const body = readBody(
      personFrame(tS, { torso: TORSO, ...stance(tS - from) }),
      data.tracking.seen,
    );
    if (body) meter.update(body, TORSO);
    swims.push(meter.effort(tS).swim);
  }
  return swims;
}

/** Hips swinging `torsos` each way, shoulders a bit the other way. */
const wiggle =
  (torsos: number, perS: number) =>
  (tS: number): Stance => {
    const sway = Math.sin(tS * perS * Math.PI * 2) * torsos * TORSO;
    return { hipsX: 0.9 + sway, shouldersX: 0.9 - sway * 0.3 };
  };

/** The tracker's tremble: a new small error every look. */
const tremble = (tS: number) => 0.02 * TORSO * Math.sin(tS * 977);

describe('wiggling', () => {
  it('does nothing while she stands still, trembling tracker and all', () => {
    const swims = watch(10, (tS) => ({ hipsX: 0.9 + tremble(tS), shouldersX: 0.9 - tremble(tS) }));
    expect(Math.max(...swims)).toBe(0);
  });

  it.each([
    [0.1, 1.5],
    [0.2, 1],
    [0.3, 2],
  ])('keeps swimming through a wiggle of %f torsos, %f a second', (torsos, perS) => {
    const swims = watch(6, wiggle(torsos, perS));
    // Once it's going, turning round at the end of each swing never stops it.
    expect(Math.min(...swims.slice(45))).toBeGreaterThan(0);
  });

  it('works at the pace of a slow laptop, too', () => {
    expect(Math.min(...watch(6, wiggle(0.2, 1.5), { perS: 9 }).slice(14))).toBeGreaterThan(0);
  });

  it('swims harder for a bigger wiggle', () => {
    const steady = (torsos: number) => watch(4, wiggle(torsos, 1.5)).at(-1) ?? 0;
    expect(steady(0.3)).toBeGreaterThan(steady(0.1));
    expect(steady(0.5)).toBe(1);
  });

  it('starts within a second and stops within half of one', () => {
    const meter = new WiggleMeter(data.wiggle);
    const swims = watch(3, wiggle(0.2, 1.5), { meter });
    expect(swims.findIndex((swim) => swim > 0)).toBeLessThan(30);
    const { hipsX, shouldersX = hipsX } = wiggle(0.2, 1.5)(3);
    const after = watch(2, () => ({ hipsX, shouldersX }), { meter, from: 3 });
    expect(Math.max(...after.slice(15))).toBe(0);
  });

  it('does not count a step to the next lane', () => {
    const step = data.lanes.stepTorsos * TORSO;
    const swims = watch(3, (tS) => {
      const x = 0.9 + step * Math.min(1, Math.max(0, tS - 1) / 0.6);
      return { hipsX: x + tremble(tS), shouldersX: x };
    });
    expect(Math.max(...swims)).toBe(0);
  });

  it('counts flapping arms', () => {
    const swims = watch(3, (tS) => ({
      hipsX: 0.9,
      handsUp: 0.8 * TORSO * Math.sin(tS * Math.PI * 4),
    }));
    expect(swims.at(-1)).toBeGreaterThan(0);
  });
});
