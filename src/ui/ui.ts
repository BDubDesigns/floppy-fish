import type { GameData } from '../data';
import { CameraView } from './cameraView';
import './style.css';

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  parent: HTMLElement,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  parent.append(element);
  return element;
}

/** What sits on top of the river: the start card, one line of help, and what the camera sees. */
export class Ui {
  readonly cameraView: CameraView;
  readonly #card: HTMLElement;
  readonly #problem: HTMLElement;
  readonly #message: HTMLElement;
  readonly #messageText: HTMLElement;
  readonly #again: HTMLButtonElement;
  readonly #readout: HTMLElement;
  readonly #hearts: HTMLElement;

  constructor(data: GameData, on: { camera: () => void; keyboard: () => void; again: () => void }) {
    const { words } = data;
    const root = make('div', document.body, 'ui');

    this.#card = make('section', root, 'card');
    make('h1', this.#card, '', words.title);
    make('p', this.#card, '', words.how);
    make('p', this.#card, '', words.intro);
    this.#problem = make('p', this.#card, 'problem');
    this.#problem.setAttribute('role', 'alert');
    make('button', this.#card, 'main', words.camera).addEventListener('click', on.camera);
    make('p', this.#card, 'small', words.privacy);
    make('button', this.#card, '', words.keyboard).addEventListener('click', on.keyboard);
    make('p', this.#card, 'small', words.keyboardHelp);

    this.#message = make('div', root, 'message');
    this.#message.setAttribute('role', 'status');
    this.#messageText = make('span', this.#message);
    this.#again = make('button', this.#message, '', words.again);
    this.#again.addEventListener('click', on.again);

    this.#hearts = make('div', root, 'hearts');
    this.#hearts.setAttribute('role', 'img');
    this.#hearts.hidden = true;
    this.cameraView = new CameraView(root, data.tracking.seen);
    this.cameraView.show('hidden');
    this.#readout = make('pre', root, 'readout');
    this.#readout.hidden = true;
    this.say('');
  }

  /** The start card, with what went wrong if the camera didn't start. */
  showStart(problem = ''): void {
    this.#card.hidden = false;
    this.#problem.textContent = problem;
    this.#problem.hidden = problem === '';
  }

  hideStart(): void {
    this.#card.hidden = true;
    // Or the next Space would press the button that's gone.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  /** One line at the top, or nothing. `again` adds the button to restart the camera. */
  say(text: string, again = false): void {
    if (this.#messageText.textContent !== text) this.#messageText.textContent = text;
    this.#message.hidden = text === '';
    this.#again.hidden = !again;
  }

  drawHearts(left: number, of: number): void {
    const label = `${left} of ${of} hearts`;
    if (this.#hearts.ariaLabel === label) return;
    this.#hearts.hidden = false;
    this.#hearts.ariaLabel = label;
    this.#hearts.replaceChildren();
    for (let i = 0; i < of; i++) make('span', this.#hearts, i < left ? '' : 'lost', '♥');
  }

  toggleReadout(): void {
    this.#readout.hidden = !this.#readout.hidden;
  }

  /** The live numbers behind the feel, for tuning (the T key). */
  drawReadout(numbers: () => Record<string, string | number>): void {
    if (this.#readout.hidden) return;
    this.#readout.textContent = Object.entries(numbers())
      .map(([name, value]) => `${name.padEnd(12)}${value}`)
      .join('\n');
  }
}
