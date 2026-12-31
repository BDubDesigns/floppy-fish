import * as THREE from 'three';
import type { GameData } from '../data';

const RAD = Math.PI / 180;

/**
 * The fish: it lies on its side at the top of the water, one big eye to the sky, and flaps all the
 * time. Built from the data's sizes, nose up the river (-z).
 */
export class FishView {
  readonly object = new THREE.Group();
  readonly #spin = new THREE.Group();
  readonly #body = new THREE.Group();
  readonly #tail = new THREE.Group();
  readonly #fin = new THREE.Group();
  readonly #data: GameData['fish'];
  /** Where it is in its flap (radians). It only drives looks, so the view keeps it. */
  #phase = 0;
  /** How far through a leap it is, 0 to 1, or null in the water; and how many it's done. */
  #leap: number | null = null;
  #leaps = 0;

  constructor(data: GameData['fish']) {
    this.#data = data;
    const { lengthM, heightM, thicknessM, colours } = data;
    const paint = (color: number): THREE.Material =>
      new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
    // Fins are flat: some light of their own, or the side facing the water turns black.
    const finPaint = new THREE.MeshLambertMaterial({
      color: colours.fin,
      emissive: colours.fin,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide,
    });
    const ball = new THREE.SphereGeometry(0.5, 20, 14);

    const body = new THREE.Mesh(ball, paint(colours.body));
    body.scale.set(heightM, thicknessM, lengthM);
    // The belly is the fish's own front, which on its side is one edge of it.
    const belly = new THREE.Mesh(ball, paint(colours.belly));
    belly.scale.set(heightM * 0.55, thicknessM * 0.94, lengthM * 0.8);
    belly.position.x = heightM * 0.24;

    const flat = (points: [number, number][]): THREE.Mesh => {
      const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
      return new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), finPaint);
    };
    const h = heightM;
    const l = lengthM;
    // The tail hangs off the back of the body and swings from there.
    this.#tail.position.z = l * 0.44;
    this.#tail.add(
      flat([
        [0, -0.08 * l],
        [-0.55 * h, 0.4 * l],
        [0, 0.26 * l],
        [0.55 * h, 0.4 * l],
      ]),
    );
    const back = flat([
      [-0.4 * h, -0.2 * l],
      [-0.85 * h, 0.14 * l],
      [-0.36 * h, 0.22 * l],
    ]);
    // The side fin on top waves at her as it flaps.
    this.#fin.position.set(h * 0.08, thicknessM * 0.46, l * 0.1);
    this.#fin.add(
      flat([
        [-0.1 * h, 0],
        [-0.2 * h, 0.27 * l],
        [0.22 * h, 0.27 * l],
        [0.1 * h, 0],
      ]),
    );

    const eye = new THREE.Mesh(ball, paint(colours.eye));
    const eyeM = h * 0.36;
    eye.scale.setScalar(eyeM);
    eye.position.set(-h * 0.08, thicknessM * 0.42, -l * 0.27);
    const pupil = new THREE.Mesh(ball, paint(colours.pupil));
    pupil.scale.setScalar(eyeM * 0.58);
    // Looking back up at whoever is behind it.
    pupil.position.copy(eye.position).add(new THREE.Vector3(0, eyeM * 0.27, eyeM * 0.16));

    this.#body.add(body, belly, back, this.#tail, this.#fin, eye, pupil);
    this.#spin.add(this.#body);
    this.object.add(this.#spin);
  }

  /** `effort` runs from 0 (floating still) to 1 (swimming flat out), and `wild` from 0 to 1. */
  render(effort: number, wild: number, dtS: number): void {
    const { idle, swim, wild: bananas } = this.#data.flap;
    const { lerp } = THREE.MathUtils;
    const mix = (key: keyof typeof idle): number =>
      lerp(lerp(idle[key], swim[key], effort), bananas[key], wild);
    this.#phase = (this.#phase + dtS * mix('perS') * Math.PI * 2) % (Math.PI * 2);
    const swing = Math.sin(this.#phase);
    // On its side, a fish's side-to-side swim turns into up and down: head up, tail down, flop.
    this.#body.rotation.x = swing * mix('bodyDeg') * RAD;
    this.#body.rotation.z = Math.cos(this.#phase) * mix('rollDeg') * RAD;
    this.#tail.rotation.x = Math.sin(this.#phase - 1) * mix('tailDeg') * RAD;
    this.#fin.rotation.x = -Math.abs(swing) * mix('bodyDeg') * RAD;
    this.#body.position.y = this.#data.floatM + Math.abs(swing) * mix('hopM');
    this.#leapAbout(wild, dtS);
  }

  /** Up and over: call after render. `left` runs from 1 at take-off to 0 back in the water. */
  jump(heightM: number, left: number, noseDeg: number): void {
    const flying = left > 0;
    // A bananas leap on the way doesn't add up, or it would fly out of the picture.
    this.object.position.y = Math.max(this.object.position.y, heightM);
    // Nose up on the way up, and down on the way down.
    this.object.rotation.x = flying ? (left * 2 - 1) * noseDeg * RAD : 0;
  }

  /** Leap after leap while it's going bananas, always finishing the one it's in. */
  #leapAbout(wild: number, dtS: number): void {
    const { from, highM, perS, turns, stretch } = this.#data.leap;
    if (this.#leap !== null) {
      this.#leap += dtS * perS;
      if (this.#leap >= 1) {
        this.#leap = null;
        this.#leaps++;
      }
    }
    if (this.#leap === null && wild >= from) this.#leap = 0;
    const along = this.#leap ?? 0;
    const up = Math.sin(along * Math.PI);
    const turn = THREE.MathUtils.smoothstep(along, 0, 1) * turns * Math.PI * 2;
    // A roll, a somersault, a spin like a propeller, and round again.
    const way = this.#leaps % 3;
    this.object.position.y = up * highM;
    this.#spin.rotation.set(way === 1 ? turn : 0, way === 2 ? turn : 0, way === 0 ? turn : 0);
    this.#spin.scale.setScalar(1 + up * stretch);
  }
}
