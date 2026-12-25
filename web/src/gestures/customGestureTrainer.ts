import { normalizeLandmarks, type Handedness, type LandmarkPoint } from './types';

export interface CustomGestureSample {
  features: number[];
  capturedAtMs: number;
  source: 'live' | 'synthetic';
}

export interface CustomGestureProfile {
  id: string;
  name: string;
  action: string;
  samples: CustomGestureSample[];
  negativeSampleCount: number;
  liveSampleCount: number;
  syntheticSampleCount: number;
  centroid: number[];
  maxDistanceThreshold: number;
  evalSampleCount: number;
  evalPositiveHits: number;
  evalNegativeRejections: number;
  evalNegativeTotal: number;
  evalAccuracy: number | null;
  qualityNote: string;
  trainedAtMs: number;
}

export interface PredictionResult {
  profileId: string | null;
  label: string;
  distance: number;
  accepted: boolean;
}

export const MIN_TRAINING_SAMPLES = 10;

function euclidean(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

function computeCentroid(vectors: number[][]): number[] {
  if (!vectors.length) return [];
  const dims = vectors[0].length;
  const out = new Array<number>(dims).fill(0);
  for (const vec of vectors) {
    for (let i = 0; i < dims; i++) out[i] += vec[i];
  }
  for (let i = 0; i < dims; i++) out[i] /= vectors.length;
  return out;
}

export function extractNormalizedSample(
  landmarks: LandmarkPoint[],
  handedness: Handedness,
  capturedAtMs = Date.now(),
  source: 'live' | 'synthetic' = 'live',
): CustomGestureSample | null {
  const features = normalizeLandmarks(landmarks, handedness);
  if (features.length !== 63) return null;
  return { features, capturedAtMs, source };
}

/**
 * Transparent local nearest-centroid static-pose classifier.
 * - Requires at least MIN_TRAINING_SAMPLES (10) varied examples.
 * - Temporal 65/35 hold-out split with a 1-sample gap to avoid leakage.
 * - Accepts optional competing/negative samples to measure false-accept rate.
 * - Clearly distinguishes live vs synthetic data and never overstates accuracy.
 */
export function trainNearestCentroidProfile(
  id: string,
  name: string,
  action: string,
  samples: CustomGestureSample[],
  negativeSamples: CustomGestureSample[] = [],
  rejectionFactor = 1.6,
): CustomGestureProfile {
  if (samples.length < MIN_TRAINING_SAMPLES) {
    throw new Error(
      `Capture at least ${MIN_TRAINING_SAMPLES} varied static-pose examples before training (${samples.length} captured).`,
    );
  }

  const ordered = [...samples].sort((a, b) => a.capturedAtMs - b.capturedAtMs);
  const trainEnd = Math.max(6, Math.floor(ordered.length * 0.65));
  const evalStart = Math.min(ordered.length, trainEnd + 1); // 1-frame gap
  const trainSet = ordered.slice(0, trainEnd).map((s) => s.features);
  const evalPos = ordered.slice(evalStart).map((s) => s.features);

  const centroid = computeCentroid(trainSet);
  const trainDists = trainSet.map((v) => euclidean(v, centroid));
  const meanDist = trainDists.reduce((s, d) => s + d, 0) / trainDists.length;
  const stdDist = Math.sqrt(
    trainDists.reduce((s, d) => s + (d - meanDist) ** 2, 0) / trainDists.length,
  );
  const maxDistanceThreshold = Math.max(0.8, (meanDist + stdDist * 1.45) * rejectionFactor);

  const evalPositiveHits = evalPos.filter((v) => euclidean(v, centroid) <= maxDistanceThreshold).length;
  const evalNegativeTotal = negativeSamples.length;
  const evalNegativeRejections = negativeSamples.filter(
    (s) => euclidean(s.features, centroid) > maxDistanceThreshold,
  ).length;

  const evalSampleCount = evalPos.length + evalNegativeTotal;
  const evalAccuracy =
    evalSampleCount >= 4
      ? (evalPositiveHits + evalNegativeRejections) / evalSampleCount
      : null;

  const liveSampleCount = ordered.filter((s) => s.source === 'live').length;
  const syntheticSampleCount = ordered.length - liveSampleCount;

  const qualityNote =
    evalNegativeTotal === 0
      ? 'Add competing/other poses to test false positives. Static poses only (not motion like waving).'
      : syntheticSampleCount > 0 && liveSampleCount === 0
        ? 'Trained on SYNTHETIC demo data only — re-capture live examples for real use.'
        : 'Static pose classifier (does not detect temporal gestures such as waving).';

  return {
    id,
    name: name.trim(),
    action,
    samples: ordered,
    negativeSampleCount: evalNegativeTotal,
    liveSampleCount,
    syntheticSampleCount,
    centroid,
    maxDistanceThreshold,
    evalSampleCount,
    evalPositiveHits,
    evalNegativeRejections,
    evalNegativeTotal,
    evalAccuracy,
    qualityNote,
    trainedAtMs: Date.now(),
  };
}

export function predictCustomGesture(
  features: number[],
  profiles: CustomGestureProfile[],
): PredictionResult {
  if (!features.length || !profiles.length) {
    return { profileId: null, label: 'Unknown', distance: Infinity, accepted: false };
  }

  let best: CustomGestureProfile | null = null;
  let bestDist = Infinity;
  for (const profile of profiles) {
    if (!profile.centroid.length) continue;
    const d = euclidean(features, profile.centroid);
    if (d < bestDist) {
      bestDist = d;
      best = profile;
    }
  }

  if (!best) return { profileId: null, label: 'Unknown', distance: Infinity, accepted: false };
  const accepted = bestDist <= best.maxDistanceThreshold;
  return {
    profileId: accepted ? best.id : null,
    label: accepted ? best.name : 'Unknown',
    distance: bestDist,
    accepted,
  };
}
