import { describe, expect, it } from 'vitest';
import { ActivityMeter, type ReadPicture } from '../src/core/activity';
import { readBody } from '../src/core/body';
import { effortFor } from '../src/core/pace';
import { loadGameData } from '../src/data';
import { personFrame } from './helpers/person';

const data = loadGameData();
const TORSO = 0.2;
const ASPECT = 16 / 9;

interface Moment {
  /** How far she's gone sideways, and how far her knees swing, in torsos. */
  step?: number;
  knees?: number;
  /** Everything brighter by this much. */
  light?: number;
  /** Someone in the picture behind her, this far across it (mirrored picture heights). */
  passerX?: number;
}

/** A pretend camera picture: a striped player in front of a plain wall, mirrored picture heights. */
function brightness(x: number, y: number, moment: Moment): number {
  const { step = 0, knees = 0, light = 0, passerX = -1 } = moment;
  const middle = 0.9 + step * TORSO;
  const legs = y > 0.55 ? knees * TORSO : 0;
  const off = (x - middle - legs) / TORSO;
  let shade = 150;
  if (Math.abs(x - passerX) < 0.08) shade = 30;
  if (y > 0.2 && y < 0.85 && Math.abs(off) < 0.4) shade = Math.floor(off * 8) % 2 ? 70 : 210;
  return Math.min(255, Math.max(0, shade + light));
}

/** Plays `seconds` and returns the meter's level at every look. */
function watch(seconds: number, at: (tS: number) => Moment, perS = 30): number[] {
  const meter = new ActivityMeter(data.activity);
  const levels: number[] = [];
  for (let i = 1; i <= seconds * perS; i++) {
    const tS = i / perS;
    const moment = at(tS);
    const frame = personFrame(
      tS,
      { hipsX: 0.9 + (moment.step ?? 0) * TORSO, torso: TORSO },
      ASPECT,
    );
    // The helper leaves out knees and head; stand them where the picture has them.
    const spot = (x: number, y: number) => ({ x: 1 - x / ASPECT, y, visibility: 0.9 });
    const middle = 0.9 + (moment.step ?? 0) * TORSO;
    const landmarks = [...(frame.landmarks ?? [])];
    for (const [index, side] of [
      [25, -1],
      [26, 1],
    ] as const) {
      landmarks[index] = spot(middle + side * 0.03, 0.72);
      landmarks[index + 2] = spot(middle + side * 0.03, 0.85);
    }
    landmarks[0] = spot(middle, 0.25);
    const body = readBody(frame, data.tracking.seen);
    const read: ReadPicture = (crop, columns, rows) => {
      const light = new Uint8Array(columns * rows);
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = (1 - (crop.x + ((column + 0.5) / columns) * crop.width)) * ASPECT;
          const y = crop.y + ((row + 0.5) / rows) * crop.height;
          light[row * columns + column] = brightness(x, y, moment);
        }
      }
      return light;
    };
    if (body) meter.update({ ...frame, landmarks }, body, TORSO, read);
    levels.push(meter.level);
  }
  return levels;
}

const { pace } = data.activity;

describe('seeing her move in the picture', () => {
  it('reads nothing while she stands still', () => {
    expect(Math.max(...watch(3, () => ({})))).toBe(0);
  });

  it('counts wiggling knees, which the skeleton meter leaves out', () => {
    const levels = watch(4, (tS) => ({ knees: 0.3 * Math.sin(tS * Math.PI * 4) }));
    expect(Math.min(...levels.slice(45))).toBeGreaterThan(pace.start);
  });

  it('works at the pace of a slow laptop, too', () => {
    const levels = watch(4, (tS) => ({ knees: 0.3 * Math.sin(tS * Math.PI * 3) }), 9);
    expect(Math.max(...levels.slice(14))).toBeGreaterThan(pace.start);
  });

  it('stops soon after she does', () => {
    const levels = watch(4, (tS) => ({ knees: 0.3 * Math.sin(Math.min(tS, 2) * Math.PI * 4) }));
    expect(Math.max(...levels.slice(75))).toBeLessThan(pace.start);
  });

  it('does not count a step to the next lane', () => {
    const { stepTorsos } = data.lanes;
    const levels = watch(4, (tS) => ({
      step: stepTorsos * Math.min(1, Math.max(0, tS - 1) / 0.6),
    }));
    expect(Math.max(...levels)).toBeLessThan(pace.start);
  });

  it('does not count the light changing, or someone walking past behind her', () => {
    const light = watch(4, (tS) => ({ light: 35 * Math.sin(tS * 5) }));
    expect(Math.max(...light)).toBeLessThan(pace.start);
    const passer = watch(4, (tS) => ({ passerX: tS * 0.45 }));
    expect(Math.max(...passer)).toBeLessThan(pace.start);
  });
});

describe('what moving does to the fish', () => {
  const { pace: wiggle, gentlest } = data.wiggle;

  it('swims gently for a gentle wiggle, and goes bananas only for a fast one', () => {
    expect(effortFor(0, wiggle, gentlest)).toEqual({ swim: 0, wild: 0 });
    expect(effortFor(wiggle.start, wiggle, gentlest)).toEqual({ swim: gentlest, wild: 0 });
    expect(effortFor(wiggle.full, wiggle, gentlest)).toEqual({ swim: 1, wild: 0 });
    expect(effortFor(wiggle.wildest, wiggle, gentlest)).toEqual({ swim: 1, wild: 1 });
  });
});
