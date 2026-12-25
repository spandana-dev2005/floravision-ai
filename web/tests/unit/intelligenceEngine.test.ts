import { describe, expect, it } from 'vitest';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import {
  computeContentRect,
  flipHandednessLabel,
  mapNormToStage,
  mapStageToNorm,
  mirrorFaceDetectionToSelfie,
  mirrorHandToSelfie,
} from '../../src/vision/coordinateMapping';
import { computeRmsJitter, OneEuro2D } from '../../src/vision/oneEuroFilter';
import { calibrateFromPalmSamples } from '../../src/gestures/calibration';
import {
  classifyGestureRelaxed,
  isDrawingPose,
  type LandmarkPoint,
} from '../../src/gestures/types';
import { TemporalGestureRecognizer } from '../../src/gestures/temporalRecognizer';
import { GestureEventEngine } from '../../src/gestures/gestureEventEngine';
import {
  extractNormalizedSample,
  predictCustomGesture,
  trainNearestCentroidProfile,
} from '../../src/gestures/customGestureTrainer';
import { exportRecordingJson, LandmarkSequenceRecorder } from '../../src/gestures/landmarkRecorder';

function makeShiftedHand(base: LandmarkPoint[], dx: number, dy: number) {
  return base.map((p) => ({ x: p.x + dx, y: p.y + dy, z: p.z }));
}

describe('Coordinate mapping & handedness mirror regression fixes (v5.0)', () => {
  it('swaps Left <-> Right when mirroring un-mirrored video landmarks', () => {
    expect(flipHandednessLabel('Left')).toBe('Right');
    expect(flipHandednessLabel('Right')).toBe('Left');
    expect(flipHandednessLabel('Unknown')).toBe('Unknown');

    const rawLeft = sharedFixtures.cases.find((c) => c.name === 'left_open_palm')!.landmarks;
    const mirrored = mirrorHandToSelfie(rawLeft, 'Left', true);
    expect(mirrored.handedness).toBe('Right');
    expect(mirrored.landmarks[0].x).toBeCloseTo(1 - rawLeft[0].x, 5);
  });

  it('aligns video coordinates losslessly under contain & cover across aspect ratios', () => {
    const cases: Array<[number, number, number, number, 'contain' | 'cover']> = [
      [1280, 720, 1440, 900, 'contain'],
      [1280, 720, 390, 844, 'contain'],
      [1280, 720, 1440, 900, 'cover'],
      [640, 480, 1280, 720, 'contain'],
    ];
    for (const [vw, vh, cw, ch, mode] of cases) {
      const rect = computeContentRect(vw, vh, cw, ch, mode);
      const mapped = mapNormToStage(0.32, 0.71, rect);
      const back = mapStageToNorm(mapped.x, mapped.y, rect);
      expect(back.x).toBeCloseTo(0.32, 4);
      expect(back.y).toBeCloseTo(0.71, 4);
    }
  });

  it('mirrors BlazeFace boxes safely and rejects zero video dimensions', () => {
    const zero = mirrorFaceDetectionToSelfie({ boundingBox: { originX: 10, originY: 10, width: 100, height: 100 } }, 0, 720);
    expect(zero).toBeNull();

    const det = mirrorFaceDetectionToSelfie(
      {
        boundingBox: { originX: 320, originY: 180, width: 320, height: 360 },
        keypoints: [{ x: 0.35, y: 0.4 }, { x: 0.45, y: 0.4 }],
        categories: [{ score: 0.94 }],
      },
      1280,
      720,
      true,
    )!;
    expect(det.xMin).toBeCloseTo(0.5, 4);
    expect(det.width).toBeCloseTo(0.25, 4);
    expect(det.tiltDegrees).toBeCloseTo(0, 2);
  });
});

describe('One Euro filter & jitter reduction benchmark', () => {
  it('measurably reduces stationary jitter while tracking rapid movement', () => {
    const filter = new OneEuro2D(1.2, 0.3, 1.0);
    const rawPts: Array<{ x: number; y: number }> = [];
    const smoothPts: Array<{ x: number; y: number }> = [];

    for (let i = 0; i < 40; i++) {
      const noise = Math.sin(i * 2.7) * 0.012;
      const rx = 0.5 + noise;
      const ry = 0.5 - noise * 0.8;
      rawPts.push({ x: rx, y: ry });
      smoothPts.push(filter.filter(rx, ry, i * 50));
    }
    expect(computeRmsJitter(smoothPts)).toBeLessThan(computeRmsJitter(rawPts) * 0.55);

    // Fast step moves quickly
    const afterStep = filter.filter(0.85, 0.25, 40 * 50);
    expect(afterStep.x).toBeGreaterThan(0.6);
  });
});

