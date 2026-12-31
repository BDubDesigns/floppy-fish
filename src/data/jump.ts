import type { GameDataInput } from './schema';

/**
 * Jumping. What counts as one is in torsos, so it fits her size, and is a guess until Lara tries it:
 * press T and watch `rise` while she jumps, and while she wiggles.
 */
export const jump = {
  spot: {
    // About 8 cm for a five-year-old, 13 cm for a grown-up.
    riseTorsos: 0.25,
    landTorsos: 0.12,
    withinS: 0.4,
    // Her standing height is a bit over the middle of where she's been lately, so a crouch, or
    // jump after jump, doesn't move it.
    windowS: 4,
    standShare: 0.65,
    learnS: 0.6,
  },
  airS: 0.9,
  highM: 1.35,
  noseDeg: 38,
  // The camera sees her a beat late, so both ends are forgiving: from this far off a jump still
  // carries the fish over the log, and it waits this long at the log before it bonks.
  reachM: 5.5,
  sayM: 16,
  lateS: 0.4,
} satisfies GameDataInput['jump'];
