import {
  classifyGestureFromStates,
  computePalmCenter,
  computePinchRatio,
  getFingerStates,
  PINCH_DOWN_RATIO,
  PINCH_UP_RATIO,
  type LandmarkPoint,
  type RuleGesture,
  type StaticGesture,
  type TrackedHand,
} from './types';

export type GestureEventType =
  | 'hand_detected'
  | 'hand_lost'
  | 'gesture_started'
  | 'gesture_held'
  | 'gesture_ended'
  | 'pinch_started'
  | 'pinch_moved'
  | 'pinch_ended'
  | 'pointing'
  | 'palm_opened'
  | 'palm_closed'
  | 'two_hand_scale';

export interface GestureEvent {
  type: GestureEventType;
  timestampMs: number;
  trackId: number;
  gesture: RuleGesture | 'Unknown';
  position: { x: number; y: number };
  scaleDelta?: number;
  score: number;
  synthetic?: boolean;
}

interface HandState {
  window: StaticGesture[];
  stableGesture: StaticGesture;
  pinching: boolean;
  lastGestureFireMs: Map<string, number>;
}

export class GestureEventEngine {
  private states = new Map<number, HandState>();
  private prevTwoHandDist: number | null = null;
  private controlTrackId: number | null = null;

  constructor(
    private readonly smoothingWindow = 5,
    private readonly holdCooldownMs = 600,
    private readonly pinchDown = PINCH_DOWN_RATIO,
    private readonly pinchUp = PINCH_UP_RATIO,
  ) {}

  reset(): void {
    this.states.clear();
    this.prevTwoHandDist = null;
    this.controlTrackId = null;
  }

  getControlTrackId(): number | null {
    return this.controlTrackId;
  }

