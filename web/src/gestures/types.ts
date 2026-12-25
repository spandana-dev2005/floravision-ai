export interface LandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export type Handedness = 'Left' | 'Right' | 'Unknown';

export interface TrackedHand {
  trackId: number;
  handedness: Handedness;
  confidence: number;
  landmarks: LandmarkPoint[];
}

export type StaticGesture =
  | 'Fist'
  | 'Open Palm'
  | 'Peace Sign'
  | 'Thumbs Up'
  | 'One Finger'
  | 'Rock Sign'
  | 'Unknown';

export type TemporalRuleGesture =
  | 'Swipe Left'
  | 'Swipe Right'
  | 'Swipe Up'
  | 'Swipe Down'
  | 'Pinch & Release';

export type RuleGesture = Exclude<StaticGesture, 'Unknown'> | 'Pinch' | TemporalRuleGesture;

export interface FingerStates {
  Thumb: boolean;
  Index: boolean;
  Middle: boolean;
  Ring: boolean;
  Pinky: boolean;
}

export const GESTURE_EMOJIS: Record<RuleGesture | 'Unknown', string> = {
  Fist: '✊',
  'Open Palm': '✋',
  'Peace Sign': '✌️',
  'Thumbs Up': '👍',
  'One Finger': '👆',
  'Rock Sign': '🤘',
  Pinch: '🤏',
  'Swipe Left': '⬅️',
  'Swipe Right': '➡️',
  'Swipe Up': '⬆️',
  'Swipe Down': '⬇️',
  'Pinch & Release': '👌',
  Unknown: '❓',
};

export const PINCH_DOWN_RATIO = 0.36;
export const PINCH_UP_RATIO = 0.48;

