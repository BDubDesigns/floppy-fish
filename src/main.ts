import { mountDebugMenu } from '@qcfailed/kit/debug-menu';
import { buildLabel } from '@qcfailed/kit/logs';
import { startLogger } from '@qcfailed/kit/logs/browser';
import { FrameRecorder } from '@qcfailed/kit/perf';
import { most, STILL, type Effort } from './core/pace';
import { newGame, step, type Controls, type GameState } from './core/state';
import { loadGameData } from './data';
import { Keyboard } from './input/keyboard';
import { CameraPlayer, type PlayerStatus } from './input/player';
import { CameraError } from './tracking/camera';
import { Ui } from './ui/ui';
import { RiverView } from './view/scene';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
if (!host) throw new Error('Missing #app');

// The playtest log (qc-kit): kept on this device, JS errors logged by themselves, sent home from the
// grown-ups' menu (a pattern of corner taps, data.logs.gesture; never a button). Log what you'd
// want to read after a playtest you didn't watch: logger.log('area.what', { …plain values }).
const build = buildLabel(import.meta.env.VITE_BRANCH, import.meta.env.VITE_COMMIT);
let screen: 'start' | 'river' = 'start';
const logger = await startLogger({
  dbName: data.logs.dbName,
  keepEvents: data.logs.keepEvents,
  build,
  screen: () => screen,
});
// The frame rate, per screen, in the log.
const recorder = new FrameRecorder(logger, data.logs.recorder);
mountDebugMenu({
  root: document.body,
  logger,
  build,
  upload: data.logs.upload,
  filePrefix: data.logs.filePrefix,
  gesture: data.logs.gesture,
  beforeExport: () => {
    recorder.flush();
  },
});

const view = new RiverView(host, data);
const keyboard = new Keyboard(window);
let player: CameraPlayer | null = null;
let playerStatus: PlayerStatus | null = null;
let state = newGame(data);
/** The swim going on, for the log: where it started and the biggest wiggle in it. */
let swimStart = state;
let mostWiggle = 0;
let mostMoving = 0;
/** The most of each movement number since they were last logged. */
let moves = { sinceS: 0, wiggle: 0, moving: 0, rise: 0, swim: 0, wild: 0 };
let last = performance.now();
let ready = false;

function startRiver(withCamera: boolean): void {
  screen = 'river';
  state = newGame(data);
  moves = { sinceS: 0, wiggle: 0, moving: 0, rise: 0, swim: 0, wild: 0 };
  ui.hideStart();
  said = '';
  logger.log('river.start', { withCamera });
}

/** The box with what the camera sees: on until V turns it off. */
let showCameraView = true;

/** The line of help showing now. */
let said = '';

let starting = false;
async function startCameraPlayer(): Promise<void> {
  if (starting) return;
  starting = true;
  player?.stop();
  player = null;
  playerStatus = null;
  try {
    player = await CameraPlayer.start(data);
    startRiver(true);
  } catch (error) {
    const problem = error instanceof CameraError ? error.problem : 'unknown';
    logger.log('camera.failed', { problem });
    screen = 'start';
    ui.say('');
    said = '';
    ui.cameraView.show('hidden');
    ui.showStart(data.words.cameraProblem[problem]);
  } finally {
    starting = false;
  }
}

const ui = new Ui(data, {
  camera: () => void startCameraPlayer(),
  keyboard: () => {
    startRiver(false);
  },
  again: () => void startCameraPlayer(),
});
ui.showStart();

window.addEventListener('resize', () => {
  view.resize();
});
window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  // For whoever is setting up: V hides what the camera sees (or shows it), T shows the numbers, C
  // finds her middle spot again.
  if (event.code === 'KeyV') showCameraView = !showCameraView;
  if (event.code === 'KeyT') ui.toggleReadout();
  if (event.code === 'KeyC') player?.forgetSpot();
});

/** The one line of help: the camera's troubles, that she's washing back, or a log to jump. */
function sayWhatsUp({ washS, airS, obstacle, distanceM }: GameState): void {
  const trouble = playerStatus ? data.words.status[playerStatus] : '';
  const again = playerStatus === 'failed' || playerStatus === 'frozen';
  const aheadM = obstacle.atM - distanceM;
  const log = obstacle.kind === 'log' && airS === 0 && aheadM > 0 && aheadM < data.jump.sayM;
  const line = trouble || (washS > 0 ? data.words.washed : log ? data.words.log : '');
  if (line !== said) ui.say(line, again);
  said = line;
}

