import { describe, expect, it } from 'vitest';
import { newGame, step, type Controls, type GameState } from '../src/core/state';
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
    expect(play(newGame(), still, 10).distanceM).toBe(0);
  });

  it('speeds up to the top speed and no further', () => {
    const after = play(newGame(), swimming, 5);
    expect(after.speedMps).toBe(data.swim.maxSpeedMps);
    expect(play(newGame(), { swim: 7, lane: 0 }, 5).speedMps).toBe(data.swim.maxSpeedMps);
  });

  it('glides to a full stop when she stops', () => {
    const moving = play(newGame(), swimming, 5);
    const stopped = play(moving, still, 2);
    expect(stopped.speedMps).toBe(0);
    expect(play(stopped, still, 5).distanceM).toBe(stopped.distanceM);
  });

  it('clamps a long frame to the data step', () => {
    expect(step(newGame(), swimming, 5, data).elapsedS).toBe(data.timing.maxStepS);
  });
});

describe('changing lanes', () => {
  it('slides the fish over, even standing still', () => {
    const after = play(newGame(), { swim: 0, lane: 1 }, 1.5);
    expect(after.xM).toBeCloseTo(data.lanes.spacingM, 2);
    expect(after.distanceM).toBe(0);
    expect(play(after, { swim: 0, lane: -1 }, 1.5).xM).toBeCloseTo(-data.lanes.spacingM, 2);
  });
});