export function dist2D(a: LandmarkPoint, b: LandmarkPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function computePalmCenter(landmarks: LandmarkPoint[]): LandmarkPoint {
  if (!landmarks.length) return { x: 0.5, y: 0.5, z: 0 };
  const idxs = [0, 5, 9, 13, 17].filter((i) => i < landmarks.length);
  const pts = idxs.length ? idxs.map((i) => landmarks[i]) : landmarks;
  const n = pts.length;
  return {
    x: pts.reduce((s, p) => s + p.x, 0) / n,
    y: pts.reduce((s, p) => s + p.y, 0) / n,
    z: pts.reduce((s, p) => s + (p.z ?? 0), 0) / n,
  };
}

export function computePalmSize(landmarks: LandmarkPoint[]): number {
  if (landmarks.length < 10) return 0.1;
  return Math.max(1e-4, dist2D(landmarks[0], landmarks[9]));
}

export function computePinchRatio(landmarks: LandmarkPoint[]): number {
  if (landmarks.length < 21) return 9.99;
  return dist2D(landmarks[4], landmarks[8]) / computePalmSize(landmarks);
}

/**
 * Normalize 21 hand landmarks relative to wrist origin, palm scale, and
 * handedness mirror (left hands mirrored horizontally to match right hands).
 */
export function normalizeLandmarks(
  landmarks: LandmarkPoint[],
  handedness: Handedness = 'Right',
): number[] {
  if (landmarks.length < 21) return [];
  const wrist = landmarks[0];
  const scale = computePalmSize(landmarks);
  const mirrorX = handedness.toLowerCase() === 'left' ? -1 : 1;
  const features: number[] = [];
  for (let i = 0; i < 21; i++) {
    const p = landmarks[i];
    features.push(((p.x - wrist.x) / scale) * mirrorX);
    features.push((p.y - wrist.y) / scale);
    features.push((p.z ?? 0) / scale);
  }
  return features;
}

function isFingerRaised(lm: LandmarkPoint[], mcpI: number, pipI: number, tipI: number): boolean {
  const wrist = lm[0];
  const tip = lm[tipI];
  const pip = lm[pipI];
  const mcp = lm[mcpI];

  const dTipWrist = dist2D(tip, wrist);
  const dPipWrist = dist2D(pip, wrist);
  const dTipMcp = dist2D(tip, mcp);
  const dPipMcp = dist2D(pip, mcp);

  const isRadial = dTipWrist > dPipWrist * 1.05 && dTipMcp > dPipMcp * 1.05;
  const isVertical = tip.y < pip.y || dTipWrist > dPipWrist * 1.25;
  return isRadial && isVertical;
}

function isThumbRaised(lm: LandmarkPoint[], handedness: Handedness): boolean {
  const thumbTip = lm[4];
  const thumbIp = lm[3];
  const thumbMcp = lm[2];
  const pinkyMcp = lm[17];
  const indexMcp = lm[5];

  const dThumbPinky = dist2D(thumbTip, pinkyMcp);
  const dIpPinky = dist2D(thumbIp, pinkyMcp);
  const dTipMcp = dist2D(thumbTip, thumbMcp);
  const dIpMcp = dist2D(thumbIp, thumbMcp);
  const dTipIdxMcp = dist2D(thumbTip, indexMcp);
  const dIpIdxMcp = dist2D(thumbIp, indexMcp);

  const hand = handedness.toLowerCase();
  let isLateral = dThumbPinky > dIpPinky * 1.15;
  if (hand === 'right') {
    isLateral = thumbTip.x < thumbIp.x || dThumbPinky > dIpPinky * 1.15;
  } else if (hand === 'left') {
    isLateral = thumbTip.x > thumbIp.x || dThumbPinky > dIpPinky * 1.15;
  }

  return (
    dThumbPinky > dIpPinky * 1.08 &&
    dTipMcp > dIpMcp * 1.05 &&
    dTipIdxMcp > dIpIdxMcp * 0.9 &&
    isLateral
  );
}

/**
 * Matches Python `src/tracking/finger_counter.py` geometry so desktop and web
 * share consistent gesture classification semantics.
 */
export function getFingerStates(lm: LandmarkPoint[], handedness: Handedness): FingerStates {
  if (lm.length < 21) {
    return { Thumb: false, Index: false, Middle: false, Ring: false, Pinky: false };
  }
  return {
    Thumb: isThumbRaised(lm, handedness),
    Index: isFingerRaised(lm, 5, 6, 8),
    Middle: isFingerRaised(lm, 9, 10, 12),
    Ring: isFingerRaised(lm, 13, 14, 16),
    Pinky: isFingerRaised(lm, 17, 18, 20),
  };
}

export function countRaisedFingers(states: FingerStates): number {
  return (
    (states.Thumb ? 1 : 0) +
    (states.Index ? 1 : 0) +
    (states.Middle ? 1 : 0) +
    (states.Ring ? 1 : 0) +
    (states.Pinky ? 1 : 0)
  );
}

export function classifyGestureFromStates(fs: FingerStates): StaticGesture {
  const { Thumb: thumb, Index: index, Middle: middle, Ring: ring, Pinky: pinky } = fs;
  if (!thumb && !index && !middle && !ring && !pinky) return 'Fist';
  if (thumb && index && middle && ring && pinky) return 'Open Palm';
  if (thumb && !index && !middle && !ring && !pinky) return 'Thumbs Up';
  if (!thumb && index && !middle && !ring && !pinky) return 'One Finger';
  if (!thumb && index && middle && !ring && !pinky) return 'Peace Sign';
  if (!thumb && index && !middle && !ring && pinky) return 'Rock Sign';
  return 'Unknown';
}

export function classifyGesture(lm: LandmarkPoint[], handedness: Handedness): StaticGesture {
  if (lm.length < 21) return 'Unknown';
  return classifyGestureFromStates(getFingerStates(lm, handedness));
}

/**
 * Unambiguous Air Canvas drawing check:
 * - Index raised, Middle/Ring/Pinky strictly folded (blocks Rock, Peace, Open Palm)
 * - Thumb not pinched against index fingertip (blocks Pinch drag strokes)
 */
export function isDrawingPose(lm: LandmarkPoint[], handedness: Handedness): boolean {
  if (lm.length < 21) return false;
  const fs = getFingerStates(lm, handedness);
  if (!fs.Index || fs.Middle || fs.Ring || fs.Pinky) return false;
  return computePinchRatio(lm) > PINCH_DOWN_RATIO;
}

/**
 * Natural relaxed-thumb variant used for live telemetry readability ONLY when
 * explicitly enabled — prevents slightly relaxed thumbs from forcing Peace,
 * One Finger, or Rock Sign into "Unknown". Strict fixtures remain unchanged.
 */
export function classifyGestureRelaxed(lm: LandmarkPoint[], handedness: Handedness): StaticGesture {
  if (lm.length < 21) return 'Unknown';
  const fs = getFingerStates(lm, handedness);
  const strict = classifyGestureFromStates(fs);
  if (strict !== 'Unknown') return strict;
  if (fs.Index && !fs.Middle && !fs.Ring && !fs.Pinky) return 'One Finger';
  if (fs.Index && fs.Middle && !fs.Ring && !fs.Pinky) return 'Peace Sign';
  if (fs.Index && !fs.Middle && !fs.Ring && fs.Pinky) return 'Rock Sign';
  return 'Unknown';
}
