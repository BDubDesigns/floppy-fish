import type { GameDataInput } from './schema';

/**
 * What's in the way. There's one at a time; swim past it and the next one in `course` comes, on her
 * side of the river, so there's always something to step around, or to jump.
 */
export const obstacles = {
  course: ['rock', 'log', 'bobcat', 'rock', 'log', 'bear'],
  firstAheadM: 26,
  nextAheadM: 34,
  behindM: 5,
  appearM: 32,
  growM: 7,
  forgive: 0.8,
  bounceMps: 5,
  rock: { radiusM: 0.85, colour: 0x8d8a86, seed: 'rock' },
  log: {
    radiusM: 0.42,
    overM: 1.3,
    colours: { bark: 0x7d5a3c, wood: 0xd9b27c, moss: 0x6fa84f },
  },
  animals: {
    // How far the paws come out from the bank is what blocks a lane: the bobcat gets the one beside
    // it, and the bear gets the middle one too. The far lane is always free.
    bobcat: {
      reachM: 2.6,
      pawsM: 0.55,
      bodyM: 0.4,
      ears: 'pointed',
      spots: 14,
      colours: { fur: 0xd29a5b, light: 0xfff0d8, dark: 0x4a3325, eye: 0xb7d943 },
    },
    bear: {
      reachM: 4.8,
      pawsM: 0.85,
      bodyM: 0.72,
      ears: 'round',
      spots: 0,
      colours: { fur: 0x7a4e2f, light: 0xc99a6b, dark: 0x3a2417, eye: 0x1d1410 },
    },
  },
  // They come out of the trees and are at full stretch well before she gets to them.
  stretched: { fromM: 31, byM: 17 },
} satisfies GameDataInput['obstacles'];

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
