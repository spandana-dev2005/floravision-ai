import { computePalmCenter, type Handedness, type LandmarkPoint, type TrackedHand } from '../gestures/types';

interface TrackEntry {
  trackId: number;
  handedness: Handedness;
  center: { x: number; y: number };
  missedFrames: number;
}

export interface RawHandInput {
  handedness: Handedness;
  confidence: number;
  landmarks: LandmarkPoint[];
}

export class HandIdentityTracker {
  private nextId = 1;
  private tracks = new Map<number, TrackEntry>();

  constructor(
    private readonly maxDistance = 0.28,
    private readonly maxMissedFrames = 12,
    private readonly handednessPenalty = 0.09,
  ) {}

  assign(hands: RawHandInput[]): TrackedHand[] {
    if (!hands.length) {
      this.ageUnmatched(new Set());
      return [];
    }

    const centers = hands.map((h) => computePalmCenter(h.landmarks));
    const pairs: Array<{ cost: number; detIdx: number; tid: number }> = [];

    for (let i = 0; i < hands.length; i++) {
      const hLabel = hands[i].handedness;
      for (const [tid, entry] of this.tracks.entries()) {
        const dist = Math.hypot(centers[i].x - entry.center.x, centers[i].y - entry.center.y);
        if (dist > this.maxDistance) continue;
        const penalty =
          hLabel !== 'Unknown' && entry.handedness !== 'Unknown' && hLabel !== entry.handedness
            ? this.handednessPenalty
            : 0;
        pairs.push({ cost: dist + penalty, detIdx: i, tid });
      }
    }

    pairs.sort((a, b) => a.cost - b.cost);
    const matchedDets = new Set<number>();
    const matchedTracks = new Set<number>();
    const assigned = new Map<number, number>();

    for (const { detIdx, tid } of pairs) {
      if (matchedDets.has(detIdx) || matchedTracks.has(tid)) continue;
      matchedDets.add(detIdx);
      matchedTracks.add(tid);
      assigned.set(detIdx, tid);
      const entry = this.tracks.get(tid)!;
      entry.center = { x: centers[detIdx].x, y: centers[detIdx].y };
      entry.missedFrames = 0;
      if (hands[detIdx].handedness !== 'Unknown') entry.handedness = hands[detIdx].handedness;
    }

    const result: TrackedHand[] = hands.map((hand, idx) => {
      let tid = assigned.get(idx);
      if (tid === undefined) {
        tid = this.nextId++;
        this.tracks.set(tid, {
          trackId: tid,
          handedness: hand.handedness,
          center: { x: centers[idx].x, y: centers[idx].y },
          missedFrames: 0,
        });
        matchedTracks.add(tid);
      }
      return {
        trackId: tid,
        handedness: hand.handedness,
        confidence: hand.confidence,
        landmarks: hand.landmarks,
      };
    });

    this.ageUnmatched(matchedTracks);
    return result;
  }

  private ageUnmatched(active: Set<number>): void {
    for (const [tid, entry] of this.tracks.entries()) {
      if (!active.has(tid)) {
        entry.missedFrames += 1;
        if (entry.missedFrames > this.maxMissedFrames) this.tracks.delete(tid);
      }
    }
  }

  reset(): void {
    this.tracks.clear();
  }
}

export function selectControlHand(
  hands: TrackedHand[],
  currentTrackId: number | null = null,
  preferredHandedness: Handedness = 'Right',
): TrackedHand | null {
  if (!hands.length) return null;
  if (currentTrackId !== null) {
    const existing = hands.find((h) => h.trackId === currentTrackId);
    if (existing) return existing;
  }
  const preferred = hands.find((h) => h.handedness === preferredHandedness);
  if (preferred) return preferred;
  return hands.reduce((best, h) => (h.confidence > best.confidence ? h : best), hands[0]);
}
