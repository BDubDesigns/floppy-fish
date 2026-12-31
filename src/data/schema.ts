import { z } from 'zod';
import { logsSchema } from './logs';

const positive = z.number().positive();
const atLeastZero = z.number().min(0);
const count = z.number().int().positive();
/** A colour as a 0xRRGGBB number. */
const colour = z.number().int().min(0).max(0xffffff);

/** How the river is drawn. Looks only: none of it changes the rules. */
export const riverSchema = z.object({
  /** Bank to bank. */
  widthM: positive,
  /** How far ahead the river is drawn; it has faded into the sky by then. */
  aheadM: positive,
  /** How far behind the fish it's drawn: past the camera. */
  behindM: positive,
  /** The scenery repeats after this many metres. */
  stretchM: positive,
  bank: z.object({ widthM: positive, heightM: positive, slopeM: positive }),
  /** The water's ripples. They stay with the river, so swimming past them reads as speed. */
  waves: z.object({
    heightM: atLeastZero,
    lengthM: positive,
    speedRadPerS: atLeastZero,
    /** Size of the water's facets. */
    cellM: positive,
  }),
  /** Trees per stretch, both banks together. */
  trees: z.object({
    count,
    minHeightM: positive,
    maxHeightM: positive,
    fromWaterM: positive,
    spreadM: positive,
  }),
  pebbles: z.object({ count, minSizeM: positive, maxSizeM: positive }),
  /** Streaks of foam on the water: most of what shows how fast the fish swims. */
  foam: z.object({
    count,
    minLengthM: positive,
    maxLengthM: positive,
    widthM: positive,
    opacity: z.number().min(0).max(1),
  }),
  /** Where the scenery lands: the same seed always gives the same river. */
  seed: z.string().min(1),
  colours: z.object({
    sky: colour,
    water: colour,
    foam: colour,
    grass: colour,
    trunk: colour,
    leaves: z.array(colour).min(1),
    pebble: colour,
  }),
});

/** The camera: low and right behind the fish, looking up the river. */
export const cameraSchema = z.object({
  fovDeg: z.number().min(10).max(120),
  /** Behind and above the fish's middle. */
  backM: positive,
  upM: positive,
  /** The point on the water it looks at, ahead of the fish. */
  lookAheadM: positive,
  nearM: positive,
  /** Cap on devicePixelRatio: weak graphics can't fill every pixel of a sharp screen. */
  maxPixelRatio: z.number().min(1).max(4),
});

const flapSchema = z.object({
  /** Flaps per second. */
  perS: positive,
  /** How far the tail, the body and the roll swing each way. */
  tailDeg: atLeastZero,
  bodyDeg: atLeastZero,
  rollDeg: atLeastZero,
  /** How high each flop lifts it off the water. */
  hopM: atLeastZero,
});

export const fishSchema = z.object({
  /** Nose to the start of the tail. */
  lengthM: positive,
  /** Back to belly: across the river, since it lies on its side. */
  heightM: positive,
  thicknessM: positive,
  /** Its middle's height above the water. */
  floatM: z.number(),
  /** The flap floating still and swimming flat out; in between, a mix. */
  flap: z.object({ idle: flapSchema, swim: flapSchema, wild: flapSchema }),
  /** Going bananas: it leaps out of the water, spinning a different way each time. */
  leap: z.object({
    /** It takes at least this much of going bananas to leap. */
    from: z.number().gt(0).max(1),
    highM: positive,
    perS: positive,
    turns: count,
    /** How much bigger it gets at the top. */
    stretch: atLeastZero,
  }),
  colours: z.object({ body: colour, belly: colour, fin: colour, eye: colour, pupil: colour }),
});

export const swimSchema = z.object({
  maxSpeedMps: positive,
  /** Flat out and going all bananas. */
  wildSpeedMps: positive,
  /** How long it takes to go from calm to all bananas, and back. */
  wildUpS: positive,
  wildDownS: positive,
  speedUpMps2: positive,
  /** The glide to a stop once she holds still. */
  slowDownMps2: positive,
});

export const lanesSchema = z.object({
  /** Middle of one lane to the middle of the next, in the river. */
  spacingM: positive,
  /** How quickly the fish slides over: the share of the way left that it covers, per second. */
  slidePerS: positive,
  /** How far it turns into the slide. */
  leanDeg: atLeastZero,
  /** How much of the fish's slide the camera follows: 0 stays put, 1 stays right behind it. */
  cameraFollow: z.number().min(0).max(1),
  /** The dots on the water between the lanes. */
  marks: z.object({ gapM: positive, radiusM: positive, colour }),
  /** On the floor: from the middle spot to a side spot, in torsos. Where the pillows go. */
  stepTorsos: positive,
  /** How far toward the next spot she has to be to switch: over 0.5, or the lanes would flicker. */
  switchAt: z.number().gt(0.5).lt(1),
});

