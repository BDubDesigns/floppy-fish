import type { GameData } from '../data';
import type { Body } from './body';
import { OneEuroFilter } from './oneEuro';

/** Left, middle and right, as she faces the screen. */
export type Lane = -1 | 0 | 1;

export const LANES: readonly Lane[] = [-1, 0, 1];

/** The lane next door, or the same one at the edge. */
export function nextLane(lane: Lane, by: -1 | 1): Lane {
  return LANES[LANES.indexOf(lane) + by] ?? lane;
}

/** What the lane finder wants from her, or 'ready' once she has a middle spot. */
export type SpotStatus = 'looking' | 'back' | 'left' | 'right' | 'settling' | 'ready';

/** Her spots, in picture heights across the mirrored picture: for drawing them. */
export interface Spots {
  aspect: number;
  /** Where she is, smoothed. */
  x: number;
  /** Her middle spot, or where it would be if she stayed here. */
  middleX: number;
  /** From one spot to the next. */
  stepX: number;
}

/**
 * Turns where she stands into a lane. Her middle spot is where she first stands still with room on
 * both sides; the side spots are a step away, measured in her own torsos. A lane is sticky: she has
 * to go well past halfway to switch, so wiggling on the spot doesn't.
 */
export class LaneFinder {
  readonly #tracking: GameData['tracking'];
  readonly #lanes: GameData['lanes'];
  readonly #x: OneEuroFilter;
  #torso: number | null = null;
  #lastSeenS: number | null = null;
  #middleX: number | null = null;
  #still: { x: number; sinceS: number } | null = null;
  #lane: Lane = 0;
  #status: SpotStatus = 'looking';
  #spots: Spots | null = null;

  constructor(data: Pick<GameData, 'tracking' | 'lanes'>) {
    this.#tracking = data.tracking;
    this.#lanes = data.lanes;
    this.#x = new OneEuroFilter(data.tracking.smoothing);
  }

  get lane(): Lane {
    return this.#lane;
  }

  get status(): SpotStatus {
    return this.#status;
  }

  /** Null until she's been seen. */
  get spots(): Spots | null {
    return this.#spots;
  }

  /** Her torso's length in picture heights, settled. */
  get torso(): number | null {
    return this.#torso;
  }

  /** Forgets her middle spot: the next place she stands still is the new one. */
  forget(): void {
    this.#middleX = null;
    this.#still = null;
    this.#torso = null;
    this.#lane = 0;
    this.#spots = null;
    this.#x.reset();
  }

  /** Feed it every new look at the picture; `body` is null when she isn't clearly in it. */
  update(body: Body | null, tS: number): void {
    const { seen, start } = this.#tracking;
    if (!body) {
      const goneS = this.#lastSeenS === null ? Infinity : tS - this.#lastSeenS;
      // One missed look is nothing. Longer and the fish waits, in its lane.
      if (goneS * 1000 <= seen.graceMs) return;
      this.#status = 'looking';
      this.#still = null;
      if (goneS > start.forgetAfterS) this.forget();
      return;
    }
    const gapS = this.#lastSeenS === null ? 0 : tS - this.#lastSeenS;
    this.#lastSeenS = tS;
    this.#torso =
      this.#torso === null
        ? body.torso
        : this.#torso +
          (body.torso - this.#torso) * (1 - Math.exp(-gapS / this.#tracking.torsoSettleS));
    // Hips and shoulders swing opposite ways in a wiggle, so their middle moves least.
    const x = this.#x.filter((body.hipsX + body.shouldersX) / 2, tS);
    const stepX = this.#torso * this.#lanes.stepTorsos;

    if (this.#middleX === null) {
      this.#status = this.#settle(x, stepX, body.aspect, tS);
    } else {
      this.#status = 'ready';
      const spots = (x - this.#middleX) / stepX;
      while (spots - this.#lane > this.#lanes.switchAt && this.#lane < 1) {
        this.#lane = nextLane(this.#lane, 1);
      }
      while (this.#lane - spots > this.#lanes.switchAt && this.#lane > -1) {
        this.#lane = nextLane(this.#lane, -1);
      }
    }
    this.#spots = { aspect: body.aspect, x, middleX: this.#middleX ?? x, stepX };
  }

  /** Looks for her middle spot, and says what's in the way of it. */
  #settle(x: number, stepX: number, aspect: number, tS: number): SpotStatus {
    const torso = stepX / this.#lanes.stepTorsos;
    const { stillS, stillTorsos, edgeTorsos } = this.#tracking.start;
    const roomX = stepX + edgeTorsos * torso;
    if (aspect < 2 * roomX) return this.#unsettled('back');
    if (x < roomX) return this.#unsettled('right');
    if (x > aspect - roomX) return this.#unsettled('left');
    if (!this.#still || Math.abs(x - this.#still.x) > stillTorsos * torso) {
      this.#still = { x, sinceS: tS };
    }
    if (tS - this.#still.sinceS < stillS) return 'settling';
    this.#middleX = x;
    this.#still = null;
    this.#lane = 0;
    return 'ready';
  }

  #unsettled(status: SpotStatus): SpotStatus {
    this.#still = null;
    return status;
  }
}
