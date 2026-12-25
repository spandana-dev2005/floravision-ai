import { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import { classifyGesture, type Handedness, type LandmarkPoint } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';

const BONES: Array<[number, number]> = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
  [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];

export function DeveloperLab() {
  const metrics = useFloraStore((s) => s.metrics);
  const cameraState = useFloraStore((s) => s.cameraState);
  const flowers = useFloraStore((s) => s.flowers);
  const latestHands = useFloraStore((s) => s.latestHands);
  const eventLog = useFloraStore((s) => s.eventLog);
  const pushEvent = useFloraStore((s) => s.pushEvent);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const setLatestHands = useFloraStore((s) => s.setLatestHands);
  const clearAllSavedData = useFloraStore((s) => s.clearAllSavedData);

  const [fixtureIdx, setFixtureIdx] = useState(0);
  const [replayStatus, setReplayStatus] = useState<string | null>(null);
  const camMeta = getCameraUiMeta(cameraState);

  const handleReplay = () => {
    const item = sharedFixtures.cases[fixtureIdx];
    const lms = item.landmarks as LandmarkPoint[];
    const classified = classifyGesture(lms, item.handedness as Handedness);
    const match = classified === item.expectedGesture;

    setLatestHands([{ trackId: 99, handedness: item.handedness as Handedness, confidence: 1, landmarks: lms }]);
    updateMetrics({
      source: 'synthetic',
      handCount: 1,
      landmarkCount: 21,
      gestureState: classified,
      trackIds: [99],
      inferenceLatencyMs: null,
    });
    pushEvent('synthetic', `${classified} (${item.name})`, match ? 'fixture_match' : 'fixture_mismatch');
    setReplayStatus(`SYNTHETIC fixture "${item.name}": classified "${classified}" (expected "${item.expectedGesture}") — ${match ? 'PASS' : 'MISMATCH'}`);
  };

  const rows: Array<[string, string]> = [
    ['Camera Lifecycle', `${camMeta.badgeLabel} (${cameraState})`],
    ['Input Source', metrics.source === 'live' ? 'Live Camera' : metrics.source === 'synthetic' ? 'SYNTHETIC Fixture' : 'N/A'],
    ['Camera Resolution', camMeta.isLive ? metrics.cameraResolution : 'N/A'],
    ['Active Model', metrics.activeModel],
    ['Backend Delegate', metrics.activeDelegate],
    ['Hands / Faces', `${metrics.handCount} / ${metrics.faceCount}`],
    ['Gesture State', String(metrics.gestureState)],
    ['Tracking IDs', metrics.trackIds.length ? metrics.trackIds.join(', ') : 'None'],
    ['Inference Latency', camMeta.isLive && metrics.inferenceLatencyMs !== null ? `${metrics.inferenceLatencyMs.toFixed(2)} ms` : 'N/A'],
    ['Render Logic Time', metrics.renderLatencyMs !== null ? `${metrics.renderLatencyMs.toFixed(2)} ms` : 'N/A'],
    ['Measured FPS', metrics.fps !== null ? metrics.fps.toFixed(1) : 'N/A'],
    ['Late / Skipped Frames', String(metrics.droppedFrames)],
    ['Garden Blooms', `${flowers.length} / 40`],
  ];

  const previewHand = latestHands[0];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h3 style={{ fontSize: '1.35rem' }}>Developer Inspector</h3>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Actual measured runtime values only. Inactive metrics display <strong>N/A</strong>.
          </p>
        </div>
        <button type="button" className="fv-btn fv-btn-danger" onClick={() => void clearAllSavedData()}>
          <Trash2 size={14} /> Clear Local Data
        </button>
      </div>

      <div className="fv-surface" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10 }}>
        {rows.map(([label, val]) => (
          <div key={label} style={{ padding: '9px 12px', borderRadius: 10, background: 'var(--fv-cream)' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fv-ink-muted)' }}>{label}</div>
            <div className="fv-mono" style={{ fontSize: '0.86rem', fontWeight: 600, marginTop: 2 }}>{val}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}>
          <h4 style={{ margin: 0 }}>Shared Fixture Contract Replay (SYNTHETIC)</h4>
          <p style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>
            Runs normalized fixtures from <code>shared/test-fixtures/landmark-fixtures.json</code> shared between Python &amp; TypeScript tests.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select aria-label="Select synthetic landmark fixture" value={fixtureIdx} onChange={(e) => setFixtureIdx(Number(e.target.value))} style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
              {sharedFixtures.cases.map((c, idx) => (
                <option key={c.name} value={idx}>{c.name} ({c.expectedGesture})</option>
              ))}
            </select>
            <button type="button" className="fv-btn fv-btn-violet" onClick={handleReplay}>
              <Play size={14} /> Replay Fixture
            </button>
          </div>
          {replayStatus && <p className="fv-mono" style={{ fontSize: '0.8rem', color: 'var(--fv-botanical)' }}>{replayStatus}</p>}
        </div>

        <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 8 }}>
          <h4 style={{ margin: 0 }}>21-Landmark Skeleton Inspector</h4>
          <svg role="img" aria-label={previewHand ? 'Tracked hand skeleton' : 'No landmarks'} viewBox="0 0 240 200" style={{ width: '100%', maxWidth: 280, height: 180, background: 'var(--fv-cream)', borderRadius: 12 }}>
            {previewHand && BONES.map(([a, b], i) => (
              <line key={i} x1={previewHand.landmarks[a].x * 240} y1={previewHand.landmarks[a].y * 200} x2={previewHand.landmarks[b].x * 240} y2={previewHand.landmarks[b].y * 200} stroke="#6234b8" strokeWidth="1.8" />
            ))}
            {previewHand && previewHand.landmarks.map((p, idx) => (
              <circle key={idx} cx={p.x * 240} cy={p.y * 200} r={[4, 8, 12, 16, 20].includes(idx) ? 4.5 : 2.8} fill={[4, 8, 12, 16, 20].includes(idx) ? '#1c543f' : '#faf6ed'} stroke="#6234b8" strokeWidth="1" />
            ))}
            {!previewHand && (
              <text x="120" y="102" textAnchor="middle" fill="#66786f" fontSize="11">Replay fixture or enable camera</text>
            )}
          </svg>
        </div>
      </div>

      <div className="fv-surface" style={{ padding: 16 }}>
        <h4 style={{ margin: '0 0 8px 0' }}>Event History (last 24)</h4>
        {!eventLog.length ? (
          <p style={{ fontSize: '0.86rem', color: 'var(--fv-ink-muted)' }}>No events yet.</p>
        ) : (
          <ul className="fv-mono" style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.78rem', display: 'grid', gap: 4, maxHeight: 190, overflowY: 'auto' }}>
            {eventLog.map((e) => (
              <li key={e.id} style={{ padding: '4px 8px', background: 'var(--fv-cream)', borderRadius: 6 }}>
                [{e.time}] [{e.source.toUpperCase()}] {e.gesture} → {e.action}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
