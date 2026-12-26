import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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

const HeroHandScene = lazy(() =>
  import('./HeroHandScene').then((m) => ({ default: m.HeroHandScene })),
);

gsap.registerPlugin(ScrollTrigger);

/** Animated Air Canvas showcase (Chapter 3) — real neon/rainbow/floral curves. */
function AnimatedCanvasPreview({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    const draw = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        const t = paused ? 2.4 : now / 1000;
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#070b15';
        ctx.fillRect(0, 0, w, h);

        // Animated rainbow/neon sine ribbon (keeps rich sweep visible throughout loop)
        const prog = paused ? 0.92 : 0.64 + 0.36 * ((Math.sin(t * 0.9) + 1) / 2);
        const steps = 68;
        for (let i = 1; i < steps; i++) {
          const f0 = (i - 1) / steps;
          const f1 = i / steps;
          if (f1 > prog) break;
          const x0 = 40 + f0 * (w - 80);
          const y0 = h * 0.5 + Math.sin(f0 * Math.PI * 3 + t * 0.8) * (h * 0.26);
          const x1 = 40 + f1 * (w - 80);
          const y1 = h * 0.5 + Math.sin(f1 * Math.PI * 3 + t * 0.8) * (h * 0.26);
          ctx.save();
          const hue = (190 + f1 * 150) % 360;
          ctx.strokeStyle = `hsl(${hue}, 86%, 62%)`;
          ctx.shadowColor = ctx.strokeStyle;
          ctx.shadowBlur = 14;
          ctx.lineWidth = 5.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
          ctx.restore();
        }
        // Subtle floral stamps at uniform spacing along path
        for (let f = 0.08; f <= prog; f += 0.14) {
          const x = 40 + f * (w - 80);
          const y = h * 0.5 + Math.sin(f * Math.PI * 3 + t * 0.8) * (h * 0.26);
          ctx.fillStyle = '#f472b6';
          for (let p = 0; p < 6; p++) {
            const a = (p * Math.PI) / 3 + t * 0.4;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [paused]);

  return (
    <canvas
      ref={ref}
      width={680}
      height={240}
      aria-label="Animated Air Canvas brush demonstration"
      style={{ width: '100%', height: 'auto', borderRadius: 12, border: '1px solid var(--fv-border-strong)', display: 'block' }}
    />
  );
}

const MODULES: Array<{ id: StudioModuleId; icon: typeof Activity; title: string; desc: string }> = [
  { id: 'vision', icon: Activity, title: 'Vision Studio', desc: '384–768px downscaled inference, L/R IDs, 3D thumb consensus, p50/p95 latency & opt-in recorder.' },
  { id: 'control', icon: Hand, title: 'Gesture Control', desc: 'Swipe presentation deck, spatial card pinch-drag, live pointer telemetry & desktop Virtual Mouse docs.' },
  { id: 'creative', icon: Paintbrush, title: 'Creative Studio', desc: 'Air Canvas with DRAWING/HOVER/LOST banners, opacity slider, brush preview & PNG export.' },
  { id: 'ar', icon: Sparkles, title: 'AR Experiences', desc: 'Flower Fingers, EMA-smoothed Floral Crown, Butterflies, Companions & optional 3D Garden.' },
  { id: 'automation', icon: Workflow, title: 'Automation Lab', desc: 'Disarmed-by-default WHEN → DO workflows with release-gated events & JSON schema checks.' },
  { id: 'intelligence', icon: Cpu, title: 'Intelligence Lab', desc: 'Guided 8-step trainer comparing k-NN (k=3) vs Nearest-Centroid with negative evaluation.' },
];

export function LandingPage() {
  const setRoute = useFloraStore((s) => s.setRoute);
  const setActiveModule = useFloraStore((s) => s.setActiveModule);
  const motionPaused = useFloraStore((s) => s.motionPaused);
  const setMotionPaused = useFloraStore((s) => s.setMotionPaused);
  const [demoIdx, setDemoIdx] = useState(1);
  const [pipeStage, setPipeStage] = useState(0);
  const [isReducedMotion, setIsReducedMotion] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(mq.matches);
    const onChange = () => setIsReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.25,
      onUpdate: (self) => {
        scrollRef.current = self.progress;
      },
    });
    let ctx: gsap.Context | undefined;
    if (!isReducedMotion && !motionPaused) {
      ctx = gsap.context(() => {
        gsap.from('.fv-hero-enter', {
          y: 16,
          duration: 0.65,
          stagger: 0.06,
          ease: 'power2.out',
          clearProps: 'transform',
        });
      }, el);
    }
    return () => {
      st.kill();
      ctx?.revert();
    };
  }, [isReducedMotion, motionPaused]);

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
  const paused = motionPaused || isReducedMotion;

  // Progressive illumination across Chapter 6 architecture pipeline (stops when paused / reduced motion)
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setPipeStage((s) => (s + 1) % 7), 850);
    return () => window.clearInterval(id);
  }, [paused]);

  return (
    <div
      ref={rootRef}
      style={{ minHeight: '100vh', background: 'var(--fv-bg)', color: 'var(--fv-text)' }}
      onPointerMove={(e) => {
        pointerRef.current = {
          x: (e.clientX / window.innerWidth) * 2 - 1,
          y: (e.clientY / window.innerHeight) * 2 - 1,
        };
      }}
    >
      {/* Compact Frosted Header */}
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
          background: 'rgba(7, 12, 24, 0.82)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--fv-border)',
        }}
      >
        <a href="#hero" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, color: 'var(--fv-text)', textDecoration: 'none' }}>
          <img src="./icons/floravision-logo.svg" alt="FloraVision AI" width="26" height="26" />
          <span style={{ fontWeight: 700, fontSize: '1rem' }}>FloraVision AI</span>
        </a>
        <nav aria-label="Primary" style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          <a href="#chapter-1" className="fv-btn fv-btn-ghost">Pipeline</a>
          <a href="#chapter-3" className="fv-btn fv-btn-ghost">Create</a>
          <a href="#chapter-6" className="fv-btn fv-btn-ghost">Architecture</a>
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
        {/* HERO — The Awakening (Articulated 3D Landmark Hand + Fingertip Blossoms) */}
        <section
          id="hero"
          style={{
            position: 'relative',
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            padding: '88px clamp(18px, 4vw, 56px) 56px',
            overflow: 'hidden',
          }}
        >
          <Suspense fallback={null}>
            <HeroHandScene scrollRef={scrollRef} pointerRef={pointerRef} paused={paused} />
          </Suspense>
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(7,12,24,0.88) 0%, rgba(7,12,24,0.48) 44%, rgba(7,12,24,0) 72%)', pointerEvents: 'none' }} />

          <div style={{ position: 'relative', zIndex: 2, maxWidth: 590 }}>
            <span className="fv-kicker fv-hero-enter">FloraVision AI 5.2 • Release Candidate</span>
            <h1 className="fv-hero-enter" style={{ fontSize: 'clamp(2.4rem, 4.9vw, 3.9rem)', fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1.07, marginBottom: 18 }}>
              Control the digital world. Without touching it.
            </h1>
            <p className="fv-hero-enter" style={{ fontSize: 'clamp(1rem, 1.4vw, 1.14rem)', color: 'var(--fv-text-secondary)', marginBottom: 26, maxWidth: 520, lineHeight: 1.6 }}>
              Real-time computer vision, intelligent gesture recognition and creative interaction — processed directly on your device.
            </p>
            <div className="fv-hero-enter" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
              <button type="button" className="fv-btn fv-btn-cyan" style={{ minBlockSize: 42, padding: '0 22px', fontSize: '0.94rem' }} onClick={() => launch('vision')}>
                Launch Studio <ArrowRight size={16} />
              </button>
              <a href="#chapter-6" className="fv-btn fv-btn-outline" style={{ minBlockSize: 42, padding: '0 20px', fontSize: '0.92rem' }}>
                Explore Technology
              </a>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--fv-text-muted)', display: 'flex', alignItems: 'center', gap: 7 }}>
              <ShieldCheck size={14} color="#10b981" />
              On-device inference • Zero frame uploads • Camera requested only inside Studio
            </p>
          </div>
        </section>

        {/* CHAPTER 1 — Motion becomes intelligence */}
        <section id="chapter-1" className="fv-land-section" style={{ background: 'var(--fv-bg-elevated)' }}>
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 26, alignItems: 'center' }}>
            <div>
              <span className="fv-kicker">Chapter 01 • Motion Becomes Intelligence</span>
              <h2 style={{ fontSize: 'clamp(1.7rem, 2.8vw, 2.3rem)', marginBottom: 12 }}>
                From 21 raw landmarks to deterministic decisions.
              </h2>
              <p style={{ color: 'var(--fv-text-secondary)', marginBottom: 16 }}>
                Test any normalized fixture from <code>shared/test-fixtures/landmark-fixtures.json</code> directly against the exact classifier running inside Vision Studio.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {sharedFixtures.cases.map((c, idx) => (
                  <button
                    key={c.name}
                    type="button"
                    className={`fv-btn ${demoIdx === idx ? 'fv-btn-primary' : 'fv-btn-outline'}`}
                    style={{ minBlockSize: 30, fontSize: '0.78rem' }}
                    onClick={() => setDemoIdx(idx)}
                  >
                    {GESTURE_EMOJIS[c.expectedGesture as keyof typeof GESTURE_EMOJIS]} {c.expectedGesture} ({c.handedness})
                  </button>
                ))}
              </div>
            </div>
            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span className="fv-badge fv-badge-violet">SYNTHETIC FIXTURE</span>
                <span className="fv-mono" style={{ fontSize: '0.76rem', color: 'var(--fv-cyan)' }}>{activeFixture.name}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ fontSize: '2.3rem' }}>{GESTURE_EMOJIS[classified]}</span>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{classified}</div>
                  <div className="fv-mono" style={{ fontSize: '0.74rem', color: 'var(--fv-text-muted)' }}>
                    handedness={activeFixture.handedness} • 3D thumb angle consensus
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CHAPTER 2 — Control without touch (6 modules entry) */}
        <section id="chapter-2" className="fv-land-section">
          <div className="fv-land-inner">
            <span className="fv-kicker">Chapter 02 • Control Without Touch</span>
            <h2 style={{ fontSize: 'clamp(1.7rem, 2.8vw, 2.3rem)', marginBottom: 20 }}>
              Six focused engineering workspaces.
            </h2>
            <div className="fv-modules-grid">
              {MODULES.map(({ id, icon: Icon, title, desc }) => (
                <button key={id} type="button" onClick={() => launch(id)} className="fv-panel" style={{ padding: 18, textAlign: 'left', cursor: 'pointer', display: 'grid', gap: 7, alignContent: 'start' }}>
                  <Icon size={20} color="#22d3ee" />
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--fv-text)' }}>{title}</div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-muted)' }}>{desc}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* CHAPTER 3 — Create without limits (Animated Air Canvas preview) */}
        <section id="chapter-3" className="fv-land-section" style={{ background: 'var(--fv-bg-elevated)' }}>
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 24, alignItems: 'center' }}>
            <div>
              <span className="fv-kicker">Chapter 03 • Create Without Limits</span>
              <h2 style={{ fontSize: 'clamp(1.7rem, 2.8vw, 2.3rem)', marginBottom: 12 }}>
                Neon trails, rainbow ribbons &amp; arc-length floral strokes.
              </h2>
              <p style={{ color: 'var(--fv-text-secondary)', marginBottom: 18 }}>
                Unambiguous Index-only drawing check with 2-frame debounce, adjustable webcam opacity, live state banners (<code>DRAWING</code> / <code>HOVERING</code> / <code>TRACKING LOST</code>), undo/redo, and transparent PNG export.
              </p>
              <button type="button" className="fv-btn fv-btn-primary" onClick={() => launch('creative')}>
                Open Creative Studio <ArrowRight size={15} />
              </button>
            </div>
            <AnimatedCanvasPreview paused={paused} />
          </div>
        </section>

        {/* CHAPTER 4 & 5 — Nature meets tech + Adaptive Intelligence */}
        <section className="fv-land-section">
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18 }}>
            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
              <span className="fv-kicker" style={{ marginBottom: 0 }}>Chapter 04 • Technology Meets Nature</span>
              <h3 style={{ fontSize: '1.25rem' }}>Creative AR Applications</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--fv-text-secondary)' }}>
                Flower Fingers, EMA-smoothed tilt-aligned Floral Crown, particle butterflies, optional companions (Bloom, Sprout, Lumi, Nimbus), and an optional 3D Garden demo powered by the same gesture engine.
              </p>
              <button type="button" className="fv-btn fv-btn-outline" style={{ justifySelf: 'start' }} onClick={() => launch('ar')}>
                Explore AR Experiences
              </button>
            </div>
            <div className="fv-panel" style={{ padding: 20, display: 'grid', gap: 10 }}>
              <span className="fv-kicker" style={{ marginBottom: 0 }}>Chapter 05 • Intelligence That Adapts</span>
              <h3 style={{ fontSize: '1.25rem' }}>Guided 8-Step Static Pose Training</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--fv-text-secondary)' }}>
                Collect ≥ 10 varied positives plus competing negative samples. Compare transparent <strong>k-NN (k=3)</strong> vs <strong>Nearest-Centroid</strong> with temporal hold-out evaluation and strict unknown rejection — zero fabricated real-world accuracy.
              </p>
              <button type="button" className="fv-btn fv-btn-outline" style={{ justifySelf: 'start' }} onClick={() => launch('intelligence')}>
                Open Intelligence Lab
              </button>
            </div>
          </div>
        </section>

        {/* CHAPTER 6 — Under the hood */}
        <section id="chapter-6" className="fv-land-section" style={{ background: 'var(--fv-bg-elevated)' }}>
          <div className="fv-land-inner">
            <span className="fv-kicker">Chapter 06 • Under the Hood</span>
            <h2 style={{ fontSize: 'clamp(1.6rem, 2.6vw, 2.2rem)', marginBottom: 18 }}>
              Decoupled capture, downscaled inference &amp; zero-render overlays.
            </h2>
            <svg aria-hidden="true" viewBox="0 0 700 26" style={{ width: '100%', height: 26, display: 'block', marginBottom: 6 }}>
              <line x1="36" y1="13" x2="664" y2="13" stroke="rgba(148,163,184,0.22)" strokeWidth="2" />
              <line
                x1="36"
                y1="13"
                x2="664"
                y2="13"
                stroke="#22d3ee"
                strokeWidth="2.4"
                className={`fv-pipeline-connector ${paused ? '' : 'animated'}`}
              />
              {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                <circle
                  key={idx}
                  cx={50 + idx * 100}
                  cy="13"
                  r={pipeStage === idx ? 6.5 : 4}
                  fill={pipeStage === idx ? '#22d3ee' : '#334155'}
                  stroke={pipeStage === idx ? '#ecfeff' : '#475569'}
                  strokeWidth="1.5"
                />
              ))}
            </svg>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
              {[
                ['1. Camera', 'rVFC real frame-drop counting'],
                ['2. Downscale', '384 / 512 / 768px infer canvas'],
                ['3. Mirror + L/R', 'Exact selfie handedness flip'],
                ['4. One Euro', 'Adaptive jitter suppression'],
                ['5. 3D Thumb', 'Angle + abduction consensus'],
                ['6. Event FSM', 'TTL expiry + release gating'],
                ['7. Bus → UI', 'Ref canvas @ 60Hz, UI @ 5Hz'],
              ].map(([step, note], idx) => (
                <div
                  key={step}
                  className="fv-panel"
                  style={{
                    padding: 12,
                    borderColor: pipeStage === idx ? 'var(--fv-cyan)' : 'var(--fv-border)',
                    boxShadow: pipeStage === idx ? '0 0 18px rgba(34,211,238,0.22)' : 'none',
                    transition: 'border-color 240ms ease, box-shadow 240ms ease',
                  }}
                >
                  <div className="fv-mono" style={{ fontSize: '0.72rem', color: pipeStage === idx ? '#ecfeff' : 'var(--fv-cyan)', fontWeight: 700, marginBottom: 3 }}>{step}</div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--fv-text-secondary)' }}>{note}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CHAPTER 7 & 8 — Privacy, Availability & Closing CTA */}
        <section className="fv-land-section">
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, marginBottom: 36 }}>
            <div className="fv-panel" style={{ padding: 18, display: 'grid', gap: 6 }}>
              <Lock size={18} color="#10b981" />
              <h3 style={{ fontSize: '1.05rem' }}>100% Local &amp; Private</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-secondary)' }}>No cloud APIs, no logins, no background telemetry, and coordinate-only opt-in recordings.</p>
            </div>
            <div className="fv-panel" style={{ padding: 18, display: 'grid', gap: 6 }}>
              <Laptop size={18} color="#c4b5fd" />
              <h3 style={{ fontSize: '1.05rem' }}>Cross-Platform Editions</h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--fv-text-secondary)' }}>Web Studio (React + WASM + Three.js) &amp; Windows Desktop Studio (Python + PySide6 + Safe Virtual Mouse).</p>
            </div>
          </div>

          <div className="fv-panel" style={{ padding: '32px 24px', textAlign: 'center', background: 'linear-gradient(135deg, rgba(139,92,246,0.16), rgba(34,211,238,0.08))' }}>
            <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', marginBottom: 10 }}>Ready to try FloraVision AI 5.2?</h2>
            <p style={{ color: 'var(--fv-text-secondary)', marginBottom: 18 }}>
              Explore immediately with zero webcam access, or enable your camera inside Studio.
            </p>
            <button type="button" className="fv-btn fv-btn-cyan" style={{ minBlockSize: 44, padding: '0 26px', fontSize: '0.96rem' }} onClick={() => launch('vision')}>
              Launch Studio <ArrowRight size={17} />
            </button>
          </div>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid var(--fv-border)', padding: '20px clamp(18px, 4vw, 56px)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.78rem', color: 'var(--fv-text-muted)' }}>
        <span>FloraVision AI 5.2 • Release Candidate</span>
        <span>All 3D hero loops dispose automatically when entering Studio</span>
      </footer>
    </div>
  );
}
