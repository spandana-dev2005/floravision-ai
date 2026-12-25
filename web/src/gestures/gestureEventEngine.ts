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
import { DEFAULT_CALIBRATION, type CalibrationProfile } from './calibration';
import { TemporalGestureRecognizer } from './temporalRecognizer';

export type GestureEventPhase = 'enter' | 'hold' | 'exit' | 'trigger';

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
  | 'two_hand_scale'
  | 'temporal_swipe';

export interface GestureEvent {
  type: GestureEventType;
  phase: GestureEventPhase;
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
  pendingGesture: StaticGesture;
  pendingCount: number;
  exitCount: number;
  pinching: boolean;
  lastGestureFireMs: Map<string, number>;
  awaitingRelease: Set<string>;
}

/**
 * Event-driven gesture state machine with enter/hold/exit/trigger phases,
 * debounce + hysteresis, release-gated discrete triggers (prevents repeated
 * unintended spawning while holding a pose), and integrated temporal swipes.
 */
export class GestureEventEngine {
  private states = new Map<number, HandState>();
  private prevTwoHandDist: number | null = null;
  private controlTrackId: number | null = null;
  private calibration: CalibrationProfile = DEFAULT_CALIBRATION;
  private readonly temporal = new TemporalGestureRecognizer();

  constructor(
    private readonly smoothingWindow = 5,
    private readonly holdCooldownMs = 800,
    private readonly enterConfirmFrames = 2,
    private readonly exitConfirmFrames = 3,
    private readonly requireRelease = true,
  ) {}

  setCalibration(profile: CalibrationProfile): void {
    this.calibration = profile;
  }

  reset(): void {
    this.states.clear();
    this.prevTwoHandDist = null;
    this.controlTrackId = null;
    this.temporal.reset();
  }

  getControlTrackId(): number | null {
    return this.controlTrackId;
  }

