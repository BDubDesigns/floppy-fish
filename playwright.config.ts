import { defineConfig, devices } from '@playwright/test';

// PW_PORT gives a run its own port, so runs from different worktrees never share a server.
const port = Number(process.env.PW_PORT ?? 4173);
const origin = `http://localhost:${String(port)}`;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // Every test is its own page and save, so CI's shards split by test, not by file.
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  // One browser per CI machine: two software-3D browsers on one runner slow each other's frames.
  ...(process.env.CI && { workers: 1 }),
  // The shard reporter (qc-kit) records each test's time in CI; it does nothing locally.
  reporter: process.env.CI
    ? [['github'], ['list'], ['@qcfailed/kit/e2e-shards/reporter']]
    : [['list'], ['@qcfailed/kit/e2e-shards/reporter']],
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
    // Local runs draw 3D on the machine's GPU (ANGLE on Vulkan, as a phone does): about 5× faster
    // than the software renderer, and a machine with no GPU falls back to software anyway. CI's
    // runners have no GPU and stay in software; PW_SOFTWARE=1 does the same locally.
    launchOptions: {
      args: [
        // A pretend camera, so no test ever turns on a real one.
        '--use-fake-device-for-media-stream',
        '--use-fake-ui-for-media-stream',
        ...(process.env.CI || process.env.PW_SOFTWARE
          ? []
          : [
              '--use-angle=vulkan',
              '--enable-features=Vulkan',
              '--ignore-gpu-blocklist',
              '--enable-gpu',
            ]),
      ],
    },
  },
  // A laptop's screen, where the game is tested first, drawn at 1x: CI draws 3D in software, so
  // every extra pixel slows every step that waits for a frame. One test draws at 2x (app.spec.ts).
  // Touch is on for the grown-ups' menu, which opens on taps.
  projects: [
    {
      name: 'laptop-chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, hasTouch: true },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${String(port)} --strictPort`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
