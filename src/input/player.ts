import { readBody } from '../core/body';
import { WiggleMeter } from '../core/wiggle';
import { LaneFinder, type Lane, type SpotStatus, type Spots } from '../core/lanes';
import type { GameData } from '../data';
import type { PoseFrame } from '../core/pose';
import { startCamera, stopCamera } from '../tracking/camera';
import { PoseSource } from '../tracking/poseSource';

/** Everything the body tracking can be up to: each has its line in data.words.status. */
export type PlayerStatus = 'loading' | 'failed' | 'frozen' | SpotStatus;

/** Reads the player through the camera: camera, then pose model, then her body, then controls. */
export class CameraPlayer {
  readonly #data: GameData;
  readonly #video: HTMLVideoElement;
  readonly #source: PoseSource;
  readonly #lanes: LaneFinder;
  readonly #wiggle: WiggleMeter;
  #frame: PoseFrame | null = null;
  #status: PlayerStatus = 'loading';

  private constructor(data: GameData, video: HTMLVideoElement) {
    this.#data = data;
    this.#video = video;
    this.#source = new PoseSource(video, data.tracking.model);
    this.#lanes = new LaneFinder(data);
    this.#wiggle = new WiggleMeter(data.wiggle);
  }

  /** Turns the camera on (only ever from a button) and starts loading the model. */
  static async start(data: GameData): Promise<CameraPlayer> {
    const player = new CameraPlayer(data, await startCamera(data.tracking.camera));
    void player.#source.start();
    return player;
  }

  get status(): PlayerStatus {
    return this.#status;
  }

  get lane(): Lane {
    return this.#lanes.lane;
  }

  /** How hard her wiggle swims at this moment, 0 to 1. */
  swim(nowMs: number): number {
    return this.#status === 'ready' ? this.#wiggle.swim(nowMs / 1000) : 0;
  }

  /** How much she's wiggling, in the units of data.wiggle. */
  get wigglePerS(): number {
    return this.#wiggle.perS;
  }

  /** The newest look at her: points only, for drawing her as a stick figure. */
  get frame(): PoseFrame | null {
    return this.#frame;
  }

  get spots(): Spots | null {
    return this.#lanes.spots;
  }

  /** Numbers for the log and the readout. Never anything of the picture. */
  get numbers(): Record<string, string | number> {
    return {
      looksPerS: Math.round(this.#source.perS),
      runsOn: this.#source.processor,
      picture: `${this.#video.videoWidth}x${this.#video.videoHeight}`,
      torso: Number((this.#lanes.torso ?? 0).toFixed(3)),
      error: this.#source.error?.message ?? '',
    };
  }

  /** Call once per drawn frame. */
  update(nowMs: number): void {
    const frame = this.#source.look(nowMs);
    if (frame) {
      this.#frame = frame;
      const body = readBody(frame, this.#data.tracking.seen);
      this.#lanes.update(body, frame.timeMs / 1000);
      // Finding her middle spot comes first; walking up to it is no wiggle.
      if (this.#lanes.status !== 'ready') this.#wiggle.reset();
      else if (body) this.#wiggle.update(body, this.#lanes.torso ?? body.torso);
    }
    if (this.#source.state !== 'running') this.#status = this.#source.state;
    else if (this.#source.ageMs(nowMs) > this.#data.tracking.seen.frozenMs) this.#status = 'frozen';
    else this.#status = this.#lanes.status;
  }

  /** The next place she stands still is her new middle spot. */
  forgetSpot(): void {
    this.#lanes.forget();
  }

  stop(): void {
    this.#source.close();
    stopCamera(this.#video);
  }
}
