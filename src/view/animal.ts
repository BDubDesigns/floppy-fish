import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { GameData } from '../data';

type Animal = GameData['obstacles']['animals']['bobcat'];

/**
 * An animal with its back feet at the bank and both front paws out over the river, as far as the
 * rules say they reach. Built for the left bank: +x is the river, +z is toward whoever is playing.
 */
export class AnimalView {
  readonly object = new THREE.Group();
  /** All of it but the foam, so it can come out of the trees. */
  readonly #body = new THREE.Group();
  readonly #head = new THREE.Group();
  readonly #tail = new THREE.Group();
  readonly #nearArm = new THREE.Group();
  readonly #foam = new THREE.Group();
  readonly #reachM: number;
  readonly #bankM: number;

  constructor(animal: Animal, data: GameData) {
    const { reachM, pawsM, bodyM: r, ears, spots, colours } = animal;
    this.#reachM = reachM;
    this.#bankM = data.river.bank.heightM;
    const paint = (color: number): THREE.Material =>
      new THREE.MeshLambertMaterial({ color, flatShading: true });
    const fur = paint(colours.fur);
    const light = paint(colours.light);
    const dark = paint(colours.dark);
    const lump = new THREE.IcosahedronGeometry(1, 2);
    const ball = (
      material: THREE.Material,
      [x, y, z]: [number, number, number],
      [sx, sy, sz]: [number, number, number],
    ): THREE.Mesh => {
      const mesh = new THREE.Mesh(lump, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      return mesh;
    };
    /** A round-ended limb from one place to another. */
    const limb = (from: THREE.Vector3, to: THREE.Vector3, radius: number): THREE.Mesh => {
      const along = to.clone().sub(from);
      const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, along.length(), 3, 8), fur);
      mesh.position.copy(from).addScaledVector(along, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
      return mesh;
    };

    // Back feet at the water's edge, chest over the river.
    const chest = new THREE.Vector3(reachM * 0.4, r * 1.45, 0);
    const hip = new THREE.Vector3(chest.x - r * 2.7, r * 1.75, 0);
    this.#body.add(limb(hip, chest, r * 0.82));
    this.#body.add(ball(fur, [hip.x, hip.y, 0], [r * 1.05, r * 1.08, r]));
    this.#body.add(ball(fur, [chest.x, chest.y, 0], [r, r * 1.02, r * 0.98]));
    this.#body.add(
      ball(light, [chest.x + r * 0.22, chest.y - r * 0.2, 0], [r * 0.86, r * 0.82, r * 0.8]),
    );
    for (const z of [-0.6, 0.6]) {
      const foot = new THREE.Vector3(hip.x - r * 0.1, r * 0.3, z * r);
      this.#body.add(limb(new THREE.Vector3(hip.x, hip.y - r * 0.3, z * r), foot, r * 0.36));
    }

    // Both arms, out to exactly as far as it reaches.
    const pawM = r * 0.42;
    for (const side of [-1, 1]) {
      const arm = side > 0 ? this.#nearArm : new THREE.Group();
      arm.position.set(chest.x, chest.y, side * r * 0.5);
      const paw = new THREE.Vector3(
        reachM - pawM * 1.1 - arm.position.x,
        data.river.waves.heightM + pawM * 0.5 - arm.position.y,
        side * (pawsM - pawM) - arm.position.z,
      );
      arm.add(limb(new THREE.Vector3(), paw, r * 0.38));
      arm.add(ball(fur, [paw.x, paw.y, paw.z], [pawM * 1.1, pawM * 0.75, pawM]));
      // Toes, so they read as paws.
      for (const toe of [-0.55, 0, 0.55]) {
        const size = pawM * 0.32;
        arm.add(
          ball(
            light,
            [paw.x + pawM * 0.78, paw.y + pawM * 0.2, paw.z + toe * pawM],
            [size, size, size],
          ),
        );
      }
      this.#body.add(arm);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(pawM * 1.15, pawM * 1.6, 20).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: data.river.colours.foam,
          transparent: true,
          opacity: data.river.foam.opacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      ring.position.set(reachM - pawM * 1.1, data.river.waves.heightM, side * (pawsM - pawM));
      this.#foam.add(ring);
    }

