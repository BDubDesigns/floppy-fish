import type { GameDataInput } from './schema';

/**
 * What counts as a wiggle, and how hard it swims. Lengths are in torsos, so they fit her size. The
 * numbers are guesses until Lara tries them: press T while she wiggles to see `wiggle`, the number
 * that `pace` is about.
 */
export const wiggle = {
  windowS: 0.9,
  slackTorsos: 0.035,
  parts: { hips: 1, shoulders: 1, arms: 0.5 },
  pace: { start: 0.28, full: 1, wild: 1.2, wildest: 2 },
  gentlest: 0.4,
  stillS: 0.4,
} satisfies GameDataInput['wiggle'];

/**
 * The second way to see her move: how much of the picture inside her outline changes. It catches
 * what the skeleton's hips, shoulders and arms miss. Whichever of the two says more wins. T shows it
 * as `moving`.
 */
export const activity = {
  crop: {
    wideTorsos: 3.2,
    upTorsos: 1.6,
    downTorsos: 2.4,
    columns: 32,
    rows: 40,
    leashTorsos: { across: 0.08, up: 0.3 },
  },
  outline: { limbTorsos: 0.18, headTorsos: 0.45, minVisibility: 0.4 },
  light: { noise: 14, clear: 45 },
  gapS: 0.09,
  staleS: 0.3,
  settleS: 0.15,
  waitS: 0.12,
  travel: { torsos: 0.2, windowS: 0.5 },
  pace: { start: 0.07, full: 0.3, wild: 0.4, wildest: 0.65 },
} satisfies GameDataInput['activity'];
