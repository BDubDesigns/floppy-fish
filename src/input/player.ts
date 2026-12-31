import { readBody } from '../core/body';
import { LaneFinder, type Lane, type SpotStatus, type Spots } from '../core/lanes';
import type { GameData } from '../data';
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
  #status: PlayerStatus = 'loading';

  private constructor(data: GameData, video: HTMLVideoElement) {
    this.#data = data;
    this.#video = video;
    this.#source = new PoseSource(video, data.tracking.model);
    this.#lanes = new LaneFinder(data);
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
      this.#lanes.update(readBody(frame, this.#data.tracking.seen), frame.timeMs / 1000);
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
