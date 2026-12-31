import { nextLane, type Lane } from '../core/lanes';
import type { Controls } from '../core/state';

const SWIM = ['Space', 'ArrowUp'];
const WILD = ['ShiftLeft', 'ShiftRight'];
const STEPS: Record<string, -1 | 1> = { ArrowLeft: -1, ArrowRight: 1 };

/** Plays without a camera: the left and right arrows change lanes, and Space (or up) swims.
 * Shift with it goes bananas. */
export class Keyboard {
  readonly #held = new Set<string>();
  #lane: Lane = 0;

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      // Space on a button presses it, as anywhere else.
      if (event.target instanceof HTMLButtonElement) return;
      const by = STEPS[event.code];
      if (by !== undefined || SWIM.includes(event.code)) event.preventDefault();
      if (by !== undefined && !event.repeat) this.#lane = nextLane(this.#lane, by);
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

  read(): Controls {
    const held = (code: string): boolean => this.#held.has(code);
    const swim = SWIM.some(held) ? 1 : 0;
    return { swim, wild: swim && WILD.some(held) ? 1 : 0, lane: this.#lane };
  }
}
