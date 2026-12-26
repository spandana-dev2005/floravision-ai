import { useState } from 'react';
import { CheckCircle2, Download, Play, Trash2 } from 'lucide-react';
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
import { perceptionBus } from '../vision/perceptionBus';

const BONES: Array<[number, number]> = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
  [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];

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
  const [status, setStatus] = useState('Step 1: Name your pose, then collect ≥ 10 varied examples + competing negative poses.');
  const [lastPred, setLastPred] = useState('Not tested yet');
  const [lastBatch, setLastBatch] = useState<{ pos: number; neg: number } | null>(null);

  const previewHand = latestHands[0];
  const livePosCount = posSamples.filter((s) => s.source === 'live').length;
  const synthPosCount = posSamples.length - livePosCount;
  const canTrain = posSamples.length >= MIN_TRAINING_SAMPLES;

  // Guided 8-step completion tracker (remains coherent after training clears batch inputs)
  const steps: Array<[string, boolean]> = [
    ['1. Name', name.trim().length > 0],
    ['2. Preview', Boolean(previewHand)],
    ['3. Positives', canTrain || (lastBatch?.pos ?? 0) >= MIN_TRAINING_SAMPLES || customProfiles.length > 0],
    ['4. Negatives', negSamples.length >= 3 || (lastBatch?.neg ?? 0) >= 3 || customProfiles.some((p) => p.evalNegativeTotal > 0)],
    ['5. Train', customProfiles.length > 0],
    ['6. Evaluate', customProfiles.some((p) => p.evalNegativeTotal > 0)],
    ['7. Test Live', lastPred !== 'Not tested yet'],
    ['8. Saved', customProfiles.length > 0],
  ];

  const capture = (kind: 'pos' | 'neg', source: 'live' | 'synthetic') => {
    if (source === 'live') {
      const fresh = perceptionBus.getFresh();
      const tracked = fresh.hands[0] ?? latestHands[0];
      if (!tracked) {
        setStatus('No live hand detected. Enable Camera first or add SYNTHETIC demo samples.');
        return;
      }
      const sample = extractNormalizedSample(
        tracked.landmarks,
        tracked.handedness === 'Left' ? 'Left' : 'Right',
        Date.now() + (posSamples.length + negSamples.length) * 100,
        'live',
      );
      if (!sample) return;
      if (kind === 'pos') {
        setPosSamples((prev) => [...prev, sample]);
        setStatus(`Added LIVE positive #${posSamples.length + 1}.`);
      } else {
        setNegSamples((prev) => [...prev, sample]);
        setStatus(`Added LIVE competing negative #${negSamples.length + 1}.`);
      }
      return;
    }
    const base = sharedFixtures.cases[kind === 'pos' ? 1 : 0].landmarks as LandmarkPoint[];
    const lms = base.map((p) => ({
      x: p.x + (Math.random() - 0.5) * 0.025,
      y: p.y + (Math.random() - 0.5) * 0.025,
      z: p.z,
    }));
    const sample = extractNormalizedSample(lms, 'Right', Date.now() + (posSamples.length + negSamples.length) * 100, 'synthetic');
    if (!sample) return;
    if (kind === 'pos') {
      setPosSamples((prev) => [...prev, sample]);
      setStatus(`Added ${source.toUpperCase()} positive #${posSamples.length + 1}.`);
    } else {
      setNegSamples((prev) => [...prev, sample]);
      setStatus(`Added ${source.toUpperCase()} competing negative #${negSamples.length + 1}.`);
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
      setLastBatch({ pos: posSamples.length, neg: negSamples.length });
      setPosSamples([]);
      setNegSamples([]);
      const acc = profile.evalAccuracy === null ? 'N/A (add competing negatives)' : `${Math.round(profile.evalAccuracy * 100)}%`;
      const srcLabel = profile.liveSampleCount === 0 ? 'synthetic fixtures' : profile.syntheticSampleCount === 0 ? 'live captures' : 'mixed live+synthetic';
      setStatus(`Trained "${profile.name}" (${profile.algorithm}). Hold-out accuracy (${srcLabel}): ${acc}.`);
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  const handleTest = () => {
    const fresh = perceptionBus.getFresh();
    const h = fresh.hands[0] ?? latestHands[0];
    const src = h ? (fresh.source === 'synthetic' ? 'SYNTHETIC' : 'LIVE') : 'SYNTHETIC';
    const lms = h ? h.landmarks : (sharedFixtures.cases[1].landmarks as LandmarkPoint[]);
    const sample = extractNormalizedSample(lms, h?.handedness ?? 'Right', Date.now(), h ? 'live' : 'synthetic');
    if (!sample) return;
    const pred = predictCustomGesture(sample.features, customProfiles);
    setLastPred(`[${src}] ${pred.label} [${pred.algorithm}] dist=${pred.distance.toFixed(3)} • ${pred.accepted ? 'ACCEPTED' : 'REJECTED (Unknown)'}`);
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

  const posPct = Math.min(100, Math.round((posSamples.length / MIN_TRAINING_SAMPLES) * 100));
  const negPct = Math.min(100, Math.round((negSamples.length / 3) * 100));

  return (
    <div className="fv-module-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        {/* Guided 8-Step Progress Bar */}
        <section className="fv-panel" style={{ padding: 12, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
          {steps.map(([label, done]) => (
            <span
              key={label}
              className={`fv-badge ${done ? 'fv-badge-live' : ''}`}
              style={{ fontSize: '0.72rem' }}
            >
              {done && <CheckCircle2 size={11} />}
              {label}
            </span>
          ))}
        </section>

        {/* Guided Interactive Training Card */}
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ fontSize: '1.15rem' }}>Guided Static Pose Trainer</h2>
              <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>
                63-D wrist/scale/handedness-normalized vectors. Compare transparent <strong>k-NN (k=3)</strong> vs <strong>Nearest-Centroid</strong> — not a deep neural network, static poses only.
              </p>
            </div>
            <span className="fv-badge fv-badge-busy">Static Poses Only</span>
          </div>

          <div className="fv-trainer-grid">
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
                  1. Gesture Name
                  <input className="fv-input" value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
                  Algorithm
                  <select className="fv-select" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as ClassifierAlgorithm)}>
                    <option value="knn-3">k-NN (k=3)</option>
                    <option value="nearest-centroid">Nearest-Centroid</option>
                  </select>
                </label>
                <label style={{ display: 'grid', gap: 4, fontSize: '0.76rem' }}>
                  8. Bound Action
                  <select className="fv-select" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)}>
                    {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
                      <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Sample Progress Meters */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="fv-panel-alt" style={{ padding: 8, display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                    <span>3. Positive samples</span>
                    <span className="fv-mono">{posSamples.length} / {MIN_TRAINING_SAMPLES}+</span>
                  </div>
                  <div style={{ height: 6, background: '#070c18', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ width: `${posPct}%`, height: '100%', background: canTrain ? '#10b981' : '#8b5cf6' }} />
                  </div>
                  <span className="fv-mono" style={{ fontSize: '0.68rem', color: 'var(--fv-text-muted)' }}>
                    {livePosCount} live • {synthPosCount} synthetic
                  </span>
                </div>
                <div className="fv-panel-alt" style={{ padding: 8, display: 'grid', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                    <span>4. Competing negatives</span>
                    <span className="fv-mono">{negSamples.length} / 3+</span>
                  </div>
                  <div style={{ height: 6, background: '#070c18', borderRadius: 3, overflow: 'hidden' }}>
                    <div style={{ width: `${negPct}%`, height: '100%', background: negSamples.length >= 3 ? '#10b981' : '#22d3ee' }} />
                  </div>
                  <span className="fv-mono" style={{ fontSize: '0.68rem', color: 'var(--fv-text-muted)' }}>
                    Tests false-positive rejection
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => capture('pos', 'live')}>+ Live Positive</button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('pos', 'synthetic')}>+ Synthetic Positive</button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('neg', 'live')}>+ Live Competing</button>
                <button type="button" className="fv-btn fv-btn-outline" onClick={() => capture('neg', 'synthetic')}>+ Synthetic Competing</button>
                <button type="button" className="fv-btn fv-btn-cyan" disabled={!canTrain} onClick={handleTrain}>
                  Train ({posSamples.length}/{MIN_TRAINING_SAMPLES}+ pos, {negSamples.length} neg)
                </button>
                <button type="button" className="fv-btn fv-btn-outline" disabled={!customProfiles.length} onClick={handleTest}>Test Match</button>
              </div>
            </div>

            {/* Step 2: Live Hand Landmark Preview */}
            <div className="fv-panel-alt" style={{ padding: 8, display: 'grid', gap: 4, textAlign: 'center' }}>
              <span className="fv-mono" style={{ fontSize: '0.68rem', color: 'var(--fv-text-muted)' }}>2. LIVE HAND PREVIEW</span>
              <svg role="img" aria-label={previewHand ? 'Live hand landmarks' : 'No hand detected'} viewBox="0 0 140 130" style={{ width: '100%', height: 120, background: '#070c18', borderRadius: 6 }}>
                {previewHand && BONES.map(([a, b], idx) => (
                  <line key={idx} x1={previewHand.landmarks[a].x * 140} y1={previewHand.landmarks[a].y * 130} x2={previewHand.landmarks[b].x * 140} y2={previewHand.landmarks[b].y * 130} stroke="#8b5cf6" strokeWidth="2" />
                ))}
                {previewHand && previewHand.landmarks.map((p, idx) => (
                  <circle key={idx} cx={p.x * 140} cy={p.y * 130} r={[4, 8, 12, 16, 20].includes(idx) ? 3.8 : 2} fill={[4, 8, 12, 16, 20].includes(idx) ? '#22d3ee' : '#e2e8f0'} />
                ))}
                {!previewHand && (
                  <text x="70" y="68" textAnchor="middle" fill="#64748b" fontSize="9">Enable Camera or replay</text>
                )}
              </svg>
            </div>
          </div>

          <p className="fv-mono" style={{ fontSize: '0.76rem', color: 'var(--fv-text-secondary)' }}>{status}</p>
          <p className="fv-mono" style={{ fontSize: '0.74rem', color: 'var(--fv-cyan)' }}>Last prediction: {lastPred}</p>
        </section>

        {/* Saved Profiles */}
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.9rem' }}>Saved Profiles ({customProfiles.length})</h3>
          <p style={{ fontSize: '0.73rem', color: 'var(--fv-text-muted)' }}>
            Profiles persist locally in IndexedDB across reloads and run automatically when <strong>Automation Lab → Enable Live Rules</strong> is armed.
          </p>
          {!customProfiles.length ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>Complete steps 1–5 above to save your first pose profile.</p>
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

      {/* Right Rail: Recorded Sequences + Privacy Clear */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 12, display: 'grid', gap: 8 }}>
          <h3 style={{ fontSize: '0.82rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--fv-text-muted)' }}>
            Recorded Sequences ({recordings.length})
          </h3>
          {!recordings.length ? (
            <p style={{ fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
              Record opt-in normalized coordinates from <strong>Vision Studio</strong> to debug recognition reproducibly (zero video stored).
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
        </section>
      </aside>
    </div>
  );
}
