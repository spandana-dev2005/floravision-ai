import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Hand, Monitor, ShieldCheck } from 'lucide-react';
import { SLIDE_COUNT, useFloraStore } from '../app/store';
import { computePinchRatio, PINCH_DOWN_RATIO, PINCH_UP_RATIO } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';
import { OneEuro2D } from '../vision/oneEuroFilter';

const SLIDES = [
  {
    kicker: '01 • PROBLEM',
    title: 'Reliable Touchless HCI on Commodity Webcams',
    body: 'Most gesture demos break on non-16:9 screens, invert handedness on mirrored feeds, flicker into "Unknown", and spam unintended triggers. FloraVision AI 5.0 fixes the signal pipeline first.',
  },
  {
    kicker: '02 • SIGNAL PIPELINE',
    title: 'Mirror → Handedness Swap → One Euro → Hysteresis',
    body: 'Raw video frames pass through MediaPipe Tasks Vision, flip X + swap Left↔Right to match selfie geometry, suppress jitter via adaptive One Euro filtering, and enforce enter/hold/exit phases.',
  },
  {
    kicker: '03 • TEMPORAL INTELLIGENCE',
    title: 'Swipes Are Trajectories, Not Static Poses',
    body: 'Palm-size-normalized displacement, straightness ratio, velocity thresholds, and refractory cooldowns separate Swipe Left/Right/Up/Down and Pinch & Release cleanly from static poses.',
  },
  {
    kicker: '04 • PRIVACY & SAFETY',
    title: '100% On-Device Inference & Safe Desktop Control',
    body: 'Frames never leave your browser or PC. Native Windows Virtual Mouse enforces Dry-Run default, 2-second arming countdown, pyautogui.FAILSAFE = True, Esc, and Ctrl+Shift+F12 stops.',
  },
  {
    kicker: '05 • CROSS-LANGUAGE CONTRACTS',
    title: 'Shared Schemas & Test Fixtures',
    body: 'Python Studio (PySide6 + OpenCV) and Web Studio (React + TypeScript + Three.js) validate the exact same JSON rule schema and 21-point normalized landmark fixtures.',
  },
];

interface BoxItem {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
}

