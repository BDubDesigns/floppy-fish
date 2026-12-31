import { describe, expect, it } from 'vitest';
import { GameDataError, loadGameData, parseGameData, rawGameData } from '../src/data';

describe('game data', () => {
  it('is valid as shipped', () => {
    expect(() => loadGameData()).not.toThrow();
  });

  it('fails loudly on a bad field', () => {
    const bad = { ...rawGameData, swim: { ...rawGameData.swim, maxSpeedMps: -1 } };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
    expect(() => parseGameData(bad)).toThrow(/swim\.maxSpeedMps/);
  });

  it('fails loudly on a missing area', () => {
    const bad = { river: rawGameData.river, fish: rawGameData.fish };
    expect(() => parseGameData(bad)).toThrow(GameDataError);
  });

  it('fails loudly when numbers disagree across files', () => {
    const bad = { ...rawGameData, camera: { ...rawGameData.camera, backM: 0.5 } };
    expect(() => parseGameData(bad)).toThrow(/inside the fish/);
  });

  it('refuses an obstacle that no lane gets past, or a bonk that leaves the fish in it', () => {
    const { obstacles } = rawGameData;
    const wide = {
      ...rawGameData,
      obstacles: { ...obstacles, rock: { ...obstacles.rock, radiusM: 4 } },
    };
    expect(() => parseGameData(wide)).toThrow(/no way past/);
    const bear = { ...obstacles.animals.bear, reachM: 8 };
    const long = {
      ...rawGameData,
      obstacles: { ...obstacles, animals: { ...obstacles.animals, bear } },
    };
    expect(() => parseGameData(long)).toThrow(/bear blocks every lane/);
    const weak = { ...rawGameData, obstacles: { ...obstacles, bounceMps: 1 } };
    expect(() => parseGameData(weak)).toThrow(/still in the rock/);
  });

  it('refuses paces out of order', () => {
    const { wiggle } = rawGameData;
    const bad = { ...rawGameData, wiggle: { ...wiggle, pace: { ...wiggle.pace, wild: 0.5 } } };
    expect(() => parseGameData(bad)).toThrow(/more moving than the last/);
  });
});