/** An animal that reaches over the river from one bank with both paws. */
export const animalSchema = z.object({
  /** How far its paws come out from the bank. Drawn and bumped into from the same number. */
  reachM: positive,
  /** Half the width of both paws together, along the river. Drawn and bumped into, too. */
  pawsM: positive,
  /** Half the thickness of its body; the rest of it is sized from this. Looks only. */
  bodyM: positive,
  ears: z.enum(['round', 'pointed']),
  spots: z.number().int().min(0),
  colours: z.object({ fur: colour, light: colour, dark: colour, eye: colour }),
});

export const obstaclesSchema = z.object({
  /** What comes, in order, over and over. */
  course: z.array(z.enum(['rock', 'log', 'bobcat', 'bear'])).min(1),
  firstAheadM: positive,
  /** Once she's past one, how far ahead the next one is. */
  nextAheadM: positive,
  /** Past it means this far behind the fish: out of the picture. */
  behindM: positive,
  /** It shows up this far ahead, growing over this many metres. Looks only. */
  appearM: positive,
  growM: positive,
  /** Under 1, a near miss is a miss: the camera sees her a beat late. */
  forgive: z.number().gt(0).max(1),
  /** How fast a bonk throws the fish back. */
  bounceMps: positive,
  rock: z.object({
    /** Drawn and bumped into from the same number. */
    radiusM: positive,
    colour,
    seed: z.string().min(1),
  }),
  /** Right across the river: the only way past is over it. */
  log: z.object({
    /** Drawn and bumped into from the same number. */
    radiusM: positive,
    /** How far each end lies up on its bank. */
    overM: positive,
    colours: z.object({ bark: colour, wood: colour, moss: colour }),
  }),
  animals: z.object({ bobcat: animalSchema, bear: animalSchema }),
  /** Animals start reaching `fromM` ahead of her and are at full stretch `byM` ahead. */
  stretched: z.object({ fromM: positive, byM: positive }),
});

export const jumpSchema = z.object({
  /** What counts as a jump. Lengths in torsos, above where she stands. */
  spot: z.object({
    riseTorsos: positive,
    /** Below this she's down again, and the next jump can count. */
    landTorsos: positive,
    /** From down to up takes no longer than this. */
    withinS: positive,
    /** Her standing height is this share of the way up everywhere she's been in this long. */
    windowS: positive,
    standShare: z.number().gt(0).lt(1),
    /** Watches her for this long before anything counts. */
    learnS: positive,
  }),
  /** The fish's jump: how long, how high, and how far its nose tips up and down. */
  airS: positive,
  highM: positive,
  noseDeg: atLeastZero,
  /** A jump from this near a log goes over it. From further off it's a hop. */
  reachM: positive,
  /** From this far off, the game tells her to jump. */
  sayM: positive,
  /** Swimming into a log, the fish waits this long for a late jump before it's a bonk. */
  lateS: atLeastZero,
});

export const heartsSchema = z.object({
  count,
  /** After a bonk, no other one costs a heart for this long. */
  safeS: positive,
  /** How often the fish blinks meanwhile. Under 3: faster flashing isn't safe for everyone. */
  blinksPerS: positive.max(3),
  /** Out of hearts: how long, and how fast, she washes back before they're all full again. */
  washS: positive,
  washMps: atLeastZero,
});

export const trackingSchema = z.object({
  /** The picture size asked for. A wide one leaves room for the side lanes. */
  camera: z.object({ widthPx: count, heightPx: count }),
  model: z.object({
    /** Both under public/, put there by tools/tracking/fetch-model.mjs. */
    file: z.string().min(1),
    runtime: z.string().min(1),
    /** At least this long between two looks at the picture. */
    minIntervalMs: atLeastZero,
    /** This many failed looks in a row and it moves from the graphics chip to the processor. */
    maxFailures: count,
  }),
  /** One Euro filter: a lower cutoff is steadier, a higher beta is quicker on a fast move. */
  smoothing: z.object({ minCutoffHz: positive, beta: atLeastZero, slopeCutoffHz: positive }),
  /** How slowly her measured torso length changes: it's the ruler, so it mustn't jump about. */
  torsoSettleS: positive,
  seen: z.object({
    /** The model's own 0 to 1 for each shoulder and hip. */
    minVisibility: z.number().min(0).max(1),
    /** Lost for less than this doesn't count. */
    graceMs: atLeastZero,
    /** No new picture for this long means the camera is stuck. */
    frozenMs: positive,
  }),
  /** Finding her middle spot: where she stands still, with room for a lane on each side. */
  start: z.object({
    stillS: positive,
    /** Moving less than this counts as still. */
    stillTorsos: positive,
    /** Room to leave between a side spot and the edge of the picture. */
    edgeTorsos: positive,
    /** Gone for this long and the next person gets a middle spot of their own. */
    forgetAfterS: positive,
  }),
});

