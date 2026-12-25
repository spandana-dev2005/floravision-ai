import { useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import { classifyGesture, type Handedness, type LandmarkPoint } from '../gestures/types';

export function DeveloperLab() {
  const metrics = useFloraStore((s) => s.metrics);
  const flowers = useFloraStore((s) => s.flowers);
  const latestHands = useFloraStore((s) => s.latestHands);
  const eventLog = useFloraStore((s) => s.eventLog);
  const showLandmarkOverlay = useFloraStore((s) => s.showLandmarkOverlay);
  const setShowLandmarkOverlay = useFloraStore((s) => s.setShowLandmarkOverlay);
  const pushEvent = useFloraStore((s) => s.pushEvent);
  const updateMetrics = useFloraStore((s) => s.updateMetrics);
  const setLatestHands = useFloraStore((s) => s.setLatestHands);
  const clearAllSavedData = useFloraStore((s) => s.clearAllSavedData);

  const [fixtureIdx, setFixtureIdx] = useState(0);
  const [replayStatus, setReplayStatus] = useState<string | null>(null);

  const handleReplayFixture = () => {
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
    ['Input Source', metrics.source === 'live' ? 'Live Camera' : metrics.source === 'synthetic' ? 'SYNTHETIC Fixture' : 'N/A (Demo Mode)'],
    ['Camera Resolution', metrics.cameraResolution],
    ['Active Model', metrics.activeModel],
    ['Inference Backend', metrics.activeDelegate],
    ['Hand Count', String(metrics.handCount)],
    ['Landmark Count', String(metrics.landmarkCount)],
    ['Gesture State', String(metrics.gestureState)],
    ['Tracking IDs', metrics.trackIds.length ? metrics.trackIds.join(', ') : 'None'],
    ['Inference Latency', metrics.inferenceLatencyMs === null ? 'N/A' : `${metrics.inferenceLatencyMs.toFixed(2)} ms`],
    ['Render Frame Logic', metrics.renderLatencyMs === null ? 'N/A' : `${metrics.renderLatencyMs.toFixed(2)} ms`],
    ['Measured FPS', metrics.fps === null ? 'N/A' : metrics.fps.toFixed(1)],
    ['Skipped / Late Frames', String(metrics.droppedFrames)],
    ['Garden Objects', `${flowers.length} / 40`],
    ['Instanced Petals', String(metrics.particleCount)],
  ];

  const previewHand = latestHands[0];

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div>
          <h2 style={{ fontSize: '1.5rem' }}>Developer Lab</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
            Genuine runtime telemetry only — unavailable values display <strong>N/A</strong> rather than simulated numbers.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.86rem' }}>
            <input type="checkbox" checked={showLandmarkOverlay} onChange={(e) => setShowLandmarkOverlay(e.target.checked)} />
            Show Landmark Visualizer
          </label>
          <button type="button" className="fv-btn fv-btn-danger" onClick={() => void clearAllSavedData()}>
            <Trash2 size={14} /> Clear Local Data
          </button>
        </div>
      </div>

      {/* Live Metrics Grid */}
      <div className="fv-surface" style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
        {rows.map(([label, val]) => (
          <div key={label} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--fv-cream)' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fv-ink-muted)' }}>{label}</div>
            <div className="fv-mono" style={{ fontSize: '0.92rem', fontWeight: 600, marginTop: 2 }}>{val}</div>
          </div>
        ))}
      </div>

      {/* Shared Fixture Replay + Landmark SVG */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
        <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 10, alignContent: 'start' }}>
          <h3 style={{ fontSize: '1.1rem' }}>Shared Fixture Replay (SYNTHETIC)</h3>
          <p style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>
            Replays normalized 21-point fixtures from <code>shared/test-fixtures/landmark-fixtures.json</code> used by both Python &amp; TypeScript tests.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select aria-label="Select synthetic landmark fixture" value={fixtureIdx} onChange={(e) => setFixtureIdx(Number(e.target.value))} style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
              {sharedFixtures.cases.map((c, idx) => (
                <option key={c.name} value={idx}>{c.name} ({c.expectedGesture})</option>
              ))}
            </select>
            <button type="button" className="fv-btn fv-btn-violet" onClick={handleReplayFixture}>
              <Play size={14} /> Replay Fixture
            </button>
          </div>
          {replayStatus && <p className="fv-mono" style={{ fontSize: '0.8rem', color: 'var(--fv-botanical)' }}>{replayStatus}</p>}
        </div>

        {showLandmarkOverlay && (
          <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 8 }}>
            <h3 style={{ fontSize: '1.1rem' }}>21-Landmark Inspector</h3>
            <svg role="img" aria-label={previewHand ? `Hand landmarks (${previewHand.handedness})` : 'No hand landmarks'} viewBox="0 0 240 200" style={{ width: '100%', maxWidth: 280, height: 180, background: 'var(--fv-cream)', borderRadius: 12 }}>
              {previewHand &&
                previewHand.landmarks.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x * 240}
                    cy={p.y * 200}
                    r={[4, 8, 12, 16, 20].includes(idx) ? 5 : 3}
                    fill={[4, 8, 12, 16, 20].includes(idx) ? '#1e5d46' : '#5b21b6'}
                  />
                ))}
              {!previewHand && (
                <text x="120" y="102" textAnchor="middle" fill="#66756e" fontSize="11">
                  No hand data — replay fixture or start camera
                </text>
              )}
            </svg>
          </div>
        )}
      </div>

      {/* Rolling Rule Event Log */}
      <div className="fv-surface" style={{ padding: 18 }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: 10 }}>Rolling Event History (last 24)</h3>
        {!eventLog.length ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-muted)' }}>No events logged yet.</p>
        ) : (
          <ul className="fv-mono" style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: '0.8rem', display: 'grid', gap: 4, maxHeight: 210, overflowY: 'auto' }}>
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
