import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { GameData } from '../data';

type River = GameData['river'];

/** One thing standing in the stretch: `z` runs from 0 (near) to -stretchM. */
interface Spot {
  x: number;
  y: number;
  z: number;
  scale: THREE.Vector3Like;
  turn: number;
  colour: number;
}

/**
 * The same spots, once per stretch, as one instanced mesh. The whole river slides toward the camera
 * and jumps back a stretch at a time, so nothing is moved one by one.
 */
function repeat(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  spots: readonly Spot[],
  river: River,
): THREE.InstancedMesh {
  const copies = Math.ceil((river.aheadM + river.behindM) / river.stretchM) + 1;
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length * copies);
  const place = new THREE.Object3D();
  const colour = new THREE.Color();
  let index = 0;
  for (let copy = 0; copy < copies; copy++) {
    for (const spot of spots) {
      place.position.set(spot.x, spot.y, river.behindM + spot.z - copy * river.stretchM);
      place.rotation.set(0, spot.turn, 0);
      place.scale.copy(spot.scale);
      place.updateMatrix();
      mesh.setMatrixAt(index, place.matrix);
      mesh.setColorAt(index, colour.set(spot.colour));
      index++;
    }
  }
  // It covers the whole view: culling it by its first copy would blink it out.
  mesh.frustumCulled = false;
  return mesh;
}

/** Everything that stays put in the river while the fish swims past: banks, trees, stones, foam. */
export class Scenery {
  readonly object = new THREE.Group();
  /** What slides past; the banks are the same all the way along, so they needn't. */
  readonly #sliding = new THREE.Group();
  readonly #stretchM: number;

  constructor(river: River, lanes: GameData['lanes']) {
    this.#stretchM = river.stretchM;
    const rng = new Rng(river.seed);
    this.object.add(this.#bank(river, -1), this.#bank(river, 1), this.#sliding);

    const solid = new THREE.MeshLambertMaterial({ flatShading: true });
    const anywhere = (): number => -rng.range(0, river.stretchM);
    const side = (): number => (rng.chance(0.5) ? 1 : -1);

    const trunks: Spot[] = [];
    const leaves: Spot[] = [];
    for (let i = 0; i < river.trees.count; i++) {
      const height = rng.range(river.trees.minHeightM, river.trees.maxHeightM);
      const x =
        side() * (river.widthM / 2 + river.trees.fromWaterM + rng.range(0, river.trees.spreadM));
      const at = { x, y: river.bank.heightM, z: anywhere(), turn: rng.range(0, Math.PI) };
      const wide = height * 0.32;
      trunks.push({
        ...at,
        scale: { x: height * 0.05, y: height * 0.4, z: height * 0.05 },
        colour: river.colours.trunk,
      });
      leaves.push({
        ...at,
        y: at.y + height * 0.25,
        scale: { x: wide, y: height * 0.75, z: wide },
        colour: rng.pick(river.colours.leaves),
      });
    }
    // Both stand on their base, so a spot's y is the ground.
    const trunk = new THREE.CylinderGeometry(1, 1.2, 1, 6).translate(0, 0.5, 0);
    const leaf = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);

    const pebbles = Array.from({ length: river.pebbles.count }, (): Spot => {
      const size = rng.range(river.pebbles.minSizeM, river.pebbles.maxSizeM);
      return {
        x: side() * (river.widthM / 2 + rng.range(0, river.bank.slopeM * 0.5)),
        y: 0,
        z: anywhere(),
        scale: { x: size, y: size * 0.7, z: size },
        turn: rng.range(0, Math.PI),
        colour: river.colours.pebble,
      };
    });

    const foam = Array.from({ length: river.foam.count }, (): Spot => ({
      x: rng.range(-0.48, 0.48) * river.widthM,
      y: river.waves.heightM,
      z: anywhere(),
      scale: {
        x: river.foam.widthM,
        y: 1,
        z: rng.range(river.foam.minLengthM, river.foam.maxLengthM),
      },
      turn: 0,
      colour: river.colours.foam,
    }));
    const foamMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: river.foam.opacity,
      depthWrite: false,
    });

    // Dots between the lanes, spaced to fit the stretch exactly so they never jump.
    const dots = Math.max(1, Math.round(river.stretchM / lanes.marks.gapM));
    const marks = [-0.5, 0.5].flatMap((between) =>
      Array.from({ length: dots }, (_, i): Spot => ({
        x: between * lanes.spacingM,
        y: river.waves.heightM * 0.5,
        z: (-i * river.stretchM) / dots,
        scale: { x: lanes.marks.radiusM, y: lanes.marks.radiusM, z: lanes.marks.radiusM },
        turn: 0,
        colour: lanes.marks.colour,
      })),
    );

    this.#sliding.add(
      repeat(new THREE.SphereGeometry(1, 10, 8), solid, marks, river),
      repeat(trunk, solid, trunks, river),
      repeat(leaf, solid, leaves, river),
      repeat(new THREE.IcosahedronGeometry(1, 0), solid, pebbles, river),
      repeat(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), foamMaterial, foam, river),
    );
  }

  /** One bank: a slope up out of the water, then flat grass. */
  #bank(river: River, side: 1 | -1): THREE.Mesh {
    const edge = river.widthM / 2;
    const { widthM, heightM, slopeM } = river.bank;
    const profile = [
      [edge - 0.3, -0.4],
      [edge + slopeM, heightM],
      [edge + widthM, heightM],
    ] as const;
    const points: number[] = [];
    for (const z of [river.behindM, -river.aheadM]) {
      for (const [x, y] of profile) points.push(side * x, y, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setIndex([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]);
    return new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({
        color: river.colours.grass,
        flatShading: true,
        side: THREE.DoubleSide,
      }),
    );
  }

  render(distanceM: number): void {
    this.#sliding.position.z = distanceM % this.#stretchM;
  }
}
