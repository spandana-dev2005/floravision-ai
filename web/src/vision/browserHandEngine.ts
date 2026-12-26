import {
  classifyGestureFromStates,
  countRaisedFingers,
  getFingerStates,
  type LandmarkPoint,
  type StaticGesture,
  type TrackedHand,
} from '../gestures/types';
import { HandIdentityTracker } from './handIdentity';
import type { CameraLifecycleState } from './cameraState';
import {
  mirrorFaceDetectionToSelfie,
  mirrorHandToSelfie,
  type MirroredFaceBox,
} from './coordinateMapping';
import { computeRmsJitter, HandLandmarkSmoother } from './oneEuroFilter';

export type FaceDetectionBox = MirroredFaceBox;

export type PerformancePreset = 'performance' | 'balanced' | 'quality';

export interface PresetConfig {
  label: string;
  captureW: number;
  captureH: number;
  inferW: number;
  inferH: number;
  targetFps: number;
  faceEveryN: number;
}

export const PERFORMANCE_PRESETS: Record<PerformancePreset, PresetConfig> = {
  performance: {
    label: 'Performance',
    captureW: 640,
    captureH: 480,
    inferW: 384,
    inferH: 216,
    targetFps: 30,
    faceEveryN: 4,
  },
  balanced: {
    label: 'Balanced',
    captureW: 960,
    captureH: 540,
    inferW: 512,
    inferH: 288,
    targetFps: 30,
    faceEveryN: 3,
  },
  quality: {
    label: 'High Quality',
    captureW: 1280,
    captureH: 720,
    inferW: 768,
    inferH: 432,
    targetFps: 30,
    faceEveryN: 2,
  },
};

export interface VisionFrameSnapshot {
  source: 'live' | 'synthetic' | 'none';
  hands: TrackedHand[];
  faces: FaceDetectionBox[];
  totalFingers: number;
  primaryGesture: StaticGesture;
  inferenceLatencyMs: number | null;
  medianLatencyMs: number | null;
  p95LatencyMs: number | null;
  inferenceFps: number | null;
  landmarkJitter: number | null;
  videoWidth: number;
  videoHeight: number;
  inferResolution: string;
  activeDelegate: 'GPU' | 'CPU' | 'N/A';
  activeModel: string;
  cameraResolution: string;
  droppedFrames: number;
  timestampMs: number;
}

export interface BrowserHandEngineOptions {
  onSnapshot: (snapshot: VisionFrameSnapshot) => void;
  onStateChange: (state: CameraLifecycleState, detail?: string) => void;
  onStreamChange?: (stream: MediaStream | null) => void;
  preset?: PerformancePreset;
  maxHands?: number;
  basePath?: string;
}