    // The head faces +x, then turns to look at the fish coming up the river.
    const h = r * 0.95;
    this.#head.position.set(chest.x + r * 0.35, chest.y + r * 1.15, r * 0.35);
    this.#head.add(ball(fur, [0, 0, 0], [h * 0.92, h * 0.88, h]));
    this.#head.add(ball(light, [h * 0.72, -h * 0.26, 0], [h * 0.46, h * 0.34, h * 0.46]));
    this.#head.add(ball(dark, [h * 1.12, -h * 0.1, 0], [h * 0.13, h * 0.12, h * 0.18]));
    for (const z of [-1, 1]) {
      // Big round friendly eyes, with a glint.
      this.#head.add(ball(light, [h * 0.76, h * 0.2, z * h * 0.38], [h * 0.14, h * 0.22, h * 0.2]));
      this.#head.add(
        ball(paint(colours.eye), [h * 0.83, h * 0.2, z * h * 0.37], [h * 0.11, h * 0.17, h * 0.15]),
      );
      this.#head.add(ball(dark, [h * 0.9, h * 0.2, z * h * 0.36], [h * 0.07, h * 0.12, h * 0.08]));
      if (ears === 'round') {
        this.#head.add(ball(fur, [0, h * 0.82, z * h * 0.68], [h * 0.18, h * 0.34, h * 0.34]));
        this.#head.add(
          ball(light, [h * 0.12, h * 0.82, z * h * 0.68], [h * 0.1, h * 0.2, h * 0.2]),
        );
      } else {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(h * 0.32, h * 0.7, 5), fur);
        ear.position.set(0, h * 0.95, z * h * 0.55);
        // A bobcat's ears end in dark tufts, and its cheeks in light ones.
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(h * 0.08, h * 0.4, 4), dark);
        tuft.position.set(0, h * 1.38, z * h * 0.55);
        const cheek = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h * 0.6, 5), light);
        cheek.position.set(h * 0.15, -h * 0.42, z * h * 0.9);
        cheek.rotation.x = z * 2.3;
        this.#head.add(ear, tuft, cheek);
      }
    }
    this.#head.rotation.y = -1.05;
    this.#body.add(this.#head);

    // A stub of a tail, dark at the end.
    this.#tail.position.set(hip.x - r * 0.8, hip.y + r * 0.5, 0);
    this.#tail.add(ball(fur, [-r * 0.2, r * 0.1, 0], [r * 0.32, r * 0.24, r * 0.24]));
    this.#tail.add(ball(dark, [-r * 0.44, r * 0.2, 0], [r * 0.2, r * 0.2, r * 0.2]));
    this.#body.add(this.#tail);

    // Spots along the back and the side she sees, half sunk into the fur.
    const rng = new Rng('spots');
    for (let i = 0; i < spots; i++) {
      const at = hip.clone().lerp(chest, rng.range(0, 0.85));
      const round = rng.range(-0.3, 1.5);
      const size = r * rng.range(0.1, 0.17);
      const out = at.x < hip.x + r * 0.6 ? r * 0.97 : r * 0.82;
      this.#body.add(
        ball(
          dark,
          [at.x, at.y + Math.sin(round) * out, Math.cos(round) * out],
          [size * 1.2, size, size],
        ),
      );
    }
    this.object.add(this.#body, this.#foam);
  }

  /** `out` runs from 0 (back in the trees) to 1 (at full stretch). */
  render(out: number, timeS: number): void {
    this.#body.position.set((out - 1) * this.#reachM, (1 - out) * this.#bankM, 0);
    this.#foam.visible = out === 1;
    // It pats at the water and looks about, but stays where it is.
    this.#nearArm.rotation.z = Math.max(0, Math.sin(timeS * 2.4)) * 0.12;
    this.#head.rotation.x = Math.sin(timeS * 1.3) * 0.1;
    this.#tail.rotation.y = Math.sin(timeS * 3) * 0.4;
  }
}
