import type { LandmarkPoint } from '../gestures/types';

function smoothingFactor(te: number, cutoff: number): number {
  const r = 2 * Math.PI * cutoff * te;
  return r / (r + 1);
}

function exponentialSmoothing(a: number, x: number, xPrev: number): number {
  return a * x + (1 - a) * xPrev;
}

/**
 * One Euro Filter (Casiez, Roussel & Vogel, CHI 2012).
 * Adapts cutoff frequency dynamically to signal speed: heavy jitter suppression
 * at rest with low lag during rapid motion.
 */
export class OneEuroFilter {
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrevSec: number | null = null;

  constructor(
    private readonly minCutoff = 1.2,
    private readonly beta = 0.08,
    private readonly dCutoff = 1.0,
  ) {}

  filter(x: number, timestampSec: number): number {
    if (this.xPrev === null || this.tPrevSec === null) {
      this.xPrev = x;
      this.dxPrev = 0;
      this.tPrevSec = timestampSec;
      return x;
    }

    const te = Math.max(1e-4, Math.min(0.5, timestampSec - this.tPrevSec));
    const aD = smoothingFactor(te, this.dCutoff);
    const dx = (x - this.xPrev) / te;
    const dxHat = exponentialSmoothing(aD, dx, this.dxPrev);

    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = smoothingFactor(te, cutoff);
    const xHat = exponentialSmoothing(a, x, this.xPrev);

    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrevSec = timestampSec;
    return xHat;
  }

  reset(): void {
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrevSec = null;
  }
}

export class OneEuro2D {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;

  constructor(minCutoff = 1.4, beta = 0.35, dCutoff = 1.0) {
    this.fx = new OneEuroFilter(minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter(minCutoff, beta, dCutoff);
  }

  filter(x: number, y: number, timestampMs: number): { x: number; y: number } {
    const tSec = timestampMs / 1000;
    return {
      x: this.fx.filter(x, tSec),
      y: this.fy.filter(y, tSec),
    };
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }
}

/** Per-trackId 21-point landmark smoother using One Euro filters. */
export class HandLandmarkSmoother {
  private readonly tracks = new Map<number, { fx: OneEuroFilter[]; fy: OneEuroFilter[]; fz: OneEuroFilter[] }>();

  constructor(
    private readonly minCutoff = 1.8,
    private readonly beta = 0.45,
    private readonly dCutoff = 1.0,
  ) {}

  smooth(trackId: number, landmarks: LandmarkPoint[], timestampMs: number): LandmarkPoint[] {
    if (landmarks.length < 21) return landmarks;
    let entry = this.tracks.get(trackId);
    if (!entry) {
      entry = {
        fx: Array.from({ length: 21 }, () => new OneEuroFilter(this.minCutoff, this.beta, this.dCutoff)),
        fy: Array.from({ length: 21 }, () => new OneEuroFilter(this.minCutoff, this.beta, this.dCutoff)),
        fz: Array.from({ length: 21 }, () => new OneEuroFilter(this.minCutoff, this.beta, this.dCutoff)),
      };
      this.tracks.set(trackId, entry);
    }
    const tSec = timestampMs / 1000;
    return landmarks.map((p, i) => ({
      x: entry!.fx[i].filter(p.x, tSec),
      y: entry!.fy[i].filter(p.y, tSec),
      z: entry!.fz[i].filter(p.z ?? 0, tSec),
    }));
  }

  prune(activeIds: Set<number>): void {
    for (const tid of this.tracks.keys()) {
      if (!activeIds.has(tid)) this.tracks.delete(tid);
    }
  }

  reset(): void {
    this.tracks.clear();
  }
}

/** Utility: RMS positional jitter across a sequence of 2D points (for real benchmarking). */
export function computeRmsJitter(points: Array<{ x: number; y: number }>): number {
  if (points.length < 2) return 0;
  let sumSq = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    sumSq += dx * dx + dy * dy;
  }
  return Math.sqrt(sumSq / (points.length - 1));
}
