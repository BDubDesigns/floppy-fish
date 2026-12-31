import type { GameData } from '../data';
import type { Body } from './body';

/** One part of her, moving along one line. */
class Track {
  readonly #slack: number;
  readonly #windowS: number;
  #at: number | null = null;
  #moves: { tS: number; by: number }[] = [];

  constructor(slack: number, windowS: number) {
    this.#slack = slack;
    this.#windowS = windowS;
  }

  /** Adds a sample. Says whether it really moved, not just trembled inside the slack. */
  add(value: number, tS: number): boolean {
    this.#at ??= value;
    const off = value - this.#at;
    // Like a dog on a loose lead: it's only pulled along once the lead is tight.
    const over = Math.abs(off) - this.#slack;
    // A hair over is rounding: right after a pull, the lead is exactly tight.
    if (over < 1e-9) return false;
    const by = Math.sign(off) * over;
    this.#at += by;
    this.#moves.push({ tS, by });
    return true;
  }

  /** Movement that went back on itself, per second: a step one way adds up to none. */
  backAndForthPerS(tS: number): number {
    this.#moves = this.#moves.filter((move) => tS - move.tS < this.#windowS);
    let path = 0;
    let net = 0;
    for (const { by } of this.#moves) {
      path += Math.abs(by);
      net += by;
    }
    return (path - Math.abs(net)) / this.#windowS;
  }
}

/**
 * How hard she's wiggling. It adds up how far her hips, shoulders and arms moved over the last
 * moment and takes away how far they got. A wiggle goes back and forth, so almost all of it counts;
 * a step to the next lane only goes one way, so it doesn't.
 */
export class WiggleMeter {
  readonly #data: GameData['wiggle'];
  #tracks = new Map<string, Track>();
  #movedS = -Infinity;
  #perS = 0;

  constructor(data: GameData['wiggle']) {
    this.#data = data;
  }

  /** Torsos per second, back and forth: the number the data's thresholds are about. */
  get perS(): number {
    return this.#perS;
  }

  /** Feed it every new look at her, with her settled torso length as the ruler. */
  update(body: Body, torso: number): void {
    const { hips, shoulders, arms } = this.#data.parts;
    const { tS } = body;
    let most = 0;
    const measure = (name: string, value: number, counts: number): void => {
      let track = this.#tracks.get(name);
      if (!track) {
        track = new Track(this.#data.slackTorsos, this.#data.windowS);
        this.#tracks.set(name, track);
      }
      if (track.add(value / torso, tS) && counts > 0) this.#movedS = tS;
      most = Math.max(most, track.backAndForthPerS(tS) * counts);
    };
    measure('hips', body.hipsX, hips);
    measure('shoulders', body.shouldersX, shoulders);
    // Arms are measured from her shoulders, so carrying them along in a step is no wiggle.
    for (const [name, wrist] of [
      ['left', body.leftWrist],
      ['right', body.rightWrist],
    ] as const) {
      if (wrist) {
        measure(`${name} across`, wrist.x - body.shouldersX, arms);
        measure(`${name} up`, wrist.y - body.shouldersY, arms);
      } else {
        // Out of sight: start over when it's back, or the jump would count.
        this.#tracks.delete(`${name} across`);
        this.#tracks.delete(`${name} up`);
      }
    }
    this.#perS = most;
  }

  /** How hard the fish swims now: 0 when she's still, up to 1. */
  swim(nowS: number): number {
    const { startPerS, fullPerS, gentlest, stillS } = this.#data;
    // The moment she stops, the fish does: it doesn't wait for the window to run out.
    if (nowS - this.#movedS > stillS || this.#perS < startPerS) return 0;
    const share = Math.min(1, (this.#perS - startPerS) / (fullPerS - startPerS));
    return gentlest + (1 - gentlest) * share;
  }

  reset(): void {
    this.#tracks.clear();
    this.#movedS = -Infinity;
    this.#perS = 0;
  }
}
