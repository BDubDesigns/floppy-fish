import type { GameData } from '../data';

// The camera, from RuneSweat. It starts only when a button is pressed. The pictures go to the pose
// model on this device, and as a few grey squares to the movement meter (pixels.ts), and nowhere
// else: never saved, logged, uploaded or shown.

export type CameraProblem = keyof GameData['words']['cameraProblem'];

export class CameraError extends Error {
  override name = 'CameraError';
  readonly problem: CameraProblem;

  constructor(problem: CameraProblem) {
    super(`Camera: ${problem}`);
    this.problem = problem;
  }
}

function problemFor(error: unknown): CameraProblem {
  if (!(error instanceof DOMException)) return 'unknown';
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return 'blocked';
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return 'missing';
  return error.name === 'NotReadableError' || error.name === 'AbortError' ? 'busy' : 'unknown';
}

/** Starts the camera facing the player, as a playing video element. Throws a CameraError. */
export async function startCamera(size: GameData['tracking']['camera']): Promise<HTMLVideoElement> {
  if (!window.isSecureContext) throw new CameraError('insecure');
  const video = document.createElement('video');
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: size.widthPx },
        height: { ideal: size.heightPx },
        facingMode: 'user',
      },
      audio: false,
    });
    video.muted = true;
    video.playsInline = true;
    // In the page but out of sight: browsers may pause a video that isn't in it, or that's
    // display: none, and the model would then look at one picture forever.
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText =
      'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.append(video);
    await video.play();
    return video;
  } catch (error) {
    stopCamera(video);
    throw new CameraError(problemFor(error));
  }
}

/** Turns the camera off and drops its video. */
export function stopCamera(video: HTMLVideoElement): void {
  if (video.srcObject instanceof MediaStream) {
    for (const track of video.srcObject.getTracks()) track.stop();
  }
  video.srcObject = null;
  video.remove();
}
