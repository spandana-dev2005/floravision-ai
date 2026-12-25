import {
  computePalmCenter,
  countRaisedFingers,
  getFingerStates,
  classifyGestureFromStates,
  type Handedness,
  type LandmarkPoint,
  type StaticGesture,
  type TrackedHand,
} from '../gestures/types';
import { HandIdentityTracker } from './handIdentity';

export interface VisionFrameSnapshot {
  source: 'live' | 'synthetic' | 'none';
  hands: TrackedHand[];
  totalFingers: number;
  primaryGesture: StaticGesture;
  inferenceLatencyMs: number | null;
  activeDelegate: 'GPU' | 'CPU' | 'N/A';
  activeModel: string;
  cameraResolution: string;
  droppedFrames: number;
  timestampMs: number;
}

export interface BrowserHandEngineOptions {
  onSnapshot: (snapshot: VisionFrameSnapshot) => void;
  onStatus: (status: string, isError?: boolean) => void;
  targetInferenceFps?: number;
  maxHands?: number;
  basePath?: string;
}

/**
 * Real MediaPipe Tasks Vision Web SDK engine (lazy-loaded on demand).
 * Runs a throttled, bounded latest-frame inference loop on the main thread
 * (explicitly decoupled from Three.js render FPS to avoid frame queues).
 * All video frames remain strictly on-device in browser memory.
 */
export class BrowserHandEngine {
  private landmarker: {
    detectForVideo: (video: HTMLVideoElement, timestampMs: number) => {
      landmarks?: LandmarkPoint[][];
      handednesses?: Array<Array<{ categoryName?: string; displayName?: string; score?: number }>>;
    };
    close: () => void;
  } | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private rafId: number | null = null;
  private running = false;
  private lastTimestampMs = 0;
  private lastVideoTime = -1;
  private lastInferAtMs = 0;
  private droppedFrames = 0;
  private activeDelegate: 'GPU' | 'CPU' | 'N/A' = 'N/A';
  private readonly identityTracker = new HandIdentityTracker();
  private readonly targetIntervalMs: number;

  constructor(private readonly opts: BrowserHandEngineOptions) {
    this.targetIntervalMs = 1000 / Math.max(5, Math.min(30, opts.targetInferenceFps ?? 20));
  }

  get isRunning(): boolean {
    return this.running;
  }

  async initModel(): Promise<boolean> {
    if (this.landmarker) return true;
    this.opts.onStatus('Loading MediaPipe HandLandmarker (local WASM)…');
    try {
      const vision = await import('@mediapipe/tasks-vision');
      const base = this.opts.basePath ?? './';
      const wasmRoot = `${base.replace(/\/?$/, '/')}wasm`;
      const modelAssetPath = `${base.replace(/\/?$/, '/')}models/hand_landmarker.task`;

      const fileset = await vision.FilesetResolver.forVisionTasks(wasmRoot);
      const createWithDelegate = async (delegate: 'GPU' | 'CPU') =>
        vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          numHands: this.opts.maxHands ?? 2,
          minHandDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

      try {
        this.landmarker = await createWithDelegate('GPU');
        this.activeDelegate = 'GPU';
      } catch {
        this.landmarker = await createWithDelegate('CPU');
        this.activeDelegate = 'CPU';
      }
      this.opts.onStatus(`HandLandmarker ready (${this.activeDelegate} delegate).`);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.activeDelegate = 'N/A';
      this.opts.onStatus(`Model load failed: ${message}. Demo Mode remains available.`, true);
      return false;
    }
  }

  async startCamera(videoElement: HTMLVideoElement): Promise<boolean> {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.opts.onStatus('Webcam API unavailable in this browser context (requires HTTPS or localhost).', true);
      return false;
    }

    const modelOk = await this.initModel();
    if (!modelOk) return false;

    try {
      this.opts.onStatus('Requesting webcam permission (local only)…');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      this.stream = stream;
      this.videoEl = videoElement;
      videoElement.srcObject = stream;
      videoElement.playsInline = true;
      videoElement.muted = true;
      await videoElement.play();

      this.running = true;
      this.lastVideoTime = -1;
      this.lastTimestampMs = 0;
      this.droppedFrames = 0;
      this.identityTracker.reset();
      this.opts.onStatus(`Live camera active (${this.activeDelegate}). Frames stay on your device.`);
      this.scheduleLoop();
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.opts.onStatus(`Camera permission denied or unavailable: ${msg}. Continuing in Demo Mode.`, true);
      this.stopCamera();
      return false;
    }
  }

  private scheduleLoop(): void {
    const tick = (nowMs: number) => {
      if (!this.running || !this.videoEl || !this.landmarker) return;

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

        const t0 = performance.now();
        try {
          const result = this.landmarker.detectForVideo(this.videoEl, ts);
          const latencyMs = performance.now() - t0;

          const rawHands = (result.landmarks ?? []).map((lms, idx) => {
            const cat = result.handednesses?.[idx]?.[0];
            // Mirror X for natural selfie interaction
            const mirrored = lms.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z }));
            const label = (cat?.categoryName ?? cat?.displayName ?? 'Unknown') as Handedness;
            return {
              handedness: label,
              confidence: cat?.score ?? 1,
              landmarks: mirrored,
            };
          });

          const hands = this.identityTracker.assign(rawHands);
          let totalFingers = 0;
          let primaryGesture: StaticGesture = 'Unknown';
          for (const h of hands) {
            const states = getFingerStates(h.landmarks, h.handedness);
            totalFingers += countRaisedFingers(states);
            if (primaryGesture === 'Unknown') {
              primaryGesture = classifyGestureFromStates(states);
            }
          }

          this.opts.onSnapshot({
            source: 'live',
            hands,
            totalFingers,
            primaryGesture,
            inferenceLatencyMs: latencyMs,
            activeDelegate: this.activeDelegate,
            activeModel: 'hand_landmarker.task (float16)',
            cameraResolution: `${this.videoEl.videoWidth}×${this.videoEl.videoHeight}`,
            droppedFrames: this.droppedFrames,
            timestampMs: ts,
          });
        } catch (err) {
          this.opts.onStatus(`Inference error: ${(err as Error).message}`, true);
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stopCamera(): void {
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
    this.identityTracker.reset();
    this.opts.onSnapshot({
      source: 'none',
      hands: [],
      totalFingers: 0,
      primaryGesture: 'Unknown',
      inferenceLatencyMs: null,
      activeDelegate: this.activeDelegate,
      activeModel: this.landmarker ? 'hand_landmarker.task (idle)' : 'Not loaded',
      cameraResolution: 'N/A',
      droppedFrames: this.droppedFrames,
      timestampMs: performance.now(),
    });
  }

  dispose(): void {
    this.stopCamera();
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        // ignore close errors
      }
      this.landmarker = null;
    }
    this.activeDelegate = 'N/A';
  }
}

export { computePalmCenter };
