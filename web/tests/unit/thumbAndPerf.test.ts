import { describe, expect, it } from 'vitest';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import {
  classifyGesture,
  getFingerStates,
  jointAngleDeg,
  type LandmarkPoint,
} from '../../src/gestures/types';
import { PERFORMANCE_PRESETS } from '../../src/vision/browserHandEngine';
import { perceptionBus } from '../../src/vision/perceptionBus';

describe('v5.1 3D-aware thumb counting & Open Palm regression suite', () => {
  const rightOpen = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks as LandmarkPoint[];
  const leftOpen = sharedFixtures.cases.find((c) => c.name === 'left_open_palm')!.landmarks as LandmarkPoint[];
  const fist = sharedFixtures.cases.find((c) => c.name === 'right_fist')!.landmarks as LandmarkPoint[];

  it('computes accurate 3D joint extension angles', () => {
    expect(jointAngleDeg({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 2, y: 0, z: 0 })).toBeCloseTo(180, 1);
    expect(jointAngleDeg({ x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBeCloseTo(90, 1);
  });

  it('recognizes palm-front, foreshortened, AND dorsal (back-of-hand) Open Palm', () => {
    // Canonical right & left open palms
    expect(classifyGesture(rightOpen, 'Right')).toBe('Open Palm');
    expect(classifyGesture(leftOpen, 'Left')).toBe('Open Palm');

    // Foreshortened / rotated right palm (thumb tilted inward slightly with Z depth)
    const rotated = rightOpen.map((p, i) => {
      if (i === 4) return { x: 0.31, y: 0.54, z: -0.08 };
      if (i === 3) return { x: 0.35, y: 0.61, z: -0.04 };
      return p;
    });
    expect(getFingerStates(rotated, 'Right').Thumb).toBe(true);
    expect(classifyGesture(rotated, 'Right')).toBe('Open Palm');

    // Dorsal back-of-hand view where handedness cue swaps while thumb stays genuinely abducted
    expect(getFingerStates(rightOpen, 'Left').Thumb).toBe(true);
    expect(classifyGesture(rightOpen, 'Left')).toBe('Open Palm');
  });

  it('rejects tucked thumbs, pinched thumbs, and ambiguous gestures honestly', () => {
    expect(getFingerStates(fist, 'Right').Thumb).toBe(false);
    expect(classifyGesture(fist, 'Right')).toBe('Fist');

    // Pinched thumb touching index fingertip must NOT count as raised thumb
    const pinched = rightOpen.map((p, i) => (i === 4 ? { ...rightOpen[8], x: rightOpen[8].x + 0.01 } : p));
    expect(getFingerStates(pinched, 'Right').Thumb).toBe(false);

    // Genuinely ambiguous pose: Thumb + Ring + Pinky -> Unknown (never forced)
    const ambiguous = rightOpen.map((p, i) => {
      if (i === 8 || i === 12) return { ...p, y: 0.64 }; // curl Index & Middle
      return p;
    });
    expect(classifyGesture(ambiguous, 'Right')).toBe('Unknown');
  });
});

describe('v5.1 performance presets & zero-render perceptionBus', () => {
  it('orders downscaled inference resolutions strictly smaller than capture dimensions', () => {
    expect(PERFORMANCE_PRESETS.performance.inferW).toBeLessThan(PERFORMANCE_PRESETS.balanced.inferW);
    expect(PERFORMANCE_PRESETS.balanced.inferW).toBeLessThan(PERFORMANCE_PRESETS.quality.inferW);
    for (const cfg of Object.values(PERFORMANCE_PRESETS)) {
      expect(cfg.inferW).toBeLessThanOrEqual(cfg.captureW);
      expect(cfg.inferH).toBeLessThanOrEqual(cfg.captureH);
    }
  });

  it('publishes and clears live perception frames cleanly without stale hands', () => {
    const seen: number[] = [];
    const unsub = perceptionBus.subscribe((f) => seen.push(f.hands.length));
    perceptionBus.publish({
      source: 'synthetic',
      hands: [{ trackId: 1, handedness: 'Right', confidence: 1, landmarks: [] }],
      faces: [],
      videoWidth: 640,
      videoHeight: 480,
      timestampMs: 100,
      isTrackingLost: false,
    });
    perceptionBus.clear();
    unsub();
    expect(seen).toEqual([1, 0]);
    expect(perceptionBus.get().source).toBe('none');
  });
});
