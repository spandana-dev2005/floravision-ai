import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  Hand,
  Laptop,
  Lock,
  Paintbrush,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import sharedFixtures from '@shared/test-fixtures/landmark-fixtures.json';
import { useFloraStore, type StudioModuleId } from '../app/store';
import { classifyGesture, GESTURE_EMOJIS, type Handedness, type LandmarkPoint } from '../gestures/types';

const BONES: Array<[number, number]> = [
  [0, 1], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17],
  [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8],
  [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16],
  [17, 18], [18, 19], [19, 20],
];
const TIPS = new Set([4, 8, 12, 16, 20]);

/** Lightweight, WebGL-free animated 21-landmark hand constellation hero visual. */
function HandConstellationCanvas({
  fixtureIdx,
  paused,
}: {
  fixtureIdx: number;
  paused: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const idxRef = useRef(fixtureIdx);
  idxRef.current = fixtureIdx;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const particles = Array.from({ length: 42 }).map((_, i) => ({
      a: i * 1.618 * Math.PI,
      r: 0.16 + (i % 7) * 0.055,
      s: 0.18 + (i % 5) * 0.05,
      col: i % 3 === 0 ? '#22d3ee' : i % 3 === 1 ? '#8b5cf6' : '#c4b5fd',
    }));

    const draw = (nowMs: number) => {
      if (canvas.width < 16 || canvas.height < 16) resize();
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const t = paused ? 0 : nowMs / 1000;
        ctx.clearRect(0, 0, w, h);

        // Soft midnight radial aura positioned right-of-center behind hand constellation
        const cx = w * 0.72 + pointerRef.current.x * 18 * dpr;
        const cy = h * 0.52 + pointerRef.current.y * 14 * dpr;
        const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(w, h) * 0.52);
        bgGrad.addColorStop(0, 'rgba(139, 92, 246, 0.24)');
        bgGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.08)');
        bgGrad.addColorStop(1, 'rgba(7, 12, 24, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Flowing vector particles & subtle floral arcs
        for (const p of particles) {
          const ang = p.a + t * p.s;
          const rad = p.r * Math.min(w, h) * 0.72;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang * 0.9) * rad * 0.85;
          ctx.fillStyle = p.col;
          ctx.globalAlpha = 0.35 + Math.sin(t * 2 + p.a) * 0.22;
          ctx.beginPath();
          ctx.arc(px, py, 2.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Subtle animated 21-point hand skeleton from shared fixtures
        const fixture = sharedFixtures.cases[idxRef.current] ?? sharedFixtures.cases[1];
        const lms = fixture.landmarks as LandmarkPoint[];
        const scale = Math.min(w, h) * 0.62;
        const ox = cx - scale * 0.5;
        const oy = cy - scale * 0.52 + Math.sin(t * 1.1) * 7 * dpr;

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.72)';
        ctx.lineWidth = 2.4 * dpr;
        ctx.lineCap = 'round';
        for (const [a, b] of BONES) {
          ctx.beginPath();
          ctx.moveTo(ox + lms[a].x * scale, oy + lms[a].y * scale);
          ctx.lineTo(ox + lms[b].x * scale, oy + lms[b].y * scale);
          ctx.stroke();
        }

        // Glow fingertips with delicate floral ring motif
        lms.forEach((p, idx) => {
          const px = ox + p.x * scale;
          const py = oy + p.y * scale;
          if (TIPS.has(idx)) {
            const g = ctx.createRadialGradient(px, py, 2, px, py, 20 * dpr);
            g.addColorStop(0, 'rgba(34, 211, 238, 0.75)');
            g.addColorStop(1, 'rgba(34, 211, 238, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, 20 * dpr, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(px, py, 5 * dpr, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(px, py, 3 * dpr, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }
      raf = requestAnimationFrame(draw);
    };

    const onMove = (e: PointerEvent) => {
      pointerRef.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    draw(performance.now());
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('pointermove', onMove);
    };
  }, [paused]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    />
  );
}

const MODULES: Array<{ id: StudioModuleId; icon: typeof Activity; title: string; desc: string }> = [
  { id: 'vision', icon: Activity, title: 'Vision Studio', desc: 'Mirrored 21-point hand tracking, handedness-corrected L/R IDs, 0–10 fingers, face detection, One Euro jitter readout, calibration & opt-in recorder.' },
  { id: 'control', icon: Hand, title: 'Gesture Control', desc: 'Touchless pointer sandbox, pinch drag/release, Swipe Left/Right slide deck navigation, plus desktop-exclusive Virtual Mouse safety docs.' },
  { id: 'creative', icon: Paintbrush, title: 'Creative Studio', desc: 'Full-viewport Air Canvas with Classic, Neon, Floral, Particle & Rainbow brushes, arc-length spacing, 2-frame debounce, undo/redo & PNG export.' },
  { id: 'ar', icon: Sparkles, title: 'AR Experiences', desc: 'Creative applications of the gesture engine: Flower Fingers, tilt-aligned Floral Crown, Butterflies, Companions & optional 3D Garden.' },
  { id: 'automation', icon: Workflow, title: 'Automation Lab', desc: 'Disarmed-by-default WHEN → DO rule engine supporting static poses, Pinch, temporal Swipes, conflict checks & JSON schema validation.' },
  { id: 'intelligence', icon: Cpu, title: 'Intelligence Lab', desc: 'Personalized static pose learning comparing k-NN (k=3) vs Nearest-Centroid with negative evaluation, unknown rejection & sequence replay.' },
];

export function LandingPage() {
  const setRoute = useFloraStore((s) => s.setRoute);
  const setActiveModule = useFloraStore((s) => s.setActiveModule);
  const motionPaused = useFloraStore((s) => s.motionPaused);
  const setMotionPaused = useFloraStore((s) => s.setMotionPaused);
  const [demoIdx, setDemoIdx] = useState(1); // Open Palm
  const [isReducedMotion, setIsReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(mq.matches);
    const onChange = () => setIsReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const launch = (mod: StudioModuleId = 'vision') => {
    setActiveModule(mod);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const activeFixture = sharedFixtures.cases[demoIdx];
  const classified = classifyGesture(
    activeFixture.landmarks as LandmarkPoint[],
    activeFixture.handedness as Handedness,
  );

  return (
    <div style={{ minHeight: '100vh', background: 'var(--fv-bg)', color: 'var(--fv-text)' }}>
      {/* Compact Header */}
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 40,
          height: 58,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 clamp(16px, 4vw, 48px)',
          background: 'rgba(7, 12, 24, 0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--fv-border)',
        }}
      >
        <a href="#hero" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, color: 'var(--fv-text)', textDecoration: 'none' }}>
          <img src="./icons/floravision-logo.svg" alt="FloraVision AI" width="26" height="26" />
          <span style={{ fontWeight: 700, fontSize: '1.02rem' }}>FloraVision AI</span>
        </a>
        <nav aria-label="Primary" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <a href="#demo" className="fv-btn fv-btn-ghost">Demo</a>
          <a href="#capabilities" className="fv-btn fv-btn-ghost">Modules</a>
          <a href="#architecture" className="fv-btn fv-btn-ghost">Architecture</a>
          <button
            type="button"
            className="fv-btn fv-btn-outline"
            style={{ minBlockSize: 32, padding: '0 9px' }}
            aria-label={motionPaused ? 'Play motion' : 'Pause motion'}
            onClick={() => setMotionPaused(!motionPaused)}
          >
            {motionPaused ? <Play size={13} /> : <Pause size={13} />}
          </button>
          <button type="button" className="fv-btn fv-btn-primary" style={{ minBlockSize: 34 }} onClick={() => launch('vision')}>
            Launch Studio
          </button>
        </nav>
      </header>

      <main id="main-content">
        {/* 1. HERO */}
        <section
          id="hero"
          style={{
            position: 'relative',
            minHeight: '92vh',
            display: 'flex',
            alignItems: 'center',
            padding: '88px clamp(18px, 4vw, 56px) 56px',
            overflow: 'hidden',
          }}
        >
          <HandConstellationCanvas fixtureIdx={demoIdx} paused={motionPaused || isReducedMotion} />
          <div style={{ position: 'relative', zIndex: 2, maxWidth: 640 }}>
            <span className="fv-kicker">Intelligent Touchless Interaction Platform</span>
            <h1 style={{ fontSize: 'clamp(2.5rem, 5.4vw, 4.25rem)', fontWeight: 800, marginBottom: 18 }}>
              Control the digital world. Without touching it.
            </h1>
            <p style={{ fontSize: 'clamp(1rem, 1.5vw, 1.15rem)', color: 'var(--fv-text-secondary)', marginBottom: 28, maxWidth: 560, lineHeight: 1.6 }}>
              Real-time computer vision, intelligent gesture recognition and creative interaction — processed directly on your device with zero cloud uploads.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 22 }}>
              <button type="button" className="fv-btn fv-btn-cyan" style={{ minBlockSize: 42, padding: '0 22px', fontSize: '0.94rem' }} onClick={() => launch('vision')}>
                Launch Studio <ArrowRight size={16} />
              </button>
              <a href="#architecture" className="fv-btn fv-btn-outline" style={{ minBlockSize: 42, padding: '0 20px', fontSize: '0.92rem' }}>
                Explore Technology
              </a>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-muted)', display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={15} color="#10b981" />
              On-device MediaPipe Tasks inference • No login • Camera requested only inside Studio
            </p>
          </div>
        </section>

        {/* 2. INTERACTIVE GESTURE DEMONSTRATION (Deterministic Fixture Playback) */}
        <section id="demo" className="fv-land-section" style={{ background: 'var(--fv-bg-elevated)' }}>
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 28, alignItems: 'center' }}>
            <div>
              <span className="fv-kicker">Interactive Demo • Shared Fixture Contract</span>
              <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.35rem)', marginBottom: 12 }}>
                Deterministic gesture classification — live in your browser.
              </h2>
              <p style={{ color: 'var(--fv-text-secondary)', marginBottom: 18 }}>
                Click any normalized 21-point landmark fixture from <code>shared/test-fixtures/landmark-fixtures.json</code> to run the exact classifier shared semantically with Python Studio.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {sharedFixtures.cases.map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`fv-btn ${demoIdx === idx ? 'fv-btn-primary' : 'fv-btn-outline'}`}
                    style={{ minBlockSize: 32, fontSize: '0.8rem' }}
                    onClick={() => setDemoIdx(idx)}
                  >
                    {GESTURE_EMOJIS[c.expectedGesture as keyof typeof GESTURE_EMOJIS]} {c.expectedGesture} ({c.handedness})
                  </button>
                ))}
              </div>
            </div>

            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="fv-badge fv-badge-violet">SYNTHETIC FIXTURE</span>
                <span className="fv-mono" style={{ fontSize: '0.78rem', color: 'var(--fv-cyan)' }}>{activeFixture.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <span style={{ fontSize: '2.2rem' }}>{GESTURE_EMOJIS[classified]}</span>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{classified}</div>
                  <div className="fv-mono" style={{ fontSize: '0.76rem', color: 'var(--fv-text-muted)' }}>
                    handedness={activeFixture.handedness} • landmarks=21 • expected={activeFixture.expectedGesture}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. CORE PRODUCT CAPABILITIES (6 Modules) */}
        <section id="capabilities" className="fv-land-section">
          <div className="fv-land-inner">
            <span className="fv-kicker">Six Coherent Modules</span>
            <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.35rem)', marginBottom: 24 }}>
              Built as an interaction platform, not a gimmick.
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
              {MODULES.map(({ id, icon: Icon, title, desc }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => launch(id)}
                  className="fv-panel"
                  style={{ padding: 20, textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 8, alignContent: 'start' }}
                >
                  <Icon size={22} color="#22d3ee" />
                  <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--fv-text)' }}>{title}</div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--fv-text-muted)', lineHeight: 1.5 }}>{desc}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 4. ENGINEERING ARCHITECTURE */}
        <section id="architecture" className="fv-land-section" style={{ background: 'var(--fv-bg-elevated)' }}>
          <div className="fv-land-inner">
            <span className="fv-kicker">Signal Processing Pipeline</span>
            <h2 style={{ fontSize: 'clamp(1.7rem, 3vw, 2.35rem)', marginBottom: 20 }}>
              Every stage engineered for real webcam behavior.
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8, marginBottom: 20 }}>
              {[
                ['1. Camera', 'Mirrored selfie frame + explicit dims'],
                ['2. Handedness Fix', 'Swap L↔R on un-mirrored video'],
                ['3. One Euro Filter', 'Adaptive jitter suppression'],
                ['4. Calibration', 'Optional palm-scale thresholds'],
                ['5. Temporal FSM', 'Swipes + enter/hold/exit hysteresis'],
                ['6. Safe Dispatch', 'Release-gated, allowlisted actions'],
              ].map(([step, note]) => (
                <div key={step} className="fv-panel" style={{ padding: 12 }}>
                  <div className="fv-mono" style={{ fontSize: '0.74rem', color: 'var(--fv-cyan)', fontWeight: 700, marginBottom: 4 }}>{step}</div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--fv-text-secondary)' }}>{note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. PRIVACY, EDITIONS & GITHUB */}
        <section className="fv-land-section">
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 8 }}>
              <Lock size={20} color="#10b981" />
              <h3 style={{ fontSize: '1.08rem' }}>Privacy-First On-Device</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--fv-text-secondary)' }}>
                Zero frame uploads, zero accounts, zero tracking scripts. Opt-in landmark recordings store normalized coordinates only — never raw webcam video.
              </p>
            </div>
            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 8 }}>
              <Laptop size={20} color="#c4b5fd" />
              <h3 style={{ fontSize: '1.08rem' }}>Desktop + Web Editions</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--fv-text-secondary)' }}>
                <strong>Web Studio:</strong> React 19 + TypeScript + MediaPipe WASM + Three.js.<br />
                <strong>Desktop Studio (Windows):</strong> Python + PySide6 + OpenCV + Safe Virtual Mouse (<code>.\launch_flora.bat</code>).
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid var(--fv-border)', padding: '24px clamp(18px, 4vw, 56px)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, fontSize: '0.8rem', color: 'var(--fv-text-muted)' }}>
        <span>FloraVision AI 5.0 • Intelligent Touchless Interaction Platform</span>
        <span>Cross-language contracts • Local inference • Open-source license pending owner decision</span>
      </footer>
    </div>
  );
}
