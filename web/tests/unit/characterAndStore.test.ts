import { describe, expect, it } from 'vitest';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import {
  createInitialMotion,
  stepCharacterMotion,
  transitionCharacterState,
} from '../../src/characters/stateMachine';
import {
  extractNormalizedSample,
  predictCustomGesture,
  trainNearestCentroidProfile,
} from '../../src/gestures/customGestureTrainer';
import { MAX_GARDEN_FLOWERS, useFloraStore } from '../../src/app/store';

describe('CharacterAnimationStateMachine', () => {
  it('moves toward target, clamps to island boundary, jumps and returns to idle', () => {
    let m = createInitialMotion(0, 0);
    m.targetX = 10;
    m.targetZ = 10;
    m = transitionCharacterState(m, 'follow');
    for (let i = 0; i < 60; i++) m = stepCharacterMotion(m, 0.05, 2.5);
    expect(Math.hypot(m.x, m.z)).toBeLessThanOrEqual(2.501);

    m = transitionCharacterState(m, 'jump');
    expect(m.vy).toBeGreaterThan(0);
    for (let i = 0; i < 30; i++) m = stepCharacterMotion(m, 0.05, 2.5);
    expect(m.state).toBe('idle');
    expect(m.y).toBe(0);
  });
});

describe('CustomGestureTrainer (nearest-centroid)', () => {
  it('splits train/eval temporally, accepts matching pose, and rejects distant pose', () => {
    const open = sharedFixtures.cases.find((c) => c.name === 'right_open_palm')!.landmarks;
    const fist = sharedFixtures.cases.find((c) => c.name === 'right_fist')!.landmarks;

    const samples = Array.from({ length: 8 }, (_, idx) =>
      extractNormalizedSample(
        open.map((p) => ({ x: p.x + idx * 0.001, y: p.y - idx * 0.001, z: 0 })),
        'Right',
        1000 + idx * 100,
      )!,
    );
    const profile = trainNearestCentroidProfile('p1', 'Wave Palm', 'petal_burst', samples);
    expect(profile.evalSampleCount).toBeGreaterThan(0);
    expect(profile.evalAccuracy).toBe(1);

    const hit = predictCustomGesture(extractNormalizedSample(open, 'Right')!.features, [profile]);
    expect(hit.accepted).toBe(true);
    expect(hit.label).toBe('Wave Palm');

    const miss = predictCustomGesture(extractNormalizedSample(fist, 'Right')!.features, [profile]);
    expect(miss.accepted).toBe(false);
    expect(miss.label).toBe('Unknown');
  });
});

describe('FloraStore Garden bounds & persistence', () => {
  it('caps garden flowers at MAX_GARDEN_FLOWERS and resets cleanly', () => {
    const st = useFloraStore.getState();
    st.resetGarden();
    for (let i = 0; i < MAX_GARDEN_FLOWERS + 10; i++) {
      st.spawnFlower();
    }
    expect(useFloraStore.getState().flowers.length).toBe(MAX_GARDEN_FLOWERS);
    st.growSelectedFlower(0.5);
    st.scaleSelectedFlower(0.2);
    st.resetGarden();
    expect(useFloraStore.getState().flowers.length).toBe(4);
  });
});