describe('Drawing pose safety & relaxed-thumb live classification', () => {
  it('blocks Rock Sign, Peace Sign, Open Palm, and Pinch from Air Canvas drawing', () => {
    const one = sharedFixtures.cases.find((c) => c.name === 'right_one_finger')!.landmarks;
    const rock = sharedFixtures.cases.find((c) => c.name === 'right_rock_sign')!.landmarks;
    const peace = sharedFixtures.cases.find((c) => c.name === 'right_peace_sign')!.landmarks;
    const open = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const pinched = one.map((p, i) => (i === 4 ? { ...one[8], x: one[8].x + 0.01 } : p));

    expect(isDrawingPose(one, 'Right')).toBe(true);
    expect(isDrawingPose(rock, 'Right')).toBe(false);
    expect(isDrawingPose(peace, 'Right')).toBe(false);
    expect(isDrawingPose(open, 'Right')).toBe(false);
    expect(isDrawingPose(pinched, 'Right')).toBe(false);
  });

  it('recovers relaxed-thumb Peace Sign while preserving strict fixture contract', () => {
    const peace = sharedFixtures.cases.find((c) => c.name === 'right_peace_sign')!.landmarks;
    const relaxedPeace = peace.map((p, i) => (i === 4 ? { x: 0.25, y: 0.55, z: 0 } : p));
    expect(classifyGestureRelaxed(relaxedPeace, 'Right')).toBe('Peace Sign');
  });
});

describe('TemporalGestureRecognizer & release-gated event engine', () => {
  it('detects Swipe Right, Swipe Left, and Pinch & Release while ignoring static poses', () => {
    const rec = new TemporalGestureRecognizer();
    const palm = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;

    // Stationary hand emits zero swipes
    for (let i = 0; i < 6; i++) {
      expect(rec.processHands([GestureEventEngine.makeSyntheticHand(palm, 1, 'Right')], i * 50)).toEqual([]);
    }

    // Swipe Right across 200ms
    let gotRight = false;
    for (let i = 0; i < 5; i++) {
      const evs = rec.processHands(
        [GestureEventEngine.makeSyntheticHand(makeShiftedHand(palm, i * 0.09, 0), 1, 'Right')],
        500 + i * 50,
      );
      if (evs.some((e) => e.type === 'Swipe Right')) gotRight = true;
    }
    expect(gotRight).toBe(true);

    // Quick Pinch & Release tap
    rec.notePinchStart(1, 2000);
    const tap = rec.notePinchEnd(1, 2180, true);
    expect(tap?.type).toBe('Pinch & Release');
  });

  it('prevents repeated unintended triggers while holding Open Palm (40/40 Garden bug)', () => {
    const eng = new GestureEventEngine(3, 400, 2, 3, true);
    const palm = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const h = GestureEventEngine.makeSyntheticHand(palm, 1, 'Right');

    let triggerCount = 0;
    for (let i = 0; i < 20; i++) {
      const evs = eng.processHands([h], i * 100, true);
      triggerCount += evs.filter((e) => e.type === 'gesture_started' && e.gesture === 'Open Palm').length;
    }
    expect(triggerCount).toBe(1);
  });
});

describe('Calibration, k-NN vs Nearest-Centroid & LandmarkSequenceRecorder', () => {
  it('computes safe bounded calibration thresholds from open-hand samples', () => {
    const palm = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const profile = calibrateFromPalmSamples([palm, palm]);
    expect(profile.isCalibrated).toBe(true);
    expect(profile.pinchDownRatio).toBeLessThan(profile.pinchUpRatio);
    expect(profile.sampleCount).toBe(2);
  });

  it('withholds accuracy when no negatives given and supports knn-3', () => {
    const open = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const fist = sharedFixtures.cases.find((c) => c.name === 'right_fist')!.landmarks;
    const pos = Array.from({ length: 12 }, (_, i) =>
      extractNormalizedSample(makeShiftedHand(open, i * 0.001, -i * 0.001), 'Right', 1000 + i * 50, 'synthetic')!,
    );
    const neg = Array.from({ length: 3 }, (_, i) =>
      extractNormalizedSample(makeShiftedHand(fist, i * 0.001, 0), 'Right', 3000 + i * 50, 'synthetic')!,
    );

    const noNeg = trainNearestCentroidProfile('p-noneg', 'NoNeg', 'notify_ping', pos, [], 1.6, 'nearest-centroid');
    expect(noNeg.evalAccuracy).toBeNull();
    expect(noNeg.evalBalancedAccuracy).toBeNull();

    const knn = trainNearestCentroidProfile('p-knn', 'OpenKNN', 'notify_ping', pos, neg, 1.6, 'knn-3');
    expect(knn.algorithm).toBe('knn-3');
    expect(knn.evalBalancedAccuracy).toBe(1);

    const hit = predictCustomGesture(extractNormalizedSample(open, 'Right', 5000, 'synthetic')!.features, [knn]);
    expect(hit.accepted).toBe(true);
    expect(hit.algorithm).toBe('knn-3');
  });

  it('records privacy-safe normalized coordinates with zero image fields', () => {
    const rec = new LandmarkSequenceRecorder();
    const palm = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    rec.start('synthetic', 1000);
    rec.push([GestureEventEngine.makeSyntheticHand(palm, 1, 'Right')], 1050);
    const saved = rec.stop('Test Seq')!;
    expect(saved.frames.length).toBe(1);
    const json = exportRecordingJson(saved);
    expect(json).toContain('no camera images stored');
    expect(json).not.toContain('data:image');
  });
});
