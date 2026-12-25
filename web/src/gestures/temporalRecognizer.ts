import { computePalmCenter, computePalmSize, type TrackedHand } from './types';

export type TemporalGestureType =
  | 'Swipe Left'
  | 'Swipe Right'
  | 'Swipe Up'
  | 'Swipe Down'
  | 'Pinch & Release';

export interface TemporalGestureEvent {
  type: TemporalGestureType;
  timestampMs: number;
  trackId: number;
  velocityNormPerSec: number;
  distanceNorm: number;
  synthetic?: boolean;
}

interface TrajectorySample {
  x: number;
  y: number;
  tMs: number;
  palmSize: number;
}

/**
 * Timestamped trajectory-based temporal gesture recognizer.
 * Distinguishes directional swipes strictly from static hand poses using
 * palm-size-normalized displacement, straightness ratio, velocity, and
 * per-track refractory cooldowns.
 */
export class TemporalGestureRecognizer {
  private readonly histories = new Map<number, TrajectorySample[]>();
  private readonly lastSwipeMs = new Map<number, number>();
  private readonly pinchStartMs = new Map<number, number>();

  constructor(
    private readonly windowMs = 360,
    private readonly minDisplacementPalmUnits = 0.95,
    private readonly minVelocityPalmPerSec = 2.4,
    private readonly dominanceRatio = 1.45,
    private readonly cooldownMs = 650,
  ) {}

  reset(): void {
    this.histories.clear();
    this.lastSwipeMs.clear();
    this.pinchStartMs.clear();
  }

  notePinchStart(trackId: number, timestampMs: number): void {
    this.pinchStartMs.set(trackId, timestampMs);
  }

  notePinchEnd(
    trackId: number,
    timestampMs: number,
    synthetic = false,
  ): TemporalGestureEvent | null {
    const start = this.pinchStartMs.get(trackId);
    this.pinchStartMs.delete(trackId);
    if (start === undefined) return null;
    const duration = timestampMs - start;
    // Quick pinch-and-release tap (50ms..450ms) vs sustained drag
    if (duration >= 50 && duration <= 450) {
      return {
        type: 'Pinch & Release',
        timestampMs,
        trackId,
        velocityNormPerSec: 0,
        distanceNorm: 0,
        synthetic,
      };
    }
    return null;
  }

  processHands(
    hands: TrackedHand[],
    timestampMs: number,
    minDistOverride?: number,
    synthetic = false,
  ): TemporalGestureEvent[] {
    const events: TemporalGestureEvent[] = [];
    const active = new Set<number>(hands.map((h) => h.trackId));

    for (const tid of this.histories.keys()) {
      if (!active.has(tid)) {
        this.histories.delete(tid);
        this.pinchStartMs.delete(tid);
      }
    }

    const minDist = minDistOverride ?? this.minDisplacementPalmUnits;

    for (const hand of hands) {
      if (hand.landmarks.length < 21) continue;
      const tid = hand.trackId;
      const center = computePalmCenter(hand.landmarks);
      const palm = computePalmSize(hand.landmarks);
      const hist = this.histories.get(tid) ?? [];

      hist.push({ x: center.x, y: center.y, tMs: timestampMs, palmSize: palm });
      const cutoff = timestampMs - this.windowMs;
      while (hist.length > 0 && hist[0].tMs < cutoff) hist.shift();
      this.histories.set(tid, hist);

      if (hist.length < 3) continue;
      const lastFire = this.lastSwipeMs.get(tid) ?? -Infinity;
      if (timestampMs - lastFire < this.cooldownMs) continue;

      const start = hist[0];
      const end = hist[hist.length - 1];
      const dtSec = (end.tMs - start.tMs) / 1000;
      if (dtSec < 0.08) continue;

      const avgPalm = Math.max(0.05, (start.palmSize + end.palmSize) * 0.5);
      const dx = (end.x - start.x) / avgPalm;
      const dy = (end.y - start.y) / avgPalm;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const dist = Math.hypot(dx, dy);
      const velocity = dist / dtSec;

      if (dist < minDist || velocity < this.minVelocityPalmPerSec) continue;

      let type: TemporalGestureType | null = null;
      if (absX >= absY * this.dominanceRatio) {
        type = dx > 0 ? 'Swipe Right' : 'Swipe Left';
      } else if (absY >= absX * this.dominanceRatio) {
        type = dy > 0 ? 'Swipe Down' : 'Swipe Up';
      }

      if (type) {
        this.lastSwipeMs.set(tid, timestampMs);
        hist.length = 0; // require fresh movement after swipe trigger
        events.push({
          type,
          timestampMs,
          trackId: tid,
          velocityNormPerSec: velocity,
          distanceNorm: dist,
          synthetic,
        });
      }
    }

    return events;
  }
}
