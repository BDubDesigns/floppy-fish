import type { GameData } from '../data';
import type { Lane } from './lanes';

export type ObstacleKind = GameData['obstacles']['course'][number];

/** The one thing in the way: what it is, where across the river, and how far up it. */
export interface Obstacle {
  kind: ObstacleKind;
  /** A rock's lane, and nothing for a log, which is in all of them. An animal's is the side lane at its own bank, and it may reach past it. */
  lane: Lane;
  atM: number;
}

/** Puts an obstacle in her lane; an animal, on her side (`turn` picks one if she's in the middle). */
export function placeObstacle(kind: ObstacleKind, lane: Lane, atM: number, turn: number): Obstacle {
  if (kind === 'log') return { kind, lane: 0, atM };
  if (kind === 'rock' || lane !== 0) return { kind, lane, atM };
  return { kind, lane: turn % 2 === 0 ? 1 : -1, atM };
}

/** The obstacle that comes once `passed` of them are behind her. */
export function nextObstacle(passed: number, lane: Lane, atM: number, data: GameData): Obstacle {
  const { course } = data.obstacles;
  const kind = course[passed % course.length] ?? 'rock';
  // The side changes with every round of the course.
  return placeObstacle(kind, lane, atM, Math.floor(passed / course.length));
}

/**
 * Where the fish's middle bonks: this near along the river, and between these places across it.
 * Both sizes count, with a bit off the fish's and the rock's so a near miss is a miss.
 */
export function bonkZone(
  { kind, lane }: Obstacle,
  data: GameData,
): { alongM: number; fromX: number; toX: number } {
  const { forgive, rock, log, animals } = data.obstacles;
  const { lengthM, heightM } = data.fish;
  if (kind === 'rock') {
    const x = lane * data.lanes.spacingM;
    const acrossM = (rock.radiusM + heightM / 2) * forgive;
    return {
      alongM: (rock.radiusM + lengthM / 2) * forgive,
      fromX: x - acrossM,
      toX: x + acrossM,
    };
  }
  const edgeM = data.river.widthM / 2;
  if (kind === 'log') {
    return { alongM: (log.radiusM + lengthM / 2) * forgive, fromX: -edgeM, toX: edgeM };
  }
  const { reachM, pawsM } = animals[kind];
  // From its bank to its paws, and nothing past them.
  const tipM = edgeM - reachM - (heightM / 2) * forgive;
  return {
    alongM: (pawsM + lengthM / 2) * forgive,
    fromX: lane > 0 ? tipM : -edgeM,
    toX: lane > 0 ? edgeM : -tipM,
  };
}
