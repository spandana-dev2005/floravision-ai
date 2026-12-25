import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  Compass,
  Crown,
  Flower2,
  Laptop,
  Paintbrush,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useFloraStore, type MagicEffectId, type PrimaryMode } from '../app/store';
import { COMPANIONS, type CharacterAnimState, type CompanionId } from '../characters/stateMachine';
import { BotanicalStaticFallback } from '../components/WebGLErrorBoundary';

const LandingScene = lazy(() =>
  import('./LandingScene').then((m) => ({ default: m.LandingScene })),
);

gsap.registerPlugin(ScrollTrigger);

function CompanionPortrait({ id }: { id: CompanionId }) {
  if (id === 'bloom') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" width="52" height="52">
        <circle cx="32" cy="36" r="22" fill="#a78bfa" opacity="0.24" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse key={deg} cx="32" cy="49" rx="7" ry="9" fill="#b79eff" transform={`rotate(${deg} 32 42)`} opacity="0.88" />
        ))}
        <ellipse cx="32" cy="35" rx="16" ry="18" fill="#faf6ed" />
        <ellipse cx="32" cy="14" rx="5" ry="7" fill="#c4b5fd" />
        <circle cx="32" cy="13" r="3" fill="#f5d78e" />
        <ellipse cx="26" cy="34" rx="2.4" ry="3" fill="#121d18" />
        <ellipse cx="38" cy="34" rx="2.4" ry="3" fill="#121d18" />
        <circle cx="27" cy="32.8" r="1" fill="#fff" />
        <circle cx="39" cy="32.8" r="1" fill="#fff" />
        <path d="M29 39 Q32 42 35 39" stroke="#3c2f2f" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'sprout') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" width="52" height="52">
        <path d="M32 24 C24 12 12 12 16 24 C20 26 28 26 32 24 Z" fill="#7bb093" />
        <path d="M32 24 C40 12 52 12 48 24 C44 26 36 26 32 24 Z" fill="#5b9a79" />
        <ellipse cx="32" cy="38" rx="16" ry="15" fill="#3c8a64" />
        <ellipse cx="32" cy="43" rx="10" ry="8" fill="#e8f3ec" />
        <rect x="20" y="45" width="24" height="5" rx="2.5" fill="#e5b963" />
        <ellipse cx="26" cy="35" rx="2.3" ry="2.8" fill="#121d18" />
        <ellipse cx="38" cy="35" rx="2.3" ry="2.8" fill="#121d18" />
        <circle cx="27" cy="33.8" r="0.9" fill="#fff" />
        <circle cx="39" cy="33.8" r="0.9" fill="#fff" />
      </svg>
    );
  }
  if (id === 'lumi') {
    return (
      <svg aria-hidden="true" viewBox="0 0 64 64" width="52" height="52">
        <ellipse cx="20" cy="28" rx="13" ry="10" fill="#c4b5fd" transform="rotate(-24 20 28)" />
        <ellipse cx="44" cy="28" rx="13" ry="10" fill="#f5d78e" transform="rotate(24 44 28)" />
        <ellipse cx="22" cy="41" rx="9" ry="7" fill="#a78bfa" transform="rotate(22 22 41)" />
        <ellipse cx="42" cy="41" rx="9" ry="7" fill="#e5b963" transform="rotate(-22 42 41)" />
        <ellipse cx="32" cy="34" rx="8" ry="12" fill="#fef4d4" />
        <circle cx="29" cy="32" r="1.8" fill="#121d18" />
        <circle cx="35" cy="32" r="1.8" fill="#121d18" />
        <circle cx="29.7" cy="31.3" r="0.6" fill="#fff" />
        <circle cx="35.7" cy="31.3" r="0.6" fill="#fff" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" width="52" height="52">
      <circle cx="20" cy="40" r="11" fill="#eef2fb" />
      <circle cx="44" cy="40" r="11" fill="#eef2fb" />
      <ellipse cx="32" cy="35" rx="17" ry="14" fill="#f4f7fc" />
      <polygon points="32,12 34.4,18 40,18.4 35.6,22 37,27.5 32,24.4 27,27.5 28.4,22 24,18.4 29.6,18" fill="#e5b963" />
      <ellipse cx="26" cy="36" rx="2.3" ry="2.8" fill="#121d18" />
      <ellipse cx="38" cy="36" rx="2.3" ry="2.8" fill="#121d18" />
      <circle cx="27" cy="34.8" r="0.9" fill="#fff" />
      <circle cx="39" cy="34.8" r="0.9" fill="#fff" />
    </svg>
  );
}

