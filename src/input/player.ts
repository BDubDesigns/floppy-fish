import { readBody } from '../core/body';
import { ActivityMeter, type ReadPicture } from '../core/activity';
import { JumpSpotter } from '../core/jump';
import { effortFor, most, STILL, type Effort } from '../core/pace';
import { WiggleMeter } from '../core/wiggle';
import { LaneFinder, type Lane, type SpotStatus, type Spots } from '../core/lanes';
import type { GameData } from '../data';
import type { PoseFrame } from '../core/pose';
import { startCamera, stopCamera } from '../tracking/camera';
import { pictureReader } from '../tracking/pixels';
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
  readonly #activity: ActivityMeter;
  readonly #jump: JumpSpotter;
  readonly #read: ReadPicture;
  #frame: PoseFrame | null = null;
  #status: PlayerStatus = 'loading';
  #jumped = false;

  private constructor(data: GameData, video: HTMLVideoElement) {
    this.#data = data;
    this.#video = video;
    this.#source = new PoseSource(video, data.tracking.model);
    this.#lanes = new LaneFinder(data);
    this.#wiggle = new WiggleMeter(data.wiggle);
    this.#activity = new ActivityMeter(data.activity);
    this.#jump = new JumpSpotter(data.jump.spot);
    this.#read = pictureReader(video);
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

  /** What her moving does to the fish at this moment. */
  effort(nowMs: number): Effort {
    if (this.#status !== 'ready') return STILL;
    const { wiggle, activity } = this.#data;
    return most(
      this.#wiggle.effort(nowMs / 1000),
      effortFor(this.#activity.level, activity.pace, wiggle.gentlest),
    );
  }

  /** How much she's wiggling, in the units of data.wiggle. */
  get wigglePerS(): number {
    return this.#wiggle.perS;
  }

  /** How much of her is moving, in the units of data.activity. */
  get moving(): number {
    return this.#activity.level;
  }

  /** How far she is above standing, in torsos. */
  get rise(): number {
    return this.#jump.rise;
  }

  /** Whether she has jumped since the last time this was asked. */
  takeJump(): boolean {
    const jumped = this.#jumped;
    this.#jumped = false;
    return jumped;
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
      if (this.#lanes.status !== 'ready') {
        this.#wiggle.reset();
        this.#activity.reset();
        this.#jump.reset();
        this.#jumped = false;
      } else if (body) {
        const torso = this.#lanes.torso ?? body.torso;
        this.#wiggle.update(body, torso);
        if (this.#jump.update(body, torso)) this.#jumped = true;
        this.#activity.update(frame, body, torso, this.#read);
      }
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
