# Floppy Fish

A 3D river game Lara plays with only her body and a camera. She holds still and the fish holds
still; she wiggles and it flops up the river. She's never rushed: the river waits for her.

TypeScript, three.js and Vite, made from
[game-starter](https://github.com/BDubDesigns/game-starter) with
[qc-kit](https://github.com/BDubDesigns/qc-kit). The design is in
[Notion](https://app.notion.com/p/4472a9ef9db2817daadcd17a1a09b662); how we work is in `AGENTS.md`.

## Play it on a laptop

Open a pull request's preview link (below), or run it yourself:

```bash
git clone https://github.com/BDubDesigns/floppy-fish.git
cd floppy-fish
npm ci
npm run dev        # then open the http://localhost address it prints
```

**Turn the camera on**, stand back until it sees you from your head to your knees, and stand still on
your middle spot. Then wiggle to swim, stand still to stop, and step left or right to change lanes. The box in the corner is what
the camera sees, like a mirror, with you as a stick figure in it. Aim the camera until the four dots
(shoulders and hips) are green and all three spots fit: that's where the pillows go. A red dot is one
it can't see. The box is big until it has found your middle spot, then shrinks.

`V` hides the box, `C` finds the middle spot again and `T` shows the live tracking numbers.

Rocks come one at a time, and between them a bobcat or a bear reaches in from the bank. A bonk costs one
of three hearts. Step into another lane to get past: the bobcat blocks the lane beside it, the bear that
one and the middle.

**Play with the keyboard**: left and right arrows change lanes, Space swims.

The camera's pictures are read on the device by a pose model the game serves itself. They're never
saved, logged, uploaded or shown: the stick figure is drawn from the model's points. The first `npm run dev` downloads that model (5.8 MB).

## Tune the feel

Press `T` while she plays and watch `wiggle`. Then, with `npm run dev` running, change a number and
save; the page reloads.

- Wiggling doesn't start the fish: lower `startPerS` in `src/data/wiggle.ts`. It swims when she's
  only fidgeting: raise it.
- Too hard to get to full speed: lower `fullPerS`.
- Steps don't switch lanes: lower `stepTorsos` in `src/data/lanes.ts` (the pillows move closer
  together). Lanes switch while she wiggles: raise it.

## Where things are

Every number (speeds, sizes, colours) is in `src/data`, checked at startup. The rules are in
`src/core`, what she's asking for comes from `src/input`, and `src/view` draws it.

## Previews

The Cloudflare Pages project `floppy-fish` is connected to this repo and builds every pushed branch
itself: `main` is https://floppy-fish.pages.dev, and each pull request gets a comment with its
preview link. So leave the `CLOUDFLARE_PAGES_PROJECT` variable unset, or CI's `deploy` job would
deploy everything twice. The account has 500 builds a month: group small commits before pushing.

## Commands

```bash
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
npm run test:e2e       # playwright on a laptop viewport (builds and serves dist/)
```