  processHands(hands: TrackedHand[], timestampMs: number, synthetic = false): GestureEvent[] {
    const events: GestureEvent[] = [];
    const activeIds = new Set<number>(hands.map((h) => h.trackId));

    // Handle lost hands cleanly
    for (const [tid, st] of this.states.entries()) {
      if (!activeIds.has(tid)) {
        if (st.pinching) {
          events.push({
            type: 'pinch_ended',
            timestampMs,
            trackId: tid,
            gesture: 'Pinch',
            position: { x: 0.5, y: 0.5 },
            score: 1,
            synthetic,
          });
        }
        if (st.stableGesture !== 'Unknown') {
          events.push({
            type: 'gesture_ended',
            timestampMs,
            trackId: tid,
            gesture: st.stableGesture,
            position: { x: 0.5, y: 0.5 },
            score: 1,
            synthetic,
          });
        }
        events.push({
          type: 'hand_lost',
          timestampMs,
          trackId: tid,
          gesture: 'Unknown',
          position: { x: 0.5, y: 0.5 },
          score: 0,
          synthetic,
        });
        this.states.delete(tid);
        if (this.controlTrackId === tid) this.controlTrackId = null;
      }
    }

    if (!hands.length) {
      this.prevTwoHandDist = null;
      return events;
    }

    if (this.controlTrackId === null || !activeIds.has(this.controlTrackId)) {
      const right = hands.find((h) => h.handedness === 'Right');
      this.controlTrackId = (right ?? hands[0]).trackId;
    }

    for (const hand of hands) {
      const tid = hand.trackId;
      let st = this.states.get(tid);
      if (!st) {
        st = {
          window: [],
          stableGesture: 'Unknown',
          pinching: false,
          lastGestureFireMs: new Map(),
        };
        this.states.set(tid, st);
        const palm = computePalmCenter(hand.landmarks);
        events.push({
          type: 'hand_detected',
          timestampMs,
          trackId: tid,
          gesture: 'Unknown',
          position: { x: palm.x, y: palm.y },
          score: hand.confidence,
          synthetic,
        });
      }

      const lms = hand.landmarks;
      if (lms.length < 21) continue;

      const fs = getFingerStates(lms, hand.handedness);
      const rawGesture = classifyGestureFromStates(fs);
      const indexTip = lms[8];
      const pos = { x: indexTip.x, y: indexTip.y };

      // Majority-vote debounce window
      st.window.push(rawGesture);
      if (st.window.length > this.smoothingWindow) st.window.shift();
      const smoothed = majorityVote(st.window, rawGesture);

      if (smoothed !== st.stableGesture) {
        if (st.stableGesture !== 'Unknown') {
          events.push({
            type: 'gesture_ended',
            timestampMs,
            trackId: tid,
            gesture: st.stableGesture,
            position: pos,
            score: hand.confidence,
            synthetic,
          });
          if (st.stableGesture === 'Open Palm') {
            events.push({
              type: 'palm_closed',
              timestampMs,
              trackId: tid,
              gesture: 'Fist',
              position: pos,
              score: hand.confidence,
              synthetic,
            });
          }
        }
        st.stableGesture = smoothed;
        if (smoothed !== 'Unknown') {
          events.push({
            type: 'gesture_started',
            timestampMs,
            trackId: tid,
            gesture: smoothed,
            position: pos,
            score: hand.confidence,
            synthetic,
          });
          if (smoothed === 'Open Palm') {
            events.push({
              type: 'palm_opened',
              timestampMs,
              trackId: tid,
              gesture: 'Open Palm',
              position: pos,
              score: hand.confidence,
              synthetic,
            });
          }
          st.lastGestureFireMs.set(smoothed, timestampMs);
        }
      } else if (smoothed !== 'Unknown') {
        const last = st.lastGestureFireMs.get(smoothed) ?? -Infinity;
        if (timestampMs - last >= this.holdCooldownMs) {
          events.push({
            type: 'gesture_held',
            timestampMs,
            trackId: tid,
            gesture: smoothed,
            position: pos,
            score: hand.confidence,
            synthetic,
          });
          st.lastGestureFireMs.set(smoothed, timestampMs);
        }
      }

      if (smoothed === 'One Finger') {
        events.push({
          type: 'pointing',
          timestampMs,
          trackId: tid,
          gesture: 'One Finger',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      }

      // Scale-invariant pinch hysteresis
      const ratio = computePinchRatio(lms);
      if (!st.pinching && ratio < this.pinchDown) {
        st.pinching = true;
        events.push({
          type: 'pinch_started',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      } else if (st.pinching && ratio > this.pinchUp) {
        st.pinching = false;
        events.push({
          type: 'pinch_ended',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      } else if (st.pinching) {
        events.push({
          type: 'pinch_moved',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      }
    }

    // Two-hand expansion / scale ratio
    if (hands.length >= 2) {
      const c0 = computePalmCenter(hands[0].landmarks);
      const c1 = computePalmCenter(hands[1].landmarks);
      const d = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      if (this.prevTwoHandDist !== null && Math.abs(d - this.prevTwoHandDist) > 0.008) {
        const mid = { x: (c0.x + c1.x) / 2, y: (c0.y + c1.y) / 2 };
        events.push({
          type: 'two_hand_scale',
          timestampMs,
          trackId: this.controlTrackId ?? hands[0].trackId,
          gesture: 'Open Palm',
          position: mid,
          scaleDelta: d - this.prevTwoHandDist,
          score: 1,
          synthetic,
        });
      }
      this.prevTwoHandDist = d;
    } else {
      this.prevTwoHandDist = null;
    }

    return events;
  }

  /** Helper used by Demo Mode / unit tests to build a normalized pinch pose. */
  static makeSyntheticHand(
    landmarks: LandmarkPoint[],
    trackId = 1,
    handedness: 'Left' | 'Right' = 'Right',
  ): TrackedHand {
    return { trackId, handedness, confidence: 1, landmarks };
  }
}

function majorityVote(history: StaticGesture[], fallback: StaticGesture): StaticGesture {
  const counts = new Map<StaticGesture, number>();
  for (const g of history) counts.set(g, (counts.get(g) ?? 0) + 1);
  let best = fallback;
  let bestCount = 0;
  for (const g of history) {
    const c = counts.get(g) ?? 0;
    if (c > bestCount) {
      best = g;
      bestCount = c;
    }
  }
  return best;
}
