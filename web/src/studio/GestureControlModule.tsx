import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Hand, Monitor, ShieldCheck, Sliders } from 'lucide-react';
import { SLIDE_COUNT, useFloraStore } from '../app/store';
import { computePinchRatio, PINCH_DOWN_RATIO, PINCH_UP_RATIO } from '../gestures/types';
import { getCameraUiMeta } from '../vision/cameraState';
import { OneEuro2D } from '../vision/oneEuroFilter';
import { perceptionBus } from '../vision/perceptionBus';

const SLIDES = [
  {
    kicker: '01 • PROBLEM',
    title: 'Real-Time Touchless HCI on Commodity Laptops',
    body: 'Naive webcam demos suffer from 160ms inference lag, cover-crop drift, inverted handedness, and flickering gestures. FloraVision 5.2 fixes the full signal chain with downscaled offscreen inference, TTL tracking cleanup, and ref-based rendering.',
    accent: '#22d3ee',
  },
  {
    kicker: '02 • PERFORMANCE',
    title: 'Independent Capture, Inference & 60Hz Display Loops',
    body: 'requestVideoFrameCallback feeds an offscreen 384–768px canvas into MediaPipe Tasks while a zero-render perception bus drives smooth canvas overlays independently of CPU/GPU inference speed.',
    accent: '#8b5cf6',
  },
  {
    kicker: '03 • GESTURE GEOMETRY',
    title: '3D-Aware Thumb Consensus & Orientation Resilience',
    body: 'Joint extension angles (CMC→MCP→IP→TIP), palm-normalized abduction, and mirrored lateral cues work reliably across palm-front, rotated, and dorsal open palms while keeping ambiguous poses Unknown.',
    accent: '#10b981',
  },
  {
    kicker: '04 • TEMPORAL INTELLIGENCE',
    title: 'Swipe Trajectories & Release-Gated Events',
    body: 'Palm-size-normalized displacement, straightness ratio, velocity thresholds, and refractory cooldowns turn intentional Left/Right swipes into clean slide navigation without accidental repeats.',
    accent: '#f59e0b',
  },
  {
    kicker: '05 • PRIVACY & SAFETY',
    title: '100% On-Device Inference & Safe Desktop Control',
    body: 'Frames never leave your device. Native Windows OS cursor control stays desktop-exclusive in Python Studio with Dry-Run default, 2s countdown, pyautogui.FAILSAFE = True, Esc, and Ctrl+Shift+F12 stops.',
    accent: '#f472b6',
  },
];

interface BoardCard {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  color: string;
}