  processHands(hands: TrackedHand[], timestampMs: number, synthetic = false): GestureEvent[] {
    const events: GestureEvent[] = [];
    const activeIds = new Set<number>(hands.map((h) => h.trackId));
    const pinchDown = this.calibration.isCalibrated ? this.calibration.pinchDownRatio : PINCH_DOWN_RATIO;
    const pinchUp = this.calibration.isCalibrated ? this.calibration.pinchUpRatio : PINCH_UP_RATIO;

    // 1. Cleanly terminate lost tracks (releases drags, ends holds, resets state)
    for (const [tid, st] of this.states.entries()) {
      if (!activeIds.has(tid)) {
        if (st.pinching) {
          events.push({
            type: 'pinch_ended',
            phase: 'exit',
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
            phase: 'exit',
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
          phase: 'exit',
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
      this.temporal.processHands([], timestampMs, this.calibration.swipeMinNormDist, synthetic);
      return events;
    }

    if (this.controlTrackId === null || !activeIds.has(this.controlTrackId)) {
      const right = hands.find((h) => h.handedness === 'Right');
      this.controlTrackId = (right ?? hands[0]).trackId;
    }

    // 2. Per-hand static pose FSM with enter debounce & exit hysteresis
    for (const hand of hands) {
      const tid = hand.trackId;
      let st = this.states.get(tid);
      if (!st) {
        st = {
          window: [],
          stableGesture: 'Unknown',
          pendingGesture: 'Unknown',
          pendingCount: 0,
          exitCount: 0,
          pinching: false,
          lastGestureFireMs: new Map(),
          awaitingRelease: new Set(),
        };
        this.states.set(tid, st);
        const palm = computePalmCenter(hand.landmarks);
        events.push({
          type: 'hand_detected',
          phase: 'enter',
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
      const pos = { x: lms[8].x, y: lms[8].y };

      st.window.push(rawGesture);
      if (st.window.length > this.smoothingWindow) st.window.shift();
      const voted = majorityVote(st.window, rawGesture);

      if (voted === st.stableGesture) {
        st.pendingGesture = voted;
        st.pendingCount = 0;
        st.exitCount = 0;

        if (voted !== 'Unknown') {
          const last = st.lastGestureFireMs.get(voted) ?? -Infinity;
          if (!this.requireRelease && timestampMs - last >= this.holdCooldownMs) {
            events.push({
              type: 'gesture_held',
              phase: 'hold',
              timestampMs,
              trackId: tid,
              gesture: voted,
              position: pos,
              score: hand.confidence,
              synthetic,
            });
            st.lastGestureFireMs.set(voted, timestampMs);
          } else {
            events.push({
              type: 'gesture_held',
              phase: 'hold',
              timestampMs,
              trackId: tid,
              gesture: voted,
              position: pos,
              score: hand.confidence,
              synthetic,
            });
          }
        }
      } else {
        if (voted === st.pendingGesture) {
          st.pendingCount += 1;
        } else {
          st.pendingGesture = voted;
          st.pendingCount = 1;
        }

        const needed = voted === 'Unknown' ? this.exitConfirmFrames : this.enterConfirmFrames;
        if (st.pendingCount >= needed) {
          // Exit prior stable gesture
          if (st.stableGesture !== 'Unknown') {
            events.push({
              type: 'gesture_ended',
              phase: 'exit',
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
                phase: 'exit',
                timestampMs,
                trackId: tid,
                gesture: 'Fist',
                position: pos,
                score: hand.confidence,
                synthetic,
              });
            }
            st.awaitingRelease.delete(st.stableGesture);
          }

          st.stableGesture = voted;
          st.pendingCount = 0;
          st.exitCount = 0;

          if (voted !== 'Unknown' && (!this.requireRelease || !st.awaitingRelease.has(voted))) {
            st.awaitingRelease.add(voted);
            st.lastGestureFireMs.set(voted, timestampMs);
            events.push({
              type: 'gesture_started',
              phase: 'trigger',
              timestampMs,
              trackId: tid,
              gesture: voted,
              position: pos,
              score: hand.confidence,
              synthetic,
            });
            if (voted === 'Open Palm') {
              events.push({
                type: 'palm_opened',
                phase: 'enter',
                timestampMs,
                trackId: tid,
                gesture: 'Open Palm',
                position: pos,
                score: hand.confidence,
                synthetic,
              });
            }
          }
        }
      }

      if (st.stableGesture === 'One Finger') {
        events.push({
          type: 'pointing',
          phase: 'hold',
          timestampMs,
          trackId: tid,
          gesture: 'One Finger',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      }

      // Scale-invariant pinch hysteresis + quick Pinch & Release trigger
      const ratio = computePinchRatio(lms);
      if (!st.pinching && ratio < pinchDown) {
        st.pinching = true;
        this.temporal.notePinchStart(tid, timestampMs);
        events.push({
          type: 'pinch_started',
          phase: 'trigger',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      } else if (st.pinching && ratio > pinchUp) {
        st.pinching = false;
        events.push({
          type: 'pinch_ended',
          phase: 'exit',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
        const tap = this.temporal.notePinchEnd(tid, timestampMs, synthetic);
        if (tap) {
          events.push({
            type: 'temporal_swipe',
            phase: 'trigger',
            timestampMs,
            trackId: tid,
            gesture: 'Pinch & Release',
            position: pos,
            score: hand.confidence,
            synthetic,
          });
        }
      } else if (st.pinching) {
        events.push({
          type: 'pinch_moved',
          phase: 'hold',
          timestampMs,
          trackId: tid,
          gesture: 'Pinch',
          position: pos,
          score: hand.confidence,
          synthetic,
        });
      }
    }

    // 3. Trajectory-based temporal swipes (strictly separated from static poses)
    const swipes = this.temporal.processHands(
      hands,
      timestampMs,
      this.calibration.swipeMinNormDist,
      synthetic,
    );
    for (const sw of swipes) {
      const h = hands.find((item) => item.trackId === sw.trackId);
      const palm = h ? computePalmCenter(h.landmarks) : { x: 0.5, y: 0.5 };
      events.push({
        type: 'temporal_swipe',
        phase: 'trigger',
        timestampMs: sw.timestampMs,
        trackId: sw.trackId,
        gesture: sw.type,
        position: { x: palm.x, y: palm.y },
        score: h?.confidence ?? 1,
        synthetic,
      });
    }

    // 4. Two-hand expansion / scale ratio
    if (hands.length >= 2) {
      const c0 = computePalmCenter(hands[0].landmarks);
      const c1 = computePalmCenter(hands[1].landmarks);
      const d = Math.hypot(c1.x - c0.x, c1.y - c0.y);
      if (this.prevTwoHandDist !== null && Math.abs(d - this.prevTwoHandDist) > 0.008) {
        events.push({
          type: 'two_hand_scale',
          phase: 'hold',
          timestampMs,
          trackId: this.controlTrackId ?? hands[0].trackId,
          gesture: 'Open Palm',
          position: { x: (c0.x + c1.x) / 2, y: (c0.y + c1.y) / 2 },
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
