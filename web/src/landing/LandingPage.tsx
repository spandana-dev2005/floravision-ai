import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Cpu,
  Github,
  Hand,
  Laptop,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useFloraStore } from '../app/store';
import { COMPANIONS, type CharacterAnimState, type CompanionId } from '../characters/stateMachine';
import { BotanicalStaticFallback } from '../components/WebGLErrorBoundary';

const LandingScene = lazy(() =>
  import('./LandingScene').then((m) => ({ default: m.LandingScene })),
);

gsap.registerPlugin(ScrollTrigger);

const DEMO_GESTURES = [
  { id: 'open_palm', emoji: '✋', label: 'Open Palm', result: 'Plants a glowing seed inside the Gesture Garden', color: '#1e5d46' },
  { id: 'pinch', emoji: '🤏', label: 'Pinch', result: 'Selects, lifts, moves & places virtual flowers or companions', color: '#5b21b6' },
  { id: 'peace_sign', emoji: '✌️', label: 'Peace Sign', result: 'Releases luminous butterfly swirls across the canopy', color: '#c9922c' },
  { id: 'one_finger', emoji: '👆', label: 'One Finger', result: 'Grows selected bloom or paints smooth strokes on Air Canvas', color: '#e06d5b' },
];

export function LandingPage() {
  const setRoute = useFloraStore((s) => s.setRoute);
  const setStudioTab = useFloraStore((s) => s.setStudioTab);
  const motionPaused = useFloraStore((s) => s.motionPaused);
  const setMotionPaused = useFloraStore((s) => s.setMotionPaused);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);

  const containerRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [previewState, setPreviewState] = useState<CharacterAnimState>('idle');
  const [activeDemoGesture, setActiveDemoGesture] = useState(DEMO_GESTURES[0]);
  const [isReducedMotion, setIsReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setIsReducedMotion(mq.matches);
    const onChange = () => setIsReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const trigger = ScrollTrigger.create({
      trigger: root,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35,
      onUpdate: (self) => {
        scrollProgressRef.current = self.progress;
      },
    });

    let ctx: gsap.Context | undefined;
    if (!isReducedMotion && !motionPaused) {
      ctx = gsap.context(() => {
        gsap.from('.fv-hero-reveal', {
          y: 26,
          opacity: 0,
          duration: 0.85,
          stagger: 0.1,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        root.querySelectorAll('.fv-scroll-card').forEach((el) => {
          gsap.from(el, {
            y: 30,
            opacity: 0,
            duration: 0.7,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          });
        });
      }, root);
    }

    return () => {
      trigger.kill();
      ctx?.revert();
    };
  }, [isReducedMotion, motionPaused]);

  const enterStudio = (tab: 'garden' | 'playground' | 'composer' | 'canvas' | 'developer' = 'garden') => {
    setStudioTab(tab);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div
      ref={containerRef}
      className={motionPaused ? 'fv-motion-paused' : ''}
      style={{ position: 'relative', minHeight: '100vh' }}
      onPointerMove={(e) => {
        pointerRef.current = {
          x: (e.clientX / window.innerWidth) * 2 - 1,
          y: (e.clientY / window.innerHeight) * 2 - 1,
        };
      }}
    >
      {/* Persistent 3D Botanical Canvas Backdrop */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          opacity: 0.92,
        }}
      >
        <Suspense fallback={<BotanicalStaticFallback />}>
          <LandingScene
            scrollProgressRef={scrollProgressRef}
            pointerRef={pointerRef}
            paused={motionPaused || isReducedMotion}
            previewCompanionState={previewState}
          />
        </Suspense>
      </div>

      {/* Top Editorial Navigation */}
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: '14px clamp(18px, 4vw, 48px)',
          background: 'rgba(252, 251, 247, 0.8)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid var(--fv-border)',
        }}
      >
        <a
          href="#awakening"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'var(--fv-ink)' }}
        >
          <img src="./icons/floravision-logo.svg" alt="FloraVision AI logo" width="32" height="32" />
          <span className="font-display" style={{ fontSize: '1.15rem', fontWeight: 700 }}>
            FloraVision AI
          </span>
          <span className="fv-pill fv-pill-violet" style={{ display: 'none' }} aria-hidden="true">3.0</span>
        </a>

        <nav aria-label="Primary" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <a href="#companions" className="fv-btn fv-btn-ghost">Companions</a>
          <a href="#technology" className="fv-btn fv-btn-ghost">Technology</a>
          <a href="#desktop" className="fv-btn fv-btn-ghost">Desktop</a>
          <button
            type="button"
            className="fv-btn fv-btn-outline"
            onClick={() => setMotionPaused(!motionPaused)}
            aria-label={motionPaused ? 'Play ambient motion' : 'Pause ambient motion'}
          >
            {motionPaused ? <Play size={15} /> : <Pause size={15} />}
            <span>{motionPaused ? 'Play' : 'Pause'}</span>
          </button>
          <button type="button" className="fv-btn fv-btn-primary" onClick={() => enterStudio('garden')}>
            Enter Studio
          </button>
        </nav>
      </header>

      <main id="main-content">
        {/* SECTION 1 — The Awakening */}
        <section id="awakening" className="fv-section" style={{ minHeight: '100vh', paddingTop: 112 }}>
          <div className="fv-section-inner">
            <div
              style={{
                maxWidth: 640,
                background: 'rgba(252, 251, 247, 0.78)',
                backdropFilter: 'blur(10px)',
                padding: 'clamp(28px, 4vw, 44px)',
                borderRadius: 28,
                border: '1px solid var(--fv-border)',
                boxShadow: 'var(--fv-shadow-float)',
              }}
            >
              <span className="fv-kicker fv-hero-reveal">FloraVision AI 3.0 • Beyond Touch</span>
              <h1
                tabIndex={-1}
                className="fv-hero-reveal"
                style={{ fontSize: 'clamp(2.4rem, 5.2vw, 4.1rem)', fontWeight: 700, marginBottom: 18, color: 'var(--fv-ink)' }}
              >
                The world is at your fingertips.
              </h1>
              <p
                className="fv-hero-reveal"
                style={{ fontSize: 'clamp(1.02rem, 1.8vw, 1.2rem)', color: 'var(--fv-ink-soft)', marginBottom: 28 }}
              >
                An interactive universe powered by your hands, imagination and artificial intelligence — running privately right in your browser or on your Windows desktop.
              </p>
              <div className="fv-hero-reveal" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <button type="button" className="fv-btn fv-btn-primary" onClick={() => enterStudio('garden')}>
                  Enter the Experience <ArrowRight size={17} />
                </button>
                <a href="#technology" className="fv-btn fv-btn-outline">
                  Explore the Technology
                </a>
                <button type="button" className="fv-btn fv-btn-ghost" onClick={() => enterStudio('garden')}>
                  Skip Intro
                </button>
              </div>
              <p style={{ marginTop: 18, fontSize: '0.84rem', color: 'var(--fv-ink-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={15} color="#1e5d46" />
                No webcam required to explore. Zero cloud uploads. No login needed.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2 — The Living Garden */}
        <section id="garden-preview" className="fv-section">
          <div className="fv-section-inner" style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <div className="fv-surface fv-scroll-card" style={{ maxWidth: 520, padding: 34, background: 'rgba(255,255,255,0.88)', backdropFilter: 'blur(10px)' }}>
              <span className="fv-kicker">02 • The Living Garden</span>
              <h2 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.7rem)', marginBottom: 14 }}>
                Plant seeds with an open palm.
              </h2>
              <p style={{ color: 'var(--fv-ink-soft)', marginBottom: 20 }}>
                Scroll to watch our miniature botanical sanctuary unfold. Inside the studio, every flower persists in 3D space — drag them across the mossy island, grow petals with a point, or summon luminous butterflies with a peace sign.
              </p>
              <button type="button" className="fv-btn fv-btn-violet" onClick={() => enterStudio('garden')}>
                Open Gesture Garden <Sparkles size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 3 — Meet Your Companions */}
        <section id="companions" className="fv-section">
          <div className="fv-section-inner">
            <div className="fv-surface fv-scroll-card" style={{ padding: 'clamp(26px, 4vw, 42px)', background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(10px)' }}>
              <span className="fv-kicker">03 • Original Companions</span>
              <h2 style={{ fontSize: 'clamp(1.9rem, 3.6vw, 2.7rem)', marginBottom: 10 }}>
                Meet Bloom &amp; friends.
              </h2>
              <p style={{ color: 'var(--fv-ink-soft)', maxWidth: 640, marginBottom: 24 }}>
                Original procedural 3D characters driven by a delta-time animation state machine — preview their poses right here on the live backdrop or pick one to accompany you inside the studio.
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 22 }}>
                {(['idle', 'wave', 'jump', 'dance', 'celebrate', 'sleep'] as CharacterAnimState[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`fv-btn ${previewState === st ? 'fv-btn-violet' : 'fv-btn-outline'}`}
                    onClick={() => setPreviewState(st)}
                    aria-pressed={previewState === st}
                  >
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => {
                  const c = COMPANIONS[id];
                  return (
                    <article
                      key={id}
                      style={{
                        padding: 20,
                        borderRadius: 16,
                        border: '1px solid var(--fv-border)',
                        background: 'var(--fv-ivory)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          aria-hidden="true"
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            background: c.primaryColor,
                            border: `3px solid ${c.accentColor}`,
                          }}
                        />
                        <h3 style={{ fontSize: '1.25rem' }}>{c.name}</h3>
                      </div>
                      <span className="fv-pill" style={{ alignSelf: 'flex-start' }}>{c.tagline}</span>
                      <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)', flex: 1 }}>{c.personality}</p>
                      <button
                        type="button"
                        className="fv-btn fv-btn-outline"
                        onClick={() => {
                          setSelectedCompanion(id);
                          enterStudio('playground');
                        }}
                      >
                        Play with {c.name}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4 — Your Hands Are the Controller (Deterministic Camera-Free Demo) */}
        <section id="controller" className="fv-section">
          <div className="fv-section-inner">
            <div className="fv-surface fv-scroll-card" style={{ maxWidth: 760, padding: 'clamp(26px, 4vw, 40px)', background: 'rgba(255,255,255,0.92)' }}>
              <span className="fv-kicker">04 • Camera-Free Interaction Demo</span>
              <h2 style={{ fontSize: 'clamp(1.8rem, 3.4vw, 2.5rem)', marginBottom: 10 }}>
                Your hands are the controller.
              </h2>
              <p style={{ color: 'var(--fv-ink-soft)', marginBottom: 20 }}>
                Select a gesture below to preview our deterministic gesture-to-action semantics (synthetic preview — zero webcam permission needed):
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
                {DEMO_GESTURES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className={`fv-btn ${activeDemoGesture.id === g.id ? 'fv-btn-primary' : 'fv-btn-outline'}`}
                    onClick={() => setActiveDemoGesture(g)}
                    aria-pressed={activeDemoGesture.id === g.id}
                  >
                    <span aria-hidden="true">{g.emoji}</span> {g.label}
                  </button>
                ))}
              </div>
              <div
                aria-live="polite"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  background: 'var(--fv-cream)',
                  border: `1.5px solid ${activeDemoGesture.color}40`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    fontSize: '1.85rem',
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: `${activeDemoGesture.color}18`,
                    border: `1px solid ${activeDemoGesture.color}33`,
                    flexShrink: 0,
                  }}
                >
                  {activeDemoGesture.emoji}
                </span>
                <div>
                  <strong style={{ display: 'block', fontSize: '1rem' }}>WHEN {activeDemoGesture.label}</strong>
                  <span style={{ color: 'var(--fv-ink-soft)' }}>DO → {activeDemoGesture.result}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5 — The Creative Universe */}
        <section id="universe" className="fv-section">
          <div className="fv-section-inner">
            <div className="fv-surface fv-scroll-card" style={{ padding: 'clamp(26px, 4vw, 42px)', background: 'rgba(255,255,255,0.92)' }}>
              <span className="fv-kicker">05 • The Creative Universe</span>
              <h2 style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.6rem)', marginBottom: 24 }}>
                Six connected experiences inside one studio.
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
                {[
                  { tab: 'garden' as const, title: 'Gesture Garden', desc: 'Persistent 3D botanical island with planting, blooming, raycast dragging, butterflies & Bloom.', badge: 'Flagship' },
                  { tab: 'playground' as const, title: 'Character Playground', desc: 'Interactive companion arena with state machine buttons, pointer follow & pickup physics.', badge: 'Interactive' },
                  { tab: 'composer' as const, title: 'Gesture Composer', desc: 'Validated JSON rule engine (WHEN gesture DO safe action) with conflicts, cooldowns & import/export.', badge: 'Core Tech' },
                  { tab: 'canvas' as const, title: 'Web Air Canvas', desc: '5 brush engines (Classic, Neon, Floral, Particle, Rainbow), undo/redo & PNG export.', badge: 'Creative' },
                  { tab: 'developer' as const, title: 'Developer Lab', desc: 'Real runtime metrics, landmark inspector, synthetic fixture replay & rule event history.', badge: 'Inspector' },
                ].map((item) => (
                  <div key={item.tab} style={{ padding: 20, borderRadius: 16, border: '1px solid var(--fv-border)', background: 'var(--fv-ivory)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <span className="fv-pill fv-pill-violet" style={{ alignSelf: 'flex-start' }}>{item.badge}</span>
                    <h3 style={{ fontSize: '1.2rem' }}>{item.title}</h3>
                    <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)', flex: 1 }}>{item.desc}</p>
                    <button type="button" className="fv-btn fv-btn-outline" onClick={() => enterStudio(item.tab)}>
                      Launch {item.title}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6 — The Technology Behind the Magic */}
        <section id="technology" className="fv-section">
          <div className="fv-section-inner">
            <div className="fv-surface fv-scroll-card" style={{ padding: 'clamp(26px, 4vw, 42px)', background: 'rgba(255,255,255,0.94)' }}>
              <span className="fv-kicker">06 • Engineering Architecture</span>
              <h2 style={{ fontSize: 'clamp(1.85rem, 3.4vw, 2.6rem)', marginBottom: 14 }}>
                Built for real-time reliability, not buzzwords.
              </h2>
              <p style={{ color: 'var(--fv-ink-soft)', maxWidth: 680, marginBottom: 24 }}>
                FloraVision separates camera capture, MediaPipe Tasks inference, stable cross-frame hand association, event-driven gesture classification, validated rule execution, and 3D rendering. Python (Desktop) and TypeScript (Web) validate against the same shared JSON landmark fixtures.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 24 }}>
                <div style={{ padding: 18, borderRadius: 14, background: 'var(--fv-sage-soft)' }}>
                  <Cpu size={20} color="#1e5d46" />
                  <div className="font-display" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>154+</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>Automated desktop Python tests passing in v0.2.0</div>
                </div>
                <div style={{ padding: 18, borderRadius: 14, background: 'var(--fv-lavender-soft)' }}>
                  <Wand2 size={20} color="#5b21b6" />
                  <div className="font-display" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>17.9×</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>Measured desktop flower ROI speedup (52.86 → 2.95 ms)</div>
                </div>
                <div style={{ padding: 18, borderRadius: 14, background: 'var(--fv-gold-soft)' }}>
                  <Hand size={20} color="#7c5610" />
                  <div className="font-display" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>0.001 ms</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>Empty Air Canvas fast path (skipped blend)</div>
                </div>
                <div style={{ padding: 18, borderRadius: 14, background: 'var(--fv-coral-soft)' }}>
                  <ShieldCheck size={20} color="#9e2f20" />
                  <div className="font-display" style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: 8 }}>100% Local</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--fv-ink-soft)' }}>No cloud inference, accounts, or frame uploads</div>
                </div>
              </div>
              <p className="fv-mono" style={{ fontSize: '0.8rem', color: 'var(--fv-ink-muted)', background: 'var(--fv-cream)', padding: '12px 14px', borderRadius: 10 }}>
                Pipeline: Camera → Mirror → MediaPipe Tasks (GPU/CPU) → HandIdentityTracker → GestureEventEngine → RuleComposer → Three.js / PySide6
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 7 — Enter FloraVision */}
        <section id="portal" className="fv-section" style={{ minHeight: '62vh' }}>
          <div className="fv-section-inner" style={{ textAlign: 'center' }}>
            <div className="fv-surface fv-scroll-card" style={{ maxWidth: 680, margin: '0 auto', padding: 'clamp(34px, 5vw, 56px)', background: 'rgba(255,255,255,0.92)' }}>
              <span className="fv-kicker">07 • Begin Exploring</span>
              <h2 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', marginBottom: 14 }}>
                Ready to step into the garden?
              </h2>
              <p style={{ color: 'var(--fv-ink-soft)', marginBottom: 26 }}>
                Try Demo Mode right away with mouse, touch, or keyboard — or turn on your webcam whenever you choose.
              </p>
              <button type="button" className="fv-btn fv-btn-primary" style={{ padding: '13px 28px', fontSize: '1rem' }} onClick={() => enterStudio('garden')}>
                Enter FloraVision Studio <ArrowRight size={18} />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 8 — Open Source & Desktop Edition */}
        <section id="desktop" className="fv-section" style={{ minHeight: '56vh', paddingBottom: 80 }}>
          <div className="fv-section-inner">
            <div className="fv-surface fv-scroll-card" style={{ padding: 'clamp(26px, 4vw, 40px)', background: 'rgba(252,251,247,0.95)' }}>
              <span className="fv-kicker">08 • Two Connected Editions</span>
              <h2 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.3rem)', marginBottom: 20 }}>
                Web &amp; Native Desktop Edition
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18 }}>
                <div style={{ padding: 20, borderRadius: 14, border: '1px solid var(--fv-border)', background: '#fff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Sparkles size={18} color="#5b21b6" />
                    <h3 style={{ fontSize: '1.15rem' }}>FloraVision Web (This App)</h3>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)' }}>
                    Interactive 3D Gesture Garden, 4 animated companions, Gesture Composer, Web Air Canvas, Custom Gesture Trainer, and Developer Lab. Browser apps cannot control the OS cursor.
                  </p>
                </div>
                <div style={{ padding: 20, borderRadius: 14, border: '1px solid var(--fv-border)', background: '#fff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <Laptop size={18} color="#1e5d46" />
                    <h3 style={{ fontSize: '1.15rem' }}>FloraVision Studio (Windows Python)</h3>
                  </div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)', marginBottom: 10 }}>
                    PySide6 + OpenCV + MediaPipe desktop app featuring all 8 native modes including Face Detection Floral Crown and Desktop-Exclusive Virtual Mouse (with Dry-Run, countdown, and emergency stops).
                  </p>
                  <code className="fv-mono" style={{ display: 'block', fontSize: '0.82rem', background: 'var(--fv-cream)', padding: '8px 10px', borderRadius: 8 }}>
                    .\.venv\Scripts\python.exe main.py
                  </code>
                </div>
              </div>
              <footer style={{ marginTop: 28, paddingTop: 18, borderTop: '1px solid var(--fv-border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: '0.86rem', color: 'var(--fv-ink-muted)' }}>
                <span>FloraVision AI • Beyond Touch. Beyond Imagination.</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Github size={15} /> Repository ready for GitHub publication (no remote pushed yet).
                </span>
              </footer>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
