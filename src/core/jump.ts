import type { GameData } from '../data';
import type { Body } from './body';

/**
 * Tells a jump from everything else that goes up and down. Her hips and her shoulders both have to
 * get well above where they are when she stands, and quickly. Lifting her arms moves neither, and
 * standing up again after a crouch only gets her back to where she stood.
 */
export class JumpSpotter {
  readonly #data: GameData['jump']['spot'];
  /** How high she's been lately, in torsos: more is higher. */
  #looks: { tS: number; hips: number; shoulders: number }[] = [];
  #rise = 0;
  #lowS = -Infinity;
  #up = false;

  constructor(data: GameData['jump']['spot']) {
    this.#data = data;
  }

  /** How far she is above standing, in torsos. */
  get rise(): number {
    return this.#rise;
  }

  /** Feed it every new look at her. Says true once per jump, on her way up. */
  update(body: Body, torso: number): boolean {
    const { riseTorsos, landTorsos, withinS, windowS, learnS } = this.#data;
    const { tS } = body;
    const look = { tS, hips: -body.hipsY / torso, shoulders: -body.shouldersY / torso };
    this.#looks = this.#looks.filter((old) => tS - old.tS <= windowS);
    this.#looks.push(look);
    if (tS - (this.#looks[0]?.tS ?? tS) < learnS) return false;
    const hips = look.hips - this.#standing((old) => old.hips);
    const shoulders = look.shoulders - this.#standing((old) => old.shoulders);
    this.#rise = Math.min(hips, shoulders);
    if (this.#rise < landTorsos) {
      this.#lowS = tS;
      this.#up = false;
      return false;
    }
    if (this.#up || this.#rise < riseTorsos || tS - this.#lowS > withinS) return false;
    this.#up = true;
    return true;
  }

  reset(): void {
    this.#looks = [];
    this.#rise = 0;
    this.#lowS = -Infinity;
    this.#up = false;
  }

  #standing(height: (look: { hips: number; shoulders: number }) => number): number {
    const heights = this.#looks.map(height).sort((a, b) => a - b);
    return heights[Math.floor((heights.length - 1) * this.#data.standShare)] ?? 0;
  }
}
