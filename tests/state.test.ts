import { describe, expect, it } from 'vitest';
import type { Lane } from '../src/core/lanes';
import { bonkZone, nextObstacle, placeObstacle } from '../src/core/obstacles';
import { newGame, step, type Controls, type GameState } from '../src/core/state';
import { loadGameData } from '../src/data';

const data = loadGameData();
const still: Controls = { swim: 0, wild: 0, lane: 0 };
const swimming: Controls = { swim: 1, wild: 0, lane: 0 };

/** Plays `seconds` at 60 frames a second with the same controls. */
function play(state: GameState, controls: Controls, seconds: number): GameState {
  let now = state;
  for (let i = 0; i < Math.round(seconds * 60); i++) now = step(now, controls, 1 / 60, data);
  return now;
}

describe('swimming', () => {
  it('goes nowhere while she holds still', () => {
    expect(play(newGame(data), still, 10).distanceM).toBe(0);
  });

  it('speeds up to the top speed and no further', () => {
    const after = play(newGame(data), swimming, 5);
    expect(after.speedMps).toBe(data.swim.maxSpeedMps);
    expect(play(newGame(data), { swim: 7, wild: 0, lane: 0 }, 5).speedMps).toBe(
      data.swim.maxSpeedMps,
    );
  });

  it('glides to a full stop when she stops', () => {
    const moving = play(newGame(data), swimming, 5);
    const stopped = play(moving, still, 2);
    expect(stopped.speedMps).toBe(0);
    expect(play(stopped, still, 5).distanceM).toBe(stopped.distanceM);
  });

  it('clamps a long frame to the data step', () => {
    expect(step(newGame(data), swimming, 5, data).elapsedS).toBe(data.timing.maxStepS);
  });
});

describe('going bananas', () => {
  const bananas: Controls = { swim: 1, wild: 1, lane: 0 };

  it('goes faster while it lasts, then calms down', () => {
    const wild = play(newGame(data), bananas, 3);
    expect(wild.wild).toBe(1);
    expect(wild.speedMps).toBe(data.swim.wildSpeedMps);
    const calm = play(wild, swimming, data.swim.wildDownS + 0.5);
    expect(calm.wild).toBe(0);
    expect(calm.speedMps).toBe(data.swim.maxSpeedMps);
  });

  it('is over at a bonk', () => {
    let now = newGame(data);
    while (now.hearts === data.hearts.count) now = step(now, bananas, 1 / 60, data);
    expect(now.wild).toBe(0);
    expect(now.speedMps).toBeLessThan(0);
  });
});

describe('changing lanes', () => {
  it('slides the fish over, even standing still', () => {
    const after = play(newGame(data), { swim: 0, wild: 0, lane: 1 }, 1.5);
    expect(after.xM).toBeCloseTo(data.lanes.spacingM, 2);
    expect(after.distanceM).toBe(0);
    expect(play(after, { swim: 0, wild: 0, lane: -1 }, 1.5).xM).toBeCloseTo(
      -data.lanes.spacingM,
      2,
    );
  });
});

describe('the rock', () => {
  const { alongM } = bonkZone(newGame(data).obstacle, data);
  /** Right in front of the first rock, in its lane. */
  const facingRock = (): GameState => {
    const game = newGame(data);
    return { ...game, distanceM: game.obstacle.atM - alongM - 0.5 };
  };

  it('costs one heart and throws the fish back clear of it', () => {
    const start = facingRock();
    const after = play(start, swimming, 0.9);
    expect(after.hearts).toBe(data.hearts.count - 1);
    const later = play(after, still, 1);
    expect(later.obstacle.atM - later.distanceM).toBeGreaterThan(alongM);
    expect(later.speedMps).toBe(0);
  });

  it('is solid, but takes no second heart while the fish blinks', () => {
    let now = facingRock();
    let bonks = 0;
    for (let i = 0; i < 60 * 2.5; i++) {
      const after = step(now, swimming, 1 / 60, data);
      if (after.speedMps < 0 && now.speedMps >= 0) bonks++;
      now = after;
      expect(now.distanceM).toBeLessThan(now.obstacle.atM);
    }
    expect(bonks).toBeGreaterThan(1);
    expect(now.hearts).toBe(data.hearts.count - 1);
  });

  it('never touches a fish that waits in front of it', () => {
    expect(play(facingRock(), still, 60).hearts).toBe(data.hearts.count);
  });

  it('is passed in the next lane, and the next obstacle comes on her side', () => {
    const past = play(facingRock(), { swim: 1, wild: 0, lane: 1 }, 4);
    expect(past.hearts).toBe(data.hearts.count);
    expect(past.passed).toBe(1);
    expect(past.obstacle.kind).toBe(data.obstacles.course[1]);
    expect(past.obstacle.lane).toBe(1);
    expect(past.obstacle.atM).toBeGreaterThan(past.distanceM);
  });

  it('washes her back with full hearts when they run out', () => {
    const last: GameState = { ...facingRock(), hearts: 1 };
    const out = play(last, swimming, 0.9);
    expect(out.hearts).toBe(0);
    // Even if she keeps wiggling.
    const back = play(out, swimming, data.hearts.washS);
    expect(back.hearts).toBe(data.hearts.count);
    expect(back.distanceM).toBeLessThan(last.distanceM);
  });
});

describe.each([
  { kind: 'bobcat', free: [0, -1] },
  { kind: 'bear', free: [-1] },
] as const)('the $kind', ({ kind, free }) => {
  /** Swims at it for a while from just in front, in one lane, with it on the right or left bank. */
  const meet = (lane: Lane, bank: 1 | -1, controls: Partial<Controls>): GameState => {
    const obstacle = placeObstacle(kind, bank, 100, 0);
    const distanceM = 100 - bonkZone(obstacle, data).alongM - 0.5;
    const xM = lane * data.lanes.spacingM;
    const start = { ...newGame(data), obstacle, distanceM, lane, xM };
    return play(start, { swim: 1, wild: 0, lane, ...controls }, 0.9);
  };

  it.each([1, -1] as const)('blocks only the lanes it reaches from bank %i', (bank) => {
    for (const lane of [-1, 0, 1] as const) {
      const isFree = (free as readonly number[]).includes(lane * bank);
      const hearts = data.hearts.count - (isFree ? 0 : 1);
      expect(meet(lane, bank, {}).hearts, `lane ${lane}`).toBe(hearts);
    }
  });

  it('never touches a fish that waits in front of it', () => {
    const after = play(meet(1, 1, { swim: 0 }), { swim: 0, wild: 0, lane: 1 }, 60);
    expect(after.hearts).toBe(data.hearts.count);
    expect(after.obstacle.atM).toBe(100);
  });
});

describe('the course', () => {
  it('brings each obstacle in turn, over and over, on the bank she is nearest', () => {
    const { course } = data.obstacles;
    for (let passed = 0; passed < course.length * 2; passed++) {
      for (const lane of [-1, 1] as const) {
        const next = nextObstacle(passed, lane, 50, data);
        expect(next).toEqual({ kind: course[passed % course.length], lane, atM: 50 });
      }
    }
  });

  it('brings animals from either bank when she is in the middle', () => {
    const { course } = data.obstacles;
    const at = course.indexOf('bobcat');
    const lanes = [0, 1].map((round) => nextObstacle(at + round * course.length, 0, 50, data).lane);
    expect(lanes.sort()).toEqual([-1, 1]);
  });
});
