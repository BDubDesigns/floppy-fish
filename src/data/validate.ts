import { gestureProblems } from '@qcfailed/kit/debug-menu/gesture';
import { z } from 'zod';
import { bonkReach } from '../core/state';
import { gameDataShape, type GameData } from './schema';

type Path = (string | number)[];

/**
 * Checks across data files that one field's schema can't: references point at things that exist,
 * and numbers that depend on each other agree.
 */
function checkConsistency(data: GameData, ctx: z.RefinementCtx): void {
  const issue = (path: Path, message: string): void => {
    ctx.addIssue({ code: 'custom', path, message });
  };
  // The camera sits behind the fish: any closer and the lens is inside its tail.
  if (data.camera.backM <= data.fish.lengthM) {
    issue(
      ['camera', 'backM'],
      `Camera ${data.camera.backM} m back is inside the fish (${data.fish.lengthM} m long)`,
    );
  }
  // The river is drawn past the camera, or its near end shows.
  if (data.river.behindM <= data.camera.backM) {
    issue(['river', 'behindM'], 'The river ends in front of the camera');
  }
  // The outer lanes, with the fish in them, stay between the banks.
  const outerM = data.lanes.spacingM + data.fish.heightM;
  if (outerM > data.river.widthM / 2) {
    issue(['lanes', 'spacingM'], `The side lanes reach ${outerM} m out, past the river's edge`);
  }
  if (data.wiggle.startPerS >= data.wiggle.fullPerS) {
    issue(['wiggle', 'fullPerS'], 'Flat out must take more wiggling than starting does');
  }
  const reach = bonkReach(data);
  if (reach.acrossM >= data.lanes.spacingM) {
    issue(['rock', 'radiusM'], 'The rock blocks the lane next to it, so there is no way past');
  }
  // A bonk has to throw the fish clear of the rock, or it would be stuck in it.
  const thrownM = data.rock.bounceMps ** 2 / (2 * data.swim.speedUpMps2);
  if (thrownM < reach.alongM) {
    issue(
      ['rock', 'bounceMps'],
      `A bonk throws the fish ${thrownM.toFixed(2)} m, still in the rock`,
    );
  }
  if (data.rock.behindM <= data.camera.backM) {
    issue(['rock', 'behindM'], 'The rock would vanish while the camera still sees it');
  }
  const ranges: [Path, number, number][] = [
    [['river', 'trees'], data.river.trees.minHeightM, data.river.trees.maxHeightM],
    [['river', 'pebbles'], data.river.pebbles.minSizeM, data.river.pebbles.maxSizeM],
    [['river', 'foam'], data.river.foam.minLengthM, data.river.foam.maxLengthM],
  ];
  for (const [path, min, max] of ranges) {
    if (min > max) issue(path, `Smallest (${min}) is bigger than biggest (${max})`);
  }
  // The grown-ups' menu: a corner pattern a child won't hit by accident.
  for (const problem of gestureProblems(data.logs.gesture)) issue(['logs', 'gesture'], problem);
}

const gameDataSchema = gameDataShape.superRefine(checkConsistency);

export class GameDataError extends Error {
  override name = 'GameDataError';
}

/** Validates raw game data. Bad data throws with every problem listed, so it fails loudly at startup. */
export function parseGameData(raw: unknown): GameData {
  const result = gameDataSchema.safeParse(raw);
  if (!result.success) {
    throw new GameDataError(`Game data is invalid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
