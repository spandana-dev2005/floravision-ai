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
