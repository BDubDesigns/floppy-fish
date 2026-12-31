import { nextLane, type Lane } from '../core/lanes';
import type { Controls } from '../core/state';

const SWIM = ['Space'];
const JUMP = 'ArrowUp';
const WILD = ['ShiftLeft', 'ShiftRight'];
const STEPS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

/** Plays without a camera: the left and right arrows change lanes, and Space swims, and up jumps.
 * Shift with it goes bananas. */
export class Keyboard {
  readonly #held = new Set<string>();
  #lane: Lane = 0;
  #jump = false;

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      // Space on a button presses it, as anywhere else.
      if (event.target instanceof HTMLButtonElement) return;
      const by = STEPS[event.code];
      if (by !== undefined || event.code === JUMP || SWIM.includes(event.code))
        event.preventDefault();
      if (by !== undefined && !event.repeat) this.#lane = nextLane(this.#lane, by);
      if (event.code === JUMP && !event.repeat) this.#jump = true;
      this.#held.add(event.code);
    });
    target.addEventListener('keyup', (event) => {
      this.#held.delete(event.code);
    });
    // A key let go while the window is in the background never says so.
    target.addEventListener('blur', () => {
      this.#held.clear();
    });
  }

  /** What's held now, and whether up was pressed since the last time. */
  read(): Controls {
    const jump = this.#jump;
    this.#jump = false;
    const held = (code: string): boolean => this.#held.has(code);
    const swim = SWIM.some(held) ? 1 : 0;
    return { swim, wild: swim && WILD.some(held) ? 1 : 0, lane: this.#lane, jump };
  }
}