export function LandingPage() {
  const setRoute = useFloraStore((s) => s.setRoute);
  const setPrimaryMode = useFloraStore((s) => s.setPrimaryMode);
  const setMagicEffect = useFloraStore((s) => s.setMagicEffect);
  const setSelectedCompanion = useFloraStore((s) => s.setSelectedCompanion);
  const motionPaused = useFloraStore((s) => s.motionPaused);
  const setMotionPaused = useFloraStore((s) => s.setMotionPaused);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollProgressRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [previewState, setPreviewState] = useState<CharacterAnimState>('wave');
  const [isReducedMotion, setIsReducedMotion] = useState(false);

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
      scrub: 0.3,
      onUpdate: (self) => {
        scrollProgressRef.current = self.progress;
      },
    });
    let ctx: gsap.Context | undefined;
    if (!isReducedMotion && !motionPaused) {
      ctx = gsap.context(() => {
        gsap.from('.fv-hero-stagger', {
          y: 14,
          duration: 0.6,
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

  const enter = (mode: PrimaryMode = 'magic', effect?: MagicEffectId) => {
    if (effect) setMagicEffect(effect);
    setPrimaryMode(mode);
    setRoute('studio');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <div
      ref={rootRef}
      style={{ position: 'relative', minHeight: '100vh', background: 'var(--fv-midnight)' }}
      onPointerMove={(e) => {
        pointerRef.current = {
          x: (e.clientX / window.innerWidth) * 2 - 1,
          y: (e.clientY / window.innerHeight) * 2 - 1,
        };
      }}
    >
      {/* Clean Minimal Top Bar with subtle frosted dark backing so white links stay crisp on ivory sections */}
      <header
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px clamp(16px, 4vw, 48px)',
          background: 'rgba(7, 20, 16, 0.72)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid rgba(250, 246, 237, 0.1)',
        }}
      >
        <a href="#awakening" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, color: 'var(--fv-ivory)', textDecoration: 'none' }}>
          <img src="./icons/floravision-logo.svg" alt="FloraVision AI" width="32" height="32" />
          <span className="font-display" style={{ fontSize: '1.2rem', fontWeight: 700 }}>FloraVision</span>
        </a>
        <nav aria-label="Primary" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <a href="#bloom" className="fv-btn fv-btn-ghost-light">Bloom</a>
          <a href="#magic" className="fv-btn fv-btn-ghost-light">Magic</a>
          <a href="#technology" className="fv-btn fv-btn-ghost-light">Tech</a>
          <button
            type="button"
            className="fv-btn fv-btn-outline-light"
            style={{ minBlockSize: 36, padding: '5px 12px' }}
            onClick={() => setMotionPaused(!motionPaused)}
            aria-label={motionPaused ? 'Play motion' : 'Pause motion'}
          >
            {motionPaused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <button type="button" className="fv-btn fv-btn-gold" style={{ minBlockSize: 38, padding: '6px 16px' }} onClick={() => enter('magic')}>
            Enter the World
          </button>
        </nav>
      </header>

      <main id="main-content">
        {/* SECTION 1 — Awakening (Full-Screen Midnight Forest 3D Hero) */}
        <section id="awakening" style={{ position: 'relative', minHeight: '100vh', display: 'flex', alignItems: 'center', background: '#091a14', overflow: 'hidden' }}>
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0 }}>
            <Suspense fallback={<BotanicalStaticFallback />}>
              <LandingScene
                scrollProgressRef={scrollProgressRef}
                pointerRef={pointerRef}
                paused={motionPaused || isReducedMotion}
                previewCompanionState={previewState}
              />
            </Suspense>
          </div>
          {/* Subtle readability vignette ONLY behind text column */}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(7,20,16,0.82) 0%, rgba(7,20,16,0.42) 45%, rgba(7,20,16,0) 78%)', pointerEvents: 'none' }} />

          <div className="fv-land-inner" style={{ padding: '110px clamp(20px, 5vw, 72px) 60px' }}>
            <div style={{ maxWidth: 560, color: 'var(--fv-ivory)' }}>
              <span className="fv-kicker fv-hero-stagger" style={{ color: 'var(--fv-gold)' }}>
                Beyond Touch • Beyond Imagination
              </span>
              <h1
                tabIndex={-1}
                className="fv-hero-stagger"
                style={{ fontSize: 'clamp(2.8rem, 6vw, 4.9rem)', fontWeight: 700, marginBottom: 20, color: '#faf6ed' }}
              >
                Turn your hands into magic.
              </h1>
              <p className="fv-hero-stagger" style={{ fontSize: 'clamp(1.05rem, 1.8vw, 1.25rem)', color: 'rgba(250,246,237,0.86)', marginBottom: 30, lineHeight: 1.55 }}>
                A living digital world that responds to your gestures, creativity and imagination.
              </p>
              <div className="fv-hero-stagger" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <button type="button" className="fv-btn fv-btn-gold" style={{ padding: '12px 26px', fontSize: '1rem' }} onClick={() => enter('magic')}>
                  Enter the World <ArrowRight size={18} />
                </button>
                <button type="button" className="fv-btn fv-btn-outline-light" onClick={() => enter('explore')}>
                  Try Demo Mode
                </button>
                <button type="button" className="fv-btn fv-btn-ghost-light" onClick={() => enter('magic')}>
                  Skip Intro
                </button>
              </div>
              <p style={{ marginTop: 22, fontSize: '0.84rem', color: 'rgba(250,246,237,0.72)', display: 'flex', alignItems: 'center', gap: 7 }}>
                <ShieldCheck size={16} color="#7bb093" />
                Runs locally on your device — no camera needed to explore, zero uploads.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 2 — Meet Bloom (Deep Moss Clearing) */}
        <section id="bloom" className="fv-land-section" style={{ background: 'linear-gradient(180deg, #091a14 0%, #16382b 100%)', color: 'var(--fv-ivory)' }}>
          <div className="fv-land-inner" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 40, alignItems: 'center' }}>
            <div>
              <span className="fv-kicker" style={{ color: 'var(--fv-lavender)' }}>02 • Meet Your Companions</span>
              <h2 style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.3rem)', marginBottom: 16 }}>
                Bloom, Sprout, Lumi &amp; Nimbus.
              </h2>
              <p style={{ color: 'rgba(250,246,237,0.82)', fontSize: '1.05rem', marginBottom: 24 }}>
                Four original procedural characters sculpted with expressive eyes, natural breathing, blinking, and playful animation states that follow your hand in Magic or wander the Living Garden.
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
                {(['wave', 'jump', 'dance', 'celebrate', 'sleep'] as CharacterAnimState[]).map((st) => (
                  <button key={st} type="button" onClick={() => setPreviewState(st)} className={`fv-btn ${previewState === st ? 'fv-btn-violet' : 'fv-btn-outline-light'}`} style={{ minBlockSize: 34, padding: '5px 14px', fontSize: '0.84rem' }}>
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
              <button type="button" className="fv-btn fv-btn-gold" onClick={() => enter('magic', 'companions')}>
                Meet Them Live <ArrowRight size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
              {(Object.keys(COMPANIONS) as CompanionId[]).map((id) => {
                const c = COMPANIONS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setSelectedCompanion(id);
                      enter('explore');
                    }}
                    style={{
                      textAlign: 'left',
                      padding: 20,
                      borderRadius: 20,
                      background: 'rgba(250,246,237,0.08)',
                      border: '1px solid rgba(250,246,237,0.16)',
                      color: 'var(--fv-ivory)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ marginBottom: 10 }}>
                      <CompanionPortrait id={id} />
                    </div>
                    <div className="font-display" style={{ fontSize: '1.3rem', fontWeight: 700 }}>{c.name}</div>
                    <div style={{ fontSize: '0.82rem', color: 'rgba(250,246,237,0.72)' }}>{c.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 3 — Discover Your Magic (Twilight Violet) */}
        <section id="magic" className="fv-land-section" style={{ background: 'linear-gradient(180deg, #16382b 0%, #241942 100%)', color: 'var(--fv-ivory)' }}>
          <div className="fv-land-inner">
            <span className="fv-kicker" style={{ color: 'var(--fv-gold)' }}>03 • Magic Mode</span>
            <h2 style={{ fontSize: 'clamp(2.2rem, 4.2vw, 3.4rem)', marginBottom: 14, maxWidth: 680 }}>
              Open your camera. Pick an effect. Watch it come alive.
            </h2>
            <p style={{ color: 'rgba(250,246,237,0.8)', maxWidth: 600, marginBottom: 30, fontSize: '1.04rem' }}>
              Seven camera-first overlays inspired by our original desktop studio — rendered directly over your mirrored webcam feed (or interactive preview without a camera).
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
              {([
                { id: 'flowers', icon: Flower2, title: 'Fingertip Flowers', desc: 'Six-petal blossoms bloom strictly on raised fingers.' },
                { id: 'butterflies', icon: Sparkles, title: 'Butterflies', desc: 'Open your palm to summon shimmering flight paths.' },
                { id: 'crown', icon: Crown, title: 'Floral Crown', desc: 'Tilt-aligned golden crown anchored above your forehead.' },
                { id: 'companions', icon: Compass, title: 'Companion Follow', desc: 'Bloom & friends hover playfully beside your hand.' },
              ] as const).map(({ id, icon: Icon, title, desc }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => enter('magic', id)}
                  style={{
                    textAlign: 'left',
                    padding: 24,
                    borderRadius: 20,
                    background: 'rgba(250,246,237,0.08)',
                    border: '1px solid rgba(183,158,255,0.28)',
                    color: '#faf6ed',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <Icon size={26} color="#e5b963" />
                  <span className="font-display" style={{ fontSize: '1.25rem', fontWeight: 700 }}>{title}</span>
                  <span style={{ fontSize: '0.88rem', color: 'rgba(250,246,237,0.75)' }}>{desc}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4 — Create Without Touching (Warm Plum-Rose) */}
        <section className="fv-land-section" style={{ background: 'linear-gradient(180deg, #241942 0%, #5c3342 100%)', color: 'var(--fv-ivory)', minHeight: '76vh' }}>
          <div className="fv-land-inner" style={{ display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ maxWidth: 560 }}>
              <span className="fv-kicker" style={{ color: '#f9dce7' }}>04 • Create Mode</span>
              <h2 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.2rem)', marginBottom: 16 }}>
                Paint with flowers, neon &amp; starlight.
              </h2>
              <p style={{ fontSize: '1.05rem', color: 'rgba(250,246,237,0.84)', marginBottom: 24 }}>
                A full-size Air Canvas with optional live webcam backdrop, smooth arc-length floral brush spacing, undo/redo, clear confirmation, and transparent PNG export.
              </p>
              <button type="button" className="fv-btn fv-btn-gold" onClick={() => enter('create')}>
                <Paintbrush size={17} /> Open Air Canvas
              </button>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', maxWidth: 420 }}>
              {['Floral', 'Neon', 'Particle', 'Rainbow', 'Classic'].map((b) => (
                <span key={b} style={{ padding: '12px 22px', borderRadius: 999, background: 'rgba(250,246,237,0.14)', border: '1px solid rgba(250,246,237,0.28)', fontWeight: 600 }}>
                  {b} Brush
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Soft curved transition from Plum-Rose to Sunlit Sage */}
        <div aria-hidden="true" style={{ background: '#5c3342', lineHeight: 0 }}>
          <svg viewBox="0 0 1440 64" width="100%" height="64" preserveAspectRatio="none" style={{ display: 'block' }}>
            <path d="M0,20 C360,72 1080,-12 1440,36 L1440,64 L0,64 Z" fill="#e5eee6" />
          </svg>
        </div>

        {/* SECTION 5 — Explore Living Worlds (Sunlit Botanical Sage) */}
        <section className="fv-land-section" style={{ background: 'linear-gradient(180deg, #e5eee6 0%, #faf6ed 100%)', color: 'var(--fv-ink)', minHeight: '76vh' }}>
          <div className="fv-land-inner" style={{ maxWidth: 760 }}>
            <span className="fv-kicker" style={{ color: 'var(--fv-botanical)' }}>05 • Explore Mode</span>
            <h2 style={{ fontSize: 'clamp(2.2rem, 4vw, 3.2rem)', marginBottom: 16 }}>
              A living garden that remembers your touch.
            </h2>
            <p style={{ fontSize: '1.06rem', color: 'var(--fv-ink-soft)', marginBottom: 26 }}>
              Rolling moss terrain, cobblestone pathway, reflective lily pond, carved warm lantern, swaying grass tufts, butterflies, and persistent blooms saved locally in your browser.
            </p>
            <button type="button" className="fv-btn fv-btn-primary" onClick={() => enter('explore')}>
              <Compass size={17} /> Explore the Garden
            </button>
          </div>
        </section>

        {/* SECTION 6 — Technology Behind the Experience (Warm Ivory) */}
        <section id="technology" className="fv-land-section" style={{ background: 'var(--fv-ivory)', color: 'var(--fv-ink)', minHeight: '76vh' }}>
          <div className="fv-land-inner">
            <span className="fv-kicker" style={{ color: 'var(--fv-violet)' }}>06 • Engineering Foundation</span>
            <h2 style={{ fontSize: 'clamp(2rem, 3.6vw, 3rem)', marginBottom: 24 }}>
              Playful on the surface. Rigorous underneath.
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginBottom: 24 }}>
              {[
                { num: '100% Local', desc: 'On-device MediaPipe Tasks inference — frames never leave your browser or PC.' },
                { num: '155 Tests', desc: 'Desktop Python regression suite verified with shared cross-language fixtures.' },
                { num: '17.9×', desc: 'Measured desktop flower ROI optimization (52.86 ms → 2.95 ms).' },
                { num: 'Two Editions', desc: 'Web app (Three.js + R3F) + Windows Python app (PySide6 + Safe Virtual Mouse).' },
              ].map((stat) => (
                <div key={stat.num} style={{ padding: 22, borderRadius: 18, background: 'var(--fv-cream)', border: '1px solid var(--fv-border)' }}>
                  <div className="font-display" style={{ fontSize: '1.65rem', fontWeight: 700, marginBottom: 6 }}>{stat.num}</div>
                  <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-soft)' }}>{stat.desc}</p>
                </div>
              ))}
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--fv-ink-muted)', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Laptop size={16} /> Native Windows Desktop Edition includes OS Virtual Mouse (Disarmed + Dry-Run default, Failsafe enforced): <code className="fv-mono">.\.venv\Scripts\python.exe main.py</code>
            </p>
          </div>
        </section>

        {/* Soft curved transition from Ivory to Midnight Dusk Portal */}
        <div aria-hidden="true" style={{ background: '#faf6ed', lineHeight: 0 }}>
          <svg viewBox="0 0 1440 64" width="100%" height="64" preserveAspectRatio="none" style={{ display: 'block' }}>
            <path d="M0,36 C480,-10 960,74 1440,18 L1440,64 L0,64 Z" fill="#0e241d" />
          </svg>
        </div>

        {/* SECTION 7 — Enter FloraVision (Golden Dusk Portal) */}
        <section style={{ padding: '92px clamp(20px, 5vw, 72px)', background: 'linear-gradient(135deg, #0e241d 0%, #241942 100%)', color: 'var(--fv-ivory)', textAlign: 'center' }}>
          <div className="fv-land-inner" style={{ maxWidth: 640 }}>
            <span className="fv-kicker" style={{ color: 'var(--fv-gold)' }}>07 • Ready?</span>
            <h2 style={{ fontSize: 'clamp(2.2rem, 4.4vw, 3.4rem)', marginBottom: 16 }}>
              Your hands are the only controller you need.
            </h2>
            <p style={{ color: 'rgba(250,246,237,0.8)', marginBottom: 28 }}>
              Start in camera-free preview anytime, or turn on your webcam for real-time magic.
            </p>
            <button type="button" className="fv-btn fv-btn-gold" style={{ padding: '14px 32px', fontSize: '1.05rem' }} onClick={() => enter('magic')}>
              Enter FloraVision <ArrowRight size={18} />
            </button>
            <footer style={{ marginTop: 48, fontSize: '0.84rem', color: 'rgba(250,246,237,0.6)' }}>
              FloraVision AI 4.0 • Beyond Touch. Beyond Imagination.
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
