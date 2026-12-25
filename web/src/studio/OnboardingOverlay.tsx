import { useEffect, useRef, useState } from 'react';
import { Compass, Paintbrush, Sparkles, X } from 'lucide-react';
import { useFloraStore, type PrimaryMode } from '../app/store';

export function OnboardingOverlay({ onRequestCamera }: { onRequestCamera: () => void }) {
  const open = useFloraStore((s) => s.onboardingOpen);
  const setOnboardingDone = useFloraStore((s) => s.setOnboardingDone);
  const setPrimaryMode = useFloraStore((s) => s.setPrimaryMode);
  const [step, setStep] = useState(1);
  const [chosenMode, setChosenMode] = useState<PrimaryMode>('magic');
  const [testedGesture, setTestedGesture] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="fv-onboard-title"
      onCancel={() => setOnboardingDone(true)}
      style={{
        maxWidth: 520,
        width: '92vw',
        padding: 28,
        borderRadius: 24,
        border: '1px solid var(--fv-border)',
        background: 'var(--fv-ivory)',
        color: 'var(--fv-ink)',
        boxShadow: 'var(--fv-shadow-dark)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <span className="fv-pill">Quick Start • Step {step} of 5</span>
        <button type="button" className="fv-btn fv-btn-ghost" onClick={() => setOnboardingDone(true)} aria-label="Skip welcome guide">
          Skip <X size={15} />
        </button>
      </div>

      {step === 1 && (
        <div style={{ display: 'grid', gap: 14 }}>
          <h2 id="fv-onboard-title" style={{ fontSize: '1.75rem' }}>Where would you like to begin?</h2>
          <div style={{ display: 'grid', gap: 8 }}>
            {([
              { id: 'magic', icon: Sparkles, title: 'Magic', desc: 'Flowers, butterflies, stars, crown & companions right over your camera.' },
              { id: 'create', icon: Paintbrush, title: 'Create', desc: 'Paint in the air with floral, neon, particle & rainbow brushes.' },
              { id: 'explore', icon: Compass, title: 'Explore', desc: 'Visit the 3D Gesture Garden and play with Bloom & friends.' },
            ] as const).map(({ id, icon: Icon, title, desc }) => (
              <button
                key={id}
                type="button"
                className={`fv-btn ${chosenMode === id ? 'fv-btn-primary' : 'fv-btn-outline'}`}
                style={{ justifyContent: 'flex-start', padding: '12px 16px', textAlign: 'left', whiteSpace: 'normal' }}
                onClick={() => setChosenMode(id)}
              >
                <Icon size={18} />
                <span><strong>{title}</strong> — {desc}</span>
              </button>
            ))}
          </div>
          <button type="button" className="fv-btn fv-btn-gold" onClick={() => { setPrimaryMode(chosenMode); setStep(2); }}>
            Continue
          </button>
        </div>
      )}

      {step === 2 && (
        <div style={{ display: 'grid', gap: 14 }}>
          <h2 id="fv-onboard-title" style={{ fontSize: '1.75rem' }}>Camera or Demo Mode?</h2>
          <p style={{ color: 'var(--fv-ink-soft)' }}>Your camera stays 100% private on this device. No video is ever uploaded.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="fv-btn fv-btn-primary" onClick={() => { onRequestCamera(); setStep(3); }}>Enable Camera</button>
            <button type="button" className="fv-btn fv-btn-outline" onClick={() => setStep(3)}>Try Demo Mode First</button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div style={{ display: 'grid', gap: 14 }}>
          <h2 id="fv-onboard-title" style={{ fontSize: '1.75rem' }}>Try your first gesture</h2>
          <p style={{ color: 'var(--fv-ink-soft)' }}>Show an <strong>Open Palm ✋</strong> (or click the button below in Demo Mode) to test the spark.</p>
          <button type="button" className="fv-btn fv-btn-violet" onClick={() => { setTestedGesture(true); setStep(4); }}>
            ✋ Trigger Open Palm
          </button>
        </div>
      )}

      {step === 4 && (
        <div style={{ display: 'grid', gap: 14 }}>
          <h2 id="fv-onboard-title" style={{ fontSize: '1.75rem' }}>{testedGesture ? 'Magic unlocked!' : 'Ready!'}</h2>
          <p style={{ color: 'var(--fv-ink-soft)' }}>
            Open palm plants flowers &amp; releases butterflies. Point to grow or draw. Pinch to pick up. Thumbs up celebrates!
          </p>
          <button type="button" className="fv-btn fv-btn-primary" onClick={() => setStep(5)}>Next</button>
        </div>
      )}

      {step === 5 && (
        <div style={{ display: 'grid', gap: 14 }}>
          <h2 id="fv-onboard-title" style={{ fontSize: '1.75rem' }}>Have fun creating.</h2>
          <p style={{ color: 'var(--fv-ink-soft)' }}>Tap the <strong>?</strong> button in the header anytime to view gestures.</p>
          <button type="button" className="fv-btn fv-btn-gold" onClick={() => setOnboardingDone(true)}>
            Begin Experience
          </button>
        </div>
      )}
    </dialog>
  );
}

export function GestureHelpDialog() {
  const open = useFloraStore((s) => s.helpOpen);
  const setHelpOpen = useFloraStore((s) => s.setHelpOpen);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  }, [open]);

  if (!open) return null;

  const items = [
    ['✋', 'Open Palm', 'Plant a seed in Explore or release butterflies & petals in Magic.'],
    ['👆', 'One Finger', 'Grow a flower, guide your companion, or draw on Air Canvas.'],
    ['✌️', 'Peace Sign', 'Release a joyful swirl of butterflies.'],
    ['🤏', 'Pinch', 'Pick up, move, and place flowers in the Gesture Garden.'],
    ['👍', 'Thumbs Up', 'Make your companion jump and celebrate.'],
    ['✊', 'Fist', 'Pause ambient effects or lift your Air Canvas pen.'],
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="fv-help-title"
      onCancel={() => setHelpOpen(false)}
      style={{
        maxWidth: 480,
        width: '92vw',
        padding: 26,
        borderRadius: 22,
        border: '1px solid var(--fv-border)',
        background: 'var(--fv-ivory)',
        color: 'var(--fv-ink)',
        boxShadow: 'var(--fv-shadow-dark)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <h2 id="fv-help-title" style={{ fontSize: '1.5rem' }}>Gesture Guide</h2>
        <button type="button" className="fv-btn fv-btn-ghost" onClick={() => setHelpOpen(false)} aria-label="Close gesture guide">
          <X size={18} />
        </button>
      </div>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
        {items.map(([emoji, name, desc]) => (
          <li key={name} style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 12px', background: 'var(--fv-cream)', borderRadius: 12 }}>
            <span aria-hidden="true" style={{ fontSize: '1.5rem' }}>{emoji}</span>
            <div>
              <strong>{name}</strong>
              <p style={{ fontSize: '0.86rem', color: 'var(--fv-ink-soft)' }}>{desc}</p>
            </div>
          </li>
        ))}
      </ul>
      <p style={{ fontSize: '0.8rem', color: 'var(--fv-ink-muted)', marginTop: 14 }}>
        No webcam? Every experience works seamlessly with mouse, touch, and keyboard shortcuts.
      </p>
    </dialog>
  );
}
