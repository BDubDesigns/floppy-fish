import type { GameData } from '../data';
import type { Body } from './body';
import { BONES, POINT, type Landmark, type PoseFrame } from './pose';

/** The piece of the camera's picture around her, in shares of the picture (not mirrored). */
export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Reads a crop as `columns` by `rows` brightnesses, 0 to 255. Null if it can't. */
export type ReadPicture = (crop: Crop, columns: number, rows: number) => Uint8Array | null;

interface Sample {
  tS: number;
  light: Uint8Array;
  /** 1 where she is. */
  inside: Uint8Array;
}

/** How far a place is from a line between two places. */
function distance(x: number, y: number, a: Landmark, b: Landmark): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const long = dx * dx + dy * dy;
  const along = long === 0 ? 0 : ((x - a.x) * dx + (y - a.y) * dy) / long;
  const share = Math.min(1, Math.max(0, along));
  return Math.hypot(x - a.x - share * dx, y - a.y - share * dy);
}

/**
 * How much of her is moving, whatever way she does it: the share of the picture inside her outline
 * that changes from one moment to the next. The skeleton says where her outline is. The picture
 * itself is only compared with the one before, in memory, as a few hundred grey squares.
 *
 * Three things aren't wiggles, and are kept out:
 * - anything behind her or beside her, by looking inside her outline only;
 * - the light, or the camera getting used to it, by taking away what changed all over;
 * - a step to the next lane, by moving the crop along with her and not counting while she travels.
 */
export class ActivityMeter {
  readonly #data: GameData['activity'];
  #samples: Sample[] = [];
  /** Changes that don't count yet: it might be the start of a step. */
  #waiting: { tS: number; changed: number }[] = [];
  #path: { tS: number; x: number }[] = [];
  /** The middle of the crop, in picture heights. It stays put until she pulls it along. */
  #at: { x: number; y: number } | null = null;
  #level = 0;
  #levelS: number | null = null;

  constructor(data: GameData['activity']) {
    this.#data = data;
  }

  /** The share of her that's moving, 0 to 1, smoothed a little. */
  get level(): number {
    return this.#level;
  }

  /** Feed it every new look at her, with her settled torso length as the ruler. */
  update(frame: PoseFrame, body: Body, torso: number, read: ReadPicture): void {
    const { crop, gapS, staleS, travel } = this.#data;
    const { tS, aspect } = body;
    // Back to the picture's own way round.
    const x = aspect - (body.hipsX + body.shouldersX) / 2;
    const y = body.shouldersY + torso / 2;

    this.#path.push({ tS, x });
    this.#path = this.#path.filter((spot) => tS - spot.tS <= travel.windowS);
    const xs = this.#path.map((spot) => spot.x);
    const travelling = (Math.max(...xs) - Math.min(...xs)) / torso > travel.torsos;

    const pull = (from: number, to: number, leash: number): number =>
      Math.min(Math.max(from, to - leash * torso), to + leash * torso);
    const { across, up } = crop.leashTorsos;
    this.#at = this.#at ? { x: pull(this.#at.x, x, across), y: pull(this.#at.y, y, up) } : { x, y };

    const light = read(
      {
        x: (this.#at.x - (crop.wideTorsos * torso) / 2) / aspect,
        y: this.#at.y - crop.upTorsos * torso,
        width: (crop.wideTorsos * torso) / aspect,
        height: (crop.upTorsos + crop.downTorsos) * torso,
      },
      crop.columns,
      crop.rows,
    );
    if (travelling || !light) {
      this.#samples = [];
      this.#waiting = [];
      this.#level = 0;
      this.#levelS = null;
      return;
    }
    const sample = { tS, light, inside: this.#outline(frame, this.#at, torso) };
    this.#samples = this.#samples.filter((old) => tS - old.tS <= staleS);
    // The newest one that's long enough ago: a hair less is rounding.
    const before = this.#samples.filter((old) => tS - old.tS >= gapS - 1e-6).at(-1);
    this.#samples.push(sample);
    if (before) this.#waiting.push({ tS, changed: this.#changed(before, sample) });
    const { settleS, waitS } = this.#data;
    for (let next = this.#waiting[0]; next && tS - next.tS >= waitS; next = this.#waiting[0]) {
      this.#waiting.shift();
      const passedS = this.#levelS === null ? 0 : next.tS - this.#levelS;
      this.#levelS = next.tS;
      this.#level += (next.changed - this.#level) * (1 - Math.exp(-passedS / settleS));
    }
  }

  reset(): void {
    this.#samples = [];
    this.#waiting = [];
    this.#path = [];
    this.#at = null;
    this.#level = 0;
    this.#levelS = null;
  }

  /** The squares she fills: a thick stick figure with a round head. */
  #outline(frame: PoseFrame, at: { x: number; y: number }, torso: number): Uint8Array {
    const { crop, outline } = this.#data;
    const { columns, rows } = crop;
    const inside = new Uint8Array(columns * rows);
    const points = frame.landmarks ?? [];
    // Her points in torsos from the middle of the crop.
    const place = (index: number): Landmark | null => {
      const point = points[index];
      if (!point || point.visibility < outline.minVisibility) return null;
      return {
        x: (point.x * frame.aspect - at.x) / torso,
        y: (point.y - at.y) / torso,
        visibility: point.visibility,
      };
    };
    const lines: { a: Landmark; b: Landmark; thick: number }[] = [];
    const add = (a: Landmark | null, b: Landmark | null, thick: number): void => {
      if (a && b) lines.push({ a, b, thick });
    };
    for (const [from, to] of BONES) add(place(from), place(to), outline.limbTorsos);
    // Fill her middle in: from each shoulder to the other hip.
    add(place(POINT.leftShoulder), place(POINT.rightHip), outline.limbTorsos);
    add(place(POINT.rightShoulder), place(POINT.leftHip), outline.limbTorsos);
    const nose = place(POINT.nose);
    add(nose, nose, outline.headTorsos);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = ((column + 0.5) / columns - 0.5) * crop.wideTorsos;
        const y = ((row + 0.5) / rows) * (crop.upTorsos + crop.downTorsos) - crop.upTorsos;
        // Outside the picture there's nothing to see.
        const pictureX = (at.x + x * torso) / frame.aspect;
        const pictureY = at.y + y * torso;
        if (pictureX < 0 || pictureX > 1 || pictureY < 0 || pictureY > 1) continue;
        if (lines.some(({ a, b, thick }) => distance(x, y, a, b) < thick)) {
          inside[row * columns + column] = 1;
        }
      }
    }
    return inside;
  }

  /** The share of her that changed between two samples. */
  #changed(before: Sample, now: Sample): number {
    const { noise, clear } = this.#data.light;
    let size = 0;
    const off: number[] = [];
    for (let i = 0; i < now.light.length; i++) {
      if (now.inside[i]) size++;
      // Where she was counts too: an arm that left is a change where it used to be.
      if (now.inside[i] || before.inside[i]) off.push((now.light[i] ?? 0) - (before.light[i] ?? 0));
    }
    if (size === 0) return 0;
    // What everything did together is the light, not her. The middle one isn't fooled by an arm.
    const together = [...off].sort((a, b) => a - b)[Math.floor(off.length / 2)] ?? 0;
    let changed = 0;
    for (const by of off) {
      const share = (Math.abs(by - together) - noise) / (clear - noise);
      changed += Math.min(1, Math.max(0, share));
    }
    return Math.min(1, changed / size);
  }
}
