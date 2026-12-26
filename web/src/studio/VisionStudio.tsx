import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Circle,
  Crosshair,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  Square,
  Sliders,
} from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import { CameraAlignedStage } from '../components/CameraAlignedStage';
import { calibrateFromPalmSamples, DEFAULT_CALIBRATION } from '../gestures/calibration';
import { LandmarkSequenceRecorder } from '../gestures/landmarkRecorder';
import {
  classifyGesture,
  classifyGestureRelaxed,
  countRaisedFingers,
  getFingerStates,
  GESTURE_EMOJIS,
  type TrackedHand,
} from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';
import { mapNormToStage } from '../vision/coordinateMapping';
import { perceptionBus } from '../vision/perceptionBus';
import { PERFORMANCE_PRESETS, type PerformancePreset } from '../vision/browserHandEngine';

const HAND_BONES: Array<[number, number]> = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
  [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];
const TIPS = new Set([4, 8, 12, 16, 20]);

interface VisionStudioProps {
  mediaStream: MediaStream | null;
  onToggleCamera: () => void;
  faceTrackingOn: boolean;
  onToggleFaceTracking: (on: boolean) => void;
  onReplayFixture: (fixtureIdx: number) => void;
}

export function VisionStudio({
  mediaStream,
  onToggleCamera,
  faceTrackingOn,
  onToggleFaceTracking,
  onReplayFixture,
}: VisionStudioProps) {
  const cameraState = useFloraStore((s) => s.cameraState);
  const cameraDetail = useFloraStore((s) => s.cameraDetail);
  const videoDims = useFloraStore((s) => s.videoDims);
  const latestHands = useFloraStore((s) => s.latestHands);
  const latestFaces = useFloraStore((s) => s.latestFaces);
  const showLandmarkOverlay = useFloraStore((s) => s.showLandmarkOverlay);
  const setShowLandmarkOverlay = useFloraStore((s) => s.setShowLandmarkOverlay);
  const smoothingEnabled = useFloraStore((s) => s.smoothingEnabled);
  const setSmoothingEnabled = useFloraStore((s) => s.setSmoothingEnabled);
  const performancePreset = useFloraStore((s) => s.performancePreset);
  const setPerformancePreset = useFloraStore((s) => s.setPerformancePreset);
  const relaxedThumbMode = useFloraStore((s) => s.relaxedThumbMode);
  const setRelaxedThumbMode = useFloraStore((s) => s.setRelaxedThumbMode);
  const calibration = useFloraStore((s) => s.calibration);
  const setCalibration = useFloraStore((s) => s.setCalibration);
  const saveRecording = useFloraStore((s) => s.saveRecording);
  const metrics = useFloraStore((s) => s.metrics);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);

  const meta = getCameraUiMeta(cameraState, cameraDetail);
  const handsRef = useRef<TrackedHand[]>(latestHands);
  handsRef.current = latestHands;
  const facesRef = useRef(latestFaces);
  facesRef.current = latestFaces;

  const recorderRef = useRef(new LandmarkSequenceRecorder());
  const [recording, setRecording] = useState(false);
  const [recordedCount, setRecordedCount] = useState(0);
  const [fixtureIdx, setFixtureIdx] = useState(1);
  const [calMessage, setCalMessage] = useState<string | null>(null);
  const renderStatsRef = useRef({ frames: 0, start: performance.now() });

  // Append incoming frames when user explicitly enables opt-in recording
  useEffect(() => {
    if (recorderRef.current.isRecording && latestHands.length) {
      recorderRef.current.push(latestHands, performance.now());
      setRecordedCount(recorderRef.current.frameCount);
    }
  }, [latestHands]);

  const onRender = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      rect: { x: number; y: number; width: number; height: number; scale: number },
      _w: number,
      _h: number,
      _nowMs: number,
      dpr: number,
    ) => {
      const rs = renderStatsRef.current;
      rs.frames += 1;
      const now = performance.now();
      if (now - rs.start >= 900) {
        updateMetrics({ fps: (rs.frames * 1000) / Math.max(1, now - rs.start) });
        rs.frames = 0;
        rs.start = now;
      }

      // Draw subtle aligned frame guide border when camera inactive
      if (!meta.isLive) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.22)';
        ctx.setLineDash([8 * dpr, 6 * dpr]);
        ctx.lineWidth = 1.5 * dpr;
        ctx.strokeRect(rect.x + 12 * dpr, rect.y + 12 * dpr, rect.width - 24 * dpr, rect.height - 24 * dpr);
        ctx.restore();
      }

      // Read fresh landmarks (auto-expires stale live frames after 320ms TTL)
      const live = perceptionBus.getFresh(now);
      const isLiveBus = meta.isLive || live.source === 'live';
      const activeHands = live.source !== 'none' ? live.hands : (isLiveBus ? [] : handsRef.current);
      const activeFaces = live.source !== 'none' ? live.faces : (isLiveBus ? [] : facesRef.current);

      // Draw Face bounding boxes + 6 BlazeFace keypoints
      if (faceTrackingOn) {
        for (const f of activeFaces) {
          const tl = mapNormToStage(f.xMin, f.yMin, rect);
          const fw = f.width * rect.width;
          const fh = f.height * rect.height;
          ctx.save();
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2 * dpr;
          ctx.strokeRect(tl.x, tl.y, fw, fh);
          ctx.fillStyle = 'rgba(7, 12, 24, 0.8)';
          ctx.fillRect(tl.x, Math.max(0, tl.y - 22 * dpr), 160 * dpr, 20 * dpr);
          ctx.fillStyle = '#22d3ee';
          ctx.font = `600 ${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
          ctx.fillText(`Face ${f.tiltDegrees.toFixed(1)}° (${Math.round(f.score * 100)}%)`, tl.x + 6 * dpr, Math.max(14 * dpr, tl.y - 8 * dpr));
          for (const kp of f.keypoints) {
            const p = mapNormToStage(kp.x, kp.y, rect);
            ctx.fillStyle = '#c4b5fd';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3.2 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (!showLandmarkOverlay) return;

      for (const hand of activeHands) {
        const lms = hand.landmarks;
        if (lms.length < 21) continue;

        // Skeletal bones
        ctx.save();
        ctx.strokeStyle = hand.handedness === 'Right' ? '#8b5cf6' : '#22d3ee';
        ctx.lineWidth = 2.4 * dpr;
        ctx.lineCap = 'round';
        for (const [a, b] of HAND_BONES) {
          const p1 = mapNormToStage(lms[a].x, lms[a].y, rect);
          const p2 = mapNormToStage(lms[b].x, lms[b].y, rect);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }

        // Joints & fingertips
        for (let i = 0; i < lms.length; i++) {
          const p = mapNormToStage(lms[i].x, lms[i].y, rect);
          const isTip = TIPS.has(i);
          ctx.fillStyle = isTip ? '#10b981' : '#e2e8f0';
          ctx.beginPath();
          ctx.arc(p.x, p.y, (isTip ? 5.8 : 3.4) * dpr, 0, Math.PI * 2);
          ctx.fill();
          if (isTip) {
            ctx.strokeStyle = '#070c18';
            ctx.lineWidth = 1.5 * dpr;
            ctx.stroke();
          }
        }

        // Per-hand badge anchored to wrist
        const w = mapNormToStage(lms[0].x, lms[0].y, rect);
        const fs = getFingerStates(lms, hand.handedness);
        const count = countRaisedFingers(fs);
        const label = `${hand.handedness} #${hand.trackId} • ${count}f`;
        ctx.font = `600 ${Math.round(11 * dpr)}px "JetBrains Mono", monospace`;
        const tw = ctx.measureText(label).width + 12 * dpr;
        const bx = Math.max(rect.x + 6 * dpr, Math.min(rect.x + rect.width - tw - 6 * dpr, w.x - tw / 2));
        const by = Math.min(rect.y + rect.height - 26 * dpr, w.y + 12 * dpr);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = hand.handedness === 'Right' ? '#8b5cf6' : '#22d3ee';
        ctx.lineWidth = 1 * dpr;
        ctx.fillRect(bx, by, tw, 20 * dpr);
        ctx.strokeRect(bx, by, tw, 20 * dpr);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(label, bx + 6 * dpr, by + 14 * dpr);
        ctx.restore();
      }
    },
    [faceTrackingOn, meta.isLive, showLandmarkOverlay, updateMetrics],
  );

  const perHandStats = latestHands.map((h) => {
    const fs = getFingerStates(h.landmarks, h.handedness);
    const count = countRaisedFingers(fs);
    const gesture = relaxedThumbMode
      ? classifyGestureRelaxed(h.landmarks, h.handedness)
      : classifyGesture(h.landmarks, h.handedness);
    return { hand: h, fs, count, gesture };
  });
  const totalFingers = perHandStats.reduce((sum, s) => sum + s.count, 0);

  const handleCalibrate = () => {
    if (!latestHands.length) {
      setCalMessage('Show an open hand (live or fixture replay) before calibrating.');
      return;
    }
    const profile = calibrateFromPalmSamples([latestHands[0].landmarks]);
    setCalibration(profile);
    setCalMessage(`Calibrated palm size ${profile.baselinePalmSize.toFixed(3)} • pinch down ${profile.pinchDownRatio.toFixed(2)}`);
  };

  const toggleRecording = () => {
    if (recording) {
      const saved = recorderRef.current.stop(
        metrics.source === 'live' ? `Live Capture (${new Date().toLocaleTimeString([], { hour12: false })})` : 'Synthetic Replay Capture',
      );
      setRecording(false);
      setRecordedCount(0);
      if (saved) saveRecording(saved);
    } else {
      recorderRef.current.start(metrics.source === 'live' ? 'live' : 'synthetic', performance.now());
      setRecording(true);
      setRecordedCount(0);
    }
  };

  return (
    <div className="fv-module-grid">
      {/* Large Aligned Vision Stage */}
      <CameraAlignedStage
        mediaStream={mediaStream}
        videoWidth={videoDims.w}
        videoHeight={videoDims.h}
        isLive={meta.isLive}
        fit="contain"
        ariaLabel="Vision Studio aligned 21-point hand and face tracking stage"
        onRender={onRender}
      >
        {/* Crisp top-left status strip */}
        <div style={{ position: 'absolute', top: 10, left: 10, right: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, pointerEvents: 'none' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', pointerEvents: 'auto' }}>
            <span className={`fv-badge ${meta.isLive ? 'fv-badge-live' : metrics.source === 'synthetic' ? 'fv-badge-violet' : 'fv-badge-busy'}`}>
              {meta.isLive ? 'LIVE CAMERA' : metrics.source === 'synthetic' ? 'SYNTHETIC FIXTURE' : 'CAMERA STANDBY'}
            </span>
            <span className="fv-badge fv-mono">
              {totalFingers} Fingers • {latestHands.length} {latestHands.length === 1 ? 'Hand' : 'Hands'}
            </span>
            {metrics.lastTemporalGesture && (
              <span className="fv-badge fv-badge-cyan">
                {GESTURE_EMOJIS[metrics.lastTemporalGesture as keyof typeof GESTURE_EMOJIS] ?? ''} {metrics.lastTemporalGesture}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
            <button
              type="button"
              className="fv-btn fv-btn-outline"
              style={{ minBlockSize: 30, padding: '3px 10px', fontSize: '0.78rem' }}
              onClick={() => setShowLandmarkOverlay(!showLandmarkOverlay)}
              aria-pressed={showLandmarkOverlay}
            >
              {showLandmarkOverlay ? <Eye size={13} /> : <EyeOff size={13} />}
              Skeleton
            </button>
          </div>
        </div>

        {/* Helpful empty-state prompt when neither live camera nor fixture active */}
        {!meta.isLive && !latestHands.length && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none', padding: '56px 20px 20px' }}>
            <div style={{ textAlign: 'center', maxWidth: 420, pointerEvents: 'auto' }}>
              <Camera size={36} color="#22d3ee" style={{ marginBottom: 10 }} />
              <h2 style={{ fontSize: '1.25rem', marginBottom: 6 }}>Ready for real-time tracking</h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--fv-text-muted)', marginBottom: 14 }}>
                Start your webcam for mirrored 21-point hand &amp; face tracking, or replay a shared normalized landmark fixture without camera access.
              </p>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="fv-btn fv-btn-primary" onClick={onToggleCamera} disabled={meta.buttonDisabled}>
                  <Camera size={14} /> {meta.buttonLabel}
                </button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => onReplayFixture(fixtureIdx)}>
                  <Play size={14} /> Replay Sample Fixture
                </button>
              </div>
            </div>
          </div>
        )}
      </CameraAlignedStage>

      {/* Right Contextual Telemetry & Controls Rail */}
      <aside className="fv-right-rail" aria-label="Vision telemetry and controls">
        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            Live Telemetry
          </h3>
          <div className="fv-metric-grid">
            <div className="fv-metric-cell">
              <div className="fv-metric-label">Infer / Cam</div>
              <div className="fv-metric-value">{meta.isLive ? `${metrics.inferResolution}` : 'N/A'}</div>
            </div>
            <div className="fv-metric-cell">
              <div className="fv-metric-label">Delegate</div>
              <div className="fv-metric-value">{meta.isLive ? metrics.activeDelegate : 'N/A'}</div>
            </div>
            <div className="fv-metric-cell">
              <div className="fv-metric-label">p50 / p95 ms</div>
              <div className="fv-metric-value">
                {meta.isLive && metrics.medianLatencyMs !== null
                  ? `${metrics.medianLatencyMs.toFixed(0)} / ${(metrics.p95LatencyMs ?? metrics.medianLatencyMs).toFixed(0)}`
                  : 'N/A'}
              </div>
            </div>
            <div className="fv-metric-cell">
              <div className="fv-metric-label">Infer / Disp Hz</div>
              <div className="fv-metric-value">
                {meta.isLive && metrics.inferenceFps !== null ? metrics.inferenceFps.toFixed(0) : 'N/A'} / {metrics.fps !== null ? metrics.fps.toFixed(0) : 'N/A'}
              </div>
            </div>
            <div className="fv-metric-cell">
              <div className="fv-metric-label">RMS Jitter</div>
              <div className="fv-metric-value">{meta.isLive && metrics.landmarkJitter !== null ? metrics.landmarkJitter.toFixed(4) : 'N/A'}</div>
            </div>
            <div className="fv-metric-cell">
              <div className="fv-metric-label">Cam Dropped</div>
              <div className="fv-metric-value">{meta.isLive ? String(metrics.droppedFrames) : '0'}</div>
            </div>
          </div>

          {/* Per-hand recognition cards */}
          {perHandStats.length > 0 ? (
            perHandStats.map(({ hand, fs, count, gesture }) => (
              <div key={hand.trackId} className="fv-panel-alt" style={{ padding: 9, display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className={hand.handedness === 'Right' ? 'fv-badge fv-badge-violet' : 'fv-badge fv-badge-cyan'}>
                    {hand.handedness} #{hand.trackId}
                  </span>
                  <span className="fv-mono" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                    {GESTURE_EMOJIS[gesture]} {gesture} ({count})
                  </span>
                </div>
                <div className="fv-mono" style={{ fontSize: '0.69rem', color: 'var(--fv-text-muted)' }}>
                  T:{fs.Thumb ? '1' : '0'} I:{fs.Index ? '1' : '0'} M:{fs.Middle ? '1' : '0'} R:{fs.Ring ? '1' : '0'} P:{fs.Pinky ? '1' : '0'}
                </div>
              </div>
            ))
          ) : (
            <p style={{ fontSize: '0.78rem', color: 'var(--fv-text-muted)' }}>
              {meta.isLive
                ? 'No hand in frame — bring hand closer or switch to Performance (384px).'
                : 'No hand detected yet.'}
            </p>
          )}
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Sliders size={13} /> Pipeline Options
          </h3>
          <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
            Performance Preset
            <select
              aria-label="Performance preset"
              className="fv-select"
              style={{ fontSize: '0.78rem' }}
              value={performancePreset}
              onChange={(e) => setPerformancePreset(e.target.value as PerformancePreset)}
            >
              {(Object.keys(PERFORMANCE_PRESETS) as PerformancePreset[]).map((k) => (
                <option key={k} value={k}>
                  {PERFORMANCE_PRESETS[k].label} ({PERFORMANCE_PRESETS[k].inferW}px infer)
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', cursor: 'pointer' }}>
            <span>One Euro smoothing</span>
            <input type="checkbox" checked={smoothingEnabled} onChange={(e) => setSmoothingEnabled(e.target.checked)} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', cursor: 'pointer' }}>
            <span>Relaxed-thumb poses</span>
            <input type="checkbox" checked={relaxedThumbMode} onChange={(e) => setRelaxedThumbMode(e.target.checked)} />
          </label>
          <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', cursor: 'pointer' }}>
            <span>Face detection (BlazeFace)</span>
            <input type="checkbox" checked={faceTrackingOn} onChange={(e) => onToggleFaceTracking(e.target.checked)} />
          </label>

          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="fv-btn fv-btn-outline" style={{ flex: 1, minBlockSize: 30, fontSize: '0.78rem' }} onClick={handleCalibrate}>
              <Crosshair size={13} /> {calibration.isCalibrated ? 'Recalibrate' : 'Calibrate'}
            </button>
            {calibration.isCalibrated && (
              <button type="button" className="fv-btn fv-btn-ghost" style={{ minBlockSize: 30, padding: '0 8px' }} aria-label="Reset calibration" onClick={() => { setCalibration(DEFAULT_CALIBRATION); setCalMessage('Reset to defaults.'); }}>
                <RotateCcw size={13} />
              </button>
            )}
          </div>
          {calMessage && <p className="fv-mono" style={{ fontSize: '0.7rem', color: 'var(--fv-cyan)' }}>{calMessage}</p>}
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            Fixture Replay &amp; Opt-In Log
          </h3>
          <div style={{ display: 'flex', gap: 6 }}>
            <select
              aria-label="Shared landmark fixture"
              className="fv-select"
              style={{ flex: 1, minWidth: 0, fontSize: '0.78rem' }}
              value={fixtureIdx}
              onChange={(e) => setFixtureIdx(Number(e.target.value))}
            >
              {sharedFixtures.cases.map((c, idx) => (
                <option key={c.name} value={idx}>{c.name}</option>
              ))}
            </select>
            <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30, padding: '0 10px', fontSize: '0.78rem' }} onClick={() => onReplayFixture(fixtureIdx)}>
              <Play size={12} /> Run
            </button>
          </div>
          <button
            type="button"
            className={`fv-btn ${recording ? 'fv-btn-danger' : 'fv-btn-outline'}`}
            style={{ minBlockSize: 30, fontSize: '0.78rem' }}
            onClick={toggleRecording}
          >
            {recording ? <Square size={12} /> : <Circle size={12} />}
            {recording ? `Stop Recording (${recordedCount}f)` : 'Record Landmarks (No Video)'}
          </button>
          <p style={{ fontSize: '0.71rem', color: 'var(--fv-text-muted)' }}>
            Mirrored coords + flipped Left/Right handedness active. Recordings store coordinates only — zero images.
          </p>
        </section>
      </aside>
    </div>
  );
}