export function GestureControlModule() {
  const cameraState = useFloraStore((s) => s.cameraState);
  const latestHands = useFloraStore((s) => s.latestHands);
  const activeSlideIndex = useFloraStore((s) => s.activeSlideIndex);
  const nextSlide = useFloraStore((s) => s.nextSlide);
  const prevSlide = useFloraStore((s) => s.prevSlide);
  const lastTemporal = useFloraStore((s) => s.metrics.lastTemporalGesture);

  const meta = getCameraUiMeta(cameraState);
  const smootherRef = useRef(new OneEuro2D(1.5, 0.35, 1.0));
  const [cursor, setCursor] = useState({ x: 50, y: 50, pinching: false });
  const [items, setItems] = useState<BoxItem[]>([
    { id: 'c1', label: 'Node A', x: 22, y: 42, color: '#8b5cf6' },
    { id: 'c2', label: 'Node B', x: 52, y: 58, color: '#22d3ee' },
    { id: 'c3', label: 'Node C', x: 76, y: 38, color: '#10b981' },
  ]);
  const [grabbedId, setGrabbedId] = useState<string | null>(null);
  const wasPinchingRef = useRef(false);

  // Live gesture-driven cursor inside sandbox (strictly browser-bounded!)
  useEffect(() => {
    if (!meta.isLive || !latestHands.length) {
      if (wasPinchingRef.current) {
        wasPinchingRef.current = false;
        setGrabbedId(null);
      }
      return;
    }
    const h = latestHands[0];
    if (h.landmarks.length < 21) return;
    const tip = h.landmarks[8];
    const smooth = smootherRef.current.filter(tip.x, tip.y, performance.now());
    const cx = Math.max(4, Math.min(96, smooth.x * 100));
    const cy = Math.max(6, Math.min(94, smooth.y * 100));
    const ratio = computePinchRatio(h.landmarks);
    const nowPinch = wasPinchingRef.current ? ratio < PINCH_UP_RATIO : ratio < PINCH_DOWN_RATIO;

    if (nowPinch && !wasPinchingRef.current) {
      const hit = items.find((it) => Math.hypot(it.x - cx, it.y - cy) < 12);
      setGrabbedId(hit?.id ?? null);
    } else if (!nowPinch && wasPinchingRef.current) {
      setGrabbedId(null);
    } else if (nowPinch && grabbedId) {
      setItems((prev) => prev.map((it) => (it.id === grabbedId ? { ...it, x: cx, y: cy } : it)));
    }
    wasPinchingRef.current = nowPinch;
    setCursor({ x: cx, y: cy, pinching: nowPinch });
  }, [latestHands, meta.isLive, grabbedId, items]);

  const slide = SLIDES[activeSlideIndex % SLIDE_COUNT];

  return (
    <div className="fv-module-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        {/* Presentation Deck Navigation (Swipe Left / Right + Buttons) */}
        <section className="fv-panel" style={{ padding: 18, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span className="fv-badge fv-badge-violet">Presentation Control • {activeSlideIndex + 1} / {SLIDE_COUNT}</span>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {lastTemporal && <span className="fv-badge fv-badge-cyan">Last: {lastTemporal}</span>}
              <button type="button" className="fv-btn fv-btn-outline" style={{ minBlockSize: 30 }} onClick={prevSlide} aria-label="Previous slide">
                <ChevronLeft size={15} /> Prev
              </button>
              <button type="button" className="fv-btn fv-btn-primary" style={{ minBlockSize: 30 }} onClick={nextSlide} aria-label="Next slide">
                Next <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <div className="fv-panel-alt" style={{ padding: 20, minHeight: 138, display: 'grid', alignContent: 'center', gap: 6 }}>
            <span className="fv-mono" style={{ fontSize: '0.72rem', color: 'var(--fv-cyan)', fontWeight: 700 }}>{slide.kicker}</span>
            <h2 style={{ fontSize: '1.3rem' }}>{slide.title}</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--fv-text-secondary)', maxWidth: 720 }}>{slide.body}</p>
          </div>
          <p style={{ fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
            Enable camera and arm rules in Automation Lab to advance slides with <strong>Swipe Right →</strong> / <strong>Swipe Left ←</strong>, or click Prev/Next anytime.
          </p>
        </section>

        {/* Browser-Bounded Pointer & Pinch Drag Sandbox */}
        <section className="fv-panel" style={{ padding: 16, display: 'grid', gap: 10, flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Hand size={16} color="#22d3ee" /> Touchless Pointer &amp; Pinch Drag Sandbox
            </h3>
            <span className="fv-badge">{meta.isLive ? 'Live Hand Pointer' : 'Mouse Fallback Active'}</span>
          </div>

          <div
            aria-label="Touchless pointer interaction sandbox"
            style={{
              position: 'relative',
              minHeight: 240,
              borderRadius: 10,
              background: '#080e1c',
              border: '1px solid var(--fv-border-strong)',
              overflow: 'hidden',
            }}
            onPointerMove={(e) => {
              if (meta.isLive) return;
              const r = e.currentTarget.getBoundingClientRect();
              const x = Math.max(4, Math.min(96, ((e.clientX - r.left) / r.width) * 100));
              const y = Math.max(6, Math.min(94, ((e.clientY - r.top) / r.height) * 100));
              setCursor((c) => ({ ...c, x, y }));
              if (grabbedId) {
                setItems((prev) => prev.map((it) => (it.id === grabbedId ? { ...it, x, y } : it)));
              }
            }}
            onPointerUp={() => setGrabbedId(null)}
            onPointerLeave={() => setGrabbedId(null)}
          >
            {items.map((it) => (
              <button
                key={it.id}
                type="button"
                onPointerDown={() => setGrabbedId(it.id)}
                style={{
                  position: 'absolute',
                  left: `${it.x}%`,
                  top: `${it.y}%`,
                  transform: 'translate(-50%, -50%)',
                  padding: '10px 16px',
                  borderRadius: 8,
                  border: `2px solid ${it.color}`,
                  background: grabbedId === it.id ? `${it.color}44` : 'rgba(19, 28, 49, 0.92)',
                  color: '#f1f5f9',
                  fontWeight: 600,
                  cursor: 'grab',
                }}
              >
                {it.label}
              </button>
            ))}

            {/* One Euro Smoothed Virtual Reticle */}
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${cursor.x}%`,
                top: `${cursor.y}%`,
                width: cursor.pinching ? 18 : 24,
                height: cursor.pinching ? 18 : 24,
                transform: 'translate(-50%, -50%)',
                borderRadius: '50%',
                border: `2px solid ${cursor.pinching ? '#10b981' : '#22d3ee'}`,
                background: cursor.pinching ? 'rgba(16,185,129,0.28)' : 'transparent',
                pointerEvents: 'none',
              }}
            />
          </div>
        </section>
      </div>

      {/* Right Rail: Honest Browser Boundary + Native Desktop Virtual Mouse */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Monitor size={16} color="#c4b5fd" />
            <h3 style={{ fontSize: '0.92rem' }}>Native Desktop Virtual Mouse</h3>
          </div>
          <span className="fv-badge fv-badge-violet" style={{ justifySelf: 'start' }}>Desktop-Exclusive (Windows)</span>
          <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-secondary)' }}>
            Web browsers cannot control your operating system cursor for security reasons. Native OS pointer control lives exclusively in <strong>FloraVision Studio</strong> (Python + PyAutoGUI).
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.78rem', color: 'var(--fv-text-muted)', display: 'grid', gap: 4 }}>
            <li>Disarmed &amp; Dry-Run Preview by default</li>
            <li>Explicit 2-second arming countdown</li>
            <li><code>pyautogui.FAILSAFE = True</code> enforced</li>
            <li><code>Esc</code> &amp; <code>Ctrl+Shift+F12</code> emergency stops</li>
            <li>Auto-releases held mouse buttons on tracking loss</li>
          </ul>
          <div className="fv-panel-alt fv-mono" style={{ padding: '8px 10px', fontSize: '0.74rem', color: 'var(--fv-cyan)' }}>
            .\launch_flora.bat
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', color: '#6ee7b7' }}>
            <ShieldCheck size={14} /> Safety boundaries preserved
          </div>
        </section>
      </aside>
    </div>
  );
}
