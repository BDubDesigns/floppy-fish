import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { GameData } from '../data';

/** The rock, as wide as the rules say it is. */
export class RockView {
  readonly object = new THREE.Group();

  constructor(data: GameData) {
    const { radiusM, colour, seed } = data.obstacles.rock;
    const rng = new Rng(seed);
    const geometry = new THREE.IcosahedronGeometry(radiusM, 1);
    // Knock the corners in a little, never out, so it's no bigger than it says. Corners that meet
    // share a place, so they move together.
    const position = geometry.getAttribute('position');
    const dents = new Map<string, number>();
    const corner = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      corner.fromBufferAttribute(position, i);
      const key = corner
        .toArray()
        .map((n) => n.toFixed(3))
        .join();
      const dent = dents.get(key) ?? rng.range(0.82, 1);
      dents.set(key, dent);
      position.setXYZ(i, corner.x * dent, corner.y * dent, corner.z * dent);
    }
    const rock = new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({ color: colour, flatShading: true }),
    );
    rock.position.y = radiusM * 0.25;
    const foam = new THREE.Mesh(
      new THREE.RingGeometry(radiusM * 0.85, radiusM * 1.18, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: data.river.colours.foam,
        transparent: true,
        opacity: data.river.foam.opacity,
        depthWrite: false,
      }),
    );
    foam.position.y = data.river.waves.heightM;
    this.object.add(rock, foam);
  }
}
