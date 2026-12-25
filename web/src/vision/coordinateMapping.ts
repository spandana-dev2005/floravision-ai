import type { Handedness, LandmarkPoint } from '../gestures/types';

export interface ContentRect {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

export interface RawFaceDetection {
  boundingBox?: { originX: number; originY: number; width: number; height: number };
  keypoints?: Array<{ x: number; y: number }>;
  categories?: Array<{ score?: number }>;
}

export interface MirroredFaceBox {
  xMin: number;
  yMin: number;
  width: number;
  height: number;
  tiltDegrees: number;
  score: number;
  keypoints: Array<{ x: number; y: number }>;
}

/**
 * Swap MediaPipe's selfie-assumed handedness label when mirroring an
 * un-mirrored webcam frame into selfie coordinates.
 *
 * Root cause fix (FloraVision 5.0):
 * Python calls `cv2.flip(frame, 1)` BEFORE MediaPipe inference so MediaPipe
 * sees a selfie view and emits "Right" for the user's physical right hand.
 * Web feeds the un-mirrored `<video>` element to `detectForVideo()`, so when
 * we mirror `x' = 1 - x`, we MUST also swap Left <-> Right or thumb checks
 * invert and valid poses collapse to "Unknown".
 */
export function flipHandednessLabel(label: Handedness | string | undefined): Handedness {
  const norm = (label ?? '').toLowerCase();
  if (norm === 'left') return 'Right';
  if (norm === 'right') return 'Left';
  return 'Unknown';
}

export function mirrorHandToSelfie(
  landmarks: LandmarkPoint[],
  rawHandedness: Handedness | string | undefined,
  mirrorInput = true,
): { landmarks: LandmarkPoint[]; handedness: Handedness } {
  if (!mirrorInput) {
    const h = (rawHandedness ?? '').toLowerCase();
    return {
      landmarks: landmarks.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
      handedness: h === 'left' ? 'Left' : h === 'right' ? 'Right' : 'Unknown',
    };
  }
  return {
    landmarks: landmarks.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z ?? 0 })),
    handedness: flipHandednessLabel(rawHandedness),
  };
}

export function mirrorFaceDetectionToSelfie(
  det: RawFaceDetection,
  videoWidth: number,
  videoHeight: number,
  mirrorInput = true,
): MirroredFaceBox | null {
  if (!det.boundingBox || videoWidth <= 0 || videoHeight <= 0) return null;
  const b = det.boundingBox;
  const rawXMin = b.originX / videoWidth;
  const normW = b.width / videoWidth;
  const normH = b.height / videoHeight;
  const xMin = mirrorInput ? 1 - (rawXMin + normW) : rawXMin;
  const yMin = b.originY / videoHeight;

  const keypoints = (det.keypoints ?? []).map((kp) => ({
    x: mirrorInput ? 1 - kp.x : kp.x,
    y: kp.y,
  }));

  let tiltDegrees = 0;
  if (keypoints.length >= 2) {
    const [le, re] = keypoints[0].x <= keypoints[1].x
      ? [keypoints[0], keypoints[1]]
      : [keypoints[1], keypoints[0]];
    const dx = re.x - le.x;
    const dy = re.y - le.y;
    if (Math.abs(dx) > 1e-4) {
      tiltDegrees = Math.max(-35, Math.min(35, (Math.atan2(dy, dx) * 180) / Math.PI));
    }
  }

  return {
    xMin: Math.max(0, Math.min(1, xMin)),
    yMin: Math.max(0, Math.min(1, yMin)),
    width: Math.max(0, Math.min(1, normW)),
    height: Math.max(0, Math.min(1, normH)),
    tiltDegrees,
    score: det.categories?.[0]?.score ?? 1,
    keypoints,
  };
}

/**
 * Computes the exact rendered rectangle of a video stream inside a container
 * under CSS `object-fit: contain` or `object-fit: cover`.
 * Guarantees 0px coordinate drift between video pixels and overlay canvas.
 */
export function computeContentRect(
  videoWidth: number,
  videoHeight: number,
  containerWidth: number,
  containerHeight: number,
  fit: 'contain' | 'cover' = 'contain',
): ContentRect {
  const cw = Math.max(1, containerWidth);
  const ch = Math.max(1, containerHeight);
  if (videoWidth <= 0 || videoHeight <= 0) {
    return { x: 0, y: 0, width: cw, height: ch, scale: 1 };
  }
  const scale = fit === 'cover'
    ? Math.max(cw / videoWidth, ch / videoHeight)
    : Math.min(cw / videoWidth, ch / videoHeight);
  const width = videoWidth * scale;
  const height = videoHeight * scale;
  return {
    x: (cw - width) / 2,
    y: (ch - height) / 2,
    width,
    height,
    scale,
  };
}

export function mapNormToStage(
  nx: number,
  ny: number,
  rect: ContentRect,
): { x: number; y: number } {
  return {
    x: rect.x + nx * rect.width,
    y: rect.y + ny * rect.height,
  };
}

export function mapStageToNorm(
  sx: number,
  sy: number,
  rect: ContentRect,
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(1, (sx - rect.x) / Math.max(1, rect.width))),
    y: Math.max(0, Math.min(1, (sy - rect.y) / Math.max(1, rect.height))),
  };
}
