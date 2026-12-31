import { LANES, type Lane, type Spots } from '../core/lanes';
import type { GameData } from '../data';
import './style.css';

type Words = GameData['words'];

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

const SVG = 'http://www.w3.org/2000/svg';

/** What sits on top of the river: the start card, one line of help, and the map of her spots. */
export class Ui {
  readonly #card: HTMLElement;
  readonly #problem: HTMLElement;
  readonly #message: HTMLElement;
  readonly #messageText: HTMLElement;
  readonly #again: HTMLButtonElement;
  readonly #spots: SpotsMap;
  readonly #readout: HTMLElement;
  readonly #hearts: HTMLElement;

  constructor(words: Words, on: { camera: () => void; keyboard: () => void; again: () => void }) {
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
    this.#spots = new SpotsMap(root);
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

  drawSpots(spots: Spots | null, lane: Lane): void {
    this.#spots.draw(spots, lane);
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

/**
 * The camera's picture as a small map: her three spots, and a dot where she is. Never the video
 * itself. It shows where the pillows go.
 */
class SpotsMap {
  readonly #svg = document.createElementNS(SVG, 'svg');
  readonly #circles: SVGCircleElement[];
  readonly #her: SVGCircleElement;

  constructor(parent: HTMLElement) {
    this.#svg.setAttribute('class', 'spots');
    this.#svg.setAttribute('aria-hidden', 'true');
    const circle = (className: string, y: number): SVGCircleElement => {
      const element = document.createElementNS(SVG, 'circle');
      element.setAttribute('class', className);
      element.setAttribute('cy', String(y));
      this.#svg.append(element);
      return element;
    };
    this.#circles = LANES.map(() => circle('spot', 0.62));
    this.#her = circle('her', 0.62);
    this.#her.setAttribute('r', '0.07');
    this.#her.setAttribute('stroke-width', '0.02');
    parent.append(this.#svg);
  }

  draw(spots: Spots | null, lane: Lane): void {
    this.#svg.toggleAttribute('hidden', !spots);
    if (!spots) return;
    this.#svg.setAttribute('viewBox', `0 0 ${spots.aspect} 1`);
    LANES.forEach((each, i) => {
      const circle = this.#circles[i];
      circle?.setAttribute('cx', String(spots.middleX + each * spots.stepX));
      circle?.setAttribute('r', String(Math.min(0.16, spots.stepX * 0.42)));
      circle?.classList.toggle('on', each === lane);
    });
    this.#her.setAttribute('cx', String(spots.x));
  }
}
