import { describe, expect, it } from 'vitest';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import {
  classifyGesture,
  countRaisedFingers,
  getFingerStates,
  type Handedness,
  type LandmarkPoint,
} from '../../src/gestures/types';
import { GestureEventEngine } from '../../src/gestures/gestureEventEngine';
import {
  extractNormalizedSample,
  predictCustomGesture,
  trainNearestCentroidProfile,
} from '../../src/gestures/customGestureTrainer';
import { PERFORMANCE_PRESETS } from '../../src/vision/browserHandEngine';
import { LIVE_LANDMARK_TTL_MS, isFrameFresh, perceptionBus } from '../../src/vision/perceptionBus';

function mirrorX(lms: LandmarkPoint[]): LandmarkPoint[] {
  return lms.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z ?? 0 }));
}

describe('FloraVision 5.2 Release Candidate regressions', () => {
  it('expires stale live landmarks promptly after TTL (prevents floating curtain flowers)', () => {
    const sampleLms = sharedFixtures.cases[1].landmarks as LandmarkPoint[];
    perceptionBus.publish({
      source: 'live',
      hands: [{ trackId: 7, handedness: 'Right', confidence: 0.92, landmarks: sampleLms }],
      faces: [{ xMin: 0.3, yMin: 0.2, width: 0.2, height: 0.25, tiltDegrees: 0, score: 0.9, keypoints: [] }],
      videoWidth: 960,
      videoHeight: 540,
      timestampMs: 1000,
      isTrackingLost: false,
    });

    // Fresh within TTL
    const fresh = perceptionBus.getFresh(1000 + LIVE_LANDMARK_TTL_MS - 10);
    expect(fresh.hands).toHaveLength(1);
    expect(fresh.faces).toHaveLength(1);
    expect(fresh.isTrackingLost).toBe(false);

    // Expired past TTL -> clears both hands AND faces
    const expired = perceptionBus.getFresh(1000 + LIVE_LANDMARK_TTL_MS + 50);
    expect(expired.hands).toHaveLength(0);
    expect(expired.faces).toHaveLength(0);
    expect(expired.isTrackingLost).toBe(true);
    expect(isFrameFresh(perceptionBus.get(), 1000 + LIVE_LANDMARK_TTL_MS + 50)).toBe(false);
    perceptionBus.clear();
  });

  it('never expires synthetic fixtures so inspection remains steady', () => {
    const sampleLms = sharedFixtures.cases[1].landmarks as LandmarkPoint[];
    perceptionBus.publish({
      source: 'synthetic',
      hands: [{ trackId: 99, handedness: 'Right', confidence: 1, landmarks: sampleLms }],
      faces: [],
      videoWidth: 1280,
      videoHeight: 720,
      timestampMs: 100,
      isTrackingLost: false,
    });
    const out = perceptionBus.getFresh(999_999);
    expect(out.hands).toHaveLength(1);
    expect(out.isTrackingLost).toBe(false);
    perceptionBus.clear();
  });

  it('keeps 30 Hz target cadence on performance and balanced presets (no beat-skip halving)', () => {
    expect(PERFORMANCE_PRESETS.performance.targetFps).toBe(30);
    expect(PERFORMANCE_PRESETS.balanced.targetFps).toBe(30);
    expect(PERFORMANCE_PRESETS.quality.targetFps).toBe(30);
  });

  it('counts Left + Right Open Palms as 10 fingers together and recovers cleanly after tracking loss', () => {
    const rightOpen = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks as LandmarkPoint[];
    const leftOpen = mirrorX(rightOpen);

    const rStates = getFingerStates(rightOpen, 'Right');
    const lStates = getFingerStates(leftOpen, 'Left');
    expect(countRaisedFingers(rStates)).toBe(5);
    expect(countRaisedFingers(lStates)).toBe(5);
    expect(countRaisedFingers(rStates) + countRaisedFingers(lStates)).toBe(10);
    expect(classifyGesture(rightOpen, 'Right')).toBe('Open Palm');
    expect(classifyGesture(leftOpen, 'Left')).toBe('Open Palm');

    const engine = new GestureEventEngine();
    const detected = engine.processHands(
      [
        GestureEventEngine.makeSyntheticHand(rightOpen, 1, 'Right'),
        GestureEventEngine.makeSyntheticHand(leftOpen, 2, 'Left'),
      ],
      100,
      true,
    );
    expect(detected.filter((e) => e.type === 'hand_detected')).toHaveLength(2);

    // Tracking loss emits hand_lost for both and clears controlTrackId
    const lost = engine.processHands([], 200, true);
    expect(lost.filter((e) => e.type === 'hand_lost')).toHaveLength(2);
    expect(engine.getControlTrackId()).toBeNull();

    // Recovery re-detects cleanly without stale state
    const recovered = engine.processHands(
      [GestureEventEngine.makeSyntheticHand(rightOpen, 3, 'Right')],
      350,
      true,
    );
    expect(recovered.some((e) => e.type === 'hand_detected' && e.trackId === 3)).toBe(true);
  });

  it('verifies all shared fixture poses plus custom k-NN & Nearest-Centroid unknown rejection', () => {
    for (const c of sharedFixtures.cases) {
      const actual = classifyGesture(c.landmarks as LandmarkPoint[], c.handedness as Handedness);
      expect(actual).toBe(c.expectedGesture);
    }

    const openBase = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks as LandmarkPoint[];
    const fistBase = sharedFixtures.cases.find((c) => c.name === 'right_fist')!.landmarks as LandmarkPoint[];

    const positives = Array.from({ length: 12 }).map((_, i) =>
      extractNormalizedSample(
        openBase.map((p) => ({ x: p.x + ((i % 3) - 1) * 0.008, y: p.y + (((i * 2) % 3) - 1) * 0.008, z: p.z })),
        'Right',
        1000 + i * 100,
        'synthetic',
      )!,
    );
    const negatives = Array.from({ length: 4 }).map((_, i) =>
      extractNormalizedSample(
        fistBase.map((p) => ({ x: p.x + ((i % 2) - 0.5) * 0.01, y: p.y, z: p.z })),
        'Right',
        3000 + i * 100,
        'synthetic',
      )!,
    );

    const knnProfile = trainNearestCentroidProfile('p-knn', 'OpenPose', 'notify_ping', positives, negatives, 1.5, 'knn-3');
    const ncProfile = trainNearestCentroidProfile('p-nc', 'OpenPose', 'notify_ping', positives, negatives, 1.5, 'nearest-centroid');

    expect(knnProfile.evalNegativeRejections).toBe(4);
    expect(ncProfile.evalNegativeRejections).toBe(4);

    // Unknown pose (Fist) is rejected by both classifiers
    const fistFeat = extractNormalizedSample(fistBase, 'Right', 5000, 'synthetic')!.features;
    expect(predictCustomGesture(fistFeat, [knnProfile]).accepted).toBe(false);
    expect(predictCustomGesture(fistFeat, [ncProfile]).accepted).toBe(false);
  });
});
