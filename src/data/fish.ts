import type { GameDataInput } from './schema';

/** The fish's body and how it flops. It lies on its side, so its height runs across the river. */
export const fish = {
  lengthM: 1.3,
  heightM: 0.75,
  thicknessM: 0.42,
  floatM: 0.1,
  flap: {
    // Floating still: a lazy flap. Swimming flat out: all silly.
    idle: { perS: 0.7, tailDeg: 12, bodyDeg: 3, rollDeg: 3, hopM: 0.02 },
    swim: { perS: 3.2, tailDeg: 48, bodyDeg: 17, rollDeg: 24, hopM: 0.2 },
    wild: { perS: 6, tailDeg: 70, bodyDeg: 30, rollDeg: 34, hopM: 0.25 },
  },
  leap: { from: 0.25, highM: 0.75, perS: 1.5, turns: 1, stretch: 0.2 },
  colours: { body: 0xff8a3d, belly: 0xffd9a0, fin: 0xffb347, eye: 0xffffff, pupil: 0x1d2433 },
} satisfies GameDataInput['fish'];

/** How the fish swims: it speeds up while she swims, and glides to a stop when she stops. */
export const swim = {
  maxSpeedMps: 5,
  wildSpeedMps: 6.5,
  wildUpS: 0.6,
  wildDownS: 0.8,
  speedUpMps2: 7,
  slowDownMps2: 6,
} satisfies GameDataInput['swim'];

/** Water flying off the fish while it flops. */
export const splash = {
  drops: 150,
  tumblePerS: 0,
  perS: 45,
  upMps: 3.2,
  outMps: 1.4,
  gravityMps2: 9,
  sizeM: 0.055,
  colours: [0xe6f8ff],
} satisfies GameDataInput['splash'];

/** Going bananas, with bananas. */
export const bananas = {
  drops: 24,
  tumblePerS: 1.6,
  perS: 11,
  upMps: 5.2,
  outMps: 2.6,
  gravityMps2: 9,
  sizeM: 0.17,
  colours: [0xffdc3a],
} satisfies GameDataInput['bananas'];

export const timing = {
  maxStepS: 0.1,
} satisfies GameDataInput['timing'];
