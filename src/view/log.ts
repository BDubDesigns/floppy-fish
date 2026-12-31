import * as THREE from 'three';
import { Rng } from '../core/rng';
import type { GameData } from '../data';

/** A fallen tree across the whole river, both ends up on the banks. As thick as the rules say. */
export class LogView {
  readonly object = new THREE.Group();

  constructor(data: GameData) {
    const { radiusM, overM, colours } = data.obstacles.log;
    const { widthM, waves, colours: river, foam } = data.river;
    const longM = widthM + overM * 2;
    const paint = (color: number): THREE.Material =>
      new THREE.MeshLambertMaterial({ color, flatShading: true });
    const bark = paint(colours.bark);
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusM * 0.92, radiusM, longM, 9).rotateZ(Math.PI / 2),
      bark,
    );
    const end = new THREE.CylinderGeometry(radiusM * 0.72, radiusM * 0.72, 0.04, 9);
    end.rotateZ(Math.PI / 2);
    const wood = paint(colours.wood);
    const y = radiusM * 0.3;
    trunk.position.y = y;
    this.object.add(trunk);
    for (const side of [-1, 1]) {
      const cut = new THREE.Mesh(end, wood);
      cut.position.set((side * longM) / 2, y, 0);
      this.object.add(cut);
    }
    // Moss on top, and stubs of broken branches at the banks, out of the lanes.
    const rng = new Rng('log');
    const moss = paint(colours.moss);
    for (let i = 0; i < 9; i++) {
      const patch = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), moss);
      patch.position.set(rng.range(-0.46, 0.46) * longM, y + radiusM * 0.82, rng.range(-0.2, 0.2));
      patch.scale.set(rng.range(0.25, 0.6), radiusM * 0.22, radiusM * 0.5);
      this.object.add(patch);
    }
    for (const side of [-1, 1]) {
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.8, 6), bark);
      stub.position.set(side * (widthM / 2 + overM * 0.3), y + radiusM * 1.3, 0);
      stub.rotation.z = -side * 0.5;
      this.object.add(stub);
    }
    const wash = new THREE.Mesh(
      new THREE.PlaneGeometry(widthM, radiusM * 2.7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: river.foam,
        transparent: true,
        opacity: foam.opacity * 0.6,
        depthWrite: false,
      }),
    );
    wash.position.y = waves.heightM;
    this.object.add(wash);
  }
}
