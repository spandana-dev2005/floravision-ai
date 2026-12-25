import type { Handedness, LandmarkPoint, TrackedHand } from './types';

export interface RecordedHandFrame {
  tMs: number;
  hands: Array<{
    trackId: number;
    handedness: Handedness;
    confidence: number;
    landmarks: LandmarkPoint[];
  }>;
}

export interface LandmarkRecording {
  id: string;
  label: string;
  source: 'live' | 'synthetic';
  createdAtMs: number;
  frames: RecordedHandFrame[];
}

export const MAX_RECORDING_FRAMES = 450; // ~15-22s at 20-30Hz, bounded privacy-safe storage

/**
 * Privacy-conscious opt-in normalized landmark sequence recorder.
 * Stores ONLY landmark coordinates and relative timestamps — zero images/video.
 */
export class LandmarkSequenceRecorder {
  private active = false;
  private startTsMs = 0;
  private frames: RecordedHandFrame[] = [];
  private source: 'live' | 'synthetic' = 'live';

  get isRecording(): boolean {
    return this.active;
  }

  get frameCount(): number {
    return this.frames.length;
  }

  start(source: 'live' | 'synthetic' = 'live', nowMs = performance.now()): void {
    this.active = true;
    this.source = source;
    this.startTsMs = nowMs;
    this.frames = [];
  }

  push(hands: TrackedHand[], nowMs = performance.now()): void {
    if (!this.active) return;
    if (this.frames.length >= MAX_RECORDING_FRAMES) {
      this.active = false;
      return;
    }
    this.frames.push({
      tMs: Math.max(0, Math.round(nowMs - this.startTsMs)),
      hands: hands.map((h) => ({
        trackId: h.trackId,
        handedness: h.handedness,
        confidence: h.confidence,
        landmarks: h.landmarks.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })),
      })),
    });
  }

  stop(label: string): LandmarkRecording | null {
    this.active = false;
    if (!this.frames.length) return null;
    const rec: LandmarkRecording = {
      id: `rec-${Date.now().toString(36)}`,
      label: label.trim() || 'Recorded Sequence',
      source: this.source,
      createdAtMs: Date.now(),
      frames: this.frames,
    };
    this.frames = [];
    return rec;
  }

  cancel(): void {
    this.active = false;
    this.frames = [];
  }
}

export function exportRecordingJson(rec: LandmarkRecording): string {
  return JSON.stringify(
    {
      schema: 'floravision-landmark-recording/v1',
      privacy: 'Normalized hand coordinates only — no camera images stored.',
      ...rec,
    },
    null,
    2,
  );
}
