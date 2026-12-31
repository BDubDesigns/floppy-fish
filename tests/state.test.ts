import { describe, expect, it } from 'vitest';
import { bonkReach, newGame, step, type Controls, type GameState } from '../src/core/state';
import { loadGameData } from '../src/data';

const data = loadGameData();
const still: Controls = { swim: 0, lane: 0 };
const swimming: Controls = { swim: 1, lane: 0 };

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
    expect(play(newGame(data), { swim: 7, lane: 0 }, 5).speedMps).toBe(data.swim.maxSpeedMps);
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

describe('changing lanes', () => {
  it('slides the fish over, even standing still', () => {
    const after = play(newGame(data), { swim: 0, lane: 1 }, 1.5);
    expect(after.xM).toBeCloseTo(data.lanes.spacingM, 2);
    expect(after.distanceM).toBe(0);
    expect(play(after, { swim: 0, lane: -1 }, 1.5).xM).toBeCloseTo(-data.lanes.spacingM, 2);
  });
});

describe('the rock', () => {
  const { alongM } = bonkReach(data);
  /** Right in front of the first rock, in its lane. */
  const facingRock = (): GameState => {
    const game = newGame(data);
    return { ...game, distanceM: game.rock.atM - alongM - 0.5 };
  };

  it('costs one heart and throws the fish back clear of it', () => {
    const start = facingRock();
    const after = play(start, swimming, 0.9);
    expect(after.hearts).toBe(data.hearts.count - 1);
    const later = play(after, still, 1);
    expect(later.rock.atM - later.distanceM).toBeGreaterThan(alongM);
    expect(later.speedMps).toBe(0);
  });

  it('is solid, but takes no second heart while the fish blinks', () => {
    let now = facingRock();
    let bonks = 0;
    for (let i = 0; i < 60 * 2.5; i++) {
      const after = step(now, swimming, 1 / 60, data);
      if (after.speedMps < 0 && now.speedMps >= 0) bonks++;
      now = after;
      expect(now.distanceM).toBeLessThan(now.rock.atM);
    }
    expect(bonks).toBeGreaterThan(1);
    expect(now.hearts).toBe(data.hearts.count - 1);
  });

  it('never touches a fish that waits in front of it', () => {
    expect(play(facingRock(), still, 60).hearts).toBe(data.hearts.count);
  });

  it('is passed in the next lane, and turns up again in the lane she is in', () => {
    const past = play(facingRock(), { swim: 1, lane: 1 }, 4);
    expect(past.hearts).toBe(data.hearts.count);
    expect(past.rocksPassed).toBe(1);
    expect(past.rock.lane).toBe(1);
    expect(past.rock.atM).toBeGreaterThan(past.distanceM);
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
