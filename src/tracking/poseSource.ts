import { assetUrl } from '../core/assetUrl';
import type { PoseFrame } from '../core/pose';
import type { GameData } from '../data';

/** The part of MediaPipe's PoseLandmarker we use, so tests can stand in for it. */
export interface Landmarker {
  detectForVideo(
    video: HTMLVideoElement,
    timeMs: number,
  ): { landmarks: { x: number; y: number; visibility: number }[][] };
  close(): void;
}

export type Processor = 'GPU' | 'CPU';
type Load = (processor: Processor) => Promise<Landmarker>;
type Model = GameData['tracking']['model'];

/** Loads the model from our own site, only once it's wanted: it's a big download. */
async function loadLandmarker(model: Model, processor: Processor): Promise<Landmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const files = await FilesetResolver.forVisionTasks(assetUrl(model.runtime));
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: assetUrl(model.file), delegate: processor },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

/**
 * Runs the pose model on the camera's pictures, from RuneSweat. Its lessons are kept:
 * - The model must never get the same time twice, or it fails on every look after that.
 * - A picture that hasn't changed isn't looked at again, so a stuck camera shows up as old frames.
 * - Failures are kept and shown, never swallowed. After a few in a row it moves from the graphics
 *   chip to the processor, and if that fails too it stops and says so.
 */
export class PoseSource {
  readonly #video: HTMLVideoElement;
  readonly #model: Model;
  readonly #load: Load;
  #landmarker: Landmarker | null = null;
  #processor: Processor = 'GPU';
  #failures = 0;
  #error: Error | null = null;
  #dead = false;
  #closed = false;
  #lastTryMs = -Infinity;
  #lastVideoS: number | null = null;
  #readyMs: number | null = null;
  #frame: PoseFrame | null = null;
  #lookTimes: number[] = [];

  constructor(
    video: HTMLVideoElement,
    model: Model,
    load: Load = (processor) => loadLandmarker(model, processor),
  ) {
    this.#video = video;
    this.#model = model;
    this.#load = load;
  }

  /** Loads the model. It never throws: `state` and `error` say how it went. */
  async start(): Promise<void> {
    try {
      await this.#use('GPU');
    } catch {
      await this.#fallBack();
    }
  }

  get state(): 'loading' | 'running' | 'failed' {
    if (this.#dead) return 'failed';
    return this.#landmarker ? 'running' : 'loading';
  }

  get error(): Error | null {
    return this.#error;
  }

  get processor(): Processor {
    return this.#processor;
  }

  /** Looks a second, over the last two seconds. */
  get perS(): number {
    const first = this.#lookTimes[0];
    const last = this.#lookTimes.at(-1);
    if (first === undefined || last === undefined || last <= first) return 0;
    return ((this.#lookTimes.length - 1) * 1000) / (last - first);
  }

  /** How old the newest frame is, or how long it's been ready without one. */
  ageMs(nowMs: number): number {
    const since = this.#frame?.timeMs ?? this.#readyMs;
    return since === null ? 0 : nowMs - since;
  }

  /** Looks at the picture if there's a new one, and returns a frame only when there is. */
  look(nowMs: number): PoseFrame | null {
    if (this.state !== 'running' || !this.#landmarker) return null;
    this.#readyMs ??= nowMs;
    const video = this.#video;
    if (video.readyState < 2 || video.videoWidth === 0) return null;
    if (nowMs <= this.#lastTryMs || nowMs - this.#lastTryMs < this.#model.minIntervalMs)
      return null;
    if (video.currentTime === this.#lastVideoS) return null;
    this.#lastTryMs = nowMs;
    this.#lastVideoS = video.currentTime;
    try {
      const [person] = this.#landmarker.detectForVideo(video, nowMs).landmarks;
      this.#failures = 0;
      this.#error = null;
      this.#lookTimes.push(nowMs);
      while (nowMs - (this.#lookTimes[0] ?? nowMs) > 2000) this.#lookTimes.shift();
      this.#frame = {
        timeMs: nowMs,
        aspect: video.videoWidth / video.videoHeight,
        landmarks: person && person.length > 0 ? person : null,
      };
      return this.#frame;
    } catch (error) {
      this.#error = asError(error);
      this.#failures++;
      if (this.#failures >= this.#model.maxFailures) void this.#fallBack();
      return null;
    }
  }

  close(): void {
    this.#closed = true;
    this.#landmarker?.close();
    this.#landmarker = null;
  }

  async #use(processor: Processor): Promise<void> {
    const landmarker = await this.#load(processor);
    // Closed while it was loading: nobody wants it any more.
    if (this.#closed) {
      landmarker.close();
      return;
    }
    this.#processor = processor;
    this.#landmarker = landmarker;
  }

  /** From the graphics chip to the processor; from there, there's nothing left to try. */
  async #fallBack(): Promise<void> {
    this.#landmarker?.close();
    this.#landmarker = null;
    this.#failures = 0;
    if (this.#processor === 'CPU') {
      this.#dead = true;
      return;
    }
    this.#processor = 'CPU';
    try {
      await this.#use('CPU');
      this.#readyMs = null;
      this.#frame = null;
    } catch (error) {
      this.#error = asError(error);
      this.#dead = true;
    }
  }
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
