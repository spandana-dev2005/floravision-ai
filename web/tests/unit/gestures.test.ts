import { describe, expect, it } from 'vitest';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import {
  classifyGesture,
  computePinchRatio,
  normalizeLandmarks,
  type Handedness,
  type LandmarkPoint,
} from '../../src/gestures/types';
import { GestureEventEngine } from '../../src/gestures/gestureEventEngine';
import { HandIdentityTracker, selectControlHand } from '../../src/vision/handIdentity';

describe('Cross-language shared landmark fixtures', () => {
  it('classifies every shared fixture identically to Python GestureRecognizer', () => {
    for (const c of sharedFixtures.cases) {
      const actual = classifyGesture(c.landmarks as LandmarkPoint[], c.handedness as Handedness);
      expect(actual, c.name).toBe(c.expectedGesture);
    }
  });

  it('normalizes left and right open palms to wrist origin and matching orientation', () => {
    const rightPalm = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!;
    const leftPalm = sharedFixtures.cases.find((c) => c.name === 'left_open_palm')!;
    const fRight = normalizeLandmarks(rightPalm.landmarks, 'Right');
    const fLeft = normalizeLandmarks(leftPalm.landmarks, 'Left');
    expect(fRight.length).toBe(63);
    expect(fRight[0]).toBe(0);
    expect(fRight[1]).toBe(0);
    // Thumb tip X should have identical sign after left-hand mirroring
    expect(Math.sign(fRight[4 * 3])).toBe(Math.sign(fLeft[4 * 3]));
  });
});

describe('HandIdentityTracker', () => {
  const makeHand = (x: number, y: number, handedness: Handedness, confidence = 0.9) => ({
    handedness,
    confidence,
    landmarks: Array.from({ length: 21 }, () => ({ x, y, z: 0 })),
  });

  it('preserves track IDs when list ordering swaps', () => {
    const tracker = new HandIdentityTracker();
    const frame1 = tracker.assign([makeHand(0.2, 0.5, 'Left'), makeHand(0.8, 0.5, 'Right')]);
    const [left1, right1] = frame1;
    const frame2 = tracker.assign([makeHand(0.79, 0.51, 'Right'), makeHand(0.21, 0.49, 'Left')]);
    expect(frame2.find((h) => h.handedness === 'Left')?.trackId).toBe(left1.trackId);
    expect(frame2.find((h) => h.handedness === 'Right')?.trackId).toBe(right1.trackId);
  });

  it('expires track IDs after missed-frame TTL and supports sticky control selection', () => {
    const tracker = new HandIdentityTracker(0.28, 2);
    const first = tracker.assign([makeHand(0.3, 0.5, 'Left')])[0];
    expect(selectControlHand([first], first.trackId, 'Right')?.trackId).toBe(first.trackId);
    tracker.assign([]);
    tracker.assign([]);
    tracker.assign([]);
    const second = tracker.assign([makeHand(0.3, 0.5, 'Left')])[0];
    expect(second.trackId).not.toBe(first.trackId);
  });
});

describe('GestureEventEngine', () => {
  it('emits hand_detected, gesture_started after enter confirm, pinch hysteresis, and hand_lost', () => {
    const engine = new GestureEventEngine(2, 500, 1, 2, true);
    const open = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const hand = GestureEventEngine.makeSyntheticHand(open, 1, 'Right');

    const ev1 = engine.processHands([hand], 100, true);
    expect(ev1.some((e) => e.type === 'hand_detected')).toBe(true);
    expect(ev1.some((e) => e.type === 'gesture_started' && e.gesture === 'Open Palm')).toBe(true);

    // Move thumb close to index to trigger pinch
    const pinched = open.map((p, i) => (i === 4 ? { ...open[8], x: open[8].x + 0.01 } : p));
    expect(computePinchRatio(pinched)).toBeLessThan(0.36);
    const ev2 = engine.processHands([GestureEventEngine.makeSyntheticHand(pinched, 1, 'Right')], 200, true);
    expect(ev2.some((e) => e.type === 'pinch_started')).toBe(true);

    // Tracking loss cleanly emits pinch_ended & hand_lost
    const lost = engine.processHands([], 350, true);
    expect(lost.some((e) => e.type === 'pinch_ended')).toBe(true);
    expect(lost.some((e) => e.type === 'hand_lost')).toBe(true);
  });

  it('emits two_hand_scale when both hands expand apart', () => {
    const engine = new GestureEventEngine(1, 500, 1, 2, true);
    const base = sharedFixtures.cases[0].landmarks;
    const shift = (dx: number) => base.map((p) => ({ ...p, x: p.x + dx }));

    engine.processHands(
      [
        GestureEventEngine.makeSyntheticHand(shift(-0.15), 1, 'Left'),
        GestureEventEngine.makeSyntheticHand(shift(0.15), 2, 'Right'),
      ],
      100,
    );
    const ev2 = engine.processHands(
      [
        GestureEventEngine.makeSyntheticHand(shift(-0.28), 1, 'Left'),
        GestureEventEngine.makeSyntheticHand(shift(0.28), 2, 'Right'),
      ],
      160,
    );
    const scaleEv = ev2.find((e) => e.type === 'two_hand_scale');
    expect(scaleEv).toBeDefined();
    expect(scaleEv!.scaleDelta!).toBeGreaterThan(0);
  });
});
