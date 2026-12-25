import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import {
  extractNormalizedSample,
  MIN_TRAINING_SAMPLES,
  predictCustomGesture,
  trainNearestCentroidProfile,
  type CustomGestureSample,
} from '../gestures/customGestureTrainer';
import type { LandmarkPoint } from '../gestures/types';
import { ACTION_REGISTRY, type SafeActionId } from '../interaction/ruleEngine';

export function CustomGestureTrainer() {
  const latestHands = useFloraStore((s) => s.latestHands);
  const customProfiles = useFloraStore((s) => s.customProfiles);
  const saveCustomProfile = useFloraStore((s) => s.saveCustomProfile);
  const deleteCustomProfile = useFloraStore((s) => s.deleteCustomProfile);

  const [name, setName] = useState('Custom Open Pose');
  const [action, setAction] = useState<SafeActionId>('petal_burst');
  const [posSamples, setPosSamples] = useState<CustomGestureSample[]>([]);
  const [negSamples, setNegSamples] = useState<CustomGestureSample[]>([]);
  const [status, setStatus] = useState(
    `Capture at least ${MIN_TRAINING_SAMPLES} varied static-pose samples (plus optional competing poses for false-positive testing).`,
  );
  const [lastPrediction, setLastPrediction] = useState('None');

  const capturePos = (source: 'live' | 'synthetic') => {
    if (source === 'live') {
      if (!latestHands.length) {
        setStatus('No live hand detected. Enable Camera first or try synthetic test samples.');
        return;
      }
      const s = extractNormalizedSample(latestHands[0].landmarks, latestHands[0].handedness, Date.now(), 'live');
      if (s) setPosSamples((p) => [...p, s]);
      setStatus(`Captured live positive sample #${posSamples.length + 1}.`);
    } else {
      const base = sharedFixtures.cases[1].landmarks as LandmarkPoint[];
      const jitter = base.map((p) => ({
        x: p.x + (Math.random() - 0.5) * 0.025,
        y: p.y + (Math.random() - 0.5) * 0.025,
        z: p.z,
      }));
      const s = extractNormalizedSample(jitter, 'Right', Date.now() + posSamples.length * 100, 'synthetic');
      if (s) setPosSamples((p) => [...p, s]);
      setStatus(`Captured SYNTHETIC positive sample #${posSamples.length + 1}.`);
    }
  };

  const captureNeg = (source: 'live' | 'synthetic') => {
    if (source === 'live') {
      if (!latestHands.length) {
        setStatus('Show a different/competing pose to the live camera first.');
        return;
      }
      const s = extractNormalizedSample(latestHands[0].landmarks, latestHands[0].handedness, Date.now(), 'live');
      if (s) setNegSamples((p) => [...p, s]);
      setStatus(`Captured live competing sample #${negSamples.length + 1}.`);
    } else {
      const base = sharedFixtures.cases[0].landmarks as LandmarkPoint[]; // Fist as negative
      const jitter = base.map((p) => ({
        x: p.x + (Math.random() - 0.5) * 0.025,
        y: p.y + (Math.random() - 0.5) * 0.025,
        z: p.z,
      }));
      const s = extractNormalizedSample(jitter, 'Right', Date.now() + negSamples.length * 100, 'synthetic');
      if (s) setNegSamples((p) => [...p, s]);
      setStatus(`Captured SYNTHETIC competing (Fist) sample #${negSamples.length + 1}.`);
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
      );
      saveCustomProfile(profile);
      setPosSamples([]);
      setNegSamples([]);
      const acc = profile.evalAccuracy === null ? 'Insufficient hold-out samples' : `${Math.round(profile.evalAccuracy * 100)}% (${profile.evalPositiveHits}/${profile.evalSampleCount - profile.evalNegativeTotal} pos, ${profile.evalNegativeRejections}/${profile.evalNegativeTotal} neg rejected)`;
      setStatus(`Trained "${profile.name}". Hold-out eval: ${acc}.`);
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
    setLastPrediction(`${pred.label} (dist=${pred.distance.toFixed(3)}, ${pred.accepted ? 'accepted' : 'rejected'})`);
  };

  const livePos = posSamples.filter((s) => s.source === 'live').length;
  const synthPos = posSamples.length - livePos;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <span className="fv-pill fv-pill-busy" style={{ marginBottom: 8 }}>Experimental • Static Pose Classifier</span>
        <h3 style={{ fontSize: '1.35rem' }}>Custom Gesture Trainer</h3>
        <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
          Lightweight local nearest-centroid model (not a deep neural network). Recognizes <strong>static hand poses only</strong> — not motion gestures like waving.
        </p>
      </div>

      <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div>
            <label htmlFor="cg-name" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Pose Name</label>
            <input id="cg-name" value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)' }} />
          </div>
          <div>
            <label htmlFor="cg-action" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Action</label>
            <select id="cg-action" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
              {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
                <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="fv-btn fv-btn-primary" onClick={() => capturePos('live')}>Capture Live Pose</button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={() => capturePos('synthetic')}>+ Synthetic Pose</button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={() => captureNeg('live')}>Capture Competing Pose</button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={() => captureNeg('synthetic')}>+ Synthetic Competing</button>
          <button type="button" className="fv-btn fv-btn-violet" onClick={handleTrain} disabled={posSamples.length < MIN_TRAINING_SAMPLES}>
            Train ({posSamples.length}/{MIN_TRAINING_SAMPLES}+ pos, {negSamples.length} neg)
          </button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleTest} disabled={!customProfiles.length}>Test Match</button>
        </div>

        <p className="fv-mono" style={{ fontSize: '0.78rem', color: 'var(--fv-ink-muted)' }}>
          Captured: {livePos} live + {synthPos} synthetic positive | {negSamples.length} competing negatives
        </p>
        <p role="status" style={{ fontSize: '0.86rem', color: 'var(--fv-ink-soft)' }}>{status}</p>
        <p className="fv-mono" style={{ fontSize: '0.8rem', color: 'var(--fv-violet)' }}>Last test: {lastPrediction}</p>
      </div>

      <div className="fv-surface" style={{ padding: 16 }}>
        <h4 style={{ margin: '0 0 10px 0' }}>Saved Local Profiles ({customProfiles.length})</h4>
        {!customProfiles.length ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-muted)' }}>No saved profiles yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {customProfiles.map((p) => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--fv-cream)', borderRadius: 10 }}>
                <div>
                  <strong>{p.name}</strong> → {ACTION_REGISTRY[p.action as SafeActionId]?.label ?? p.action}
                  <div className="fv-mono" style={{ fontSize: '0.76rem', color: 'var(--fv-ink-muted)' }}>
                    {p.liveSampleCount} live / {p.syntheticSampleCount} synthetic • eval {p.evalSampleCount} samples • acc {p.evalAccuracy === null ? 'N/A (need >=4 eval)' : `${Math.round(p.evalAccuracy * 100)}%`}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--fv-ink-soft)' }}>{p.qualityNote}</div>
                </div>
                <button type="button" className="fv-btn fv-btn-danger" aria-label={`Delete profile ${p.name}`} onClick={() => deleteCustomProfile(p.id)}>
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