export function GestureControlModule() {
  const cameraState = useFloraStore((s) => s.cameraState);
  const gestureControlArmed = useFloraStore((s) => s.gestureControlArmed);
  const setGestureControlArmed = useFloraStore((s) => s.setGestureControlArmed);
  const activeSlideIndex = useFloraStore((s) => s.activeSlideIndex);
  const nextSlide = useFloraStore((s) => s.nextSlide);
  const prevSlide = useFloraStore((s) => s.prevSlide);
  const lastTemporal = useFloraStore((s) => s.metrics.lastTemporalGesture);

  const meta = getCameraUiMeta(cameraState);
  const smootherRef = useRef(new OneEuro2D(1.5, 0.35, 1.0));
  const [cursor, setCursor] = useState({ x: 50, y: 50, pinching: false });
  const [cards, setCards] = useState<BoardCard[]>([
    { id: 'pipe-mp', label: 'MediaPipe Tasks', sub: '384–768px infer', x: 20, y: 36, color: '#22d3ee' },
    { id: 'pipe-oe', label: 'One Euro Filter', sub: '-83.6% jitter', x: 50, y: 62, color: '#8b5cf6' },
    { id: 'pipe-fsm', label: 'Gesture FSM', sub: 'Enter/Hold/Exit', x: 78, y: 36, color: '#10b981' },
  ]);
  const [grabbedId, setGrabbedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const wasPinchingRef = useRef(false);
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const grabbedRef = useRef<string | null>(null);
  grabbedRef.current = grabbedId;

  // High-frequency bus listener decoupled from React parent re-renders
  useEffect(() => {
    if (!meta.isLive || !gestureControlArmed) return;
    return perceptionBus.subscribe((frame) => {
      if (frame.isTrackingLost || !frame.hands.length) {
        if (wasPinchingRef.current) {
          wasPinchingRef.current = false;
          setGrabbedId(null);
        }
        setCursor((c) => (c.pinching ? { ...c, pinching: false } : c));
        return;
      }
      const h = frame.hands[0];
      if (h.landmarks.length < 21) return;
      const tip = h.landmarks[8];
      const smooth = smootherRef.current.filter(tip.x, tip.y, frame.timestampMs || performance.now());
      const cx = Math.max(6, Math.min(94, smooth.x * 100));
      const cy = Math.max(10, Math.min(90, smooth.y * 100));
      const ratio = computePinchRatio(h.landmarks);
      const nowPinch = wasPinchingRef.current ? ratio < PINCH_UP_RATIO : ratio < PINCH_DOWN_RATIO;

      if (nowPinch && !wasPinchingRef.current) {
        const hit = cardsRef.current.find((it) => Math.hypot(it.x - cx, it.y - cy) < 15);
        setGrabbedId(hit?.id ?? null);
        setSelectedId(hit?.id ?? null);
      } else if (!nowPinch && wasPinchingRef.current) {
        setGrabbedId(null);
      } else if (nowPinch && grabbedRef.current) {
        const gid = grabbedRef.current;
        setCards((prev) => prev.map((it) => (it.id === gid ? { ...it, x: cx, y: cy } : it)));
      }
      wasPinchingRef.current = nowPinch;
      setCursor({ x: cx, y: cy, pinching: nowPinch });
    });
  }, [meta.isLive, gestureControlArmed]);

  const slide = SLIDES[activeSlideIndex % SLIDE_COUNT];
  const selectedCard = cards.find((c) => c.id === selectedId);

  return (
    <div className="fv-module-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        {/* Live Touchless Presentation Deck */}
        <section className="fv-panel" style={{ padding: 18, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="fv-badge fv-badge-violet">Presentation Control • {activeSlideIndex + 1} / {SLIDE_COUNT}</span>
              <button
                type="button"
                aria-pressed={gestureControlArmed}
                className={`fv-btn ${gestureControlArmed ? 'fv-btn-emerald' : 'fv-btn-outline'}`}
                style={{ minBlockSize: 30, fontSize: '0.78rem' }}
                onClick={() => setGestureControlArmed(!gestureControlArmed)}
              >
                <Sliders size={12} /> {gestureControlArmed ? 'Swipe Control ON (Click to Stop)' : 'Enable Touchless Control'}
              </button>
            </div>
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

          <div
            className="fv-panel-alt"
            style={{
              padding: '22px 24px',
              minHeight: 146,
              display: 'grid',
              alignContent: 'center',
              gap: 8,
              borderColor: `${slide.accent}55`,
            }}
          >
            <span className="fv-mono" style={{ fontSize: '0.72rem', color: slide.accent, fontWeight: 700 }}>{slide.kicker}</span>
            <h2 style={{ fontSize: '1.35rem' }}>{slide.title}</h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--fv-text-secondary)', maxWidth: 740 }}>{slide.body}</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
            <span><strong>Swipe Right →</strong> Next Slide • <strong>Swipe Left ←</strong> Prev Slide • <strong>Pinch</strong> Grab pipeline cards</span>
            <span className="fv-mono">Progress: {Math.round(((activeSlideIndex + 1) / SLIDE_COUNT) * 100)}%</span>
          </div>
        </section>

        {/* Spatial Architecture Arrangement Workspace */}
        <section className="fv-panel" style={{ padding: 16, display: 'grid', gap: 10, flex: 1 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ fontSize: '0.98rem', display: 'flex', alignItems: 'center', gap: 7 }}>
              <Hand size={16} color="#22d3ee" /> Spatial Pipeline Arrangement (Pinch &amp; Drag)
            </h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <span className={`fv-badge ${cursor.pinching ? 'fv-badge-live' : ''}`}>
                {cursor.pinching ? 'PINCH ACTIVE' : 'OPEN'}
              </span>
              <span className="fv-badge fv-mono">
                x:{Math.round(cursor.x)}% y:{Math.round(cursor.y)}%
              </span>
              {selectedCard && <span className="fv-badge fv-badge-cyan">Selected: {selectedCard.label}</span>}
            </div>
          </div>

          <div
            aria-label="Touchless spatial pipeline manipulation workspace"
            style={{
              position: 'relative',
              minHeight: 240,
              borderRadius: 10,
              background: 'radial-gradient(circle at 50% 45%, #111b33 0%, #070b15 100%)',
              border: '1px solid var(--fv-border-strong)',
              overflow: 'hidden',
            }}
            onPointerMove={(e) => {
              if (meta.isLive && gestureControlArmed) return;
              const r = e.currentTarget.getBoundingClientRect();
              const x = Math.max(8, Math.min(92, ((e.clientX - r.left) / r.width) * 100));
              const y = Math.max(12, Math.min(88, ((e.clientY - r.top) / r.height) * 100));
              setCursor((c) => ({ ...c, x, y }));
              if (grabbedId) {
                setCards((prev) => prev.map((it) => (it.id === grabbedId ? { ...it, x, y } : it)));
              }
            }}
            onPointerUp={() => setGrabbedId(null)}
            onPointerLeave={() => setGrabbedId(null)}
          >
            {/* Live SVG flow connectors between pipeline cards */}
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
              <line x1={cards[0].x} y1={cards[0].y} x2={cards[1].x} y2={cards[1].y} stroke="rgba(139,92,246,0.45)" strokeWidth="0.6" strokeDasharray="2 2" />
              <line x1={cards[1].x} y1={cards[1].y} x2={cards[2].x} y2={cards[2].y} stroke="rgba(34,211,238,0.45)" strokeWidth="0.6" strokeDasharray="2 2" />
            </svg>

            {cards.map((it) => (
              <button
                key={it.id}
                type="button"
                onPointerDown={() => {
                  setGrabbedId(it.id);
                  setSelectedId(it.id);
                }}
                style={{
                  position: 'absolute',
                  left: `${it.x}%`,
                  top: `${it.y}%`,
                  transform: 'translate(-50%, -50%)',
                  padding: '11px 16px',
                  borderRadius: 10,
                  border: `1.5px solid ${it.color}`,
                  background: grabbedId === it.id ? `${it.color}33` : 'rgba(15, 23, 42, 0.94)',
                  color: '#f1f5f9',
                  cursor: 'grab',
                  textAlign: 'left',
                  minWidth: 140,
                  boxShadow: grabbedId === it.id ? `0 0 24px ${it.color}55` : '0 8px 22px rgba(0,0,0,0.4)',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>{it.label}</div>
                <div className="fv-mono" style={{ fontSize: '0.68rem', color: it.color }}>{it.sub}</div>
              </button>
            ))}

            {/* One Euro Smoothed Virtual Reticle */}
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: `${cursor.x}%`,
                top: `${cursor.y}%`,
                width: cursor.pinching ? 18 : 26,
                height: cursor.pinching ? 18 : 26,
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

      {/* Right Rail: Native Desktop Virtual Mouse Boundary */}
      <aside className="fv-right-rail">
        <section className="fv-panel" style={{ padding: 14, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Monitor size={16} color="#c4b5fd" />
            <h3 style={{ fontSize: '0.92rem' }}>Native Desktop Virtual Mouse</h3>
          </div>
          <span className="fv-badge fv-badge-violet" style={{ justifySelf: 'start' }}>Desktop-Exclusive (Windows)</span>
          <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-secondary)' }}>
            Web browsers sandbox OS cursor control for security. Real system pointer control runs exclusively inside <strong>FloraVision Studio</strong> (Python + PyAutoGUI).
          </p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.78rem', color: 'var(--fv-text-muted)', display: 'grid', gap: 4 }}>
            <li>Disarmed &amp; Dry-Run Preview by default</li>
            <li>Explicit 2-second arming countdown</li>
            <li><code>pyautogui.FAILSAFE = True</code> enforced</li>
            <li><code>Esc</code> &amp; <code>Ctrl+Shift+F12</code> emergency stops</li>
            <li>Releases held mouse buttons on tracking loss</li>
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
