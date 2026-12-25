import { useState } from 'react';
import { Download, Play, Trash2 } from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import {
  extractNormalizedSample,
  MIN_TRAINING_SAMPLES,
  predictCustomGesture,
  trainNearestCentroidProfile,
  type ClassifierAlgorithm,
  type CustomGestureSample,
} from '../gestures/customGestureTrainer';
import { exportRecordingJson } from '../gestures/landmarkRecorder';
import type { LandmarkPoint } from '../gestures/types';
import { ACTION_REGISTRY, type SafeActionId } from '../interaction/ruleEngine';

export function IntelligenceLab({ onReplaySequence }: { onReplaySequence: (recId: string) => void }) {
  const latestHands = useFloraStore((s) => s.latestHands);
  const customProfiles = useFloraStore((s) => s.customProfiles);
  const saveCustomProfile = useFloraStore((s) => s.saveCustomProfile);
  const deleteCustomProfile = useFloraStore((s) => s.deleteCustomProfile);
  const recordings = useFloraStore((s) => s.recordings);
  const deleteRecording = useFloraStore((s) => s.deleteRecording);
  const clearAllSavedData = useFloraStore((s) => s.clearAllSavedData);

  const [name, setName] = useState('Custom Open Pose');
  const [action, setAction] = useState<SafeActionId>('notify_ping');
  const [algorithm, setAlgorithm] = useState<ClassifierAlgorithm>('knn-3');
  const [posSamples, setPosSamples] = useState<CustomGestureSample[]>([]);
  const [negSamples, setNegSamples] = useState<CustomGestureSample[]>([]);
  const [status, setStatus] = useState(
    `Capture ≥ ${MIN_TRAINING_SAMPLES} varied static poses + competing negative examples for hold-out evaluation.`,
  );
  const [lastPred, setLastPred] = useState('None');

  const capture = (kind: 'pos' | 'neg', source: 'live' | 'synthetic') => {
    let lms: LandmarkPoint[];
    let hand: 'Left' | 'Right' = 'Right';
    if (source === 'live') {
      if (!latestHands.length) {
        setStatus('No live hand detected. Enable Camera first or add SYNTHETIC demo samples.');
        return;
      }
      lms = latestHands[0].landmarks;
      hand = latestHands[0].handedness === 'Left' ? 'Left' : 'Right';
    } else {
      const base = sharedFixtures.cases[kind === 'pos' ? 1 : 0].landmarks as LandmarkPoint[];
      lms = base.map((p) => ({
        x: p.x + (Math.random() - 0.5) * 0.025,
        y: p.y + (Math.random() - 0.5) * 0.025,
        z: p.z,
      }));
    }
    const sample = extractNormalizedSample(lms, hand, Date.now() + (posSamples.length + negSamples.length) * 100, source);
    if (!sample) return;
    if (kind === 'pos') {
      setPosSamples((prev) => [...prev, sample]);
      setStatus(`Captured ${source.toUpperCase()} positive #${posSamples.length + 1}.`);
    } else {
      setNegSamples((prev) => [...prev, sample]);
      setStatus(`Captured ${source.toUpperCase()} competing negative #${negSamples.length + 1}.`);
    }
  };

  const handleTrain = () => {
    try {
      const profile = trainNearestCentroidProfile(
        `custom-${Date.now().toString(36)}`,
        name || 'Custom Pose',
        action,
        posSamples,
        negSamples,
        1.6,
        algorithm,
      );
      saveCustomProfile(profile);
      setPosSamples([]);
      setNegSamples([]);
      const acc = profile.evalAccuracy === null ? 'N/A (add competing negatives)' : `${Math.round(profile.evalAccuracy * 100)}%`;
      setStatus(`Trained "${profile.name}" (${profile.algorithm}). Hold-out acc: ${acc}.`);
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  const handleTest = () => {
    const h = latestHands[0];
    const lms = h ? h.landmarks : (sharedFixtures.cases[1].landmarks as LandmarkPoint[]);
    const sample = extractNormalizedSample(lms, h?.handedness ?? 'Right', Date.now(), h ? 'live' : 'synthetic');
    if (!sample) return;
    const pred = predictCustomGesture(sample.features, customProfiles);
    setLastPred(`${pred.label} [${pred.algorithm}] dist=${pred.distance.toFixed(3)} (${pred.accepted ? 'ACCEPTED' : 'REJECTED'})`);
  };

  const downloadRec = (id: string) => {
    const rec = recordings.find((r) => r.id === id);
    if (!rec) return;
    const blob = new Blob([exportRecordingJson(rec)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${rec.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fv-module-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ fontSize: '1.15rem' }}>Personalized Static Pose Classifier</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>
                Wrist-origin, palm-scale, handedness-normalized 63-D vectors. Compare <strong>k-NN (k=3)</strong> vs <strong>Nearest-Centroid</strong> honestly — no deep-net claims, static poses only.
              </p>
            </div>
            <span className="fv-badge fv-badge-amber fv-badge-busy">Static Poses Only</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
            <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
              Profile Name
              <input className="fv-input" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
              Classifier
              <select className="fv-select" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as ClassifierAlgorithm)}>
                <option value="knn-3">k-Nearest Neighbors (k=3)</option>
                <option value="nearest-centroid">Nearest-Centroid</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
              Bound Action
              <select className="fv-select" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)}>
                {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
                  <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button type="button" className="fv-btn fv-btn-primary" onClick={() => capture('pos', 'live')}>+ Live Positive</button>
            <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('pos', 'synthetic')}>+ Synthetic Positive</button>
            <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('neg', 'live')}>+ Live Competing</button>
            <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('neg', 'synthetic')}>+ Synthetic Competing</button>
            <button type="button" className="fv-btn fv-btn-cyan" disabled={posSamples.length < MIN_TRAINING_SAMPLES} onClick={handleTrain}>
              Train ({posSamples.length}/{MIN_TRAINING_SAMPLES}+ pos, {negSamples.length} neg)
            </button>
            <button type="button" className="fv-btn fv-btn-outline" disabled={!customProfiles.length} onClick={handleTest}>Test Match</button>
          </div>

          <p className="fv-mono" style={{ fontSize: '0.76rem', color: 'var(--fv-text-secondary)' }}>{status}</p>
          <p className="fv-mono" style={{ fontSize: '0.74rem', color: 'var(--fv-cyan)' }}>Last prediction: {lastPred}</p>
        </section>

        {/* Saved Profiles */}
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.9rem' }}>Saved Profiles ({customProfiles.length})</h3>
          {!customProfiles.length ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>No saved profiles yet.</p>
          ) : (
            customProfiles.map((p) => (
              <div key={p.id} className="fv-panel-alt" style={{ padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'grid', gap: 2 }}>
                  <div>
                    <strong>{p.name}</strong> <span className="fv-badge fv-badge-violet" style={{ marginLeft: 6 }}>{p.algorithm}</span>
                  </div>
                  <div className="fv-mono" style={{ fontSize: '0.72rem', color: 'var(--fv-text-muted)' }}>
                    {p.liveSampleCount} live / {p.syntheticSampleCount} synthetic • pos {p.evalPositiveHits}/{p.evalPositiveTotal} • neg rej {p.evalNegativeRejections}/{p.evalNegativeTotal} • bal-acc {p.evalBalancedAccuracy === null ? 'N/A' : `${Math.round(p.evalBalancedAccuracy * 100)}%`}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--fv-amber)' }}>{p.qualityNote}</div>
                </div>
                <button type="button" className="fv-btn fv-btn-danger" aria-label={`Delete profile ${p.name}`} onClick={() => deleteCustomProfile(p.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </section>
      </div>

      {/* Right Rail: Landmark Sequence Recordings + Storage */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            Recorded Sequences ({recordings.length})
          </h3>
          {!recordings.length ? (
            <p style={{ fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
              Record opt-in landmark coordinates from <strong>Vision Studio</strong> to reproduce recognition bugs deterministically (no raw video saved).
            </p>
          ) : (
            recordings.map((r) => (
              <div key={r.id} className="fv-panel-alt" style={{ padding: 8, display: 'grid', gap: 5 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 600 }}>{r.label}</div>
                <div className="fv-mono" style={{ fontSize: '0.68rem', color: 'var(--fv-text-muted)' }}>
                  {r.source.toUpperCase()} • {r.frames.length} frames
                </div>
                <div style={{ display: 'flex', gap: 5 }}>
                  <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 26, padding: '2px 7px', fontSize: '0.72rem' }} onClick={() => onReplaySequence(r.id)}>
                    <Play size={10} /> Replay
                  </button>
                  <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 26, padding: '2px 7px', fontSize: '0.72rem' }} onClick={() => downloadRec(r.id)}>
                    <Download size={10} /> JSON
                  </button>
                  <button type="button" className="fv-btn fv-btn-danger" style={{ minBlockSize: 26, padding: '2px 7px', fontSize: '0.72rem' }} aria-label={`Delete recording ${r.label}`} onClick={() => deleteRecording(r.id)}>
                    <Trash2 size={10} />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>Local Storage</h3>
          <button type="button" className="fv-btn fv-btn-danger" onClick={() => void clearAllSavedData()}>
            <Trash2 size={13} /> Clear All Local Data
          </button>
          <p style={{ fontSize: '0.71rem', color: 'var(--fv-text-muted)' }}>
            IndexedDB stores only normalized landmarks, rules, calibration, and optional garden positions. Zero uploads.
          </p>
        </section>
      </aside>
    </div>
  );
}
