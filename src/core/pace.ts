import type { GameData } from '../data';

/** What her moving does to the fish. */
export interface Effort {
  /** How hard it swims: 0 is still, 1 is flat out. */
  swim: number;
  /** How bananas it goes: 0 is not at all. */
  wild: number;
}

export const STILL: Effort = { swim: 0, wild: 0 };

const share = (value: number, from: number, to: number): number =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));

/** Turns how much she's moving into what the fish does. The least that counts swims `gentlest`. */
export function effortFor(
  moving: number,
  pace: GameData['wiggle']['pace'],
  gentlest: number,
): Effort {
  if (moving < pace.start) return STILL;
  return {
    swim: gentlest + (1 - gentlest) * share(moving, pace.start, pace.full),
    wild: share(moving, pace.wild, pace.wildest),
  };
}

/** Whichever says more: however she moves is good. */
export function most(a: Effort, b: Effort): Effort {
  return { swim: Math.max(a.swim, b.swim), wild: Math.max(a.wild, b.wild) };
}
