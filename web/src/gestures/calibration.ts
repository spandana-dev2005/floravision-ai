import { computePalmSize, PINCH_DOWN_RATIO, PINCH_UP_RATIO, type LandmarkPoint } from './types';

export interface CalibrationProfile {
  isCalibrated: boolean;
  baselinePalmSize: number;
  pinchDownRatio: number;
  pinchUpRatio: number;
  swipeMinNormDist: number;
  radialExtensionRatio: number;
  sampleCount: number;
  calibratedAtMs: number | null;
}

export const DEFAULT_CALIBRATION: CalibrationProfile = {
  isCalibrated: false,
  baselinePalmSize: 0.18,
  pinchDownRatio: PINCH_DOWN_RATIO,
  pinchUpRatio: PINCH_UP_RATIO,
  swipeMinNormDist: 0.95, // normalized by palm size (scale-invariant)
  radialExtensionRatio: 1.05,
  sampleCount: 0,
  calibratedAtMs: null,
};

/**
 * Computes a bounded user-specific calibration profile from captured open-hand
 * landmark snapshots. Never blocks ordinary usage — defaults are safe.
 */
export function calibrateFromPalmSamples(
  samples: LandmarkPoint[][],
  timestampMs = Date.now(),
): CalibrationProfile {
  const valid = samples.filter((s) => s.length >= 21);
  if (!valid.length) return { ...DEFAULT_CALIBRATION };

  const palmSizes = valid.map((s) => computePalmSize(s));
  const avgPalm = palmSizes.reduce((sum, v) => sum + v, 0) / palmSizes.length;
  const clampedPalm = Math.max(0.06, Math.min(0.45, avgPalm));

  // Derive modest, safe threshold adaptations scaled around hand geometry
  const scaleFactor = Math.max(0.82, Math.min(1.22, clampedPalm / 0.18));
  const pinchDownRatio = Math.max(0.28, Math.min(0.44, PINCH_DOWN_RATIO * (0.94 + scaleFactor * 0.06)));
  const pinchUpRatio = Math.max(pinchDownRatio + 0.09, Math.min(0.58, PINCH_UP_RATIO * (0.94 + scaleFactor * 0.06)));
  const swipeMinNormDist = Math.max(0.7, Math.min(1.35, 0.95));

  return {
    isCalibrated: true,
    baselinePalmSize: clampedPalm,
    pinchDownRatio,
    pinchUpRatio,
    swipeMinNormDist,
    radialExtensionRatio: 1.05,
    sampleCount: valid.length,
    calibratedAtMs: timestampMs,
  };
}
