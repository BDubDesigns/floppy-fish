import type { GameDataInput } from './schema';

/**
 * What counts as a wiggle, and how hard it swims. Lengths are in torsos, so they fit her size. The
 * numbers are guesses until Lara tries them: press T while she wiggles to see `wiggle`, the number
 * that `startPerS` and `fullPerS` are compared with.
 */
export const wiggle = {
  windowS: 0.9,
  slackTorsos: 0.035,
  parts: { hips: 1, shoulders: 1, arms: 0.5 },
  startPerS: 0.2,
  fullPerS: 1,
  gentlest: 0.4,
  stillS: 0.4,
} satisfies GameDataInput['wiggle'];
