// Single source of truth: every number, item, timing and piece of feel tuning lives in src/data.
// Code reads these; it never repeats them.

import { bananas, fish, splash, swim, timing } from './fish';
import { jump } from './jump';
import { lanes } from './lanes';
import { logs } from './logs';
import { hearts, obstacles } from './obstacles';
import { camera, river } from './river';
import type { GameData, GameDataInput } from './schema';
import { tracking } from './tracking';
import { parseGameData } from './validate';
import { activity, wiggle } from './wiggle';
import { words } from './words';

export * from './schema';
export { GameDataError, parseGameData } from './validate';

export const rawGameData: GameDataInput = {
  river,
  camera,
  fish,
  splash,
  bananas,
  swim,
  lanes,
  obstacles,
  hearts,
  jump,
  tracking,
  wiggle,
  activity,
  words,
  timing,
  logs,
};

/** The validated game data. Throws a GameDataError if anything in src/data is wrong. */
export function loadGameData(): GameData {
  return parseGameData(rawGameData);
}
