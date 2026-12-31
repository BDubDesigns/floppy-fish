import { describe, expect, it } from 'vitest';
import { readBody } from '../src/core/body';
import { LaneFinder } from '../src/core/lanes';
import { loadGameData } from '../src/data';
import { personFrame, type Stance } from './helpers/person';

const data = loadGameData();
const TORSO = 0.25;
const STEP = TORSO * data.lanes.stepTorsos;
const MIDDLE = 16 / 9 / 2;

/** A laptop camera's pace, watching a pretend player. */
class Watch {
  readonly finder = new LaneFinder(data);
  tS = 0;

  run(seconds: number, stance: (tS: number) => Stance | null): this {
    const start = this.tS;
    while (this.tS < start + seconds) {
      this.tS += 1 / 30;
      const now = stance(this.tS - start);
      const frame = personFrame(this.tS, now ?? { hipsX: 0 });
      this.finder.update(now ? readBody(frame, data.tracking.seen) : null, this.tS);
    }
    return this;
  }

  stand(x: number, seconds = 1.5): this {
    return this.run(seconds, () => ({ hipsX: x, torso: TORSO }));
  }

  walk(from: number, to: number, seconds = 0.6): this {
    return this.run(seconds, (t) => ({
      hipsX: from + (to - from) * Math.min(1, t / seconds),
      torso: TORSO,
    }));
  }
}

describe('reading her body', () => {
  it('is mirrored, so a step to her right is more x', () => {
    const body = readBody(personFrame(0, { hipsX: 1.2, torso: TORSO }), data.tracking.seen);
    expect(body?.hipsX).toBeCloseTo(1.2);
    expect(body?.torso).toBeCloseTo(TORSO);
  });

  it('wants both shoulders and both hips clearly in the picture', () => {
    const { seen } = data.tracking;
    expect(readBody(personFrame(0, { hipsX: 1, visibility: 0.2 }), seen)).toBeNull();
    expect(readBody(personFrame(0, { hipsX: 0.02 }), seen)).toBeNull();
    expect(readBody({ timeMs: 0, aspect: 1, landmarks: null }, seen)).toBeNull();
  });
});

describe('her middle spot', () => {
  it('is where she first stands still', () => {
    const { finder } = new Watch().stand(MIDDLE + 0.1);
    expect(finder.status).toBe('ready');
    expect(finder.lane).toBe(0);
    expect(finder.spots?.middleX).toBeCloseTo(MIDDLE + 0.1, 2);
  });

  it('waits while she is still walking about', () => {
    const watch = new Watch().run(3, (t) => ({ hipsX: MIDDLE + 0.2 * Math.sin(t * 4) }));
    expect(watch.finder.status).toBe('settling');
  });

  it('asks for room on both sides', () => {
    expect(new Watch().stand(0.3).finder.status).toBe('right');
    expect(new Watch().stand(16 / 9 - 0.3).finder.status).toBe('left');
    const close = new Watch().run(2, () => ({ hipsX: MIDDLE, torso: 0.5 }));
    expect(close.finder.status).toBe('back');
  });
});

describe('changing lanes', () => {
  it('follows a step to each side and back', () => {
    const watch = new Watch().stand(MIDDLE);
    expect(watch.walk(MIDDLE, MIDDLE + STEP).stand(MIDDLE + STEP, 0.4).finder.lane).toBe(1);
    expect(watch.walk(MIDDLE + STEP, MIDDLE).stand(MIDDLE, 0.4).finder.lane).toBe(0);
    expect(watch.walk(MIDDLE, MIDDLE - STEP).stand(MIDDLE - STEP, 0.4).finder.lane).toBe(-1);
    // Right across in one go.
    expect(
      watch.walk(MIDDLE - STEP, MIDDLE + STEP, 0.9).stand(MIDDLE + STEP, 0.4).finder.lane,
    ).toBe(1);
  });

  it.each([1, 2, 3])('ignores a big wiggle on the spot, %i a second', (perS) => {
    for (const spot of [0, 1]) {
      const x = MIDDLE + spot * STEP;
      const watch = new Watch().stand(MIDDLE).walk(MIDDLE, x).stand(x);
      watch.run(6, (t) => {
        const sway = Math.sin(t * perS * Math.PI * 2) * 0.4 * TORSO;
        return { hipsX: x + sway, shouldersX: x - sway * 0.3, torso: TORSO };
      });
      expect(watch.finder.lane).toBe(spot);
    }
  });

  it('does not flicker when she stands on the line', () => {
    const watch = new Watch().stand(MIDDLE);
    const seen = new Set<number>();
    watch.run(4, (t) => {
      seen.add(watch.finder.lane);
      return { hipsX: MIDDLE + STEP / 2 + 0.01 * Math.sin(t * 40), torso: TORSO };
    });
    expect([...seen]).toEqual([0]);
  });

  it('measures the step by her size, so a small child takes small steps', () => {
    const small = 0.14;
    const watch = new Watch().run(1.5, () => ({ hipsX: MIDDLE, torso: small }));
    const side = MIDDLE + small * data.lanes.stepTorsos;
    watch.run(1, () => ({ hipsX: side, torso: small }));
    expect(watch.finder.lane).toBe(1);
  });
});

describe('losing sight of her', () => {
  it('shrugs off a missed look, then says so and keeps her lane', () => {
    const watch = new Watch().stand(MIDDLE).stand(MIDDLE + STEP);
    expect(watch.run(0.3, () => null).finder.status).toBe('ready');
    expect(watch.run(1, () => null).finder.status).toBe('looking');
    expect(watch.finder.lane).toBe(1);
    expect(watch.stand(MIDDLE + STEP, 0.2).finder.status).toBe('ready');
  });

  it('finds a new middle spot for whoever comes next', () => {
    const watch = new Watch().stand(MIDDLE);
    watch.run(data.tracking.start.forgetAfterS + 1, () => null).stand(MIDDLE + 0.15);
    expect(watch.finder.lane).toBe(0);
    expect(watch.finder.spots?.middleX).toBeCloseTo(MIDDLE + 0.15, 2);
  });
});
