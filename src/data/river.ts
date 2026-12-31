import type { GameDataInput } from './schema';

// How the river looks. Looks only: none of it changes the rules. Metres are the fish's world, and
// forward is away from the camera.

export const river = {
  widthM: 9,
  aheadM: 110,
  behindM: 12,
  // The banks, trees and foam repeat every stretch, so an endless river costs one stretch.
  stretchM: 60,
  bank: { widthM: 45, heightM: 0.7, slopeM: 1.6 },
  waves: { heightM: 0.13, lengthM: 2.8, speedRadPerS: 1.3, cellM: 1.1 },
  trees: { count: 34, minHeightM: 2.6, maxHeightM: 5.2, fromWaterM: 2.4, spreadM: 16 },
  pebbles: { count: 46, minSizeM: 0.15, maxSizeM: 0.55 },
  foam: { count: 44, minLengthM: 0.5, maxLengthM: 1.6, widthM: 0.06, opacity: 0.55 },
  seed: 'river',
  colours: {
    sky: 0xa9def2,
    water: 0x2f9fc4,
    foam: 0xffffff,
    grass: 0x7cbf5a,
    trunk: 0x8a5a3b,
    leaves: [0x3f8f4f, 0x57a85a, 0x2f7d5b],
    pebble: 0xb9b4a8,
  },
} satisfies GameDataInput['river'];

export const camera = {
  fovDeg: 55,
  backM: 3.6,
  upM: 1.7,
  lookAheadM: 7,
  nearM: 0.1,
  maxPixelRatio: 2,
} satisfies GameDataInput['camera'];
