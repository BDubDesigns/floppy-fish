import * as THREE from 'three';
import { jumpHeightM, type GameState } from '../core/state';
import type { GameData } from '../data';
import { FishView } from './fish';
import { ObstaclesView } from './obstacles';
import { Scenery } from './scenery';
import { Splash } from './splash';
import { Water } from './water';

/** A banana about two long: a bent tube, thin at both ends. */
function bananaShape(): THREE.BufferGeometry {
  const shape = new THREE.TorusGeometry(1, 0.34, 6, 9, Math.PI * 0.75);
  const position = shape.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const along = Math.atan2(y, x) / (Math.PI * 0.75);
    const thin = 0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, along))) ** 0.5;
    const out = Math.hypot(x, y);
    const nearer = (1 + (out - 1) * thin) / out;
    position.setXYZ(i, x * nearer - 0.4, y * nearer - 0.6, position.getZ(i) * thin);
  }
  return shape;
}

/** The three.js view: draws the game state, never changes it. The fish stays; the river moves. */
export class RiverView {
  readonly #renderer: THREE.WebGLRenderer;
  readonly #scene = new THREE.Scene();
  readonly #camera: THREE.PerspectiveCamera;
  readonly #scenery: Scenery;
  readonly #water: Water;
  readonly #fish: FishView;
  readonly #splash: Splash;
  readonly #bananas: Splash;
  readonly #obstacles: ObstaclesView;
  readonly #host: HTMLElement;
  readonly #data: GameData;

  constructor(host: HTMLElement, data: GameData) {
    this.#host = host;
    this.#data = data;
    const { river, camera } = data;
    this.#renderer = new THREE.WebGLRenderer({ antialias: true });
    host.appendChild(this.#renderer.domElement);

    // The river fades into the sky, so things appear as she gets closer.
    this.#scene.background = new THREE.Color(river.colours.sky);
    this.#scene.fog = new THREE.Fog(river.colours.sky, river.aheadM * 0.25, river.aheadM * 0.95);

    this.#camera = new THREE.PerspectiveCamera(camera.fovDeg, 1, camera.nearM, river.aheadM * 1.5);
    this.#camera.position.set(0, camera.upM, camera.backM);
    this.#camera.lookAt(0, 0, -camera.lookAheadM);

    this.#scenery = new Scenery(river, data.lanes);
    this.#water = new Water(river);
    this.#fish = new FishView(data.fish);
    this.#obstacles = new ObstaclesView(data);
    this.#splash = new Splash(data.splash, new THREE.IcosahedronGeometry(1, 0), 'splash');
    this.#bananas = new Splash(data.bananas, bananaShape(), 'bananas');
    this.#scene.add(
      this.#scenery.object,
      this.#water.object,
      this.#fish.object,
      this.#splash.object,
      this.#bananas.object,
      this.#obstacles.object,
    );

    this.#scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa99, 2));
    const sun = new THREE.DirectionalLight(0xfff4d6, 2);
    sun.position.set(-3, 6, 2);
    this.#scene.add(sun);

    this.resize();
  }

  /** Fits the canvas to its host, with the pixel ratio capped for weak graphics. */
  resize(): void {
    const width = Math.max(1, this.#host.clientWidth);
    const height = Math.max(1, this.#host.clientHeight);
    this.#renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, this.#data.camera.maxPixelRatio),
    );
    this.#renderer.setSize(width, height, false);
    this.#camera.aspect = width / height;
    this.#camera.updateProjectionMatrix();
  }

  /** The pixel ratio it draws at now (for the frame-rate log). */
  get pixelRatio(): number {
    return this.#renderer.getPixelRatio();
  }

  render(state: GameState, dtS: number): void {
    this.#scenery.render(state.distanceM);
    this.#water.render(state.distanceM, state.elapsedS);
    this.#obstacles.render(state);
    const { lanes, swim, hearts } = this.#data;
    this.#fish.object.position.x = state.xM;
    // It turns into a lane change, most at the start of the slide.
    const slide = (state.lane * lanes.spacingM - state.xM) / lanes.spacingM;
    this.#fish.object.rotation.y =
      -Math.max(-1, Math.min(1, slide)) * lanes.leanDeg * (Math.PI / 180);
    this.#camera.position.x = state.xM * lanes.cameraFollow;
    // Bouncing back counts as flopping too: it's the biggest flop of all.
    const effort = Math.min(1, Math.abs(state.speedMps) / swim.maxSpeedMps);
    // Blinking says "you're safe for now".
    this.#fish.object.visible = (state.safeS * hearts.blinksPerS) % 1 < 0.7;
    this.#fish.render(effort, state.wild, dtS);
    this.#fish.jump(
      jumpHeightM(state, this.#data),
      state.airS / this.#data.jump.airS,
      this.#data.jump.noseDeg,
    );
    // Going bananas throws twice as much water about, and bananas.
    this.#splash.render(state.xM, effort + state.wild, state.speedMps, dtS);
    this.#bananas.render(state.xM, state.wild, state.speedMps, dtS);
    this.#renderer.render(this.#scene, this.#camera);
  }
}
