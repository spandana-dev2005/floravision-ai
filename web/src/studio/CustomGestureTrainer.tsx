import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore } from '../app/store';
import {
  extractNormalizedSample,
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

  const [name, setName] = useState('My Bloom Wave');
  const [action, setAction] = useState<SafeActionId>('petal_burst');
  const [samples, setSamples] = useState<CustomGestureSample[]>([]);
  const [status, setStatus] = useState<string>('Capture at least 4 examples from Live Camera or synthetic demo landmarks.');
  const [lastPrediction, setLastPrediction] = useState<string>('None');

  const captureFromCamera = () => {
    if (!latestHands.length) {
      setStatus('No live hand detected. Enable Live Camera or use Capture Synthetic Sample.');
      return;
    }
    const h = latestHands[0];
    const sample = extractNormalizedSample(h.landmarks, h.handedness, Date.now());
    if (!sample) return;
    setSamples((s) => [...s, sample]);
    setStatus(`Captured live sample #${samples.length + 1} (63 normalized coordinates).`);
  };

  const captureSynthetic = () => {
    const base = sharedFixtures.cases[1].landmarks as LandmarkPoint[];
    const jitter = base.map((p) => ({
      x: p.x + (Math.random() - 0.5) * 0.015,
      y: p.y + (Math.random() - 0.5) * 0.015,
      z: p.z,
    }));
    const sample = extractNormalizedSample(jitter, 'Right', Date.now() + samples.length * 10);
    if (!sample) return;
    setSamples((s) => [...s, sample]);
    setStatus(`Captured SYNTHETIC sample #${samples.length + 1} (for testing without camera).`);
  };

  const handleTrain = () => {
    try {
      const profile = trainNearestCentroidProfile(
        `custom-${Date.now().toString(36)}`,
        name || 'Custom Gesture',
        action,
        samples,
      );
      saveCustomProfile(profile);
      setSamples([]);
      const acc = profile.evalAccuracy === null ? 'N/A' : `${Math.round(profile.evalAccuracy * 100)}%`;
      setStatus(
        `Trained nearest-centroid profile "${profile.name}". Hold-out eval: ${acc} on ${profile.evalSampleCount} sample(s). Saved locally.`,
      );
    } catch (err) {
      setStatus((err as Error).message);
    }
  };

  const handleTest = () => {
    const h = latestHands[0];
    const lms = h ? h.landmarks : (sharedFixtures.cases[1].landmarks as LandmarkPoint[]);
    const sample = extractNormalizedSample(lms, h?.handedness ?? 'Right');
    if (!sample) return;
    const pred = predictCustomGesture(sample.features, customProfiles);
    setLastPrediction(`${pred.label} (dist=${pred.distance.toFixed(3)}, ${pred.accepted ? 'accepted' : 'rejected'})`);
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div>
        <span className="fv-pill fv-pill-gold" style={{ marginBottom: 8 }}>Experimental P1 • Nearest-Centroid Classifier</span>
        <h2 style={{ fontSize: '1.5rem' }}>Personalized Gesture Learning</h2>
        <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-soft)' }}>
          Lightweight statistical classifier using wrist-centered, scale-normalized, handedness-mirrored landmarks (no raw images saved, not a deep neural network).
        </p>
      </div>

      <div className="fv-surface" style={{ padding: 18, display: 'grid', gap: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
          <div>
            <label htmlFor="cg-name" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Gesture Name</label>
            <input id="cg-name" value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)' }} />
          </div>
          <div>
            <label htmlFor="cg-action" style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, marginBottom: 4 }}>Assigned Action</label>
            <select id="cg-action" value={action} onChange={(e) => setAction(e.target.value as SafeActionId)} style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--fv-border-strong)', background: '#fff' }}>
              {(Object.keys(ACTION_REGISTRY) as SafeActionId[]).map((id) => (
                <option key={id} value={id}>{ACTION_REGISTRY[id].label}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="fv-btn fv-btn-primary" onClick={captureFromCamera}>Capture Live Sample</button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={captureSynthetic}>Capture Synthetic Sample</button>
          <button type="button" className="fv-btn fv-btn-violet" onClick={handleTrain} disabled={samples.length < 4}>
            Train Profile ({samples.length} samples)
          </button>
          <button type="button" className="fv-btn fv-btn-outline" onClick={handleTest} disabled={!customProfiles.length}>
            Test Prediction
          </button>
        </div>
        <p role="status" style={{ fontSize: '0.86rem', color: 'var(--fv-ink-soft)' }}>{status}</p>
        <p className="fv-mono" style={{ fontSize: '0.8rem', color: 'var(--fv-violet)' }}>Last prediction: {lastPrediction}</p>
      </div>

      <div className="fv-surface" style={{ padding: 16 }}>
        <h3 style={{ fontSize: '1.1rem', marginBottom: 10 }}>Saved Local Profiles ({customProfiles.length})</h3>
        {!customProfiles.length ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--fv-ink-muted)' }}>No custom profiles trained yet.</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
            {customProfiles.map((p) => (
              <li key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--fv-cream)', borderRadius: 10 }}>
                <div>
                  <strong>{p.name}</strong> → {ACTION_REGISTRY[p.action as SafeActionId]?.label ?? p.action}
                  <div className="fv-mono" style={{ fontSize: '0.78rem', color: 'var(--fv-ink-muted)' }}>
                    {p.samples.length} total samples • eval {p.evalSampleCount} • acc {p.evalAccuracy === null ? 'N/A' : `${Math.round(p.evalAccuracy * 100)}%`}
                  </div>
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
