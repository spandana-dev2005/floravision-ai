import { normalizeLandmarks, type Handedness, type LandmarkPoint } from './types';

export type ClassifierAlgorithm = 'nearest-centroid' | 'knn-3';

export interface CustomGestureSample {
  features: number[];
  capturedAtMs: number;
  source: 'live' | 'synthetic';
}

export interface CustomGestureProfile {
  id: string;
  name: string;
  action: string;
  algorithm: ClassifierAlgorithm;
  samples: CustomGestureSample[];
  trainFeatures: number[][];
  negativeSampleCount: number;
  liveSampleCount: number;
  syntheticSampleCount: number;
  centroid: number[];
  maxDistanceThreshold: number;
  evalSampleCount: number;
  evalPositiveHits: number;
  evalPositiveTotal: number;
  evalNegativeRejections: number;
  evalNegativeTotal: number;
  evalBalancedAccuracy: number | null;
  evalAccuracy: number | null;
  qualityNote: string;
  trainedAtMs: number;
}

export interface PredictionResult {
  profileId: string | null;
  label: string;
  distance: number;
  algorithm: ClassifierAlgorithm;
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

function distanceToProfile(features: number[], profile: CustomGestureProfile): number {
  if (profile.algorithm === 'knn-3' && profile.trainFeatures?.length >= 3) {
    const dists = profile.trainFeatures
      .map((vec) => euclidean(features, vec))
      .sort((a, b) => a - b)
      .slice(0, 3);
    return dists.reduce((s, d) => s + d, 0) / dists.length;
  }
  return euclidean(features, profile.centroid);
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
 * Trains a transparent on-device static-pose profile using either:
 * - Nearest-Centroid (fast single-prototype mean)
 * - Distance-averaged k-NN (k=3, captures subtle pose variance)
 *
 * Uses a temporal 65/35 hold-out split with a 1-sample gap to reduce leakage.
 * Reports honest recall, specificity, and balanced accuracy — never inflates
 * tiny or negative-free test sets into real-world reliability claims.
 */
export function trainNearestCentroidProfile(
  id: string,
  name: string,
  action: string,
  samples: CustomGestureSample[],
  negativeSamples: CustomGestureSample[] = [],
  rejectionFactor = 1.6,
  algorithm: ClassifierAlgorithm = 'nearest-centroid',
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
  const trainDists = trainSet.map((v, idx) => {
    if (algorithm === 'knn-3' && trainSet.length >= 4) {
      const others = trainSet
        .filter((_, j) => j !== idx)
        .map((o) => euclidean(v, o))
        .sort((a, b) => a - b)
        .slice(0, 3);
      return others.reduce((s, d) => s + d, 0) / others.length;
    }
    return euclidean(v, centroid);
  });

  const meanDist = trainDists.reduce((s, d) => s + d, 0) / trainDists.length;
  const stdDist = Math.sqrt(
    trainDists.reduce((s, d) => s + (d - meanDist) ** 2, 0) / trainDists.length,
  );
  const maxDistanceThreshold = Math.max(0.8, (meanDist + stdDist * 1.45) * rejectionFactor);

  const tempProfile: CustomGestureProfile = {
    id,
    name: name.trim(),
    action,
    algorithm,
    samples: ordered,
    trainFeatures: trainSet,
    negativeSampleCount: negativeSamples.length,
    liveSampleCount: 0,
    syntheticSampleCount: 0,
    centroid,
    maxDistanceThreshold,
    evalSampleCount: 0,
    evalPositiveHits: 0,
    evalPositiveTotal: evalPos.length,
    evalNegativeRejections: 0,
    evalNegativeTotal: negativeSamples.length,
    evalBalancedAccuracy: null,
    evalAccuracy: null,
    qualityNote: '',
    trainedAtMs: Date.now(),
  };

  const evalPositiveHits = evalPos.filter(
    (v) => distanceToProfile(v, tempProfile) <= maxDistanceThreshold,
  ).length;
  const evalNegativeTotal = negativeSamples.length;
  const evalNegativeRejections = negativeSamples.filter(
    (s) => distanceToProfile(s.features, tempProfile) > maxDistanceThreshold,
  ).length;

  const evalSampleCount = evalPos.length + evalNegativeTotal;
  const evalAccuracy =
    evalSampleCount >= 4 && evalNegativeTotal > 0
      ? (evalPositiveHits + evalNegativeRejections) / evalSampleCount
      : null;

  const evalBalancedAccuracy =
    evalPos.length >= 2 && evalNegativeTotal >= 2
      ? ((evalPositiveHits / evalPos.length) + (evalNegativeRejections / evalNegativeTotal)) / 2
      : null;

  const liveSampleCount = ordered.filter((s) => s.source === 'live').length;
  const syntheticSampleCount = ordered.length - liveSampleCount;

  const qualityNote =
    evalNegativeTotal === 0
      ? 'No competing poses provided — overall accuracy withheld (N/A) to avoid misleading claims.'
      : syntheticSampleCount > 0 && liveSampleCount === 0
        ? 'Evaluated on SYNTHETIC fixture data only — NOT proof of real-world webcam accuracy.'
        : 'Static pose model only — does not detect temporal motion gestures like waving or swipes.';

  return {
    ...tempProfile,
    liveSampleCount,
    syntheticSampleCount,
    evalSampleCount,
    evalPositiveHits,
    evalPositiveTotal: evalPos.length,
    evalNegativeRejections,
    evalNegativeTotal,
    evalBalancedAccuracy,
    evalAccuracy,
    qualityNote,
  };
}

export function predictCustomGesture(
  features: number[],
  profiles: CustomGestureProfile[],
): PredictionResult {
  if (!features.length || !profiles.length) {
    return { profileId: null, label: 'Unknown', distance: Infinity, algorithm: 'nearest-centroid', accepted: false };
  }

  let best: CustomGestureProfile | null = null;
  let bestDist = Infinity;
  for (const profile of profiles) {
    if (!profile.centroid.length) continue;
    const d = distanceToProfile(features, profile);
    if (d < bestDist) {
      bestDist = d;
      best = profile;
    }
  }

  if (!best) {
    return { profileId: null, label: 'Unknown', distance: Infinity, algorithm: 'nearest-centroid', accepted: false };
  }
  const accepted = bestDist <= best.maxDistanceThreshold;
  return {
    profileId: accepted ? best.id : null,
    label: accepted ? best.name : 'Unknown',
    distance: bestDist,
    algorithm: best.algorithm ?? 'nearest-centroid',
    accepted,
  };
}
