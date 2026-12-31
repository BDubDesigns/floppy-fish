import { gestureProblems } from '@qcfailed/kit/debug-menu/gesture';
import { z } from 'zod';
import { bonkZone, placeObstacle } from '../core/obstacles';
import { gameDataShape, type GameData } from './schema';

type Path = (string | number)[];

const LANES = [-1, 0, 1] as const;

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
  for (const meter of ['wiggle', 'activity'] as const) {
    const { start, full, wild, wildest } = data[meter].pace;
    if (!(start < full && full <= wild && wild < wildest)) {
      issue(
        [meter, 'pace'],
        'Start, full, wild and wildest must each take more moving than the last',
      );
    }
  }
  if (data.swim.wildSpeedMps < data.swim.maxSpeedMps) {
    issue(['swim', 'wildSpeedMps'], 'Going bananas would slow the fish down');
  }
  if (data.activity.light.noise >= data.activity.light.clear) {
    issue(['activity', 'light'], 'A clear change must be bigger than the noise');
  }
  if (data.activity.gapS >= data.activity.staleS) {
    issue(['activity', 'staleS'], 'Pictures would be too old before they could be compared');
  }
  const { obstacles, swim } = data;
  // A bonk has to throw the fish clear of what it hit, or it would be stuck in it.
  const thrownM = obstacles.bounceMps ** 2 / (2 * swim.speedUpMps2);
  for (const kind of new Set(obstacles.course)) {
    const path =
      kind === 'rock' || kind === 'log' ? ['obstacles', kind] : ['obstacles', 'animals', kind];
    for (const lane of LANES) {
      const obstacle = placeObstacle(kind, lane, 0, 0);
      const { alongM, fromX, toX } = bonkZone(obstacle, data);
      const blocks = LANES.filter((l) => {
        const x = l * data.lanes.spacingM;
        return x > fromX && x < toX;
      });
      // A log is for jumping; anything else leaves a lane to step into.
      if (kind !== 'log' && blocks.length === LANES.length)
        issue(path, `The ${kind} blocks every lane: no way past`);
      if (kind === 'rock' ? blocks.length !== 1 : blocks.length === 0) {
        issue(path, `The ${kind} blocks ${blocks.length} lanes`);
      }
      if (thrownM < alongM) {
        issue(
          ['obstacles', 'bounceMps'],
          `A bonk throws the fish ${thrownM.toFixed(2)} m, still in the ${kind}`,
        );
      }
    }
  }
  const { jump } = data;
  if (jump.spot.landTorsos >= jump.spot.riseTorsos) {
    issue(['jump', 'spot', 'landTorsos'], 'She must come down further than a jump goes up');
  }
  if (jump.spot.learnS >= jump.spot.windowS) {
    issue(['jump', 'spot', 'learnS'], 'It would never have watched her for long enough');
  }
  const logReachM = bonkZone(placeObstacle('log', 0, 0, 0), data).alongM;
  // After a bonk she can jump from where the fish ends up.
  if (jump.reachM < logReachM + thrownM) {
    issue(['jump', 'reachM'], 'A jump right after a bonk would not get over the log');
  }
  if (jump.highM <= obstacles.log.radiusM * 2) {
    issue(['jump', 'highM'], 'The fish would jump through the log');
  }
  if (obstacles.behindM <= data.camera.backM) {
    issue(['obstacles', 'behindM'], 'Obstacles would vanish while the camera still sees them');
  }
  // What she sees is what she bumps into: the paws are all the way out before she's there.
  if (obstacles.stretched.byM < data.fish.lengthM * 2) {
    issue(
      ['obstacles', 'stretched', 'byM'],
      'The paws would still be coming out as she gets there',
    );
  }
  if (obstacles.stretched.fromM <= obstacles.stretched.byM) {
    issue(['obstacles', 'stretched'], 'Animals must start reaching before they are done');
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
