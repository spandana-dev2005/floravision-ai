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

export interface VisionFrameSnapshot {
  source: 'live' | 'synthetic' | 'none';
  hands: TrackedHand[];
  faces: FaceDetectionBox[];
  totalFingers: number;
  primaryGesture: StaticGesture;
  inferenceLatencyMs: number | null;
  inferenceFps: number | null;
  landmarkJitter: number | null;
  videoWidth: number;
  videoHeight: number;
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
  targetInferenceFps?: number;
  maxHands?: number;
  basePath?: string;
}

/**
 * Authoritative single-stream MediaPipe Tasks Vision engine (lazy-loaded).
 * Guards against rapid start/stop races via a monotonic session token so
 * duplicate streams or inference loops can never exist.
 * Supports HandLandmarker + optional FaceDetector (for Floral Crown in Magic mode).
 */
export class BrowserHandEngine {
  private landmarker: {
    detectForVideo: (video: HTMLVideoElement, timestampMs: number) => {
      landmarks?: LandmarkPoint[][];
      handednesses?: Array<Array<{ categoryName?: string; displayName?: string; score?: number }>>;
    };
    close: () => void;
  } | null = null;
  private faceDetector: {
    detectForVideo: (video: HTMLVideoElement, timestampMs: number) => {
      detections?: Array<{
        boundingBox?: { originX: number; originY: number; width: number; height: number };
        keypoints?: Array<{ x: number; y: number }>;
        categories?: Array<{ score?: number }>;
      }>;
    };
    close: () => void;
  } | null = null;

  private faceDetectEnabled = false;
  private faceInitAttempted = false;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private rafId: number | null = null;
  private running = false;
  private sessionToken = 0;
  private lastTimestampMs = 0;
  private lastVideoTime = -1;
  private lastInferAtMs = 0;
  private droppedFrames = 0;
  private activeDelegate: 'GPU' | 'CPU' | 'N/A' = 'N/A';
  private smoothingEnabled = true;
  private inferWindowStart = 0;
  private inferWindowCount = 0;
  private lastInferFps: number | null = null;
  private tipTrail: Array<{ x: number; y: number }> = [];
  private readonly identityTracker = new HandIdentityTracker();
  private readonly landmarkSmoother = new HandLandmarkSmoother();
  private readonly targetIntervalMs: number;

  constructor(private readonly opts: BrowserHandEngineOptions) {
    this.targetIntervalMs = 1000 / Math.max(5, Math.min(30, opts.targetInferenceFps ?? 20));
  }

  get isRunning(): boolean {
    return this.running;
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  setSmoothingEnabled(enabled: boolean): void {
    this.smoothingEnabled = enabled;
    if (!enabled) this.landmarkSmoother.reset();
  }

  setFaceDetectionEnabled(enabled: boolean): void {
    this.faceDetectEnabled = enabled;
    if (enabled && this.running && !this.faceDetector && !this.faceInitAttempted) {
      void this.initFaceModel(this.sessionToken);
    }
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
          minHandDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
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
      // Face detector optional fallback; keep hand tracking unaffected
      this.faceDetector = null;
    }
  }

  async startCamera(videoElement: HTMLVideoElement): Promise<boolean> {
    // Prevent duplicate streams by cancelling any prior session
    const token = ++this.sessionToken;
    this.releaseStreamOnly();

    if (!navigator.mediaDevices?.getUserMedia) {
      this.opts.onStateChange('error', 'Webcam API unavailable (requires HTTPS or localhost).');
      return false;
    }

    this.opts.onStateChange('requesting_permission', 'Waiting for camera permission…');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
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
    this.lastTimestampMs = 0;
    this.droppedFrames = 0;
    this.identityTracker.reset();
    this.landmarkSmoother.reset();
    this.tipTrail = [];
    this.inferWindowStart = performance.now();
    this.inferWindowCount = 0;
    this.lastInferFps = null;
    this.opts.onStreamChange?.(stream);
    this.opts.onStateChange('active');

    if (this.faceDetectEnabled && !this.faceDetector) {
      void this.initFaceModel(token);
    }

    this.scheduleLoop(token);
    return true;
  }

  private scheduleLoop(token: number): void {
    const tick = (nowMs: number) => {
      if (!this.running || token !== this.sessionToken || !this.videoEl || !this.landmarker) return;

      const elapsed = nowMs - this.lastInferAtMs;
      if (elapsed < this.targetIntervalMs) {
        this.rafId = requestAnimationFrame(tick);
        return;
      }

      if (this.videoEl.readyState >= 2 && this.videoEl.currentTime !== this.lastVideoTime) {
        if (elapsed > this.targetIntervalMs * 2.2 && this.lastInferAtMs > 0) {
          this.droppedFrames += 1;
        }
        this.lastVideoTime = this.videoEl.currentTime;
        this.lastInferAtMs = nowMs;

        const ts = Math.max(this.lastTimestampMs + 1, Math.round(nowMs));
        this.lastTimestampMs = ts;
        const vw = Math.max(1, this.videoEl.videoWidth);
        const vh = Math.max(1, this.videoEl.videoHeight);

        const t0 = performance.now();
        try {
          const result = this.landmarker.detectForVideo(this.videoEl, ts);
          // Root Cause Fix (v5.0): Mirror X *AND* flip MediaPipe's selfie-assumed handedness
          const rawHands = (result.landmarks ?? []).map((lms, idx) => {
            const cat = result.handednesses?.[idx]?.[0];
            const mirrored = mirrorHandToSelfie(lms, cat?.categoryName ?? cat?.displayName, true);
            return {
              handedness: mirrored.handedness,
              confidence: cat?.score ?? 1,
              landmarks: mirrored.landmarks,
            };
          });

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

          let faces: FaceDetectionBox[] = [];
          if (this.faceDetectEnabled && this.faceDetector) {
            const fRes = this.faceDetector.detectForVideo(this.videoEl, ts);
            faces = (fRes.detections ?? [])
              .map((d) => mirrorFaceDetectionToSelfie(d, vw, vh, true))
              .filter((f): f is FaceDetectionBox => f !== null);
          }

          this.inferWindowCount += 1;
          const winNow = performance.now();
          if (winNow - this.inferWindowStart >= 750) {
            this.lastInferFps = (this.inferWindowCount * 1000) / Math.max(1, winNow - this.inferWindowStart);
            this.inferWindowCount = 0;
            this.inferWindowStart = winNow;
          }

          const latencyMs = performance.now() - t0;
          this.opts.onSnapshot({
            source: 'live',
            hands,
            faces,
            totalFingers,
            primaryGesture,
            inferenceLatencyMs: latencyMs,
            inferenceFps: this.lastInferFps,
            landmarkJitter: jitter,
            videoWidth: vw,
            videoHeight: vh,
            activeDelegate: this.activeDelegate,
            activeModel: this.faceDetectEnabled && this.faceDetector
              ? 'hand_landmarker.task + blaze_face'
              : 'hand_landmarker.task (float16)',
            cameraResolution: `${vw}×${vh}`,
            droppedFrames: this.droppedFrames,
            timestampMs: ts,
          });
        } catch (err) {
          this.releaseStreamOnly();
          this.opts.onStateChange('error', (err as Error).message || 'Vision inference failed.');
          return;
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private releaseStreamOnly(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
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
      inferenceFps: null,
      landmarkJitter: null,
      videoWidth: 0,
      videoHeight: 0,
      activeDelegate: this.activeDelegate,
      activeModel: this.landmarker ? 'hand_landmarker.task (idle)' : 'Not loaded',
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
    this.activeDelegate = 'N/A';
  }
}