function percentile(sorted: number[], p: number): number | null {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

/**
 * Authoritative single-stream MediaPipe Tasks Vision engine (v5.1 optimized):
 * - Offscreen downscaled inference canvas (cuts CPU/GPU upload cost 4x-7x)
 * - Uses `requestVideoFrameCallback` where supported to count *real* dropped
 *   camera frames (never miscounting slow inference frames as drops!)
 * - Throttles optional BlazeFace detection to every Nth frame
 * - Tracks rolling p50 (median) and p95 inference latency honestly
 */
export class BrowserHandEngine {
  private landmarker: {
    detectForVideo: (input: HTMLVideoElement | HTMLCanvasElement, timestampMs: number) => {
      landmarks?: LandmarkPoint[][];
      handednesses?: Array<Array<{ categoryName?: string; displayName?: string; score?: number }>>;
    };
    close: () => void;
  } | null = null;
  private faceDetector: {
    detectForVideo: (input: HTMLVideoElement | HTMLCanvasElement, timestampMs: number) => {
      detections?: Array<{
        boundingBox?: { originX: number; originY: number; width: number; height: number };
        keypoints?: Array<{ x: number; y: number }>;
        categories?: Array<{ score?: number }>;
      }>;
    };
    close: () => void;
  } | null = null;

  private preset: PerformancePreset;
  private faceDetectEnabled = false;
  private faceInitAttempted = false;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private inferCanvas: HTMLCanvasElement | null = null;
  private inferCtx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private rvfcId: number | null = null;
  private running = false;
  private sessionToken = 0;
  private lastTimestampMs = 0;
  private lastVideoTime = -1;
  private lastPresentedFrames = -1;
  private lastInferAtMs = 0;
  private frameCounter = 0;
  private cachedFaces: FaceDetectionBox[] = [];
  private droppedFrames = 0;
  private activeDelegate: 'GPU' | 'CPU' | 'N/A' = 'N/A';
  private smoothingEnabled = true;
  private inferWindowStart = 0;
  private inferWindowCount = 0;
  private lastInferFps: number | null = null;
  private latencies: number[] = [];
  private latencyScratch: number[] = [];
  private tipTrail: Array<{ x: number; y: number }> = [];
  private readonly identityTracker = new HandIdentityTracker();
  private readonly landmarkSmoother = new HandLandmarkSmoother();

  constructor(private readonly opts: BrowserHandEngineOptions) {
    this.preset = opts.preset ?? 'balanced';
  }

  get isRunning(): boolean {
    return this.running;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  setPreset(preset: PerformancePreset): void {
    this.preset = preset;
    this.ensureInferCanvas();
  }

  setSmoothingEnabled(enabled: boolean): void {
    this.smoothingEnabled = enabled;
    if (!enabled) this.landmarkSmoother.reset();
  }

  setFaceDetectionEnabled(enabled: boolean): void {
    this.faceDetectEnabled = enabled;
    if (!enabled) this.cachedFaces = [];
    if (enabled && this.running && !this.faceDetector && !this.faceInitAttempted) {
      void this.initFaceModel(this.sessionToken);
    }
  }

  private ensureInferCanvas(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const cfg = PERFORMANCE_PRESETS[this.preset];
    if (!this.inferCanvas) {
      this.inferCanvas = document.createElement('canvas');
      this.inferCtx = this.inferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
    }
    if (this.inferCanvas.width !== cfg.inferW || this.inferCanvas.height !== cfg.inferH) {
      this.inferCanvas.width = cfg.inferW;
      this.inferCanvas.height = cfg.inferH;
    }
    return this.inferCanvas;
  }

  private async initHandModel(token: number): Promise<boolean> {
    if (this.landmarker) return true;
    this.opts.onStateChange('loading_model', 'Loading local hand tracking model…');
    try {
      const vision = await import('@mediapipe/tasks-vision');
      if (token !== this.sessionToken) return false;

      const base = (this.opts.basePath ?? './').replace(/\/?$/, '/');
      const fileset = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
      if (token !== this.sessionToken) return false;

      const create = async (delegate: 'GPU' | 'CPU') =>
        vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: `${base}models/hand_landmarker.task`, delegate },
          runningMode: 'VIDEO',
          numHands: this.opts.maxHands ?? 2,
          minHandDetectionConfidence: 0.58,
          minHandPresenceConfidence: 0.58,
          minTrackingConfidence: 0.52,
        });

      try {
        this.landmarker = await create('GPU');
        this.activeDelegate = 'GPU';
      } catch {
        this.landmarker = await create('CPU');
        this.activeDelegate = 'CPU';
      }
      return token === this.sessionToken;
    } catch (err) {
      if (token === this.sessionToken) {
        this.activeDelegate = 'N/A';
        this.opts.onStateChange('error', (err as Error).message || 'Could not load hand model.');
      }
      return false;
    }
  }

  private async initFaceModel(token: number): Promise<void> {
    if (this.faceDetector || this.faceInitAttempted) return;
    this.faceInitAttempted = true;
    try {
      const vision = await import('@mediapipe/tasks-vision');
      if (token !== this.sessionToken) return;
      const base = (this.opts.basePath ?? './').replace(/\/?$/, '/');
      const fileset = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
      if (token !== this.sessionToken) return;
      const detector = await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}models/blaze_face_short_range.tflite`, delegate: 'CPU' },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      });
      if (token !== this.sessionToken) {
        detector.close();
        return;
      }
      this.faceDetector = detector;
    } catch {
      this.faceDetector = null;
    }
  }

  async startCamera(videoElement: HTMLVideoElement): Promise<boolean> {
    const token = ++this.sessionToken;
    this.releaseStreamOnly();

    if (!navigator.mediaDevices?.getUserMedia) {
      this.opts.onStateChange('error', 'Webcam API unavailable (requires HTTPS or localhost).');
      return false;
    }

    const cfg = PERFORMANCE_PRESETS[this.preset];
    this.opts.onStateChange('requesting_permission', 'Waiting for camera permission…');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: cfg.captureW },
          height: { ideal: cfg.captureH },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
    } catch (err) {
      if (token !== this.sessionToken) return false;
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.opts.onStateChange('permission_denied', 'Camera permission denied. Continuing in Demo Mode.');
      } else {
        this.opts.onStateChange('error', (err as Error).message || 'Could not access webcam.');
      }
      return false;
    }

    if (token !== this.sessionToken) {
      for (const t of stream.getTracks()) t.stop();
      return false;
    }

    this.stream = stream;
    const okModel = await this.initHandModel(token);
    if (!okModel || token !== this.sessionToken) {
      this.releaseStreamOnly();
      return false;
    }

    this.opts.onStateChange('starting', 'Connecting video stream…');
    try {
      this.videoEl = videoElement;
      videoElement.srcObject = stream;
      videoElement.playsInline = true;
      videoElement.muted = true;
      await videoElement.play();
    } catch (err) {
      if (token === this.sessionToken) {
        this.releaseStreamOnly();
        this.opts.onStateChange('error', (err as Error).message || 'Could not start video playback.');
      }
      return false;
    }

    if (token !== this.sessionToken) {
      this.releaseStreamOnly();
      return false;
    }

    this.running = true;
    this.lastVideoTime = -1;
    this.lastPresentedFrames = -1;
    this.lastTimestampMs = 0;
    this.frameCounter = 0;
    this.cachedFaces = [];
    this.droppedFrames = 0;
    this.latencies = [];
    this.identityTracker.reset();
    this.landmarkSmoother.reset();
    this.tipTrail = [];
    this.inferWindowStart = performance.now();
    this.inferWindowCount = 0;
    this.lastInferFps = null;
    this.ensureInferCanvas();
    this.opts.onStreamChange?.(stream);
    this.opts.onStateChange('active');

    if (this.faceDetectEnabled && !this.faceDetector) {
      void this.initFaceModel(token);
    }

    this.scheduleNextFrame(token);
    return true;
  }

  private runInference(nowMs: number, presentedFrames?: number): void {
    if (!this.videoEl || !this.landmarker || this.videoEl.readyState < 2) return;
    const cfg = PERFORMANCE_PRESETS[this.preset];
    // Tolerate 4ms timer jitter so 30Hz (33.3ms) webcams never beat-skip half their frames
    const minInterval = 1000 / cfg.targetFps;
    if (nowMs - this.lastInferAtMs < minInterval - 4) {
      if (presentedFrames !== undefined) this.lastPresentedFrames = presentedFrames;
      return;
    }

    // Count REAL missed camera frames caused by inference lag (not intentional throttle skips)
    if (presentedFrames !== undefined) {
      if (this.lastPresentedFrames >= 0) {
        const delta = presentedFrames - this.lastPresentedFrames;
        if (delta > 1) this.droppedFrames += delta - 1;
      }
      this.lastPresentedFrames = presentedFrames;
    } else if (this.videoEl.currentTime === this.lastVideoTime) {
      return;
    }

    this.lastVideoTime = this.videoEl.currentTime;
    this.lastInferAtMs = nowMs;
    this.frameCounter += 1;

    const ts = Math.max(this.lastTimestampMs + 1, Math.round(nowMs));
    this.lastTimestampMs = ts;
    const vw = Math.max(1, this.videoEl.videoWidth);
    const vh = Math.max(1, this.videoEl.videoHeight);

    // Draw into downscaled offscreen canvas matching stream aspect ratio
    const canvas = this.ensureInferCanvas();
    let inferInput: HTMLVideoElement | HTMLCanvasElement = this.videoEl;
    let inferW = vw;
    let inferH = vh;
    if (canvas && this.inferCtx) {
      const targetH = Math.max(144, Math.round((cfg.inferW * vh) / vw));
      if (canvas.width !== cfg.inferW || canvas.height !== targetH) {
        canvas.width = cfg.inferW;
        canvas.height = targetH;
      }
      this.inferCtx.drawImage(this.videoEl, 0, 0, canvas.width, canvas.height);
      inferInput = canvas;
      inferW = canvas.width;
      inferH = canvas.height;
    }

    const t0 = performance.now();
    try {
      const result = this.landmarker.detectForVideo(inferInput, ts);
      const rawHands = (result.landmarks ?? [])
        .map((lms, idx) => {
          const cat = result.handednesses?.[idx]?.[0];
          const score = cat?.score ?? 1;
          if (score < 0.55 || lms.length < 21) return null;
          const mirrored = mirrorHandToSelfie(lms, cat?.categoryName ?? cat?.displayName, true);
          return {
            handedness: mirrored.handedness,
            confidence: score,
            landmarks: mirrored.landmarks,
          };
        })
        .filter((h): h is NonNullable<typeof h> => h !== null);

      const assigned = this.identityTracker.assign(rawHands);
      const activeIds = new Set(assigned.map((h) => h.trackId));
      this.landmarkSmoother.prune(activeIds);

      const hands: TrackedHand[] = this.smoothingEnabled
        ? assigned.map((h) => ({
            ...h,
            landmarks: this.landmarkSmoother.smooth(h.trackId, h.landmarks, ts),
          }))
        : assigned;

      if (hands.length && hands[0].landmarks[8]) {
        const tip = hands[0].landmarks[8];
        this.tipTrail.push({ x: tip.x, y: tip.y });
        if (this.tipTrail.length > 20) this.tipTrail.shift();
      } else {
        this.tipTrail = [];
      }
      const jitter = this.tipTrail.length >= 4 ? computeRmsJitter(this.tipTrail) : null;

      let totalFingers = 0;
      let primaryGesture: StaticGesture = 'Unknown';
      for (const h of hands) {
        const states = getFingerStates(h.landmarks, h.handedness);
        totalFingers += countRaisedFingers(states);
        if (primaryGesture === 'Unknown') primaryGesture = classifyGestureFromStates(states);
      }

      // Throttle optional BlazeFace to every Nth frame to keep hand tracking fast
      if (this.faceDetectEnabled && this.faceDetector && this.frameCounter % cfg.faceEveryN === 0) {
        const fRes = this.faceDetector.detectForVideo(inferInput, ts);
        this.cachedFaces = (fRes.detections ?? [])
          .map((d) => mirrorFaceDetectionToSelfie(d, inferW, inferH, true))
          .filter((f): f is FaceDetectionBox => f !== null && f.score >= 0.55);
      }

      const latencyMs = performance.now() - t0;
      this.latencies.push(latencyMs);
      if (this.latencies.length > 60) this.latencies.shift();
      this.latencyScratch.length = this.latencies.length;
      for (let i = 0; i < this.latencies.length; i++) this.latencyScratch[i] = this.latencies[i];
      this.latencyScratch.sort((a, b) => a - b);

      this.inferWindowCount += 1;
      const winNow = performance.now();
      if (winNow - this.inferWindowStart >= 700) {
        this.lastInferFps = (this.inferWindowCount * 1000) / Math.max(1, winNow - this.inferWindowStart);
        this.inferWindowCount = 0;
        this.inferWindowStart = winNow;
      }

      this.opts.onSnapshot({
        source: 'live',
        hands,
        faces: this.faceDetectEnabled ? this.cachedFaces : [],
        totalFingers,
        primaryGesture,
        inferenceLatencyMs: latencyMs,
        medianLatencyMs: percentile(this.latencyScratch, 0.5),
        p95LatencyMs: percentile(this.latencyScratch, 0.95),
        inferenceFps: this.lastInferFps,
        landmarkJitter: jitter,
        videoWidth: vw,
        videoHeight: vh,
        inferResolution: `${inferW}×${inferH}`,
        activeDelegate: this.activeDelegate,
        activeModel: this.faceDetectEnabled && this.faceDetector
          ? 'hand_landmarker + blaze_face'
          : 'hand_landmarker (float16)',
        cameraResolution: `${vw}×${vh}`,
        droppedFrames: this.droppedFrames,
        timestampMs: ts,
      });
    } catch (err) {
      this.releaseStreamOnly();
      this.opts.onStateChange('error', (err as Error).message || 'Vision inference failed.');
    }
  }

  private scheduleNextFrame(token: number): void {
    const vid = this.videoEl as (HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { presentedFrames: number }) => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;

    if (vid && typeof vid.requestVideoFrameCallback === 'function') {
      const cb = (now: number, meta: { presentedFrames: number }) => {
        if (!this.running || token !== this.sessionToken) return;
        this.runInference(now, meta.presentedFrames);
        if (this.running && token === this.sessionToken) {
          this.rvfcId = vid.requestVideoFrameCallback!(cb);
        }
      };
      this.rvfcId = vid.requestVideoFrameCallback(cb);
    } else {
      const tick = (nowMs: number) => {
        if (!this.running || token !== this.sessionToken) return;
        this.runInference(nowMs);
        if (this.running && token === this.sessionToken) {
          this.rafId = requestAnimationFrame(tick);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  private releaseStreamOnly(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const vid = this.videoEl as (HTMLVideoElement & {
      cancelVideoFrameCallback?: (id: number) => void;
    }) | null;
    if (this.rvfcId !== null && vid && typeof vid.cancelVideoFrameCallback === 'function') {
      vid.cancelVideoFrameCallback(this.rvfcId);
      this.rvfcId = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    this.opts.onStreamChange?.(null);
    this.identityTracker.reset();
    this.landmarkSmoother.reset();
    this.tipTrail = [];
    this.cachedFaces = [];
  }

  stopCamera(): void {
    this.sessionToken += 1;
    if (this.running || this.stream) {
      this.opts.onStateChange('stopping');
    }
    this.releaseStreamOnly();
    this.opts.onSnapshot({
      source: 'none',
      hands: [],
      faces: [],
      totalFingers: 0,
      primaryGesture: 'Unknown',
      inferenceLatencyMs: null,
      medianLatencyMs: null,
      p95LatencyMs: null,
      inferenceFps: null,
      landmarkJitter: null,
      videoWidth: 0,
      videoHeight: 0,
      inferResolution: 'N/A',
      activeDelegate: this.activeDelegate,
      activeModel: this.landmarker ? 'hand_landmarker (idle)' : 'Not loaded',
      cameraResolution: 'N/A',
      droppedFrames: this.droppedFrames,
      timestampMs: performance.now(),
    });
    this.opts.onStateChange('inactive');
  }

  dispose(): void {
    this.sessionToken += 1;
    this.releaseStreamOnly();
    try {
      this.landmarker?.close();
    } catch {
      // ignore
    }
    try {
      this.faceDetector?.close();
    } catch {
      // ignore
    }
    this.landmarker = null;
    this.faceDetector = null;
    this.inferCanvas = null;
    this.inferCtx = null;
    this.activeDelegate = 'N/A';
  }
}
