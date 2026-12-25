import { normalizeLandmarks, type Handedness, type LandmarkPoint } from './types';

export interface CustomGestureSample {
  features: number[];
  capturedAtMs: number;
}

export interface CustomGestureProfile {
  id: string;
  name: string;
  action: string;
  samples: CustomGestureSample[];
  centroid: number[];
  maxDistanceThreshold: number;
  evalSampleCount: number;
  evalAccuracy: number | null;
  trainedAtMs: number;
}

export interface PredictionResult {
  profileId: string | null;
  label: string;
  distance: number;
  accepted: boolean;
}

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
): CustomGestureSample | null {
  const features = normalizeLandmarks(landmarks, handedness);
  if (features.length !== 63) return null;
  return { features, capturedAtMs };
}

/**
 * Lightweight local nearest-centroid classifier (NOT a deep neural network).
 * Splits samples temporally (first 70% train, last 30% eval with a 1-sample gap)
 * to avoid data leakage from adjacent near-identical webcam frames.
 */
export function trainNearestCentroidProfile(
  id: string,
  name: string,
  action: string,
  samples: CustomGestureSample[],
  rejectionFactor = 1.65,
): CustomGestureProfile {
  if (samples.length < 4) {
    throw new Error('Capture at least 4 landmark samples before training.');
  }

  const ordered = [...samples].sort((a, b) => a.capturedAtMs - b.capturedAtMs);
  const trainEnd = Math.max(2, Math.floor(ordered.length * 0.7));
  const evalStart = Math.min(ordered.length, trainEnd + (ordered.length >= 6 ? 1 : 0));
  const trainSet = ordered.slice(0, trainEnd).map((s) => s.features);
  const evalSet = ordered.slice(evalStart).map((s) => s.features);

  const centroid = computeCentroid(trainSet);
  const trainDists = trainSet.map((v) => euclidean(v, centroid));
  const meanDist = trainDists.reduce((s, d) => s + d, 0) / trainDists.length;
  const stdDist = Math.sqrt(
    trainDists.reduce((s, d) => s + (d - meanDist) ** 2, 0) / trainDists.length,
  );
  const maxDistanceThreshold = Math.max(0.85, (meanDist + stdDist * 1.5) * rejectionFactor);

  let evalAccuracy: number | null = null;
  if (evalSet.length > 0) {
    const hits = evalSet.filter((v) => euclidean(v, centroid) <= maxDistanceThreshold).length;
    evalAccuracy = hits / evalSet.length;
  }

  return {
    id,
    name: name.trim(),
    action,
    samples: ordered,
    centroid,
    maxDistanceThreshold,
    evalSampleCount: evalSet.length,
    evalAccuracy,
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
