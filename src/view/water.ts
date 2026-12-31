import * as THREE from 'three';
import type { GameData } from '../data';

/** The river's surface: low, faceted ripples that belong to the river, so swimming passes them. */
export class Water {
  readonly object: THREE.Mesh;
  readonly #waves: GameData['river']['waves'];
  readonly #position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;

  constructor(river: GameData['river']) {
    this.#waves = river.waves;
    const length = river.aheadM + river.behindM;
    const geometry = new THREE.PlaneGeometry(
      river.widthM,
      length,
      Math.ceil(river.widthM / river.waves.cellM),
      Math.ceil(length / river.waves.cellM),
    )
      .rotateX(-Math.PI / 2)
      .translate(0, 0, river.behindM - length / 2);
    this.#position = geometry.getAttribute('position');
    this.object = new THREE.Mesh(
      geometry,
      new THREE.MeshPhongMaterial({
        color: river.colours.water,
        flatShading: true,
        shininess: 60,
        specular: 0x335566,
      }),
    );
    this.object.frustumCulled = false;
  }

  render(distanceM: number, timeS: number): void {
    const { heightM, lengthM, speedRadPerS } = this.#waves;
    const perM = (Math.PI * 2) / lengthM;
    const t = timeS * speedRadPerS;
    for (let i = 0; i < this.#position.count; i++) {
      const x = this.#position.getX(i) * perM;
      const along = (this.#position.getZ(i) - distanceM) * perM;
      const wave = Math.sin(along + x * 0.6 + t) + Math.sin(x * 1.3 - along * 0.7 + t * 1.4);
      this.#position.setY(i, (wave / 2) * heightM);
    }
    this.#position.needsUpdate = true;
  }
}
