import * as THREE from 'three';
import type { GameState } from '../core/state';
import type { GameData } from '../data';
import { AnimalView } from './animal';
import { LogView } from './log';
import { RockView } from './rock';

/** Draws whichever obstacle is in the river now. */
export class ObstaclesView {
  readonly object = new THREE.Group();
  readonly #data: GameData;
  readonly #rock: RockView;
  readonly #log: LogView;
  readonly #animals: Record<'bobcat' | 'bear', AnimalView>;

  constructor(data: GameData) {
    this.#data = data;
    const { bobcat, bear } = data.obstacles.animals;
    this.#rock = new RockView(data);
    this.#log = new LogView(data);
    this.#animals = { bobcat: new AnimalView(bobcat, data), bear: new AnimalView(bear, data) };
    this.object.add(
      this.#rock.object,
      this.#log.object,
      this.#animals.bobcat.object,
      this.#animals.bear.object,
    );
  }

  render({ obstacle, distanceM, elapsedS }: GameState): void {
    const { obstacles, lanes, river } = this.#data;
    const { appearM, growM, stretched } = obstacles;
    const aheadM = obstacle.atM - distanceM;
    // It only ever grows, or reaches out, as she swims: if she waits, so does it.
    const shown = THREE.MathUtils.clamp((appearM - aheadM) / growM, 0, 1);
    for (const child of this.object.children) child.visible = false;
    const { kind } = obstacle;
    const view = kind === 'rock' ? this.#rock : kind === 'log' ? this.#log : this.#animals[kind];
    view.object.visible = shown > 0;
    const size = Math.max(shown, 0.001);
    if (view instanceof AnimalView) {
      // Built on the left bank, facing the river; mirrored for the right one.
      view.object.scale.set(-obstacle.lane * size, size, size);
      view.object.position.set((obstacle.lane * river.widthM) / 2, 0, -aheadM);
      const out = THREE.MathUtils.smoothstep(-aheadM, -stretched.fromM, -stretched.byM);
      view.render(out, elapsedS);
    } else {
      view.object.scale.setScalar(size);
      view.object.position.set(obstacle.lane * lanes.spacingM, 0, -aheadM);
    }
  }
}