/** What she's asking for: her body if the camera is on, else the keys. */
function readControls(now: number): Controls {
  const keys = keyboard.read();
  if (screen === 'start') return { ...STILL, lane: state.lane, jump: false };
  if (!player) return keys;
  player.update(now);
  const { status } = player;
  if (status !== playerStatus) {
    playerStatus = status;
    // Only numbers about the tracking: nothing of the picture ever goes in the log.
    logger.log('player.status', { status, ...player.numbers });
  }
  if (!showCameraView) ui.cameraView.show('hidden');
  else {
    ui.cameraView.show(status === 'ready' ? 'small' : 'big');
    ui.cameraView.draw(player.frame, player.spots, player.lane);
  }
  // Whenever it can't read her, the fish waits where it is.
  if (status !== 'ready') return { ...STILL, lane: state.lane, jump: false };
  // Space still helps, for a grown-up testing the lanes alone.
  const effort = player.effort(now);
  noteMoves(player, effort);
  const jumped = player.takeJump();
  if (jumped) {
    const aheadM = Number((state.obstacle.atM - state.distanceM).toFixed(1));
    logger.log('player.jump', {
      rise: Number(player.rise.toFixed(2)),
      wiggle: Number(player.wigglePerS.toFixed(2)),
      moving: Number(player.moving.toFixed(3)),
      next: state.obstacle.kind,
      aheadM,
    });
  }
  return { ...most(effort, keys), lane: player.lane, jump: jumped || keys.jump };
}

/** Logs how the skeleton and the picture each read her, every little while. Numbers only. */
function noteMoves({ wigglePerS, moving, rise }: CameraPlayer, { swim, wild }: Effort): void {
  moves.wiggle = Math.max(moves.wiggle, wigglePerS);
  moves.moving = Math.max(moves.moving, moving);
  moves.rise = Math.max(moves.rise, rise);
  moves.swim = Math.max(moves.swim, swim);
  moves.wild = Math.max(moves.wild, wild);
  if (state.elapsedS - moves.sinceS < data.logs.movesEveryS) return;
  logger.log('player.moves', {
    wiggle: Number(moves.wiggle.toFixed(2)),
    moving: Number(moves.moving.toFixed(3)),
    rise: Number(moves.rise.toFixed(2)),
    // Which of the two would have swum on its own.
    wiggleSwims: moves.wiggle >= data.wiggle.pace.start,
    movingSwims: moves.moving >= data.activity.pace.start,
    swim: Number(moves.swim.toFixed(2)),
    wild: Number(moves.wild.toFixed(2)),
    lane: state.lane,
  });
  moves = { sinceS: state.elapsedS, wiggle: 0, moving: 0, rise: 0, swim: 0, wild: 0 };
}

function frame(now: number): void {
  const frameMs = now - last;
  last = now;
  const before = state;
  state = step(state, readControls(now), frameMs / 1000, data);
  view.render(state, state.elapsedS - before.elapsedS);
  recorder.frame(frameMs, screen, view.pixelRatio);
  if (screen === 'river') {
    ui.drawHearts(state.hearts, data.hearts.count);
    sayWhatsUp(state);
  }
  ui.drawReadout(() => ({
    status: playerStatus ?? 'keyboard',
    lane: state.lane,
    speed: state.speedMps.toFixed(1),
    wiggle: (player?.wigglePerS ?? 0).toFixed(2),
    moving: (player?.moving ?? 0).toFixed(2),
    rise: (player?.rise ?? 0).toFixed(2),
    wild: state.wild.toFixed(2),
    ...player?.numbers,
  }));

  if (before.speedMps <= 0 && state.speedMps > 0) {
    swimStart = before;
    mostWiggle = 0;
    mostMoving = 0;
  }
  mostWiggle = Math.max(mostWiggle, player?.wigglePerS ?? 0);
  mostMoving = Math.max(mostMoving, player?.moving ?? 0);
  if (before.speedMps > 0 && state.speedMps <= 0) {
    logger.log('swim.done', {
      seconds: Number((state.elapsedS - swimStart.elapsedS).toFixed(1)),
      metres: Number((state.distanceM - swimStart.distanceM).toFixed(1)),
      mostWiggle: Number(mostWiggle.toFixed(2)),
      mostMoving: Number(mostMoving.toFixed(3)),
    });
  }
  if (state.hearts < before.hearts) {
    logger.log('obstacle.bonk', {
      kind: state.obstacle.kind,
      heartsLeft: state.hearts,
      lane: state.lane,
      metres: Math.round(state.distanceM),
    });
  }
  if (state.passed > before.passed) {
    logger.log('obstacle.passed', {
      kind: before.obstacle.kind,
      passed: state.passed,
      hearts: state.hearts,
    });
  }
  if (before.lane !== state.lane) logger.log('lane.change', { from: before.lane, to: state.lane });

  // Test hooks (e2e): where the fish is, what the tracking is up to, and the first frame drawn.
  document.body.dataset['distance'] = state.distanceM.toFixed(2);
  document.body.dataset['lane'] = String(state.lane);
  document.body.dataset['hearts'] = String(state.hearts);
  document.body.dataset['passed'] = String(state.passed);
  document.body.dataset['obstacle'] = state.obstacle.kind;
  document.body.dataset['wild'] = state.wild.toFixed(2);
  document.body.dataset['air'] = String(state.airS > 0);
  document.body.dataset['player'] = playerStatus ?? 'keyboard';
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
