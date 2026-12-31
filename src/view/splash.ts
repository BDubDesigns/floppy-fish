import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { GameData } from '../data';

interface Drop {
  at: THREE.Vector3;
  speed: THREE.Vector3;
  turn: number;
}

/** Things flying off the fish: a few at a gentle wiggle, a mess at a big one. Looks only. */
export class Splash {
  readonly object: THREE.InstancedMesh;
  readonly #data: GameData['splash'];
  readonly #rng: Rng;
  readonly #drops: Drop[];
  readonly #place = new THREE.Object3D();
  #next = 0;
  #owed = 0;

  constructor(data: GameData['splash'], shape: THREE.BufferGeometry, seed: string) {
    this.#rng = new Rng(seed);
    this.#data = data;
    this.object = new THREE.InstancedMesh(
      shape,
      new THREE.MeshLambertMaterial({ flatShading: true }),
      data.drops,
    );
    this.object.frustumCulled = false;
    const colour = new THREE.Color();
    for (let i = 0; i < data.drops; i++) {
      this.object.setColorAt(i, colour.set(data.colours[i % data.colours.length] ?? 0xffffff));
    }
    // Under the water is out of use.
    this.#drops = Array.from({ length: data.drops }, () => ({
      at: new THREE.Vector3(0, -1, 0),
      speed: new THREE.Vector3(),
      turn: 0,
    }));
  }

  /** `riverMps` is how fast the water slides past the fish, which carries the drops with it. */
  render(xM: number, effort: number, riverMps: number, dtS: number): void {
    const { perS, upMps, outMps, gravityMps2, sizeM, tumblePerS } = this.#data;
    this.#owed += effort * perS * dtS;
    for (; this.#owed >= 1; this.#owed--) {
      const drop = this.#drops[this.#next];
      this.#next = (this.#next + 1) % this.#drops.length;
      if (!drop) continue;
      const side = this.#rng.range(-1, 1);
      drop.at.set(xM + side * 0.4, 0, this.#rng.range(-0.3, 0.7));
      drop.speed.set(side * outMps, upMps * this.#rng.range(0.5, 1), this.#rng.range(0, outMps));
    }
    this.#drops.forEach((drop, i) => {
      const { at, speed } = drop;
      if (at.y >= 0) {
        speed.y -= gravityMps2 * dtS;
        at.addScaledVector(speed, dtS);
        at.z += riverMps * dtS;
        drop.turn += tumblePerS * Math.PI * 2 * dtS;
      }
      this.#place.position.copy(at);
      // Each from its own angle, or they'd tumble in step.
      this.#place.rotation.set(drop.turn + i, i * 2, drop.turn * 0.6);
      this.#place.scale.setScalar(at.y >= 0 ? sizeM : 0);
      this.#place.updateMatrix();
      this.object.setMatrixAt(i, this.#place.matrix);
    });
    this.object.instanceMatrix.needsUpdate = true;
  }
}
