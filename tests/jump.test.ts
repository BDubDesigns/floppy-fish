import { describe, expect, it } from 'vitest';
import { readBody } from '../src/core/body';
import { JumpSpotter } from '../src/core/jump';
import { loadGameData } from '../src/data';
import { personFrame, type Stance } from './helpers/person';

const data = loadGameData();
const TORSO = 0.2;

/** How many jumps it spots in `seconds` of a pretend player. */
function count(seconds: number, stance: (tS: number) => Partial<Stance>, perS = 30): number {
  const spotter = new JumpSpotter(data.jump.spot);
  let jumps = 0;
  for (let i = 1; i <= seconds * perS; i++) {
    const tS = i / perS;
    // The tracker's tremble, too.
    const up = 0.02 * TORSO * Math.sin(tS * 977);
    const pose = { hipsX: 0.9, torso: TORSO, ...stance(tS) };
    const body = readBody(
      personFrame(tS, { ...pose, up: (pose.up ?? 0) + up }),
      data.tracking.seen,
    );
    if (body && spotter.update(body, TORSO)) jumps++;
  }
  return jumps;
}

/** Off the floor every `everyS`, from 2 s on, up to `torsos` high. */
const jumps =
  (torsos: number, everyS: number, airS = 0.4) =>
  (tS: number): Partial<Stance> => {
    const share = tS < 2 ? 0 : ((tS - 2) % everyS) / airS;
    return { up: share < 1 ? 4 * share * (1 - share) * torsos * TORSO : 0 };
  };

describe('spotting a jump', () => {
  it.each([0.35, 0.5, 0.9])('counts each jump of %f torsos once', (torsos) => {
    expect(count(9.9, jumps(torsos, 2))).toBe(4);
  });

  it('works at the pace of a slow laptop, too', () => {
    expect(count(9.9, jumps(0.5, 2), 10)).toBe(4);
  });

  it('counts jumps close together', () => {
    expect(count(6.9, jumps(0.5, 1))).toBe(5);
  });

  it.each([
    // About as deep as anyone gets at each pace without leaving the floor.
    [0.17, 3],
    [0.39, 2],
    [0.55, 1.5],
  ])('is not fooled by bouncing at the knees, %f torsos deep, %f a second', (torsos, perS) => {
    // Down from standing, and up onto her toes at the top.
    const bounce = (tS: number) => {
      const down = tS < 2 ? 0 : (1 - Math.cos((tS - 2) * perS * Math.PI * 2)) / 2;
      return { up: (0.12 - down * (torsos + 0.12)) * TORSO * (tS < 2 ? 0 : 1) };
    };
    expect(count(10, bounce)).toBe(0);
  });

  it('is not fooled by standing up from a crouch, or by going up on her toes', () => {
    expect(count(6, (tS) => ({ up: tS > 2 && tS < 3 ? -0.8 * TORSO : 0 }))).toBe(0);
    expect(count(6, (tS) => ({ up: tS > 2 ? 0.15 * TORSO : 0 }))).toBe(0);
  });

  it('is not fooled by waving arms, a wiggle or a step sideways', () => {
    expect(count(6, (tS) => ({ handsUp: TORSO * Math.sin(tS * 12) }))).toBe(0);
    expect(count(6, (tS) => ({ hipsX: 0.9 + 0.3 * TORSO * Math.sin(tS * 12) }))).toBe(0);
    expect(
      count(6, (tS) => ({ hipsX: 0.9 + 1.4 * TORSO * Math.min(1, Math.max(0, tS - 2)) })),
    ).toBe(0);
  });
});
