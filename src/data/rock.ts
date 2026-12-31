import type { GameDataInput } from './schema';

/** The rock. There's one at a time; swim past it and it turns up again, in the lane she's in. */
export const rock = {
  radiusM: 0.85,
  firstLane: 0,
  firstAheadM: 26,
  nextAheadM: 34,
  behindM: 5,
  appearM: 32,
  growM: 7,
  forgive: 0.8,
  bounceMps: 5,
  colour: 0x8d8a86,
  seed: 'rock',
} satisfies GameDataInput['rock'];

/** Bonks cost a heart. */
export const hearts = {
  count: 3,
  safeS: 2,
  blinksPerS: 2.5,
  // What happens at zero is still an open question for Brandon. Until he decides, the gentlest
  // version: she washes back a little way and gets all her hearts back.
  washS: 2.5,
  washMps: 2.5,
} satisfies GameDataInput['hearts'];
