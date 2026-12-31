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
  },
  colours: { body: 0xff8a3d, belly: 0xffd9a0, fin: 0xffb347, eye: 0xffffff, pupil: 0x1d2433 },
} satisfies GameDataInput['fish'];

/** How the fish swims: it speeds up while she swims, and glides to a stop when she stops. */
export const swim = {
  maxSpeedMps: 5,
  speedUpMps2: 7,
  slowDownMps2: 6,
} satisfies GameDataInput['swim'];

/** Water flying off the fish while it flops. */
export const splash = {
  drops: 60,
  perS: 45,
  upMps: 3.2,
  outMps: 1.4,
  gravityMps2: 9,
  sizeM: 0.055,
  colour: 0xe6f8ff,
} satisfies GameDataInput['splash'];

export const timing = {
  maxStepS: 0.1,
} satisfies GameDataInput['timing'];
