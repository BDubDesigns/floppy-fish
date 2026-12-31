import type { GameDataInput } from './schema';

/** What the game says. Short, for a child to follow and a grown-up to read out. */
export const words = {
  title: 'Floppy Fish',
  intro: 'Stand back so the camera sees you from your head to your knees.',
  how: 'Wiggle to swim. Wiggle fast to go bananas! Stand still to stop. Step sideways to change lanes. Jump over the logs!',
  privacy: 'The camera video stays on this device. It is never saved or sent.',
  camera: 'Turn the camera on',
  keyboard: 'Play with the keyboard',
  keyboardHelp:
    'Left and right arrows change lanes. Hold Space to swim, and Shift too to go bananas. The up arrow jumps.',
  again: 'Try again',
  log: 'A log! Jump over it!',
  washed: 'Phew! Catch your breath…',
  status: {
    loading: 'Waking up the fish…',
    failed: "The body tracker didn't load.",
    frozen: 'The camera picture is stuck.',
    looking: "I can't see all of you! Step back a bit.",
    back: 'Take a step back, so there is room on both sides.',
    left: 'Move a little to your left.',
    right: 'Move a little to your right.',
    settling: 'Stand still on your middle spot…',
    ready: '',
  },
  cameraProblem: {
    blocked: 'The camera is blocked. Click the icon by the address to allow it, then try again.',
    missing: "I can't find a camera on this computer.",
    busy: 'Another app is using the camera. Close it, then try again.',
    insecure: 'The camera only works on an https page or on localhost.',
    unknown: "The camera didn't start.",
  },
} satisfies GameDataInput['words'];
