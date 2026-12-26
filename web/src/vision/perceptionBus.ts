import type { TrackedHand } from '../gestures/types';
import type { FaceDetectionBox } from './browserHandEngine';

export interface LivePerceptionFrame {
  source: 'live' | 'synthetic' | 'none';
  hands: TrackedHand[];
  faces: FaceDetectionBox[];
  videoWidth: number;
  videoHeight: number;
  timestampMs: number;
  isTrackingLost: boolean;
}

/**
 * Maximum age (ms) for live camera landmarks before they expire automatically.
 * Prevents lingering flowers/crowns/strokes if camera frames stall or drop out.
 * Synthetic fixtures never expire so users can inspect them at leisure.
 */
export const LIVE_LANDMARK_TTL_MS = 320;

export function isFrameFresh(
  frame: LivePerceptionFrame,
  nowMs = performance.now(),
  ttlMs = LIVE_LANDMARK_TTL_MS,
): boolean {
  if (frame.source !== 'live') return true;
  if (frame.timestampMs <= 0) return false;
  return nowMs - frame.timestampMs <= ttlMs;
}

type Listener = (frame: LivePerceptionFrame) => void;

/**
 * High-frequency mutable pub-sub bus decouples camera/inference cadence from
 * React component reconciliation. Canvas overlays subscribe directly here and
 * render smoothly at display refresh rate with ZERO React re-renders per frame.
 */
class PerceptionBus {
  private current: LivePerceptionFrame = {
    source: 'none',
    hands: [],
    faces: [],
    videoWidth: 1280,
    videoHeight: 720,
    timestampMs: 0,
    isTrackingLost: false,
  };
  private listeners = new Set<Listener>();

  get(): LivePerceptionFrame {
    return this.current;
  }

  /**
   * Returns current perception data, automatically expiring stale `live`
   * landmarks/faces older than `ttlMs` so effects never float without a hand.
   */
  getFresh(nowMs = performance.now(), ttlMs = LIVE_LANDMARK_TTL_MS): LivePerceptionFrame {
    if (this.current.source === 'live' && !isFrameFresh(this.current, nowMs, ttlMs)) {
      return {
        ...this.current,
        hands: [],
        faces: [],
        isTrackingLost: true,
      };
    }
    return this.current;
  }

  publish(frame: LivePerceptionFrame): void {
    this.current = frame;
    for (const fn of this.listeners) fn(frame);
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  clear(): void {
    this.publish({
      source: 'none',
      hands: [],
      faces: [],
      videoWidth: 1280,
      videoHeight: 720,
      timestampMs: performance.now(),
      isTrackingLost: false,
    });
  }
}

export const perceptionBus = new PerceptionBus();
