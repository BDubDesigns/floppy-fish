import { mountDebugMenu } from '@qcfailed/kit/debug-menu';
import { buildLabel } from '@qcfailed/kit/logs';
import { startLogger } from '@qcfailed/kit/logs/browser';
import { FrameRecorder } from '@qcfailed/kit/perf';
import { newGame, step } from './core/state';
import { loadGameData } from './data';
import { Keyboard } from './input/keyboard';
import { RiverView } from './view/scene';

// Bad data throws here, at startup, with every problem listed.
const data = loadGameData();
const host = document.getElementById('app');
if (!host) throw new Error('Missing #app');

// The playtest log (qc-kit): kept on this device, JS errors logged by themselves, sent home from the
// grown-ups' menu (a pattern of corner taps, data.logs.gesture; never a button). Log what you'd
// want to read after a playtest you didn't watch: logger.log('area.what', { …plain values }).
const build = buildLabel(import.meta.env.VITE_BRANCH, import.meta.env.VITE_COMMIT);
const screen = 'river';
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
let state = newGame();
let last = performance.now();
let ready = false;

window.addEventListener('resize', () => {
  view.resize();
});

function frame(now: number): void {
  const frameMs = now - last;
  last = now;
  const before = state;
  state = step(state, keyboard.read(), frameMs / 1000, data);
  view.render(state, state.elapsedS - before.elapsedS);
  recorder.frame(frameMs, screen, view.pixelRatio);

  if (before.speedMps === 0 && state.speedMps > 0) logger.log('swim.start');
  if (before.speedMps > 0 && state.speedMps === 0) {
    logger.log('swim.stop', { distanceM: Math.round(state.distanceM) });
  }

  // Test hooks (e2e): where the fish is, and that the first frame is drawn.
  document.body.dataset['distance'] = state.distanceM.toFixed(2);
  if (!ready) {
    ready = true;
    document.body.dataset['view'] = 'ready';
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
