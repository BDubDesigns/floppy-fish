import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/data';
import { PoseSource, type Landmarker, type Processor } from '../src/tracking/poseSource';

const { model } = loadGameData().tracking;
const point = { x: 0.5, y: 0.5, visibility: 1 };

function setup(detect: (timeMs: number) => void, load?: (processor: Processor) => void) {
  const video = { readyState: 4, videoWidth: 1280, videoHeight: 720, currentTime: 0 };
  const times: number[] = [];
  const landmarker: Landmarker = {
    detectForVideo(_, timeMs) {
      times.push(timeMs);
      detect(timeMs);
      return { landmarks: [[point]] };
    },
    close: () => undefined,
  };
  const source = new PoseSource(video as HTMLVideoElement, model, (processor) => {
    load?.(processor);
    return Promise.resolve(landmarker);
  });
  /** A new picture, then a look at it. */
  const look = (timeMs: number) => {
    video.currentTime = timeMs / 1000;
    return source.look(timeMs);
  };
  return { video, times, source, look };
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the pose source', () => {
  it('never gives the model the same time twice, or an older one', async () => {
    const { times, source, look } = setup(() => undefined);
    await source.start();
    for (const timeMs of [100, 100, 90, 200, 200, 300]) look(timeMs);
    expect(times).toEqual([100, 200, 300]);
  });

  it('does not look at a stuck picture again, so its age shows', async () => {
    const { source, look } = setup(() => undefined);
    await source.start();
    expect(look(100)?.aspect).toBeCloseTo(16 / 9);
    expect(source.look(500)).toBeNull();
    expect(source.ageMs(3000)).toBe(2900);
  });

  it('ages from the start when no picture ever comes', async () => {
    const { video, source } = setup(() => undefined);
    video.readyState = 0;
    await source.start();
    source.look(1000);
    expect(source.ageMs(4000)).toBe(3000);
  });

  it('moves to the processor when the graphics chip cannot load the model', async () => {
    const { source } = setup(
      () => undefined,
      (processor) => {
        if (processor === 'GPU') throw new Error('no GPU');
      },
    );
    await source.start();
    expect([source.state, source.processor]).toEqual(['running', 'CPU']);
  });

  it('says it failed, and why, when neither can load it', async () => {
    const { source } = setup(
      () => undefined,
      () => {
        throw new Error('404');
      },
    );
    await source.start();
    expect(source.state).toBe('failed');
    expect(source.error?.message).toBe('404');
  });

  it('moves to the processor after enough failed looks, then gives up loudly', async () => {
    const { source, look } = setup(() => {
      throw new Error('broken');
    });
    await source.start();
    let timeMs = 0;
    const fail = () => {
      for (let i = 0; i < model.maxFailures; i++) look((timeMs += 100));
    };
    fail();
    await settle();
    expect([source.state, source.processor]).toEqual(['running', 'CPU']);
    fail();
    await settle();
    expect(source.state).toBe('failed');
    expect(source.error?.message).toBe('broken');
  });
});
