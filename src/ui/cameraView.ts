import { isClear } from '../core/body';
import { LANES, type Lane, type Spots } from '../core/lanes';
import { BONES, POINT, type Landmark, type PoseFrame } from '../core/pose';
import type { GameData } from '../data';

const SVG = 'http://www.w3.org/2000/svg';
type Seen = GameData['tracking']['seen'];

/** The points it can't do without: shoulders and hips. */
const NEEDED = [POINT.leftShoulder, POINT.rightShoulder, POINT.leftHip, POINT.rightHip];

/** Where the pillows are drawn when her feet are out of the picture. */
const FLOOR_Y = 0.93;

/**
 * A box for the camera's picture, like a mirror: her as a stick figure where the camera sees her,
 * and her three spots on the floor. It's for aiming the camera and laying out the pillows. Her
 * shoulders and hips are dots: green when it sees them, red when it doesn't, stuck to the edge they
 * went out of. It never shows the video.
 */
export class CameraView {
  readonly #svg = document.createElementNS(SVG, 'svg');
  readonly #seen: Seen;
  readonly #lanes: SVGRectElement[];
  readonly #pillows: SVGEllipseElement[];
  readonly #bones: SVGPathElement;
  readonly #head: SVGCircleElement;
  readonly #dots: SVGCircleElement[];
  #floorY = FLOOR_Y;

  constructor(parent: HTMLElement, seen: Seen) {
    this.#seen = seen;
    this.#svg.setAttribute('class', 'camera-view');
    this.#svg.setAttribute('role', 'img');
    this.#svg.setAttribute('aria-label', 'What the camera sees');
    const add = <K extends keyof SVGElementTagNameMap>(tag: K, name: string) => {
      const element = document.createElementNS(SVG, tag);
      element.setAttribute('class', name);
      this.#svg.append(element);
      return element;
    };
    this.#lanes = LANES.map(() => add('rect', 'lane'));
    this.#pillows = LANES.map(() => add('ellipse', 'pillow'));
    this.#bones = add('path', 'bones');
    this.#head = add('circle', 'head');
    this.#dots = NEEDED.map(() => add('circle', 'dot'));
    parent.append(this.#svg);
  }

  /** Hides it, or shows it: big while she's finding her place, smaller once she plays. */
  show(size: 'hidden' | 'big' | 'small'): void {
    this.#svg.toggleAttribute('hidden', size === 'hidden');
    this.#svg.classList.toggle('big', size === 'big');
  }

  draw(frame: PoseFrame | null, spots: Spots | null, lane: Lane): void {
    const aspect = frame?.aspect ?? spots?.aspect ?? 16 / 9;
    this.#svg.setAttribute('viewBox', `0 0 ${aspect} 1`);
    this.#drawHer(frame?.landmarks ?? null, aspect);
    this.#drawSpots(spots, lane);
  }

  #drawHer(points: readonly Landmark[] | null, aspect: number): void {
    const at = (point: Landmark) => ({ x: (1 - point.x) * aspect, y: point.y });
    const clear = (index: number): Landmark | null => {
      const point = points?.[index];
      return point && isClear(point, this.#seen) ? point : null;
    };

    let path = '';
    for (const [from, to] of BONES) {
      const a = clear(from);
      const b = clear(to);
      if (a && b) path += `M${at(a).x} ${at(a).y}L${at(b).x} ${at(b).y}`;
    }
    this.#bones.setAttribute('d', path);

    const nose = clear(POINT.nose);
    const shoulders = [clear(POINT.leftShoulder), clear(POINT.rightShoulder)];
    this.#head.toggleAttribute('hidden', !nose);
    if (nose) {
      const [left, right] = shoulders;
      // As big as her neck is long, so it fits near and far.
      const neck = left && right ? (left.y + right.y) / 2 - nose.y : 0;
      place(this.#head, at(nose));
      this.#head.setAttribute('r', String(Math.max(0.025, neck * 0.6)));
    }

    NEEDED.forEach((index, i) => {
      const dot = this.#dots[i];
      const point = points?.[index];
      dot?.toggleAttribute('hidden', !point);
      if (!dot || !point) return;
      const { x, y } = at(point);
      place(dot, { x: clamp(x, 0.02, aspect - 0.02), y: clamp(y, 0.02, 0.98) });
      dot.classList.toggle('missing', !isClear(point, this.#seen));
    });

    const feet = [clear(POINT.leftAnkle), clear(POINT.rightAnkle)].filter((foot) => foot !== null);
    // Settles on her feet slowly, so a wiggling foot doesn't shake the pillows.
    const floorY = feet.length > 0 ? Math.max(...feet.map((foot) => foot.y)) + 0.03 : FLOOR_Y;
    this.#floorY += (Math.min(floorY, 0.96) - this.#floorY) * 0.05;
  }

  #drawSpots(spots: Spots | null, lane: Lane): void {
    LANES.forEach((each, i) => {
      const column = this.#lanes[i];
      const pillow = this.#pillows[i];
      for (const element of [column, pillow]) {
        element?.toggleAttribute('hidden', !spots);
        element?.classList.toggle('on', each === lane);
      }
      if (!spots) return;
      const x = spots.middleX + each * spots.stepX;
      column?.setAttribute('x', String(x - spots.stepX * 0.48));
      column?.setAttribute('width', String(spots.stepX * 0.96));
      column?.setAttribute('height', '1');
      pillow?.setAttribute('cx', String(x));
      pillow?.setAttribute('cy', String(this.#floorY));
      pillow?.setAttribute('rx', String(spots.stepX * 0.36));
      pillow?.setAttribute('ry', '0.035');
    });
  }
}

function place(circle: SVGCircleElement, { x, y }: { x: number; y: number }): void {
  circle.setAttribute('cx', String(x));
  circle.setAttribute('cy', String(y));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