/** From a movement number to the fish: where swimming starts, flat out, and going bananas. */
const paceSchema = z.object({
  start: positive,
  full: positive,
  wild: positive,
  wildest: positive,
});

export const wiggleSchema = z.object({
  /** Wiggling is measured over this long: about one slow wiggle. */
  windowS: positive,
  /** Moves smaller than this are the tracker trembling, not her. */
  slackTorsos: atLeastZero,
  /** How much each part of her counts. 0 leaves it out. The part that wiggles most decides. */
  parts: z.object({ hips: atLeastZero, shoulders: atLeastZero, arms: atLeastZero }),
  /** In back-and-forth movement, torsos a second. */
  pace: paceSchema,
  /** How hard the smallest wiggle swims, out of 1: enough to see it work. */
  gentlest: z.number().min(0).max(1),
  /** Still for this long and the fish stops. */
  stillS: positive,
});

/** The other way to see her move: how much of the picture inside her outline changes. */
export const activitySchema = z.object({
  /** The piece of the picture around her, and how many squares it's boiled down to. */
  crop: z.object({
    wideTorsos: positive,
    upTorsos: positive,
    downTorsos: positive,
    columns: count,
    rows: count,
    /** How far she can move before the crop is pulled along: little sideways, so a step takes it. */
    leashTorsos: z.object({ across: positive, up: positive }),
  }),
  /** Her outline: how thick around the skeleton's lines, and around her nose. */
  outline: z.object({
    limbTorsos: positive,
    headTorsos: positive,
    minVisibility: z.number().min(0).max(1),
  }),
  /** Brightness, of 255: up to `noise` is no change, `clear` and over is all of one. */
  light: z.object({ noise: atLeastZero, clear: positive }),
  /** Compares pictures at least this far apart, and never further than `staleS`. */
  gapS: positive,
  staleS: positive,
  settleS: positive,
  /** Waits this long before a change counts, in case it's the start of a step. */
  waitS: positive,
  /** Going this far within this long is a step, not a wiggle. */
  travel: z.object({ torsos: positive, windowS: positive }),
  /** In shares of her that are moving. */
  pace: paceSchema,
});

export const splashSchema = z.object({
  /** The most drops in the air at once. */
  drops: count,
  /** Turns a second, tumbling through the air. */
  tumblePerS: atLeastZero,
  /** New drops a second, flat out. */
  perS: atLeastZero,
  upMps: positive,
  outMps: atLeastZero,
  gravityMps2: positive,
  sizeM: positive,
  /** One of these each. */
  colours: z.array(colour).min(1),
});

const text = z.string().min(1);

export const wordsSchema = z.object({
  title: text,
  intro: text,
  how: text,
  privacy: text,
  camera: text,
  keyboard: text,
  keyboardHelp: text,
  again: text,
  /** Out of hearts. */
  washed: text,
  /** A log is coming up. */
  log: text,
  /** What to tell her for each state of the body tracking (BodyStatus in src/core/lanes.ts). */
  status: z.object({
    loading: text,
    failed: text,
    frozen: text,
    looking: text,
    back: text,
    left: text,
    right: text,
    settling: text,
    ready: z.string(),
  }),
  cameraProblem: z.object({
    blocked: text,
    missing: text,
    busy: text,
    insecure: text,
    unknown: text,
  }),
});

export const timingSchema = z.object({
  /** Longest frame step the rules accept (s): a hitch or a backgrounded tab can't jump the game. */
  maxStepS: positive,
});

export const gameDataShape = z.object({
  river: riverSchema,
  camera: cameraSchema,
  fish: fishSchema,
  splash: splashSchema,
  /** What flies along with the splash when the fish goes bananas. */
  bananas: splashSchema,
  swim: swimSchema,
  lanes: lanesSchema,
  obstacles: obstaclesSchema,
  hearts: heartsSchema,
  jump: jumpSchema,
  tracking: trackingSchema,
  wiggle: wiggleSchema,
  activity: activitySchema,
  words: wordsSchema,
  timing: timingSchema,
  /** The playtest log and the grown-ups' menu (src/data/logs.ts). */
  logs: logsSchema,
});

/** The data as written in src/data (before validation). */
export type GameDataInput = z.input<typeof gameDataShape>;
/** The validated data the game reads. */
export type GameData = z.output<typeof gameDataShape>;
