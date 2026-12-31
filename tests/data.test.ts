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
});
