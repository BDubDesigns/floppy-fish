// Single source of truth: every number, item, timing and piece of feel tuning lives in src/data.
// Code reads these; it never repeats them.

import { fish, swim, timing } from './fish';
import { logs } from './logs';
import { camera, river } from './river';
import type { GameData, GameDataInput } from './schema';
import { parseGameData } from './validate';

export * from './schema';
export { GameDataError, parseGameData } from './validate';

export const rawGameData: GameDataInput = { river, camera, fish, swim, timing, logs };

/** The validated game data. Throws a GameDataError if anything in src/data is wrong. */
export function loadGameData(): GameData {
  return parseGameData(rawGameData);
}
