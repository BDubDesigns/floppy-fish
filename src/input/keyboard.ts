import type { Controls } from '../core/state';

/** Plays without a camera: hold Space (or the up arrow) to swim. */
export class Keyboard {
  readonly #held = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => {
      if (['Space', 'ArrowUp'].includes(event.code)) event.preventDefault();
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
    return { swim: this.#held.has('Space') || this.#held.has('ArrowUp') ? 1 : 0 };
  }
}
