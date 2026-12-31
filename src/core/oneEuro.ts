/**
 * One Euro filter, from RuneSweat: it smooths hard while the signal is still, which hides the
 * tracker's jitter, and lets go when it moves, so a real step isn't late.
 * Casiez et al., "1€ Filter" (CHI 2012).
 */
export interface OneEuroOptions {
  minCutoffHz: number;
  /** How much the cutoff rises with speed. */
  beta: number;
  slopeCutoffHz: number;
}

export class OneEuroFilter {
  readonly #options: OneEuroOptions;
  #last: { value: number; slope: number; tS: number } | null = null;

  constructor(options: OneEuroOptions) {
    this.#options = options;
  }

  /** Smooths one sample. A repeated or older time returns the last answer. */
  filter(value: number, tS: number): number {
    const last = this.#last;
    if (!last) {
      this.#last = { value, slope: 0, tS };
      return value;
    }
    const dt = tS - last.tS;
    if (dt <= 0) return last.value;
    const share = (cutoffHz: number): number => 1 / (1 + 1 / (2 * Math.PI * cutoffHz * dt));
    const { minCutoffHz, beta, slopeCutoffHz } = this.#options;
    const slopeShare = share(slopeCutoffHz);
    const slope = slopeShare * ((value - last.value) / dt) + (1 - slopeShare) * last.slope;
    const valueShare = share(minCutoffHz + beta * Math.abs(slope));
    const smooth = valueShare * value + (1 - valueShare) * last.value;
    this.#last = { value: smooth, slope, tS };
    return smooth;
  }

  reset(): void {
    this.#last = null;
  }
}
