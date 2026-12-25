import { describe, expect, it } from 'vitest';
import {
  getCameraUiMeta,
  isCameraBusy,
  type CameraLifecycleState,
} from '../../src/vision/cameraState';

const ALL_STATES: CameraLifecycleState[] = [
  'inactive',
  'requesting_permission',
  'loading_model',
  'starting',
  'active',
  'stopping',
  'permission_denied',
  'error',
];

describe('Authoritative CameraLifecycleState', () => {
  it('never contradicts badge status and button label across all 8 states', () => {
    for (const state of ALL_STATES) {
      const meta = getCameraUiMeta(state);
      expect(meta.badgeLabel.length).toBeGreaterThan(0);
      expect(meta.buttonLabel.length).toBeGreaterThan(0);

      if (meta.isLive) {
        expect(state).toBe('active');
        expect(meta.badgeLabel).toBe('Camera Live');
        expect(meta.buttonLabel).toBe('Stop Camera');
        expect(meta.buttonDisabled).toBe(false);
        expect(meta.canStop).toBe(true);
      } else {
        expect(meta.badgeLabel).not.toMatch(/Camera Live/i);
        expect(meta.buttonLabel).not.toBe('Stop Camera');
      }
    }
  });

  it('marks transitional states as busy and disables duplicate click actions', () => {
    expect(isCameraBusy('inactive')).toBe(false);
    expect(isCameraBusy('active')).toBe(false);
    expect(isCameraBusy('permission_denied')).toBe(false);
    expect(isCameraBusy('error')).toBe(false);

    for (const busy of ['requesting_permission', 'loading_model', 'starting', 'stopping'] as const) {
      expect(isCameraBusy(busy)).toBe(true);
      expect(getCameraUiMeta(busy).buttonDisabled).toBe(true);
    }
  });

  it('distinguishes permission denial and error while offering retry', () => {
    const denied = getCameraUiMeta('permission_denied');
    expect(denied.tone).toBe('error');
    expect(denied.badgeLabel).toMatch(/blocked/i);
    expect(denied.buttonLabel).toBe('Retry Camera');
    expect(denied.buttonDisabled).toBe(false);

    const err = getCameraUiMeta('error', 'No webcam found');
    expect(err.tone).toBe('error');
    expect(err.badgeLabel).toMatch(/Demo Mode/i);
    expect(err.buttonLabel).toBe('Retry Camera');
  });
});
